---
id: kintsugi-search
title: Kintsugi Search Engine and Mini Parser
visibility: public
repository: https://github.com/simran-kalkeri/search-engine
status: complete
---

# Kintsugi Search Engine and Mini Parser

## Summary
The Kintsugi Search Engine is an e-commerce product search and recommendation system built in Python during Simran's 2025 internship at KnitSpace, together with a smaller companion tool called Mini Parser. Mini Parser filters product data with structured queries such as `brand:"Sony"` or `price<5000`. The Kintsugi engine takes the idea of kintsugi (repairing broken pottery with gold) and applies it to search: misspelled, partial or incomplete queries are repaired and used, not thrown away. It combines an inverted index, fuzzy matching, semantic vector search, graph-based ranking and click-based recommendations behind a command-line tool and a Flask web UI.

## Why Simran built it
Simran built the Kintsugi Search Engine during her 2025 internship at KnitSpace, working on the fact that real shoppers type badly and product data is messy. She wanted the project to show how far classic information retrieval, combined with embeddings and simple behavioural signals, can go in repairing imperfect queries into useful ranked results instead of throwing them away.

## The problem
The Kintsugi Search Engine deals with the fact that real shoppers type badly: "samsng galaxy", "noise cancling headphones", "laptp gaming". A strict keyword search returns nothing for these. Product data is also messy, with missing fields and inconsistent values. The project explores how far classic information retrieval (normalisation, indexing, TF-IDF, fuzzy and phonetic matching) plus embeddings and simple behavioural signals can go in turning imperfect queries into useful ranked results.

## How it works
The Kintsugi Search Engine processes a query in these steps:
1. Load and validate the product dataset (a JSON file of products; the test run used 21,000+ products).
2. Normalise and preprocess product text (lowercasing, Unicode normalisation, tokenising, stop words, n-grams) and build an inverted index over the fields.
3. Repair the query: the repair system fixes typos and formatting and records annotations describing what it changed.
4. Retrieve candidates with exact, phrase, fuzzy or combined search. Fuzzy matching combines substring, word-boundary, character-sequence, `SequenceMatcher` similarity, phonetic and abbreviation matching.
5. Score candidates with TF-IDF and cosine similarity plus a proximity bonus, and with semantic similarity from `all-MiniLM-L6-v2` sentence embeddings.
6. Blend scores in a unified scoring system with default weights: text search 0.25, vector search 0.20, PageRank 0.15, Polya urn click boosting 0.15, Granovetter cascade 0.10, Kintsugi repair quality 0.10 (the rest from other factors such as freshness).
7. Return ranked results with repair notes and recommendations.

Mini Parser works more simply: it parses `key:value` (partial match), `key:"value"` (exact match) and numeric comparisons (`>`, `<`, `>=`, `<=`), extracts numbers from strings like "390 g", and filters a cleaned CSV in a Streamlit app.

## Architecture
The Kintsugi Search Engine repository has two folders.
- `mini-parser/`: `preprocessed.py` (JSON to cleaned CSV), `query_processor.py` (command-line structured query processor), `app.py` (Streamlit filtering UI), and an `index.html` page.
- `search_engine/`: `preprocessor.py`, `indexer.py` (inverted index, TF-IDF, phrase and fuzzy search), `fuzzy_matcher.py`, `vector_search.py` (sentence-transformer embeddings with a basic fallback), `pagerank_ranker.py` (a product graph with edges for shared brand 0.8, category 0.6, features 0.4 and similar price 0.3, ranked with NetworkX PageRank), `polya_urn_model.py` (click-based boosting), `granovetter_cascade.py` (threshold-based "viral" adoption model), `recommendation_engine.py` (content-based, simulated collaborative and hybrid recommendations), `unified_scoring_system.py`, `kintsugi_repair_system.py`, `advanced_search_engine.py` (ties it together), `main.py` (CLI), and `web_app.py` (Flask UI on localhost) with HTML templates.

## Key design decisions
- The Kintsugi Search Engine repairs queries instead of rejecting them, and keeps annotations of each repair so the user can see what changed.
- Several cheap fuzzy strategies are layered (phonetic, abbreviation, subsequence, edit similarity) rather than relying on one, because different typos break different methods.
- Lexical and semantic search are combined: TF-IDF catches exact product terms and model numbers, while embeddings catch meaning.
- A product relationship graph (shared brand, category, features, price) feeds PageRank so that well-connected products rank higher when relevance is similar.
- Behavioural signals are modelled with a Polya urn (each click makes an item more likely to be boosted again) and a Granovetter threshold cascade (adoption spreads once enough connected users adopt). In this project both run on simulated clicks and users.
- Scoring weights are fixed defaults that can be overridden per call.

## Results and evaluation
The Kintsugi Search Engine's `TEST_RESULTS.md` records functional tests. All 6 components passed their scripted tests. The full engine loaded and indexed 21,000+ products, with indexing taking about 30 seconds and typical searches returning in under 1 second. Query repair examples: "samsng galaxy s23" to "Samsung galaxy s23", "wireles blutooth speaker" to "wireless bluetooth speaker", "laptp gaming" to "laptop gaming". Click and cascade models were tested on simulated data (for example 5 products with 20 simulated clicks).
The Kintsugi Search Engine was built during Simran's software engineering internship at KnitSpace from June to August 2025.

## Tech stack
- The Kintsugi Search Engine is written in Python.
- pandas and NumPy: data handling.
- scikit-learn, NLTK: text processing and TF-IDF-style scoring.
- sentence-transformers (`all-MiniLM-L6-v2`) and PyTorch: semantic embeddings.
- NetworkX: product graph and PageRank.
- fuzzywuzzy, python-Levenshtein, phonetics, difflib: fuzzy and phonetic matching.
- Flask: web interface for the search engine.
- Streamlit: Mini Parser's filtering UI.

## Challenges
The hardest part of building the Kintsugi Search Engine was balancing aggressive query repair against changing words that were already correct, which was solved by layering several fuzzy matching strategies and recording an annotation for every repair so each change stays visible to the user.

- The Kintsugi Search Engine had to balance aggressive repair against changing words that were already correct.
- Building embeddings and graph relationships for 21,000+ products made indexing take about 30 seconds, so components fall back gracefully when an optional library (such as sentence-transformers or NetworkX) is missing.
- Recommendation and cascade models need user behaviour data, which did not exist, so they were exercised with simulated clicks and users.

## Next steps
The Kintsugi Search Engine README suggests these next steps: a root-level requirements file, a documented dataset download step, standard pytest runs, screenshots, and GitHub Actions. Further directions include relevance evaluation on labelled queries and feeding the click and cascade models with real user behaviour.

## Links
- Repository: https://github.com/simran-kalkeri/search-engine

## Frequently asked questions
**What is the Kintsugi Search Engine?**
A project from Simran's 2025 internship at KnitSpace: a Python e-commerce search and recommendation engine that repairs misspelled or partial queries and ranks products by blending text, semantic, graph and click-based scores.

**Why is it called Kintsugi?**
Kintsugi is the Japanese art of repairing broken pottery with gold. The engine treats broken queries and messy data as something to repair and use, not discard.

**What is the Mini Parser?**
A smaller tool that filters product data with structured queries like `brand:samsung`, `brand:"Samsung"`, `price>1000` or `rating>=4.5`, with a Streamlit UI.

**How does it handle typos?**
A repair step fixes the query and notes the changes, then fuzzy matching (edit similarity, phonetic, abbreviation and subsequence matching) finds close terms in the index.

**How fast is it?**
In the recorded test, indexing 21,000+ products took about 30 seconds and typical searches returned in under a second.

**Are the recommendations based on real users?**
No. The click-boosting and cascade models were tested with simulated clicks and users.

**Is it deployed?**
It runs locally as a CLI and a Flask app.
