---
id: self-healing-ml-agent
title: Self-Healing ML Agent
visibility: public
repository: https://github.com/simran-kalkeri/self-healing-pipeline-agent
status: in-progress
---

# Self-Healing ML Agent

## Summary
The Self-Healing ML Agent is an agent that detects, diagnoses and repairs data and model failures in a machine learning pipeline, then measures how well it did on a benchmark of planted faults. It exists in two versions. Version 3 (tag `v3-tabular`, kept in `legacy/v3`) is a working LangGraph + Groq loop over a synthetic tabular dataset. Version 4, the current one, rebuilds the project around a multimodal (image + text + tabular) pipeline and is in progress: week 1 of an 8-week plan is done.

## Why Simran built it
Simran built the Self-Healing ML Agent to explore whether an agent can take over a manual loop in machine learning work: finding out why a model that trained fine started doing badly because its data broke, fixing it without leaking the test set, and knowing when to stop. She wanted the project to show both a working agent loop and a fair measurement of it. Version 3 is a complete LangGraph and Groq loop on tabular data, and version 4 rebuilds the project around a multimodal pipeline with a locked test split and simple baselines to compare against.

## The problem
The Self-Healing ML Agent targets a common situation: a model that trained fine starts doing badly because the data broke, through label noise, corrupted images, a missing modality, a renamed column, train/test leakage or distribution shift. Finding which of these happened, fixing it without leaking the test set, and knowing when to stop is manual work. The project asks whether an agent can do that loop on its own, and, in v4, measures it against simple baselines.

## How it works
The Self-Healing ML Agent works differently in its two versions.

Version 3 (tabular, complete):
1. A failure is injected into a synthetic tabular dataset (for example a missing column, type mismatch, 30% nulls, class imbalance, label noise, or a compound failure).
2. `detector` checks schema, types, null rate and signal strength.
3. `trainer` fits Logistic Regression or Random Forest; `evaluator` computes F1 and the distance to the 0.80 F1 goal.
4. `decision` asks a Groq-hosted LLM for a repair action, giving it history and a ranked list of actions by past score. Near the goal, a hard rule forces hyperparameter tuning without calling the LLM.
5. `fix_executor` applies the action (SMOTE, type casting, schema restore, model switch, feature selection, or GridSearchCV tuning).
6. `memory_agent` updates weighted action scores, gives retroactive credit to structural fixes, and marks actions that failed twice as ineffective.
7. `validator` stops on STOP, GOAL_REACHED, CLOSE_ENOUGH, MAX_ATTEMPTS (7) or STAGNATION, or loops back.

Version 4 (multimodal, week 1 done):
1. Download the Fashion Product Images (Small) dataset at a pinned revision; each item has an image, a product name and tabular attributes. The target is `articleType`, top 12 classes.
2. Validate data against a YAML dataset contract.
3. Make stratified 60/20/20 splits and lock the test split by hashing its ids.
4. Embed images and text with open_clip ViT-B-32, cached by content hash.
5. Train a late-fusion MLP and LightGBM and record clean baselines.
Planned next: a fault bench, diagnostics, the agent loop, held-out unseen faults, a benchmark, user uploads, and a production service.

## Architecture
The Self-Healing ML Agent v3 is a single `pipeline.py` LangGraph state graph with seven nodes and a shared `PipelineState` TypedDict, plus a Streamlit dashboard (`streamlit_app.py`). The v4 code is a Python package, `shagent`, with `data/` (contract, download, prepare, locked splits), `features/` (content-addressed embedding cache, CLIP embedder, tabular encoder), `models/` (fusion MLP, LightGBM, metrics), `baseline.py` and a CLI (`python -m shagent.cli all` runs download, prepare, split, embed, baseline). The fusion MLP gives each modality its own projection layer before a shared classifier head, so modality dropout and per-modality fallbacks can be added later. The planned v4 graph is `contract_check → diagnose → train_eval → decide → repair → record → validate`, with a `final_report` that scores the locked test set once.

## Key design decisions
- The Self-Healing ML Agent v4 locks the test split. Faults and repairs only touch train and val; test is scored once per run. This is because the agent will loop on validation many times and could overfit to it.
- One dataset where every row has all three modalities, chosen over three separate toy tasks, so "multimodal" means one model using all inputs.
- Embeddings are cached by content hash, so a fault or repair that changes one image or text only re-embeds that row, and training a model on cached features takes seconds. That makes many agent loops affordable on CPU.
- `masterCategory` and `subCategory` are excluded in the contract because they are parent categories of the target and would leak the label.
- The v4 plan uses Pydantic schemas for LLM output, and has the LLM read only a compact diagnostic report, never raw data, to keep it cheap and explainable.

## Results and evaluation
The Self-Healing ML Agent v4 results so far are clean baselines. On the locked test split (5,457 rows; 3 seeds), macro-F1 is 0.9947 ± 0.0003 for the fusion MLP and 0.9925 ± 0.0002 for LightGBM using all modalities. Validation macro-F1 by modality for the MLP: text only 0.9855, image only 0.9548, image + tabular 0.9739, tabular only 0.5655. Product titles carry most of the signal. In v3, the README's sample NEAR_GOAL run on synthetic data reached F1 0.7723 against a 0.80 goal after 7 attempts. Planned v4 metrics are detection precision/recall, recovery of lost macro-F1 on the locked test set, efficiency and safety, compared against no-fix, random-fix, rule-based and no-memory baselines.

## Tech stack
- The Self-Healing ML Agent v3: LangGraph (agent graph), Groq via `langchain_groq` with `llama-3.3-70b-versatile` (repair decisions), scikit-learn (Logistic Regression, Random Forest, GridSearchCV, SelectKBest), imbalanced-learn (SMOTE), pandas/numpy, Streamlit and matplotlib (dashboard), python-dotenv.
- v4: Python 3.11/3.12, PyTorch (fusion MLP), open_clip ViT-B-32 (image and text embeddings), LightGBM, scikit-learn, pandas/pyarrow, Pydantic, PyYAML (contract), Hugging Face Hub (dataset download), pytest and ruff, GitHub Actions CI. Planned: LangGraph, cleanlab, Optuna, FastAPI, Docker Compose.

## Challenges
The hardest part of building the Self-Healing ML Agent was keeping structural fixes from looking like failures, because casting a column fixes the error in one loop while F1 only rises in the next, which was solved by having the memory node give retroactive credit to structural fixes.

- The Self-Healing ML Agent v3 had to stop structural fixes from looking like failures: casting a column fixes the error in one loop but F1 only rises in the next, so the memory node gives retroactive credit.
- v3 also had to avoid thrashing near the goal; a CLOSE_ENOUGH stop accepts the current F1 when it is within 0.06 of the goal and stagnating.
- LLM output was sometimes malformed JSON; v3 used a three-layer parse fallback and stops safely on API failure.
- In v4, the first embedding pass over about 30k images is slow, so the cache is written in shards and resumes after interruption.

## Next steps
The Self-Healing ML Agent v4 has week 1 (data, contract, splits, embeddings, models, baselines) done. Next is week 2 (fault bench F1–F8 with ground truth, and diagnostics), then the agent core, an unseen-fault layer, the benchmark, user uploads, and a production service. The dataset is a mirror of a Kaggle dataset; the repo commits code and result numbers only, not data.

## Links
- Repository: https://github.com/simran-kalkeri/self-healing-pipeline-agent
- v3 version: tag `v3-tabular`, folder `legacy/v3`
- Dataset: https://huggingface.co/datasets/ashraq/fashion-product-images-small

## Frequently asked questions
**Is the Self-Healing ML Agent finished?**
No. v3 (tabular) is complete; v4 (multimodal) is in progress with week 1 of 8 done.

**What does the Self-Healing ML Agent v3 do?**
It injects a failure into a synthetic tabular dataset, then a LangGraph loop detects the problem, trains a model, asks a Groq LLM for a fix, applies it, scores the action, and stops when F1 reaches 0.80 or another stop condition hits.

**What dataset does v4 use?**
Fashion Product Images (Small), with an image, product name and tabular attributes per item, predicting `articleType` over 12 classes.

**What are the current v4 results?**
Clean baselines so far: test macro-F1 0.9947 for the fusion MLP and 0.9925 for LightGBM.

**Why is the test set locked?**
The agent evaluates itself on validation many times, so test is kept clean and scored once per run to give an honest recovery number.

**Which LLM does it use?**
v3 uses Groq with `llama-3.3-70b-versatile`. v4's decision node is planned for a later stage of the 8-week plan.

**How will success be measured in v4?**
Detection of planted faults and recovery of lost macro-F1 on the locked test set, compared with no-fix, random-fix, rule-based and no-memory baselines.
