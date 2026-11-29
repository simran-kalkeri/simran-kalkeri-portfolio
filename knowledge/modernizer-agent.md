---
id: modernizer-agent
title: Modernizer Agent
visibility: public
repository: https://github.com/simran-kalkeri/codebase-improvising-agent
status: complete
---

# Modernizer Agent

## Summary
Modernizer Agent is a local command-line assistant that modernizes a code repository one file at a time. It uses LangGraph to run a loop and a local Ollama model (default `qwen3:8b`) to plan changes and propose diffs; a person approves each change, the agent runs lint and tests, and it commits only changes that pass. It remembers past errors and fixes in a small SQLite database so retries can reuse what worked.

## Why Simran built it
Simran built Modernizer Agent to take on routine upgrade work on older code, such as adding type hints or removing deprecated syntax, without the risk of letting an LLM rewrite a whole repository at once. She wanted the project to show an agent that stays under human control: it changes one file at a time, asks before every write, commits only changes that pass lint and tests, and runs on a local model so the code never leaves the machine.

## The problem
Modernizer Agent addresses routine upgrade work on older code, such as adding type hints or removing deprecated syntax. Letting an LLM rewrite a whole repository at once is risky: changes are hard to review, and broken code can end up committed. The agent narrows the scope to one file per step, shows a diff before writing, and refuses to commit anything that fails lint or tests. Running the model locally through Ollama means the code does not leave the machine.

## How it works
Modernizer Agent runs this loop when started with `modernizer-agent --repo <path> --goal "<goal>"`:
1. Pre-flight checks confirm the target is a git repository, and a branch with the prefix `modernize/` is created.
2. The planner scans code files, builds a summary using the first 500 characters of each file, and asks the model for a JSON plan with one file per item. The user confirms the plan with Y/n.
3. For each plan item, the executor asks the model for a full-file rewrite and computes a unified diff with Python's `difflib`.
4. The user chooses Apply, Skip or Quit.
5. On Apply, the file is written and the verifier runs the linter (`ruff check` by default, `flake8` as a fallback) and tests (`python3 -m pytest` by default).
6. If both pass, the agent commits. If not, it reverts the file, looks up similar past errors in memory, and retries, up to 3 times per item.
7. A summary reports completed, skipped and failed items. A `--dry-run` flag prints the plan and diffs without writing or committing, and `--max-iterations` caps the loop (global default 50).

## Architecture
Modernizer Agent is a Python package with these parts:
- `main.py`: CLI entry point and banner, also installed as the `modernizer-agent` console script.
- `agent/controller.py`: a LangGraph `StateGraph` with nodes `setup`, `next_item`, `process_item` and `summary`, connected by conditional edges.
- `agent/planner.py`: repository scan and plan generation.
- `agent/executor.py`: change generation, diff, and apply.
- `agent/verifier.py`: runs lint and tests and returns a structured result.
- `agent/memory.py`: SQLite store of error/fix records.
- `tools/`: wrappers for file, git, search and test operations. File tools validate paths so they cannot reach outside the repository root.
- `llm/ollama_client.py`: an HTTP client for Ollama's generate endpoint that expects JSON and retries up to 3 times on non-JSON output.
- `prompts/system_prompt.txt`: a system prompt requiring JSON-only responses and listing the allowed tools.

## Key design decisions
- Modernizer Agent changes one file per plan item, so each diff is small enough to review and a failure affects only that file.
- Explicit human approval comes before every write, chosen over full autonomy so the user keeps control of their code.
- Verification comes before every commit; failing changes are reverted rather than left in the working tree.
- A local Ollama model was chosen over a hosted API so the code stays on the user's machine and there is no API cost. The trade-off is that change quality depends on a smaller local model.
- Memory is plain pattern matching, not fine-tuning. Errors are normalised (lowercased, line numbers and file paths removed) and hashed into a signature. Lookups try an exact signature match first, then fall back to keyword overlap, returning successful fixes first.
- Tool fallbacks are lenient: if pytest is missing, tests are skipped as non-fatal, and pytest exit code 5 ("no tests collected") counts as a pass.

## Results and evaluation
Modernizer Agent was tested on a synthetic, generated repository built to exercise its full plan, propose, approve and verify loop.

## Tech stack
- Python 3.10+: the agent itself.
- LangGraph: orchestration of the setup / next item / process item / summary loop.
- Ollama (local, default model `qwen3:8b`): planning and code rewrites.
- requests: HTTP calls to Ollama.
- SQLite: error/fix memory.
- git: branch creation, commits and reverts.
- ruff or flake8, and pytest: verification.
- difflib: unified diffs shown to the user.

## Challenges
The hardest part of building Modernizer Agent was getting reliably valid JSON from the local model, which was solved by an Ollama client that retries up to 3 times on non-JSON output and a system prompt that forbids any text outside JSON.

- Modernizer Agent depends on the model returning valid JSON, so the Ollama client retries up to 3 times when output is not JSON and the system prompt forbids text outside JSON.
- Large repositories don't fit in a prompt, so planning uses truncated 500-character previews of each file.
- Retries need to learn from earlier failures; normalised error signatures let the same logical error in different files or lines match.

## Next steps
Modernizer Agent could grow in several directions: planning from fuller file context than 500-character previews, running lint and test commands in a sandbox, and broader built-in verification for languages beyond Python (today set through `LINTER_COMMAND` and `TEST_COMMAND`). It is currently an interactive terminal tool.

## Links
- Repository: https://github.com/simran-kalkeri/codebase-improvising-agent

## Frequently asked questions
**What does Modernizer Agent do?**
It plans file-by-file modernization changes for a repository with a local LLM, shows each diff, and commits only changes you approve that pass lint and tests.

**Does Modernizer Agent send my code to a cloud API?**
No. It talks to a local Ollama server, by default at localhost with the `qwen3:8b` model.

**What happens if a change breaks the tests?**
The file is reverted, similar past errors are looked up in the SQLite memory, and the agent retries up to 3 times for that item.

**Can Modernizer Agent change files without asking?**
No. Each change needs Apply, Skip or Quit from the user, and `--dry-run` shows plans and diffs without writing anything.

**Which languages does it support?**
The planner scans several code file types. Verification defaults to Python tools (ruff/flake8 and pytest), and other languages are verified by setting custom lint and test commands.

**How does the memory work?**
Errors are normalised and hashed into a signature and stored with the fix tried and whether it worked. Lookups try exact matches, then keyword overlap.

**Where do changes go?**
On a new git branch with the prefix `modernize/`, one commit per verified change.
