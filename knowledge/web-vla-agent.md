---
id: web-vla-agent
title: Web VLA Agent
visibility: public
repository: https://github.com/simran-kalkeri/web-vla-agent
status: complete
---

# Web VLA Agent

## Summary
Web VLA Agent is a solo project by Simran: a vision-language-action (VLA) agent that completes tasks on real websites from a plain-English instruction such as "Search for weather in New York". At each step it looks at a screenshot plus a numbered list of interactive page elements and outputs one JSON action (click, type, select, scroll or stop), which is then run in a real browser. The model is Qwen2-VL-2B-Instruct fine-tuned with 4-bit QLoRA on Multimodal-Mind2Web. The project also has a Playwright environment, robustness augmentations, uncertainty-based regeneration, failure detection, and evaluation of element accuracy, action accuracy and task success.

## Why Simran built it
Simran built the Web VLA Agent on her own to take on web navigation: turning a plain-English goal into clicks and keystrokes on websites the agent may never have seen. She wanted the project to show a complete vision-language-action pipeline, from 4-bit QLoRA fine-tuning of a small vision-language model on Multimodal-Mind2Web to a live Playwright browser loop with uncertainty checks and failure detection.

## The problem
The Web VLA Agent tackles web navigation: turning a goal into clicks and keystrokes on a site the agent may never have seen. A page has hundreds of elements and only one is the right next target. The same button looks different on every site, so memorising one site's HTML does not transfer. Tasks take several steps, so the agent must track what it already did. A wrong click can lead to error pages or loops, so the agent needs ways to notice when it is unsure or stuck.

## How it works
The Web VLA Agent runs a perceive, reason, act loop (`inference/run_agent.py`):

1. **Open the page** in Chromium via Playwright (viewport 1280x720).
2. **Extract state**: a PNG screenshot, plus DOM elements with tag, text, attributes, visibility and bounding box, and a serialized DOM.
3. **Build candidates**: keep visible, interactable elements (button, input, textarea, select, a, option, label, summary, or ARIA roles like button, link, textbox, combobox). Score each by how many task words appear in its text, placeholder, aria-label, title, name, value or alt; inputs get +3 if the task says "type", "enter", "fill" and similar. Keep the top 64, shuffle them, and number them from 0.
4. **Build the prompt** (see the next section) and **generate** a short JSON action (temperature 0.2, top-p 0.9, max 64 tokens), recording the average token log-probability.
5. **Parse and validate** the JSON (handles code fences and JSON buried in text), and regenerate if needed (see the uncertainty section).
6. **Mask impossible actions**: TYPE with no typeable field becomes CLICK, SELECT with no select element becomes CLICK, and out-of-range indexes are clamped.
7. **Execute** the action on the real DOM node. If no valid action comes out, auto-scroll down (up to 3 times) to reveal more elements.
8. **Check for failure and repeat.** A failure detector stops the run on a stale page (unchanged 3 steps in a row), an error page (404, 500, "not found"), a repeating action pattern (window of 4), or more than 30 steps. The run also ends on STOP/DONE, or when the same action repeats three times. If a CAPTCHA appears and the browser is visible, the agent pauses for a human to solve it.

## What the model sees at each step
At each step, the Web VLA Agent's model gets a system prompt and a user message with the screenshot and a text prompt (`models/prompt_builder.py`). The system prompt lists the allowed actions (CLICK, TYPE, SELECT, SCROLL, STOP), says TYPE needs a "value" and CLICK needs a "candidate", gives examples, and ends with "Return ONLY JSON."

The user text has these sections:
- `[USER TASK]`: the instruction.
- `[CONTEXT]`: current URL and page title (in training, the website name).
- `[PAGE STRUCTURE]`: serialized DOM, cut to 2,000 characters (inference only).
- `[ACTION HISTORY]`: the last 10 actions, or "No previous actions."
- `[CANDIDATE ELEMENTS]`: one line per candidate, e.g. `[3] BUTTON "Search" @(0.48,0.12)`. The label is the element text, or its placeholder, aria-label or name. `@(x,y)` is its position as a fraction of the 1280x720 viewport, so the list can be matched to the screenshot.
- "Output exactly ONE JSON action:"

The answer looks like `{"action":"CLICK","candidate":2}` or `{"action":"TYPE","candidate":0,"value":"John"}`. Screenshot resolution is capped (about 450 vision tokens) so image, 64 candidates and history fit in 2,048 tokens.

## How the target element is chosen
The Web VLA Agent picks the target by choosing an index from the candidate list, not by outputting coordinates or raw HTML. In training, each Mind2Web step has one positive element (the one the human used) and negatives. The loader takes the positive plus up to 63 negatives (64 total) and shuffles them, so the right answer can be anywhere; the target JSON uses the positive's new index. Each candidate keeps its Mind2Web `backend_node_id` and bounding box.

At inference, the list comes from the live page as described above. The chosen index is mapped back to the stored node id, and the browser finds the element by its `data-backend-node-id` attribute, falling back to walking the DOM. Evaluation checks the element by that stable id, not by index, because indexes are reshuffled each time.

## Architecture
The Web VLA Agent is a Python package with these parts:

- **Data (`data/`)**: Mind2Web loading, candidate building, trajectory grouping, synthetic scroll samples, HTML parsing and augmentations.
- **Models (`models/`)**: the Qwen2-VL wrapper (4-bit loading, LoRA, generation with log-probs, beams, loss), prompt builder, action decoder, uncertainty module, an optional sentence-embedding candidate ranker, an optional task planner that splits a task into 2-6 subgoals, and a Groq cloud backend with the same interface.
- **Environment (`environment/`)**: a gym-style Playwright wrapper (`reset`, `step`, `extract_state`) with a mock mode, and a DOM serializer.
- **Training, evaluation, inference and failure detection** modules, plus one YAML config loaded into dataclasses and JSON Lines logging.

There are two inference backends: `local` (the fine-tuned Qwen2-VL, GPU recommended) and `groq` (a hosted vision model, default `meta-llama/llama-4-scout-17b-16e-instruct`, no local GPU). `run_tasks.py` runs a list of tasks in sequence and prints a pass/fail summary.

## Key design decisions
These are the main design decisions in the Web VLA Agent and the reasons for them.

- **Candidate indexes instead of raw DOM ids.** An earlier version had the model pick an `element_id` from up to 12,000 characters of DOM. A short numbered list of 64 is shorter, easier to validate and easy to map back.
- **Shuffle candidates in training and inference.** Otherwise the model learns "the answer is usually first", and shuffling in both keeps training and inference consistent.
- **One candidate count everywhere (64).** Training, inference and evaluation all use 64 candidates.
- **Positions in the prompt.** `@(x,y)` links the text list to the screenshot.
- **Two-stage curriculum.** Stage 1 learns single steps; Stage 2 learns whole trajectories with the true action history (teacher forcing).
- **Low-temperature sampling, not greedy decoding.** The code notes greedy decoding gave degenerate output with the LoRA model, such as always predicting SCROLL.
- **One processor call per batch.** Per-sample calls broke Qwen2-VL's image grid mapping.

## QLoRA and training settings
The Web VLA Agent fine-tunes Qwen/Qwen2-VL-2B-Instruct with QLoRA (`configs/default.yaml`, `models/vla_model.py`):

- 4-bit NF4 quantization with double quantization and bfloat16 compute.
- LoRA rank 16, alpha 32, dropout 0.05.
- Targets: q/k/v/o_proj and gate/up/down_proj in the language model, plus the fc1/fc2 layers of the vision-language merger, found automatically (a unit test checks the discovery).
- AdamW, learning rate 2e-4, weight decay 0.01, cosine schedule with 10% warmup, gradient clipping 1.0, BF16, seed 42.
- Batch size 1 with 8 accumulation steps (effective 8), max sequence length 2,048.
- Stage 1: 3 epochs. Stage 2: 5 epochs.
- Loss only on the JSON answer; prompt and padding tokens are masked.


## Robustness augmentations
The Web VLA Agent's repo includes augmentations meant to help on unseen websites and domains (`data/augmentation.py`):

- **DOM perturbation**: drop attributes (15%, never id, type, name, href or role), remove nodes (5%), shuffle CSS class order (10%), because real sites differ in markup.
- **Visual augmentation**: colour jitter, Gaussian blur (10% chance), random crop to 85-100%, because screenshots differ in theme and scale.
- **Text masking**: replace 30% of labels with `[MASK]`, so the model also uses position and context.
- **Consistency loss**: 1 minus the cosine similarity between original and perturbed embeddings (weight 0.1).
- **Synthetic SCROLL samples**: for about 5% of samples whose target is in the second half of the list, a copy without the target is labelled `{"action":"SCROLL","direction":"down"}`, to teach scrolling when the target is not visible.

## How the uncertainty check works
The Web VLA Agent has two confidence signals (`models/uncertainty.py`):

1. **Average token log-probability.** If it is below -2.0 and the output is also invalid (bad JSON or bad index), the agent regenerates up to 2 times at temperature 0.3, then 0.4.
2. **Beam disagreement.** With several beams (width 3), each beam's action is reduced to "action type + candidate". If under 50% of beams agree with the most common one, the step is uncertain; otherwise the best-scoring majority beam is chosen.

A `calibrate` method can set the threshold at the 10th percentile of validation log-probs.

## What a run looks like
The Web VLA Agent saves a screenshot after each executed step to `web_vla_agent/inference_output/`: `step_00_initial.png` for the start page, then `step_<NN>_<ACTION>_c<candidate>.png`. For example, `step_01_TYPE_c10.png` means step 1 typed into candidate 10. SCROLL steps save no screenshot, so numbers can skip. The repo has 23 screenshots:

- **task_01**: start page, TYPE into candidate 10, CLICK candidate 25 (type a query, then click).
- **task_02**: start page, TYPE into 47, CLICK 52, CLICK 41.
- **task_03**: start page, CLICK 39 at step 1, then CLICK 6 at steps 3 and 4.
- **Top folder**: several earlier runs saved into one folder: an initial page, four step-1 TYPE files, three step-2 and three step-3 CLICKs, and one step-4 CLICK.

The `task_XX` folder names match what `run_tasks.py` creates. Candidate numbers differ between runs because the list is reshuffled every step.


## Results and evaluation
The Web VLA Agent's evaluation (`evaluation/evaluate.py`) runs on three Mind2Web test splits: `test_task` (new tasks, seen sites), `test_website` (new sites, seen domains) and `test_domain` (new domains). It reports parse success rate, element accuracy (checked by stable node id), action accuracy, value accuracy, full match (action + element + value), task success rate (every step must fully match), per-action precision/recall/F1, mean and p95 latency, and a failure breakdown, saved to `evaluation_results.json`.


## Tech stack
These are the technologies the Web VLA Agent uses and what each one does.

- **Qwen2-VL-2B-Instruct**: the vision-language backbone.
- **PyTorch, Transformers, PEFT, bitsandbytes, Accelerate**: loading, 4-bit quantization, LoRA and training.
- **qwen-vl-utils, Pillow, NumPy**: image handling and augmentations.
- **Hugging Face Datasets**: Multimodal-Mind2Web (README: 137 websites, 31 domains).
- **Playwright (Chromium)**: the live browser.
- **sentence-transformers (all-MiniLM-L6-v2)**: optional semantic candidate ranking.
- **Groq API**: optional cloud backend.
- **PyYAML, pytest**: config and tests. Python 3.10+, MIT license.

## Challenges
The hardest part of building the Web VLA Agent was keeping candidate handling consistent across training, inference and evaluation, which was solved by using the same 64 shuffled candidates everywhere and evaluating by stable element ids rather than shuffled indexes. Building the Web VLA Agent involved several engineering problems and how they were handled:

- **Consistent candidate order**: candidates are shuffled in both training and inference.
- **Real multi-step trajectories for Stage 2**: steps are grouped into trajectories by task + website + action sequence.
- **One candidate count**: 64 candidates everywhere.
- **Stable evaluation**: evaluation compares stable element ids rather than shuffled indexes.
- **Learning-rate schedule**: cosine with warmup.
- **Samples without screenshots**: these samples carry no image, so the model cannot learn a placeholder pattern.
- **A clean output instruction**: the prompt asks only for JSON.
- Commits also show work on Stage 2 out-of-memory errors, bad batches, and parsing Mind2Web's mixed candidate formats.

## Next steps
Next steps for the Web VLA Agent include a third training stage with reinforcement-learning fine-tuning, and making wider use of its beam-disagreement check, threshold calibration, semantic candidate ranker and task planner in the live loop.

## Links
These are the public links for the Web VLA Agent.

- Repository: https://github.com/simran-kalkeri/web-vla-agent
- Dataset: `osunlp/Multimodal-Mind2Web` on Hugging Face
- Base model: `Qwen/Qwen2-VL-2B-Instruct` on Hugging Face

## Frequently asked questions
These are common questions about the Web VLA Agent, answered from the facts above.

**Q: What is the Web VLA Agent?**
A: A Qwen2-VL-2B model fine-tuned with 4-bit QLoRA on Multimodal-Mind2Web that reads a page's screenshot and a numbered element list and outputs one JSON action at a time, run in a real browser by Playwright.

**Q: Was it a team project?**
A: No, Simran built it on her own.

**Q: What does the model see at each step?**
A: A screenshot, plus the task, URL and title, up to 2,000 characters of page structure, the last 10 actions, and up to 64 shuffled candidates like `[3] BUTTON "Search" @(0.48,0.12)`.

**Q: What actions can it take?**
A: CLICK, TYPE (with a value), SELECT (with a value), SCROLL and STOP/DONE.

**Q: How is the target element chosen?**
A: The model outputs a candidate index; the agent maps it to the real DOM node. In training, the correct element is shuffled among up to 63 wrong ones.

**Q: Why shuffle the candidates?**
A: So the model cannot learn that the answer is usually at the top, and so training and inference match.

**Q: What are the QLoRA settings?**
A: 4-bit NF4 with double quantization, rank 16, alpha 32, dropout 0.05, on attention and MLP projections plus the vision merger. Learning rate 2e-4 with a cosine schedule, effective batch 8.

**Q: How was it trained?**
A: Stage 1 on single steps (3 epochs), then Stage 2 on full trajectories with the true history (5 epochs), with loss only on the JSON answer.

**Q: What augmentations are there and why?**
A: DOM perturbation, visual jitter/blur/crop, text masking and a consistency loss, to reduce dependence on site-specific markup and looks, plus synthetic SCROLL samples to teach scrolling.

**Q: How does the uncertainty check work?**
A: If the average token log-probability is below -2.0 and the output is invalid, the agent regenerates up to twice. The uncertainty module also has a beam-disagreement check, where under 50% agreement among beams marks a step as uncertain.

**Q: How does it avoid getting stuck?**
A: It stops on stale pages, error pages, repeated action patterns, repeating the same action three times, or 30 steps.

**Q: Can it run without a GPU?**
A: Yes, with the Groq backend, or in mock mode for tests.
