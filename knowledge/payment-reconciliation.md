---
id: payment-reconciliation
title: Payment Reconciliation Engine
visibility: public
repository: https://github.com/simran-kalkeri/payment-reconciliation-engine
status: complete
---

# Payment Reconciliation Engine

## Summary
The Payment Reconciliation Engine is a Python and PostgreSQL project that compares expected collections (a ledger) against synthetic bank and UPI settlement files and decides which settlement pays which ledger entry. It runs exact matching first, then a constrained fuzzy match on references using RapidFuzz, and sends anything uncertain to a human review workbench instead of guessing. On the fixed-seed held-out benchmark in the repository it linked 12,248 of 12,260 true pairs with zero false links. It also produces daily reports, keeps an audit history of review decisions, and can replay the same input files without creating duplicate records. All data is synthetic.

## Why Simran built it
Simran built the Payment Reconciliation Engine to work on a common finance-operations problem: matching what a business expects to collect against what bank and UPI providers report as settled, when the two sides rarely line up cleanly. She wanted the project to show correctness-first engineering, with exact money handling, crash-safe processing and safe replays, together with an honest evaluation in which a false link counts as worse than a missed one and uncertain cases go to a human reviewer.

## The problem
The Payment Reconciliation Engine addresses a common finance-operations problem: a business knows what money it expects to collect, and a bank or UPI provider later reports what actually settled, but the two sides rarely line up cleanly. Settlements arrive late, the same settlement can be delivered twice, the provider deducts fees so the net amount differs from the gross amount owed, dates come in different formats, and payment references can be mistyped or padded with whitespace. A naive matcher either misses real payments or, worse, links a settlement to the wrong ledger entry. A wrong link is costly because it hides both a missing payment and an unexpected one. The project treats a false link as worse than a missed link, so the design goal is high recall with zero false links, plus a clear path for humans to handle the uncertain cases. It also has to be safe to re-run: if a file is delivered again, the system must recognise it as a redelivery rather than as new money.

## How it works
The Payment Reconciliation Engine processes data in these stages:

1. Generate. A generator creates a ledger CSV and a settlement CSV (at least 10,000 valid rows and at most 15,000 data rows combined in a dashboard run) plus a separate answer key. Each dataset is seeded with missing, duplicate, late, amount-mismatch and reference-mismatch cases, and settlement rows include deducted fees, mixed date formats and reference whitespace.
2. Ingest. Each file's SHA-256 hash is verified, the original bytes are kept in content-addressed storage, and rows are staged in PostgreSQL keyed by file ID and CSV record number.
3. Normalize and validate. Workers claim staged rows, parse money with Python `Decimal` and store it as integer paise (100 paise per rupee), normalize dates and references (references are trimmed, uppercased and stripped of whitespace), and quarantine invalid rows with a code and a readable reason. Invalid amounts, bad dates, missing fees, refunds, reversals and unsupported currencies are quarantined rather than silently dropped.
4. Match. Settlements are only eligible if they arrived before the run cutoff. Candidates are blocked by merchant, account, currency and a forward date window from the collection date (4 calendar days in the frozen configuration). The matcher runs three passes in order: exact, diagnostic, then fuzzy (details in "Key design decisions").
5. Classify and publish. Each ledger entry becomes matched, or is flagged as missing, duplicate, amount mismatch, late, reference mismatch, ambiguous, or data quality; unowned settlements become "unexpected". Results are published atomically with matched and unmatched totals and financial exposure by category.
6. Review. Exceptions appear in a workbench with the source rows as evidence. A reviewer resolves or reopens an item with their name and a reason, and every change goes into an audit history.
7. Evaluate. Only after publication, an offline evaluator compares the exported results with the answer key and reports precision and recall per error type, false matches per pass, and an explanation for each missed link.
8. Replay. Re-delivering the same files is recognised by file fingerprints and stable transaction IDs; the result hash is checked and the existing report and review history are reused.

## Architecture
The Payment Reconciliation Engine is a single Python package (`src/reconciliation/`) backed by PostgreSQL 17, with separate modules for ingestion, normalization, matching, exception publication, reporting, the review workbench, data generation and evaluation.

- Ingestion (`ingestion.py`, `storage.py`) writes raw bytes first, then stages rows in bounded commits. Rows become visible to workers only when extraction completes.
- Normalization workers (`normalization.py`) claim bounded batches using PostgreSQL `FOR UPDATE SKIP LOCKED`. The claim is held inside the same transaction that writes canonical records and marks staging complete, so a worker crash rolls both back. Transient failures are retried four times with exponential backoff.
- Reconciliation (`reconcile.py`) takes a per-scope, per-business-date advisory lock. A run's context is identified by its input manifests, rules, matcher version, scope, date and cutoff.
- Results and exceptions are stored with database constraints that enforce one ledger and one settlement per assignment. Current anomaly state is kept separate from human review state, and database triggers reject updates, deletes and truncation of the audit history.
- The operator interface is a Typer CLI (`reconcile ...`) and a local dashboard served by Python's built-in HTTP server on port 8765, built with plain HTML, CSS and JavaScript. The dashboard has a Pipeline view, Daily reports (CSV, JSON or Markdown download, with a report version picker), and an Exceptions workbench.
- Evaluation is isolated: the evaluator reads exported JSON and a private answer key with no database connection. In isolated mode the matcher runs in a restricted Docker Compose container that contains only allowlisted matcher modules (no generator or evaluator code), mounts only rules and exports, and uses a PostgreSQL role that cannot read raw staged payloads or evaluation tables.

## Key design decisions
The Payment Reconciliation Engine made these main design choices, documented in `docs/decisions/`:

- PostgreSQL as the staging queue instead of a separate message broker. A worker can commit canonical writes and mark its staging row complete in one transaction, so there is no lease or fencing token to manage. Claims use transaction-scoped row locks with `SKIP LOCKED` and are released automatically if a worker disconnects. The trade-off is that the database carries both queue and storage load, which was judged acceptable for the initial workload.
- Exact evidence first, fuzzy last. The exact pass needs the same reference and the same gross amount. If one provider delivered several identical settlements and one ledger claims them, the uniquely earliest settlement (by settlement day and arrival time) is the original and the rest become duplicate evidence; tied originals go to review. The diagnostic pass then links a unique same-reference candidate whose gross differs and flags it as an amount mismatch.
- Constrained, reciprocal fuzzy matching. Fuzzy candidates must have exactly equal gross amount (settlement gross is reconstructed as net plus declared fee) and fall within the date window. References are scored with an integer Damerau-Levenshtein similarity from RapidFuzz: (longer length minus edit distance) times 100, divided by the longer length. A fuzzy link is accepted only if the top score meets the floor (80) and leads the ledger's runner-up by at least the margin (6), and the settlement's own best ledger is the same entry and also leads its runner-up by the margin. Both sides must prefer each other.
- Abstain rather than guess. Ties and uncertain links are not forced. There is deliberately no global assignment optimization; ambiguous ledger rows and their contested settlements become review evidence.
- Tune on one seed, score on another. Development seed 4242 compared score/margin pairs 80/6, 88/8 and 94/10. None produced a false link; they missed 12, 22 and 167 development links respectively. The demo froze 80/6 (`config/frozen.json`: minimum score 80, minimum margin 6, date window 4, grace hours 0) before scoring held-out seed 90125.
- Exact money. Amounts are parsed with `Decimal`, limited to two fractional digits, and stored as integers in paise to avoid floating-point errors.
- Business time in Asia/Kolkata. Business days use IST, timestamps require a UTC offset and are stored as `timestamptz`, and a deadline date is inclusive until the start of the next local day.

## Results and evaluation
The Payment Reconciliation Engine was measured on a fixed-seed synthetic benchmark committed in `artifacts/evidence/`. Numbers below come from `artifacts/evidence/metrics.json` and `docs/write-up.md`.

How the benchmark was built: the generator produced a held-out evaluation dataset with seed 90125 covering three business dates (2025-05-12 to 2025-05-14), configured for 12,400 ledger entries and 140 isolated cases per error category. The inputs are four CSVs: a ledger (12,396 rows, ISO dates), a small ledger with named-month dates (20 rows), settlements (12,408 rows, ISO dates) and a small settlement file with day/month/year dates (20 rows), 24,844 input rows in total. The extra files exist to exercise separate date-format declarations. The answer key was stored outside the matcher's input and runtime paths, and the matching configuration was frozen on development seed 4242 before seed 90125 was scored.

Results on the held-out seed:
- 12,248 predicted links out of 12,260 true links; 12 missed links.
- Zero false links in each of the exact, diagnostic and fuzzy passes.
- Eight invalid input rows were excluded from business scoring (on the May 12 report these were two each of invalid amount, invalid date, invalid field and unsupported currency).

| Exception category | TP | FP | FN | Support | Precision | Recall |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Missing settlement | 140 | 0 | 12 | 152 | 100% | 92.11% |
| Duplicate settlement | 140 | 0 | 0 | 140 | 100% | 100% |
| Amount mismatch | 153 | 0 | 0 | 153 | 100% | 100% |
| Late settlement | 164 | 0 | 0 | 164 | 100% | 100% |
| Reference mismatch | 151 | 0 | 12 | 163 | 100% | 92.64% |

Missed-case analysis (`artifacts/evidence/mistake-analysis.json`): all 12 misses had the reason "below score or reciprocal margin". The dataset contained 24 deliberately ambiguous ledger entries in 12 pairs. In each pair, one ledger had a true settlement with a mistyped reference and the other had none, and the one settlement scored equally (for example 93 and 93) against both ledgers. Because neither ledger led by the margin, the matcher abstained rather than guessing and held all 24 entries for human review. These 12 deliberately ambiguous groups account for the 12 false negatives in each of the missing and reference-mismatch categories.

Replay and recovery evidence (`artifacts/evidence/rerun.json`): all four evaluation files were redelivered and 24,844 staged rows reprocessed. Before and after counts were identical (for example 49,672 canonical records, 52,843 matches, 3,328 exceptions, 3,390 history entries) and the business result hash was unchanged. A reviewer resolution recorded on an early snapshot survived when a later settlement cleared the anomaly. A separate PostgreSQL dump and restore verified raw file hashes, business snapshots and review counts.

Tests: the committed JUnit report (`artifacts/evidence/test-results.xml`) shows 32 passing tests with zero failures, 18 of which used real PostgreSQL, run on Python 3.14.4 and PostgreSQL 17.12 on Windows. A GitHub Actions workflow also runs the PostgreSQL suite and the full demo with the matcher in its restricted Compose container.

All results are on synthetic data generated to the documented input contract.

## Tech stack
The Payment Reconciliation Engine uses:
- Python 3.14 for the engine, with `Decimal` for exact money parsing.
- PostgreSQL 17 for staging, canonical records, results, exceptions and audit history.
- SQLAlchemy and Psycopg for database access and transactions; Alembic for schema migrations.
- RapidFuzz (Damerau-Levenshtein distance) for reference similarity.
- Typer for the `reconcile` command-line interface.
- HTML, CSS, vanilla JavaScript and Python's built-in HTTP server for the local dashboard (no Node.js).
- Docker Compose for the local PostgreSQL service and the restricted matcher container.
- pytest and GitHub Actions for verification.

## Challenges
The hardest part of building the Payment Reconciliation Engine was telling a redelivered file apart from a genuine duplicate settlement, which was solved by combining raw-file content hashes with source-scoped row identities, so an identical redelivered row maps to the same canonical record while distinct settlement IDs are kept. The Payment Reconciliation Engine had several problems that the repository shows were worked through:

- Telling redelivery apart from a real duplicate. A bank can send the same file twice, and a provider can also genuinely settle the same payment twice. The engine uses raw-file content hashes and source-scoped row identities: an identical redelivered row maps to the same canonical record, while distinct settlement IDs survive even if their reference and amount agree. A source that reuses an ID with changed values gets an `identity_conflict` quarantine record.
- Crash safety for workers. Holding the claim through canonical insertion and staging completion in one PostgreSQL transaction means a crash rolls both back, and an acknowledgement lost after commit leaves a completed row that the next worker skips. These cases were tested against real PostgreSQL.
- Keeping the evaluation honest. To avoid tuning on the answer, the answer key is generated separately, the matcher has no access to it, and thresholds were frozen on a different seed before the held-out run.
- Preserving human decisions across re-runs. Automatic updates to an exception's anomaly state do not overwrite its review state, and reviews use a version number so a stale edit is rejected with a request to reload.

## Next steps
Next steps for the Payment Reconciliation Engine, as named in the write-up, include evaluating an independent provider-supplied payment identifier or timestamp as extra matching evidence while keeping reciprocal confidence, so that deliberately ambiguous pairs can be linked automatically. For a production deployment, the runbook lists adding managed backups, role provisioning, monitoring delivery and an object-lock policy.

## Links
- Repository: https://github.com/simran-kalkeri/payment-reconciliation-engine
- Benchmark write-up: `docs/write-up.md` in the repository
- Architecture and design decisions: `docs/architecture.md` and `docs/decisions/`
- Business rules and input contract: `docs/business-rules.md`
- Runbook, backup and restore: `docs/runbook.md`
- One-page project write-up (PDF): `docs/project-write-up.pdf`
- Verification evidence index: `artifacts/evidence/README.md`

## Frequently asked questions
**What does the Payment Reconciliation Engine do?**
It compares a ledger of expected collections with synthetic bank and UPI settlement files, links each settlement to the ledger entry it pays, flags exceptions such as missing, duplicate, late or mismatched payments, and sends uncertain cases to a human review workbench.

**How accurate is it?**
On the fixed-seed held-out benchmark (seed 90125, three business dates), it linked 12,248 of 12,260 true pairs with zero false links. Precision was 100% in every exception category; recall ranged from 92.11% (missing settlement) to 100%.

**How was the benchmark built?**
A generator created a seeded synthetic ledger and settlement dataset with deliberately injected errors (missing, duplicate, late, amount mismatch, reference mismatch, invalid rows, mixed date formats, fees) and a separate answer key. Thresholds were chosen on development seed 4242 and frozen before scoring the separate seed 90125. The evaluator only reads the published results and the answer key after matching.

**How does fuzzy matching avoid false links?**
Fuzzy matching only runs after exact and diagnostic passes, and only among settlements with exactly the same gross amount, the same merchant, account and currency, and a date within a 4-day forward window. The reference similarity must be at least 80, and the match must lead the runner-up by at least 6 points from both the ledger's side and the settlement's side. If either side has a close competitor, the link is not made.

**What happens to ambiguous matches?**
They are not forced. The ledger entry is marked as an ambiguous match and the contested settlements are kept as review evidence in the exception workbench, where a person can inspect the source rows and resolve the case with a name and reason.

**What happened to the 12 links that were not made?**
The benchmark contained 12 deliberately ambiguous pairs of ledger entries. In each pair one settlement scored exactly the same against both ledgers, so the reciprocal margin rule made the matcher abstain rather than guess, and it sent all 24 entries to human review.

**How is replay idempotent?**
Files are identified by content hash and rows by source plus row ID, so an identical redelivery maps to the same canonical records. A replay recomputes the business result hash and compares it with the stored one before reusing the existing report, and review history is preserved. In the evidence run, redelivering all four files and reprocessing 24,844 rows left every count and the result hash unchanged.

**What happens if a worker crashes mid-batch?**
The worker's claim, canonical writes and staging completion happen in one PostgreSQL transaction, so a crash rolls them all back and another worker picks the rows up. If the commit succeeded but the acknowledgement was lost, the rows are already marked complete and are skipped.

**What happens to bad input rows?**
Rows with invalid amounts, dates, fields or unsupported currencies are quarantined with a code and reason, kept as evidence, and shown as data-quality exceptions. A file with an invalid header, malformed quoting or invalid UTF-8 is rejected entirely.

**How are amounts handled?**
Amounts are parsed with Python `Decimal`, limited to two decimal places, and stored as integer paise. Settlement gross is reconstructed as net plus declared fee before comparing with the ledger's gross.

**What does a daily report contain?**
Input file hashes, source completeness attestation, run and configuration IDs, matched and unmatched counts and amounts, exact, fuzzy and diagnostic match counts, exception counts by category, separate exposure measures (outstanding, duplicate, late-settled, unexplained discrepancy, unresolved review) in INR paise, and conservation checks. Reports download as CSV, JSON or Markdown.

**Why PostgreSQL instead of a message queue?**
So a worker can write canonical records and mark the staged row complete in one transaction, using `FOR UPDATE SKIP LOCKED` claims that the database releases automatically on disconnect. That removed the need to coordinate a separate broker.

**How is the evaluation kept separate from matching?**
The answer key is generated separately and never given to the matcher. In isolated mode the matcher runs in a container without generator or evaluator code and with a database role that cannot read evaluation tables or raw payloads; an integration test checks this.

**Is it tested?**
Yes. The committed test report shows 32 passing tests, 18 of them against real PostgreSQL, and a GitHub Actions workflow runs the PostgreSQL suite and the full isolated demo.
