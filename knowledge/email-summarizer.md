---
id: email-summarizer
title: Email Summarizer Agent
visibility: public
repository: https://github.com/simran-kalkeri/email_summarizer_agent
status: complete
---

# Email Summarizer Agent

## Summary
The Email Summarizer Agent is a Streamlit app, built for Agent AI Hack Ignitrix, a hackathon Simran organised at her college as organiser and technical lead, that reads recent Gmail messages, labels each one IMPORTANT or NORMAL, writes a one-to-two-sentence summary with action items, and checks its own summaries with a second LLM call. It comes in three variants: a basic version, a RAG version that stores summaries in ChromaDB with sentence-transformers embeddings so you can ask questions about your inbox, and a LangChain version of the same RAG flow.

## Why Simran built it
Simran built the Email Summarizer Agent as the worked example for the workshop on agentic AI that she gave at Agent AI Hack Ignitrix, the hackathon she organised at her college. It takes on a familiar problem, inbox overload, and she wanted it to show the core pieces of an agent loop in a form participants could follow: fetch, classify, summarize, self-evaluate, retry and store, with retrieval added on top so past summaries can be queried. The three variants share one core module, so the basic, RAG and LangChain approaches can be compared side by side.

## The problem
The Email Summarizer Agent deals with inbox overload: reading every email to find what matters and what needs action takes time. The project shows a small agent loop for this (fetch, classify, summarize, self-evaluate, retry, store), and then adds retrieval so a user can ask things like "what deadlines came up?" across past summaries instead of rereading emails.

## How it works
The Email Summarizer Agent runs these steps when you press run in the Streamlit app:
1. Authenticate with Gmail through Google OAuth using a read-only scope (`gmail.readonly`).
2. Fetch up to a user-chosen number of recent messages and decode the plain-text body, keeping the first 2,000 characters.
3. Classify each email as IMPORTANT or NORMAL with a Groq-hosted LLM (`llama-3.3-70b-versatile`).
4. Summarize it in 1-2 sentences with key action items.
5. Evaluate the summary with another LLM call that returns JSON with a GOOD/BAD verdict and a reason. If the verdict is BAD, re-summarize, up to 2 retries.
6. In the RAG variants, embed the summary with `all-MiniLM-L6-v2` and upsert it into a local persistent Chroma collection with priority and quality metadata.
7. Save all results to a local `memory.json` file.
8. Show metric tiles (total, important, normal), summary cards with priority badges, and a live log of each step. In the RAG variants, a question box retrieves the top matching summaries (3 by default) and the LLM answers from them.

## Architecture
The Email Summarizer Agent is split into small Python modules:
- `email_summarizer_core.py`: shared Gmail and Groq logic (auth, fetch, classify, summarize, evaluate, JSON memory).
- `email_summarizer_ui.py`: Streamlit styling and reusable render helpers (hero, pipeline steps, metric tiles, log box).
- `email_summarizer_basic.py`: the basic app, no retrieval.
- `email_summarizer_rag.py`: the RAG app using the `chromadb` and `sentence-transformers` libraries directly.
- `email_summarizer_langchain.py`: the RAG app built with LangChain (`ChatGroq`, `HuggingFaceEmbeddings`, LangChain Chroma, a prompt template and output parser).
- `run_app.py` and `streamlit_bootstrap.py`: a launcher that works around a Windows hang in `platform.system()` before Streamlit is imported.
Everything runs locally except the Gmail API and Groq API calls.

## Key design decisions
- The Email Summarizer Agent keeps one shared core module and three thin apps, so the basic, RAG and LangChain variants differ only in the retrieval layer and can be compared side by side.
- Gmail access uses the read-only scope; the app never sends, deletes or modifies mail.
- A self-evaluation step with limited retries was added so weak summaries get a second try, at the cost of extra LLM calls per email.
- Only summaries, not full emails, are indexed for retrieval, which keeps the vector store small and answers short.
- A small local embedding model (`all-MiniLM-L6-v2`) and a local Chroma store keep retrieval free and on the machine; Groq is used for fast hosted LLM calls.

## Results and evaluation
The Email Summarizer Agent was demonstrated live as the worked example in the agentic AI workshop Simran gave at Agent AI Hack Ignitrix, the hackathon she organised at her college.

## Tech stack
- The Email Summarizer Agent uses Python and Streamlit for the app and UI.
- Gmail API (`google-api-python-client`, `google-auth-oauthlib`): OAuth sign-in and reading messages.
- Groq (`groq` SDK, `llama-3.3-70b-versatile`): classification, summarization, self-evaluation and RAG answers.
- ChromaDB: local persistent vector store for summaries.
- sentence-transformers (`all-MiniLM-L6-v2`): embeddings.
- LangChain (`langchain-groq`, `langchain-chroma`, `langchain-huggingface`): the LangChain variant.
- python-dotenv: loading the API key from a local `.env` file.
- The repo also contains a Node script using pptxgenjs that builds the presentation decks that accompanied the hackathon and Simran's agentic AI workshop.

## Challenges
The hardest part of building the Email Summarizer Agent was getting dependable verdicts from the self-evaluation step when the LLM's output was not always clean JSON, which was solved by a parser that extracts the first `{...}` block and treats any failure as BAD so the summary is retried.

- The Email Summarizer Agent hit a Windows-specific hang where Python's `platform.system()` blocked inside WMI when Streamlit was imported, so the app seemed not to run. The fix was a small launcher that patches `platform.system` before importing Streamlit.
- Email bodies come in different MIME layouts; the fetcher reads the top-level body or falls back to the first `text/plain` part.
- LLM evaluation output is not always clean JSON, so the parser extracts the first `{...}` block and treats failures as BAD.

## Next steps
The Email Summarizer Agent is a single-user local tool that reads the plain-text body (first 2,000 characters) of a small batch of recent messages per run, using a local Google OAuth client file and a Groq API key. Possible directions include support for HTML email bodies, longer emails and larger batches, and a hosted multi-user version.

## Links
- Repository: https://github.com/simran-kalkeri/email_summarizer_agent

## Frequently asked questions
**What does the Email Summarizer Agent do?**
It fetches recent Gmail messages, labels each IMPORTANT or NORMAL, summarizes it with action items, checks the summary with a second LLM call, and in the RAG versions lets you ask questions over the stored summaries.

**Can it send or delete my emails?**
No. It uses Gmail's read-only scope.

**Which LLM does it use?**
Groq's hosted `llama-3.3-70b-versatile`.

**What is the difference between the three versions?**
Basic has no retrieval. The RAG version uses ChromaDB and sentence-transformers directly. The LangChain version implements the same RAG flow with LangChain components.

**How does it check summary quality?**
An LLM call grades each summary GOOD or BAD with a reason; BAD summaries are regenerated up to 2 more times.

**What was it built for?**
Agent AI Hack Ignitrix, a hackathon held at Simran's college. Simran was the organiser and technical lead, and she used the Email Summarizer as the worked example in the workshop on agentic AI that she gave there.

**Is it deployed anywhere?**
It runs locally with Streamlit.
