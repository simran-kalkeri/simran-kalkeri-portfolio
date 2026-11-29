---
id: synapse-ai-tutor
title: Synapse AI Tutor
visibility: public
repository: https://github.com/simran-kalkeri/synapse-ai-tutor
status: complete
---

# Synapse AI Tutor

## Summary
Synapse AI Tutor is an adaptive AI tutor for machine learning and generative AI topics, built by a team ("Team A2") for a Gen AI class hackathon that formed part of their end-semester evaluation, where it was assessed by the course's Gen AI teacher. A student takes a 15-question diagnostic, gets a level (Beginner, Intermediate or Advanced), and then gets explanations matched to that level, grounded in textbook passages found with GraphRAG (FAISS vector search combined with BM25 keyword search and NetworkX knowledge-graph expansion). It also has a visual animation engine that draws step-by-step frames for concepts like binary search or self-attention, a voice layer (Faster-Whisper speech-to-text, gTTS/ElevenLabs text-to-speech), streamed responses over Server-Sent Events, JWT login, and a React 19 frontend on a FastAPI backend.

## Why Simran built it
Synapse AI Tutor was built by Simran's team, Team A2, for a Gen AI class hackathon that formed part of their end-semester evaluation. The team took on the "one size fits all" problem in online learning, where every learner gets the same content regardless of their pace or missing prerequisites. They wanted the project to show a tutor that estimates a student's level, explains at that level with answers grounded in textbook passages through GraphRAG, and teaches visually and through voice as well as text.

## The problem
Synapse AI Tutor addresses the "one size fits all" problem in online learning. The README describes it this way: most platforms give every learner the same content, no matter their pace or which prerequisites they are missing. Synapse tries to find what a student does not know yet, change how it explains things based on their level, and show concepts visually and through voice, not only as text. This is hard because you need a quick way to estimate a student's level, a way to link a question to the concepts it depends on, answers grounded in trusted material instead of whatever the LLM makes up, and all of this has to stay responsive.

## How it works
A typical Synapse AI Tutor session in the React + FastAPI version:

1. **Log in.** The student registers or logs in. The backend checks a bcrypt-hashed password and returns a JWT access token (15 minutes) and refresh token (7 days). The frontend refreshes the token automatically on a 401.
2. **Pick a topic.** There are 10 topics: Neural Networks, CNNs, RNNs, Transformers, LLMs, Prompt Engineering, Generative AI Fundamentals, GANs, Diffusion Models, and Fine-Tuning and RAG.
3. **Take the diagnostic.** `GET /api/v1/assessment/start/{topic}` builds 15 multiple-choice questions (5 easy, 5 intermediate, 5 hard). On submit, answers are scored with weights and a level is assigned.
4. **Ask the tutor.** `POST /api/v1/tutor/explain` takes the topic, question, level and an explain mode. The backend loads the student's profile (mastery, knowledge gaps, weak and strong topics, recent mistakes, recent messages), runs GraphRAG retrieval over the textbook index, and builds a system prompt with the profile, level-specific teaching rules and the retrieved passages.
5. **Generate.** The LLM client tries the configured providers in order and falls back if one fails. If all fail, a built-in fallback answer is assembled from the retrieved passages.
6. **Stream the answer.** The answer streams to the client in small batches over SSE: text in chunks, then the sources (book and page), then metadata (provider, model, level), then a done event. The exchange is saved to the student's memory.
7. **Go further.** The student can open animated visualizations, a D3 knowledge-graph view, notes, a learning roadmap, spaced-repetition review, an AI mentor with goals and a daily brief, and a dashboard.

## Architecture
Synapse AI Tutor has four layers:

- **Frontend (`frontend/`)**: React 19 + TypeScript + Vite with Tailwind CSS v4, Zustand for state, TanStack Query for API calls, React Router v7, and an SSE reader for streamed answers. Pages include Dashboard, Assessment, Tutor, Knowledge Graph, Visual Engine, Whiteboard, Notes, Roadmap and Profile.
- **API (`backend/`)**: FastAPI with Pydantic v2. Routers under `/api/v1` cover auth, tutor, agent, assessment, revision, mentor, evaluation, visualize, chat, memory, RAG, graph, voice, notes, roadmap, dashboard and study. If the RAG pipeline fails at startup, routes still work without retrieval.
- **AI core (`synapse_ai_tutor/`)**: GraphRAG, the knowledge graph, the assessment engine, the LLM client and router, student memory ("digital twin"), progress tracking and voice. It also holds the original Streamlit app, now marked legacy.
- **Visual engine (`visual_engine/`)**: a Matplotlib + Pillow module that returns captioned frames, served through `POST /api/v1/visualize`.
- **Storage**: JSON files by default; PostgreSQL + Redis is an optional Docker Compose overlay. Nginx can serve the built React app.

## How GraphRAG works here
Synapse AI Tutor's GraphRAG combines a concept graph with vector search over PDF textbooks:

1. **Indexing.** PDFs in the books folder are read with PyMuPDF and split into chunks of 800 characters with 150 characters of overlap, keeping the book, page and section. Each chunk is embedded with `BAAI/bge-large-en-v1.5` (1,024 dimensions) and stored in a FAISS inner-product index. Chunks and index are cached so later startups are fast.
2. **Knowledge graph.** The graph is a NetworkX directed graph loaded from `knowledge_graph.json`. It is generated from a hand-written prerequisite map: each topic links to its prerequisites (edge "prerequisite"), its key concepts ("key_concept") and related topics ("related", both directions).
3. **Query expansion.** For a question, the system finds graph nodes whose names appear in the question (or uses the current topic if none match), then collects their descendants and their direct prerequisites. Up to 8 of these related concepts are added to the question text.
4. **Retrieval.** The expanded query is searched in FAISS for twice the needed number of chunks.
5. **Concept reranking.** Each chunk's score gets +0.08 for every graph concept that appears in its text, and the top k (5 for the tutor) are kept.
6. **Prompt injection.** The chunks go into the tutor prompt as "Reference Material (from textbooks)" with source and page, and are returned to the frontend as citations.

There is also a hybrid retriever (`ai/rag/hybrid_retriever.py`): FAISS dense search plus BM25 keyword search, merged with Reciprocal Rank Fusion, then reranked with the cross-encoder `ms-marco-MiniLM-L-6-v2`. The chat endpoint uses this hybrid path, combining dense and keyword retrieval with the knowledge-graph expansion above.

The knowledge graph also powers learning paths: for a knowledge gap, the shortest path from the topic to the concept becomes a "study A -> B -> C" recommendation.

## How the diagnostic decides the level
Synapse AI Tutor's diagnostic is a 15-question quiz with 5 easy, 5 intermediate and 5 hard weighted questions, mapped to Beginner, Intermediate or Advanced. Questions come from a JSONL bank of instruction/response pairs (`manus-dataset.jsonl`):

1. **Topic sorting.** Each question is matched to a topic by keyword counts (for example "self-attention" or "query key value" for Transformers).
2. **Difficulty.** Each question is labelled easy, intermediate or hard using lists of hard and easy keywords and the length of the text.
3. **Selection.** For the chosen topic, 5 easy, 5 intermediate and 5 hard questions are picked at random. If a difficulty pool is too small, it is filled up; if no questions exist, 15 built-in fallback questions are used.
4. **Answer options.** The correct option is the first full sentence of the reference answer. Three distractor options are added alongside it.
5. **Scoring.** Easy = 1 point, intermediate = 2, hard = 3, so the maximum is 30.
6. **Level.** 0-12 points = Beginner, 13-22 = Intermediate, 23-30 = Advanced. The result also includes a percentage and a correct/total breakdown per difficulty.

The level then changes the tutor's teaching rules. Beginner: everyday language, every term explained, many analogies, little math, small steps. Intermediate: technical language, code examples, moderate math, real-world uses. Advanced: formal terms, derivations and proofs, recent research, trade-offs and edge cases.

**Knowledge gaps.** A gap detector uses mastery scores and the prerequisite map. If mastery for the current topic is under 50%, all its prerequisites count as gaps; between 50% and 75%, the first three do. Related topics under 50% add their top two prerequisites. Topics not yet assessed are not counted as gaps. Severity is "high" with 4 or more gaps and "medium" with 2 or more.

## What the animation engine can show
Synapse AI Tutor's visual engine turns a concept into a short sequence of frames, each with a caption. It has six visualizers:

- **Binary search**: an array with left, mid and right pointers, one frame per step, ending in "found" or "not found" (default: find 13 in 1, 3, 5, ..., 19).
- **Linked list**: reversing a linked list step by step, showing the current node and the part already reversed (default list 1-5).
- **Recursion**: a call stack that grows and then returns values, for factorial or Fibonacci (n up to 7).
- **Neural network**: forward propagation layer by layer through a small network (default layer sizes 3-5-4-2), ending in a softmax output.
- **Transformer self-attention**: tokens, embeddings, Q/K/V projections, the attention formula, then per-token attention and an attention-style heatmap visualisation for a sentence like "The cat sat on the mat".
- **RAG pipeline**: query, embedding, vector search in a 2D vector space, top-k documents, prompt assembly, LLM generation and final answer.

Topic names are matched through an alias table ("attention" goes to transformer, "fibonacci" to recursion, and so on). Unknown topics are sent to an LLM, which picks a type from a fixed list. If nothing fits, one frame says the topic is not supported yet. The API returns frames as base64 PNGs, and the React Visual Engine page lets the student pick a topic and level and play them. The Streamlit demo adds smooth crossfades between frames.

## Key design decisions
- **JSON files instead of a database by default**, so the project runs with no setup during a hackathon. PostgreSQL and Redis are an optional add-on.
- **Several LLM providers with fallback.** The client tries Ollama first when it is enabled, then Groq, then NVIDIA NIM. A query router picks the model by question type: short "what is" questions go to Groq `llama-3.1-8b-instant`, code, math and complex questions go to `llama-3.3-70b-versatile`, and "research"-style questions go to NVIDIA's Nemotron model.
- **Graph-guided retrieval** rather than plain vector search, so a question about one concept also pulls in passages about its prerequisites and related concepts.
- **Fixed answer structure.** Every tutor answer must have four sections (Explanation, Analogy, Worked Example, Practice Questions), which the backend parses so the UI can show them separately.
- **Six explain modes** on top of the level: `eli5`, `high_school`, `college`, `researcher`, `exam` and `interview`, each adding its own tone instructions.
- **SSE for streaming**, so answers stream to the client in small batches and text shows up progressively.
- **Graceful degradation everywhere.** If retrieval, a provider or memory loading fails, the request still returns something.

## Results and evaluation
Synapse AI Tutor includes an evaluation router (`/api/v1/eval`) that summarises the thumbs-up/down ratings students give to AI answers and reports retrieval and mastery indicators.

Synapse AI Tutor was assessed by the course's Gen AI teacher as part of the class hackathon's end-semester evaluation.

## Tech stack
- **React 19, TypeScript, Vite, Tailwind CSS v4, Framer Motion**: the frontend. **Zustand, TanStack Query, React Router v7**: state, data and routing. **D3.js, Recharts**: graph view and charts.
- **FastAPI, Uvicorn, Pydantic v2**: REST and SSE API. **python-jose, bcrypt**: JWT and password hashing, with a small rate limiter on login and registration.
- **FAISS + sentence-transformers (`BAAI/bge-large-en-v1.5`)**: vector search. **rank_bm25 + cross-encoder `ms-marco-MiniLM-L-6-v2`**: hybrid search and reranking. **NetworkX**: knowledge graph. **PyMuPDF**: reading PDFs.
- **Groq SDK, OpenAI SDK (for NVIDIA NIM), Ollama**: LLM providers.
- **Faster-Whisper** (local, int8; optional Groq Whisper): speech-to-text. **gTTS, optional ElevenLabs**: text-to-speech; the React tutor page also uses the browser's SpeechSynthesis.
- **Matplotlib, Pillow**: the visual engine. **Streamlit**: the original prototype UI.
- **Docker Compose, Nginx, PostgreSQL, Redis, SQLAlchemy, Alembic**: deployment and optional database.

## Challenges
The hardest part of building Synapse AI Tutor was moving it from a Streamlit prototype to a FastAPI backend with a React frontend, which was solved by keeping the AI core intact and rebuilding the UI on top of it. Synapse AI Tutor started as a Streamlit prototype and was then moved to a FastAPI backend with a React frontend (a commit titled "upgrade to enterprise SaaS platform"). The AI core was kept and the UI was rebuilt. The code also shows smaller fixes, such as not counting topics a student has not studied yet as knowledge gaps, and saving users and refresh tokens to JSON so logins survive a restart.

## Next steps
Next steps for Synapse AI Tutor, from the README roadmap, include adding animation frames inside the Concepts and Tutor pages, a voice button and microphone input in the React app, deeper PostgreSQL integration, more visualizers (CNNs, GANs, diffusion models), and non-English voice and answers.

## Links
- Repository: https://github.com/simran-kalkeri/synapse-ai-tutor
- When run locally, FastAPI serves interactive API docs at `/docs` (Swagger) and `/redoc`.

## Frequently asked questions
**Q: What is Synapse AI Tutor?**
A: An adaptive AI tutor for ML and generative AI topics. It tests a student's level with a 15-question diagnostic, then explains concepts at that level using textbook passages found with GraphRAG, plus animations and voice.

**Q: Who built it?**
A: Team A2, a team that included Simran, built it for a Gen AI class hackathon that was part of their end-semester evaluation. It was assessed by the course's Gen AI teacher.

**Q: How does GraphRAG work here?**
A: The question is matched to concepts in a NetworkX knowledge graph, their prerequisites and related concepts are added to the query, FAISS finds matching textbook chunks, and chunks that mention more of those concepts are moved up before being given to the LLM.

**Q: Where do BM25 and FAISS fit in?**
A: FAISS (with BGE-large embeddings) handles meaning-based search. A hybrid retriever adds BM25 keyword search, merges both lists with Reciprocal Rank Fusion, and reranks with a cross-encoder.

**Q: How does the diagnostic decide my level?**
A: 15 questions: 5 easy (1 point each), 5 intermediate (2 points) and 5 hard (3 points), 30 in total. 0-12 is Beginner, 13-22 is Intermediate, 23-30 is Advanced.

**Q: What changes between levels?**
A: The teaching rules in the prompt. Beginners get plain language, many analogies and little math. Intermediate learners get code and moderate math. Advanced learners get formal terms, derivations and research-level discussion.

**Q: What are explain modes?**
A: An extra tone setting on top of the level: ELI5, high school, college, researcher, exam-ready, or interview-style answer.

**Q: What can the animation engine show?**
A: Binary search, reversing a linked list, recursion call stacks (factorial or Fibonacci), neural network forward propagation, transformer self-attention, and a RAG pipeline, as step-by-step captioned frames.

**Q: Which LLMs does it use?**
A: Groq-hosted Llama models (8B for simple questions, 70B for code, math and complex questions), NVIDIA NIM's Nemotron for research-style questions, and Ollama for local models, with automatic fallback between them.

**Q: Does it support voice?**
A: Yes. Speech-to-text uses Faster-Whisper locally (with optional Groq Whisper), and text-to-speech uses gTTS or ElevenLabs on the backend. The React tutor page can also read answers aloud with the browser's built-in speech.

**Q: How does streaming work?**
A: The tutor endpoint streams answers to the client in small batches over Server-Sent Events: answer text in chunks, then sources with book and page, then metadata, then a done signal.

**Q: Does it need a database?**
A: No. By default everything is stored in JSON files; PostgreSQL and Redis are optional.

**Q: Is it deployed anywhere?**
A: The repository includes Docker Compose and Nginx setup for deployment.
