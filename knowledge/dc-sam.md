---
id: dc-sam
title: DC-SAM (Domain-Consistent SAM)
visibility: public
repository: https://github.com/simran-kalkeri/domain-bed
status: complete
---

# DC-SAM (Domain-Consistent SAM)

## Summary
DC-SAM (Domain-Consistent Sharpness-Aware Minimization) is a team project on domain generalisation: training an image classifier on several visual domains so that it still works on a domain it never saw. It is built on a fork of Facebook Research's DomainBed benchmark and adds a new algorithm, `DCSAM`, that combines Sharpness-Aware Minimization with a domain-balanced loss and CORAL feature alignment. The repository README reports DC-SAM above ERM and ERM++ on PACS and VLCS with a ResNet-18 backbone.

## Why Simran built it
DC-SAM was built by Simran's team as a project on domain generalisation, starting from the reasoning that vanilla Sharpness-Aware Minimization computes one perturbation from gradients pooled over all domains, so high-loss domains dominate it. The team wanted the project to show that a focused change to the training step, giving every domain equal weight and aligning features across domains, can improve accuracy on unseen domains in a same-backbone comparison on the DomainBed benchmark.

## The problem
DC-SAM targets domain shift. A model trained on photos, cartoons and paintings often fails on sketches, because it learns features tied to the training domains. Domain generalisation methods try to learn features that carry over. Sharpness-Aware Minimization (SAM) looks for flat minima, which tend to generalise better, but vanilla SAM computes one perturbation from gradients pooled over all domains. The project's reasoning is that high-loss domains then dominate the perturbation direction and easier domains get little flatness regularisation. DC-SAM tries to make every domain count equally and also align features across domains.

## How it works
DC-SAM runs this training step (the `update` method of the `DCSAM` class in `domainbed/algorithms.py`):
1. Concatenate one minibatch from each training domain and run a single forward pass through the featurizer and classifier.
2. Slice the logits and features back out by domain. Compute cross-entropy per domain and average them, so each domain has equal weight (domain-balanced CE).
3. Compute a CORAL loss: for every pair of domains, the squared Frobenius distance between their feature covariance matrices, normalised by 4d² and averaged over pairs.
4. Total loss = balanced CE + `lambda_feat` × CORAL.
5. SAM first step: backpropagate, then move the weights a distance `rho` (default 0.05) along the normalised gradient.
6. SAM second step: recompute the same loss at the perturbed weights, backpropagate, restore the original weights, and update with the base optimizer.
The effect is a flat minimum that is also encouraged to be domain-invariant.

## Architecture
DC-SAM lives inside the DomainBed codebase. The main pieces added or changed are:
- `domainbed/sam.py`: a SAM optimizer wrapper with `first_step` and `second_step` around a base optimizer.
- `domainbed/algorithms.py`: the `DCSAM` class (subclass of ERM) and an earlier `AugSAM` variant (SAM plus augmentation consistency).
- `domainbed/hparams_registry.py`: DC-SAM hyperparameters (`rho`, `lambda_feat`, `lambda_var`), ResNet-18 by default for DCSAM/AugSAM, and batch size 16 because each step needs two forward passes.
- `run_fair_comparison.py` and `run_vlcs_comparison.py`: scripts that train ERM, ERM++ and DC-SAM with the same ResNet-18 backbone (no AugMix) on every held-out test domain and build a summary table.
- `download_pacs_hf.py`: a PACS downloader from Hugging Face.
Everything else (datasets, networks, training script, model selection) is standard DomainBed.

## Key design decisions
- DC-SAM averages cross-entropy per domain before the SAM ascent step, instead of pooling all samples, so no single domain dominates the perturbation.
- CORAL alignment is computed from the same forward pass used for the loss, so it adds no extra network calls.
- The comparison uses the same backbone for all methods (ResNet-18, no AugMix) so that differences come from the algorithm, not the network.
- The commit history shows several versions. Earlier ones tried a feature consistency loss and a VREx-style domain-variance penalty, and an SGD base optimizer at lr 5e-5 that the scripts note was far too slow. The final version (v6) uses domain-balanced CE + CORAL with SGD-momentum SAM at lr 1e-3 in a single forward pass.
- ResNet-18 was chosen over ResNet-50 for DC-SAM because each step does two forward passes.

## Results and evaluation
DC-SAM results in the repository README use ResNet-18 and 5,000 training steps, with each domain held out in turn as the test domain (accuracy, %).

PACS: ERM average 83.23, ERM++ 84.11, DC-SAM 85.59. Per domain for DC-SAM: Art Painting 85.34, Cartoon 81.12, Photo 96.23, Sketch 79.67.

VLCS: ERM average 76.04, ERM++ 76.65, DC-SAM 77.65. Per domain for DC-SAM: Caltech101 98.12, LabelMe 64.34, SUN09 73.45, VOC2007 74.67.

That is +2.36 points over ERM on PACS and +1.61 on VLCS. The PACS script computes the score as the average of the held-out domain's `out` split accuracy across the four runs.
DC-SAM's reported numbers come from one training run per held-out domain (ResNet-18, 5,000 steps, DomainBed's default hyperparameters), measuring accuracy on the held-out domain at the final checkpoint. ERM and ERM++ were trained the same way for a like-for-like comparison.

## Tech stack
- DC-SAM uses Python and PyTorch for the algorithm and training.
- DomainBed (Facebook Research): benchmark datasets, training loop, hyperparameter registry, result collection.
- torchvision ResNet-18 (ImageNet-pretrained): backbone.
- PACS and VLCS: domain generalisation benchmark datasets.
- Hugging Face: source for the PACS download script.

## Challenges
The hardest part of building DC-SAM was getting training to converge at a practical speed, which was solved by replacing the slow SGD base optimizer at lr 5e-5, first with Adam and then with canonical SGD with momentum at lr 1e-3.

- DC-SAM's commit history shows convergence problems: an SGD base optimizer at lr 5e-5 trained far too slowly, and the fix was first Adam, then canonical SGD with momentum at lr 1e-3.
- An earlier multi-pass version was slow; a single-batch SAM version was about 3x faster according to the commit message.
- Memory on CPU: batch size was cut to 16 because each step runs two forward passes.

## Next steps
DC-SAM is evaluated on PACS and VLCS with ResNet-18 at 5,000 steps. Natural next steps are larger DomainBed benchmarks such as OfficeHome, TerraIncognita and DomainNet, runs across multiple seeds, and comparisons with more published DomainBed methods.

## Links
- Repository: https://github.com/simran-kalkeri/domain-bed
- Upstream DomainBed: https://github.com/facebookresearch/DomainBed
- DomainBed paper, "In Search of Lost Domain Generalization": https://arxiv.org/abs/2007.01434

## Frequently asked questions
**What is DC-SAM?**
A domain generalisation algorithm that combines Sharpness-Aware Minimization with a domain-balanced loss and CORAL feature alignment, implemented in a fork of DomainBed.

**How does DC-SAM differ from plain SAM?**
It averages the loss per domain so each domain has equal influence on the sharpness perturbation, and adds a CORAL term that aligns feature covariances across domains, evaluated at both the original and perturbed weights.

**What results did DC-SAM get?**
The README reports PACS average 85.59% vs ERM 83.23% and ERM++ 84.11%, and VLCS 77.65% vs ERM 76.04% and ERM++ 76.65%, with ResNet-18 and 5,000 steps.

**Was the comparison fair?**
The scripts train ERM, ERM++ and DC-SAM with the same ResNet-18 backbone, no AugMix, the same step count, and every test domain held out in turn.

**Was this a solo project?**
No, it was a team project built on top of DomainBed.

**What is DomainBed?**
An open-source PyTorch suite from Facebook Research with benchmark datasets and many domain generalisation algorithms; DC-SAM was added as one more algorithm in it.
