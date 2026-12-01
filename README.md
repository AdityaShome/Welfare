# Sarkari Sahayak – welfare scheme finder

Chatbot (English + Hindi) that asks a few questions and returns matching Indian government schemes with the
reason, documents needed and official link. It also explains why you do **not** qualify, and (optionally)
answers free-text questions with cited sources.

## Run

```
npm install            # once (installs the Claude SDK)
copy .env.example .env # then put ONE key in .env: ANTHROPIC_API_KEY or OPENROUTER_API_KEY (.env is git-ignored)
node serve.js          # then open http://localhost:5173
```

Without a key everything still works except free-text Q&A. Open it through `http://localhost:5173`
(not by double-clicking `index.html`) so the browser remembers the microphone permission.

## How it works

| Part | What it does |
|---|---|
| `schemes.js` | 51 schemes as structured rules (age, income, occupation, category, state…) |
| `app.js` | Chat flow, EN/HI parsing, **rules engine** (decides eligibility), voice in/out |
| `ui.js`, `style.css`, `index.html` | Dashboard UI, CSS-3D scenes that change on scroll (no GPU-only features) |
| `data/raw/*.json` | Scheme pages scraped from myScheme (`tools/scrape.js`) |
| `verified.js` | Which schemes were checked against a myScheme page (`tools/build_verified.js`) |
| `rag.js` | Chunks the scraped pages and ranks them with BM25 (no embeddings, no extra service) |
| `ai.js` | Claude (`claude-haiku-5-5`, override with `SAHAYAK_MODEL`) with a `search_schemes` tool; answers only from retrieved text and cites `[S1]` sources |
| `auth.js` | Optional accounts: scrypt-hashed passwords, HttpOnly session cookie, saved profile + history in `data/private/store.json` (git-ignored) |
| `serve.js` | Static server + `/api/ask` (Q&A) + `/api/register|login|logout|profile|history|account` (localhost only, input limits, rate limits, CSRF header + Origin check) |

The Q&A assistant never decides eligibility. The rules engine does, and its verdicts are sent to the model as context
so the two cannot disagree.

## Tests (no API key needed)

```
node tools/ragtest.js   # retrieval quality, tool loop, HTTP API (model stubbed)
node tools/aie2e.js     # browser end-to-end for the Q&A flow (needs Microsoft Edge)
node tools/authtest.js  # account API: validation, CSRF, brute-force lock, isolation, delete
node tools/accounte2e.js# browser: login, saved profile, reload, voice answers with a wrong first guess
node tools/parsetest.js # 105 spoken/typed answers ("Mail" -> male, "O B C", "twenty five", "one lakh"...)
```

Eligibility rules are indicative summaries of public guidelines. Schemes showing "✔ Rules checked on myScheme" were
read from their myScheme page; the rest are from public guidelines I summarised. Always confirm on the official portal
before applying.
