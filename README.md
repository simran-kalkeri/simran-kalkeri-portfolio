# Simran Kalkeri — portfolio

A working portfolio with an illustrated crimson hero, a matching female character beside About, public GitHub projects, category filters, accessible project details, compact skills, and a source-backed project guide. The large reference chat preview is omitted; the small launcher opens the guide on demand.

The header and hero use the user's deeper reference red (#780819) with an authored subtle curtain texture. The background asset is public/assets/red-curtain-v3.png and its exact prompt is in assets/red-curtain-v3.prompt.txt and embedded in the image. Cream text contrast was checked against the lightest pixel of the complete texture.

The fixed header fades away on downward reading and returns when scrolling upward, without a dividing rule. It is transparent over the curtain at the top; elsewhere its backdrop/text pair follows the underlying section: red/cream over red, cream/red over cream. Palette changes fade out for260ms, switch both colors together, then return over650ms; downward exit is400ms. A12px direction threshold prevents jitter. One passive, requestAnimationFrame-batched handler owns direction and palette. Keyboard focus exposes navigation; reduced motion makes state changes immediate. The 'Ask about me' button at bottom-right opens the chatbot panel.

Page-wide motion uses finite CSS entries for the first viewport (950ms fades,1200ms hero entries). The shared lib/use-page-reveal.ts hook gives page blocks1400ms gradual fades with24px settling and3px blur. Fully offscreen actors rearm and reveal again from either viewport edge; partially visible content remains present. Dynamic UI, skill panels and chat replies use shorter320–500ms entries once per mount. Focus exposes page content immediately; removed nodes/unmount cancel animations. Reduced motion skips or cancels reveals. Source content remains visible without the enhancement APIs.

## Local preview

Requires Node.js 22.13 or later:

    npm run dev -- --hostname 127.0.0.1 --port 5173

The Sites starter handles Vinext and Cloudflare development. Dependencies are locked in package-lock.json. The local URL is http://127.0.0.1:5173.

## Content

Edit lib/portfolio-data.ts to update the profile, project summaries, source links, skill groups and approved knowledge chunks. Only the six listed public repositories are included. This is a reviewed snapshot, not automatic GitHub synchronization. Read a repository's README again when changing its summary.

Project covers are semantic diagrams of documented systems, not product screenshots or photographs. The two female character illustrations are generated concept placeholders, not Simran's likeness. Their exact prompts are saved in assets/hero-girl-v2.prompt.txt and assets/about-girl-v2.prompt.txt and embedded in the PNGs. The previous portrait concept is retained as an unused reference asset.

## Groq and retrieval

The server route is app/api/chat/route.ts. It retrieves curated sections with a BM25-style lexical ranker in lib/retrieval.ts, then sends selected evidence to Groq when a server key and quota database are available. No separate embedding service is required for this first version.

Without a key, the same interface returns relevant excerpts and source links labeled as project notes. It does not pretend to be a live LLM response.

For local AI responses, put GROQ_API_KEY in the gitignored .dev.vars file using groq.env.example as a template. Restart the preview after adding it. For the deployed Site, set GROQ_API_KEY in its runtime environment and redeploy. Never put a key in React, a public file, the knowledge source or Git. GROQ_MODEL defaults to openai/gpt-oss-20b and can be changed server-side to another compatible Groq structured-output model.

Source knowledge contains public project material only. Education, employment, a resume, availability and personal soft-skill examples remain unprovided. The guide acknowledges these gaps.

## Abuse controls

- Server-owned request shape; 1,000-character messages, at most four prior visitor questions and an 8 KiB body cap.
- Same-origin browser requests, plaintext rendering and source identifiers verified against retrieved passages.
- Owner-maintained, read-only corpus; no uploads, code execution, arbitrary URL fetching, personal-account tools or learning from visitor messages.
- Durable D1 counters: 12 requests per visitor per minute, 120 total per minute, four live AI reservations per 15-second window, 100 live requests per UTC day, and a conservative 150,000-unit daily input/output reservation budget.
- Twelve-second upstream timeout, 800 maximum completion tokens and no automatic upstream retries. Limited or failed live calls fall back to project notes.
- No chat transcript storage. Short-lived hashed source identifiers are retained only in bounded, expiring rate counters.

The reservation budget is a conservative usage control, not a currency-denominated billing guarantee. Provider settings and hosting costs are separate. Prompt instructions reduce misuse but cannot guarantee that a public chatbot is impossible to jailbreak. The model receives neither credentials nor privileged capabilities.

The D1 schema and generated migration are in db/ and drizzle/. Sites applies hosted migrations at deployment. Build first to generate the Wrangler configuration, then apply the migration once per local database:

    node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_woozy_nuke.sql

## Verification

    node node_modules/typescript/bin/tsc --noEmit
    node --experimental-strip-types --test tests/retrieval.test.mjs
    npm run build

Tests cover retrieval relevance, follow-up context, unrelated questions, accurate source attribution, missing personal information, privileged-field injection and input bounds. Browser checks cover filters, project dialogs, keyboard exit, source-search answers, skills expansion and responsive widths. Live Groq generation cannot be verified until a key is configured.

## Assets

Self-hosted Instrument Serif and DM Sans from Google Fonts:

- https://github.com/google/fonts/tree/main/ofl/instrumentserif
- https://github.com/google/fonts/tree/main/ofl/dmsans

Keep the parent project's AGENTS.md, PRODUCT.md, DESIGN.md and .impeccable/ design records with the project. Runtime secrets and generated build output stay out of source control.
