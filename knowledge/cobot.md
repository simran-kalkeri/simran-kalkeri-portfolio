---
id: cobot
title: Cobot
visibility: private-code
status: in-progress
---

# Cobot

## Summary
Cobot (Collaborative Project Assessment Bot) is a platform that lets faculty assess student team projects and check each student's own understanding of the project they built. It reviews the team's documentation and GitHub repository as evidence, prepares a fixed mixed paper of multiple-choice and descriptive questions grounded in that project, scores the multiple-choice part with fixed rules, uses a local LLM to help mark descriptive answers, and sends everything to faculty for review and publication. The interesting part is the strict split of responsibility: deterministic code owns permissions, workflow state, answer keys, scoring and publication, while the LLM only helps inside tightly validated limits.

## Why Simran built it
Simran is building Cobot with a team of four to help faculty in project-based courses see how well each student understands the team project they built, something team marks and reading every repository by hand do not show. The team wanted Cobot to show that an LLM can be genuinely useful in academic assessment while deterministic code keeps permissions, answer keys, scoring and publication reproducible, auditable and under faculty control. Cobot has already been tested with real students.

## The problem
Cobot addresses a common problem in project-based courses: a team submits a working project, but it is hard for faculty to tell how well each individual student understands what was built. Reading every repository by hand does not scale, and team marks hide differences between members. Using an LLM to "grade" projects directly raises its own problems: it can invent facts about the code, change correct answers, be manipulated by text inside a student's repository, or fail halfway through and leave a student with a wrong or missing mark. Cobot tries to make AI assistance useful for this job while keeping the academic decisions reproducible, auditable and under faculty control.

Cobot is being built by a team of four and is still in active development. It has already been tested at production level with real students.

## How it works
Cobot follows a staged flow from institutional setup to a published result:

1. Setup. Administrators and staff create the institutional hierarchy (colleges, departments, cohorts), assign faculty, and add teams, students and projects. Each project has a Domain and an optional Artifact type.
2. Project material. Faculty upload syllabus and project documents, optionally connect the team's public GitHub repository, and configure criteria for Gates 0 to 4 for each team. Faculty can also upload a separate question bank per team and per Gate (PDF, DOCX or TXT).
3. Repository acquisition. When faculty ask for it, Cobot takes a shallow, hook-disabled snapshot of the repository, records the exact commit SHA, and runs bounded static analysis. Student code is never executed.
4. Project Understanding. Cobot builds a structured view of the project that keeps documented claims separate from observed implementation evidence. Faculty review the findings and approve them, which freezes an immutable snapshot used for assessment.
5. Paper preparation. Faculty pick a paper size (5, 7 or 10 questions) and the students to assess. Before the round is activated, Cobot prepares and stores a complete paper for every selected student. A round only becomes active when all selected papers are complete.
6. Student attempt. The student presses Start, passes fullscreen and security checks, and receives the already-prepared paper. Answers autosave as drafts, and the student submits once.
7. Durable submission and MCQ scoring. On final submit, Cobot stores the answers under an idempotent submission ID, scores the multiple-choice answers against the official keys, marks the session completed and commits all of this before any AI marking starts.
8. Descriptive evaluation. The LLM marks each descriptive answer against frozen evidence and a rubric. Its output is checked for schema, bounds, cited evidence IDs and exact quotes from the student's answer.
9. Recommendation and review. Cobot combines MCQ (out of 80) and descriptive (out of 20) into a provisional recommendation out of 100. Faculty review it, add remarks, approve and publish, or allocate a retest.

## Architecture
Cobot is a three-part system that runs on a single machine or local network: a Next.js frontend, a FastAPI backend, and a local LLM served by Ollama, with SQLite and managed folders for storage.

- Frontend: a Next.js App Router application with role-specific workspaces. Faculty see projects, assessments, results, cohorts and team workspaces, Gate configuration, repository analysis review, and round dashboards. Students see a locked-down assessment screen with fullscreen checks, autosave and final submit, plus their published results. HOD and higher roles get scoped oversight and search views. A staff assistant answers read-only questions about project status and Gates within the user's permissions.
- Backend: FastAPI routers hand requests to application services (hierarchy, Gates, rounds, cycles, assessment, intelligence, evaluation, proctoring). Services enforce the rules and write through SQLAlchemy. A deterministic coordinator handles project creation, artifact ingestion and context approval. The backend is the only policy and transaction boundary; the browser never talks directly to the database, Git or the model.
- Repository intelligence: a GitHub acquisition service (using GitPython) plus a deterministic static analyzer that produces a versioned evidence manifest. It works with public GitHub HTTPS repository roots and analyzes up to 1,000 files, 200,000 bytes per text file, 2,000,000 total text bytes and 100 history commits. An optional LLM step can interpret already-extracted evidence but is never the source of truth.
- Assessment and evaluation: services for fixed-paper composition, Engine allocation, official MCQ contextualization, session lifecycle, autosave and submission, descriptive academic marking, and result aggregation.
- LLM layer: a provider abstraction with structured (Pydantic schema) output, pooled clients, timeouts, health checks and a shared concurrency limit. The default deployment uses Ollama with the qwen3:30b model; optional adapters exist for Groq and NVIDIA NIM.
- Storage: SQLite with foreign keys, WAL mode and a busy timeout, upgraded in place with Alembic migrations, plus managed directories for uploads and repository snapshots.

## Key design decisions
Cobot's design is built around keeping the LLM away from anything that must be correct or auditable.

- Deterministic control, bounded LLM help. Code, not the model, decides authorization, workflow and session transitions, evidence allowlists, paper layout, Engine allocation, official answer keys, MCQ scoring, submission durability and publication. The LLM is used for wording, selection within a shortlist, descriptive question generation, optional interpretation and descriptive marking. The classes called "agents" are bounded components, not autonomous actors. The trade-off is less flexibility in exchange for reproducible, defensible results.
- Official answer keys are authoritative. For each MCQ slot the model may pick a question from an assigned shortlist of official MCQs and rewrite the stem in the project's context, but the official options, correct option, explanation and source ID are carried over from the corpus and validated before saving. A faculty-uploaded Gate bank can ground the framing but cannot replace an official key.
- Prepare the full paper before activation. Generating questions when a student presses Start would make the exam depend on model latency and availability. Cobot prepares and stores every paper first and refuses to activate a round, or let a student start, if any paper is incomplete.
- Commit the submission before AI marking. Answers, MCQ score and the completed state are committed first, so a model failure can never roll back or lose a valid submission.
- Missing is not zero. A failed, timed-out or malformed descriptive evaluation leaves the result pending and retryable. Only a stored, schema-valid evaluation that explicitly awards 0/10 counts as zero.
- Static-only repository analysis. Running student code would be a security risk on a shared machine, so Cobot reads files and Git metadata without running anything.
- Team evidence versus individual marks. Git authors, commit counts and line counts are treated as evidence about how the team project evolved, never as individual marks. Individual understanding is measured only by the assessment.
- Deterministic Engine rotation. MCQ slots rotate across seven subject Engines so papers cover a balanced spread, with a bounded fallback to the least-used alternative Engine instead of one fixed default subject.
- Local inference. A local Ollama model keeps data on the institution's hardware.

## Results and evaluation
Cobot's repository contains about 41 backend pytest files covering authorization scope, hierarchy, Gates, GitHub ingestion, static intelligence, official MCQ handling, assessment concurrency, exam security, proctoring, academic marks, evaluation contracts, LLM provider behaviour and migrations. The frontend has lint, type checking, a build check and Node-based workflow tests, some using Playwright.

Cobot has been tested at production level with real students while the team continues to build it.

## Tech stack
Cobot uses the following technologies:

- Next.js 16, React 19 and TypeScript for the role-based web frontend, with Tailwind CSS for styling.
- FastAPI on Python 3.12+ for the backend API, routing and dependency-based access checks.
- SQLAlchemy for the data model and persistence; Pydantic for request validation and for strict schemas on LLM output.
- Alembic for in-place database migrations.
- SQLite (foreign keys, WAL mode, busy timeout) as the database.
- Ollama with qwen3:30b as the default local LLM, behind a provider abstraction with optional Groq and NVIDIA NIM adapters.
- GitPython for safe, bounded repository acquisition.
- pytest for backend tests; ESLint, the TypeScript compiler, Node's test runner and Playwright for frontend checks.
- Shell scripts for setup and a supervised start on macOS or Ubuntu/Debian.

## Challenges
The hardest part of building Cobot was keeping exams reliable when a large local LLM can fail or slow down mid-exam, which was solved by preparing every paper before a round is activated, failing closed on Start if any paper is incomplete, and keeping retries within bounded budgets that reuse already-valid question slots. Cobot's main engineering challenges came from combining an unreliable, slow component (a large local LLM) with academic workflows that must be correct.

- Model failures mid-exam. Solved by preparing whole papers before activation, failing closed on Start if a paper is incomplete, and keeping retries within bounded budgets that reuse already-valid question slots.
- Protecting answer keys and marks. Solved by carrying official options and keys through unchanged, validating the model's chosen source ID, Gate and Engine, and scoring MCQs purely in code.
- Hallucinated or unsupported descriptive marks. The marking contract requires every rubric dimension exactly once, integer marks within each maximum, one to three cited evidence IDs, and, for any positive mark, an exact quote that must actually appear in the student's answer. Output that fails these checks is rejected rather than stored.
- Prompt injection from repositories and answers. Repository text and student answers are passed to the model as untrusted data inside explicit instructions and schemas, and output stays provisional until validated.
- Concurrency on SQLite with long model calls. Model inference runs outside the database write transaction, writes are kept short, a global semaphore limits simultaneous model calls (the deployment default caps assessment concurrency at three), and per-session locks coordinate live activity.
- Autosave versus submit races and duplicate submits. Final submission is idempotent on a submission ID; a repeat with the same ID is safe, a different ID cannot replace a final answer set, and stale drafts cannot overwrite terminal answers.

Cobot's migration history shows how it grew: from assessment cycles and exam security, through proctoring, question banks, the Gate framework and automated repository analysis, to retests, published results, hierarchical role-based access, academic marks, contextual MCQs and per-Gate question banks.

## Next steps
Cobot is built for a local or LAN deployment. Next steps include deployment beyond the local network, which would add TLS, a reverse proxy and secure cookies.

## Links
Cobot's source repository is private, so there is no public code link.


## Frequently asked questions

**What is Cobot?**
Cobot is a faculty-controlled platform for assessing student team projects and each student's individual understanding of that project. It combines project evidence from documents and GitHub with fixed mixed papers, deterministic MCQ scoring, LLM-assisted descriptive marking and faculty review.

**How does Cobot stop the LLM from changing answer keys?**
In Cobot the LLM only chooses from a shortlist of official MCQs for an assigned Engine and Gate and rewrites the question stem to fit the project. The official options, correct option, explanation and source ID are kept from the corpus and validated before the question is saved. MCQ scoring is done by code comparing the student's choice with the official correct option. A faculty-uploaded question bank can ground the wording but cannot override an official key.

**What are the seven Engines in Cobot?**
Cobot's seven Engines are the subject areas MCQs are drawn from: DS (data structures), ADA (algorithm design and analysis), OS (operating systems), DBMS (database management systems), CN (computer networks), OOPS (object-oriented programming) and SE (software engineering). MCQ slots rotate across them deterministically, so a 7-question paper normally uses six different Engines and a 10-question paper covers all seven before reusing one.

**How is a paper prepared in Cobot?**
Faculty choose a size of 5 (4 MCQ + 1 descriptive), 7 (6 + 1) or 10 (8 + 2) and select students. Before the round is activated, Cobot assigns an Engine to each MCQ slot, retrieves official candidates, has the LLM select and contextualize one, validates it, and generates grounded descriptive questions from approved project and Gate evidence. Every paper is stored complete and hidden, and the round activates only when all selected papers are ready.

**What roles exist in Cobot?**
Cobot has platform administrators (ADMIN and APNILEAP_ADMIN), Chancellors scoped to assigned colleges, Deans scoped to assigned departments, HODs scoped to the department they head, Faculty scoped to explicitly assigned cohorts and projects, and Students who can only see their own assessment and results. All of this is enforced in the backend, not by hiding buttons.

**How does Cobot analyze a repository without running student code?**
Cobot accepts only root GitHub HTTPS repository URLs, rejects credentials, ports, queries and nested paths, and makes a shallow single-branch clone with hooks, submodules, Git LFS and terminal prompts disabled. It records the exact commit SHA, skips symlinks, binaries, oversized files and generated or vendor folders, and then reads files statically to extract languages, dependencies, framework use, routes, schema, tests, documentation, configuration, CI and container evidence, and Git history. It never installs dependencies, builds, runs tests, runs containers or executes scripts.

**What happens if evaluation fails in Cobot?**
The student's submission and MCQ score are already committed before descriptive marking starts, so they are safe. A failed, timed-out or malformed descriptive evaluation leaves the result pending, not zero, and faculty can retry. A retry only evaluates missing marks and reuses valid ones; questions, answers and MCQ totals are not regenerated.

**How are final marks calculated in Cobot?**
Cobot normalizes MCQ performance to 80 marks and descriptive marks (each out of 10 on a rubric) to 20 marks, giving a provisional recommendation out of 100. The recommendation is created only after every required descriptive mark is valid, and faculty still review and publish it.

**How does Cobot check that descriptive marks are grounded?**
Cobot's marking schema requires each rubric dimension exactly once, integer marks within each maximum, one to three cited evidence IDs, and a short rationale. Any positive mark must include an exact quote from the student's answer, and Cobot checks that the quote really appears in the answer. Output that fails these checks is not stored.

**What are Gates in Cobot?**
Cobot organizes project progress into Gates 0 to 4: Problem Definition, Requirements, Architecture, Interface and Technical Design, and Implementation, Testing and Closure. Each Gate has a checklist of expected evidence, faculty can set criteria and a separate question bank per team and Gate, and Gate 0 can rely on problem-understanding documentation rather than code.

**Does Cobot use Git commits to give individual marks?**
No. Cobot treats Git authors, commit counts and changed lines only as evidence about how the team project evolved. Individual understanding is measured through each student's own assessment.

**What happens if a student submits twice or autosave races with submit?**
Cobot's final submission uses an idempotent submission ID. Repeating the same ID returns the completed state, a different ID cannot replace an existing final answer set, and autosaved drafts can never overwrite submitted answers.

**Does Cobot do proctoring?**
Yes. Cobot records browser events such as tab hidden, window blur, fullscreen exit and copy, paste, cut or right-click attempts, rate-limited per session, and derives warning and flagged statuses from configurable thresholds. These events are for faculty review only and never change marks automatically.

**Which LLM does Cobot use, and where does it run?**
Cobot defaults to qwen3:30b served locally by Ollama, using structured schema output. A provider abstraction also supports Groq and NVIDIA NIM. Model calls have timeouts, pooled connections and a global concurrency limit.
