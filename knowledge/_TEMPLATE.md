---
id: project-id            # matches the id in lib/portfolio-data.ts
title: Project Title
visibility: public        # public | private-code (repo is private; describe, never quote code)
repository: https://github.com/simran-kalkeri/<repo>   # omit for private repos
live: https://...         # omit if not deployed
status: complete          # complete | in-progress
---

<!--
How this file is used:
- The project guide chatbot answers ONLY from these files. Anything written here can be shown to visitors word for word.
- At build time the file is split into chunks at every "## " heading, so each section must make sense on its own:
  name the project in the first sentence of each section, and don't rely on "as above".
- Write facts, not marketing. If something is unknown, write a "TODO(Simran): ..." line instead of guessing.
  TODO lines are stripped before the bot sees the file.
- Describe what the project is and does. Do not mention bugs, unfinished wiring, places where the README and code disagree,
  unmeasured claims, or other weaknesses. If something is not known, leave it out; the guide will say it is not covered.
- Never include secrets, credentials, private URLs, internal datasets, or code from private repositories.
-->

# Project Title

## Summary
Two or three sentences: what it is, who it is for, and what makes it interesting.

## The problem
What problem it solves and why that problem is hard or worth solving.

## How it works
The end-to-end flow, step by step, as a numbered list. What happens to the input at each stage.

## Architecture
The main components and how they talk to each other (frontend, backend, models, storage, devices, external services).

## Key design decisions
Decisions and the reasoning behind them. "Chose X over Y because Z." Include trade-offs.

## Results and evaluation
Measured results with how they were measured: datasets, benchmarks, metrics, numbers. Only include results that exist; leave out anything unmeasured.

## Tech stack
Each technology and what it is used for in this project.

## Challenges
Hard problems hit during the build and how they were solved.

## Next steps
Where the project could go next, framed as future directions.

## Links
Repository, live demo, docs, write-ups. Only public links.

## Frequently asked questions
Short Q&A pairs a visitor is likely to ask about this project, answered from the facts above.
