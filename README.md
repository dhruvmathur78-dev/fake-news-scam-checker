# Fake News / Scam Message Checker

Paste any WhatsApp forward, job email, SMS or link and get a simple
**Safe / Suspicious / Scam** verdict with a risk score, red flags, what the
sender probably wants, what to do / not do, and official verification steps —
in **English, Hinglish or Hindi**.

Built by **Dhruv Mathur** as a company-ready portfolio project.
Free / no-card. No API key needed for the core checker.

> Safety: this app never asks for OTP, password, PIN or bank details.
> The verdict is guidance, not a guarantee — always confirm on the official
> website/app or official number. If money/details are already shared, call
> **1930** (National Cyber Crime Helpline, India) and report at
> **cybercrime.gov.in**.

## Features (Updates 1–5)

**Update 1 — Rule-based checker (no key)**
- Transparent scoring rules: OTP/PIN asks, advance fees, threats
  (account block/legal), too-good prizes/guaranteed returns, document asks,
  impersonation, urgency, secrecy, forward pressure, no-source claims,
  sensational style, generic greetings, APK/remote-access asks.
- Categories: job scam, lottery/prize, bank/KYC, parcel/delivery,
  investment/crypto, fake-news forward, phishing/impersonation, general.
- Fake-news handling is neutral: it flags unverified/no-source/sensational
  patterns and advises cross-checking (PIB Fact Check for government claims).
  It does not declare political claims true or false.
- One-click samples for every type, including a safe message.
- Legit OTP SMS with a "never share" warning is recognised as safe-looking.

**Update 2 — Optional AI explanation (Groq, key last)**
- Small Python **standard-library-only** backend (`server.py`, no pip deps)
  serves the site and exposes `POST /api/ai-explain`.
- `GROQ_API_KEY` is read from the server environment only — never in the
  frontend, never in this repo. The owner enters it last, in the host's own
  settings (e.g. Railway Variables).
- Without a key, or if the AI call fails, the UI clearly stays in
  **Rule-based mode** and the rule result still applies. With a key it labels
  **AI mode**. Only redacted text (secrets hidden) is sent to the backend.

**Update 3 — Link/domain checks + screenshot OCR**
- Links are parsed as text only and **never visited**: shorteners, raw IP
  hosts, punycode, suspicious TLDs, http-not-https, `@` trick, many
  subdomains, brand impersonation (e.g. `sbi-kyc-update.xyz`), look-alike
  spellings, direct `.apk/.exe` downloads. Per-link findings are shown.
- Screenshot upload with in-browser OCR (Tesseract.js CDN, English + Hindi).
  The image never leaves the device. If OCR/CDN fails, manual paste fallback
  is shown. (OCR needs internet for the CDN library/language data.)

**Update 4 — History, report, polish**
- History in `localStorage` (this device only): date, verdict, score,
  category, redacted snippet; delete one / clear all.
- Secrets (OTP, password, card, Aadhaar, account, phone) are detected,
  warned about, and redacted before history, report and AI.
- Report: print-friendly view → **Save as PDF**, plus `.txt` download.
- Mobile-first responsive UI, language toggle, XSS-safe rendering
  (user text via `textContent` only).

**Update 5 — News Sach/Jhuth Checker (source-checked %)**
- Mode tabs: **Scam Message Check** | **News Sach/Jhuth Check**.
- Paste news text/link or upload an Instagram/Facebook screenshot (OCR text,
  editable before checking). Result: **Sach hone ke chances X%** and
  **Jhuth hone ke chances Y%**, reasons for both sides, and the source list
  (publisher + date + link). Percentage = evidence confidence from sources,
  not a guarantee of absolute truth.
- Scoring core (`news-checker.js`, transparent + tested): published
  fact-check verdicts weigh most, then official confirm/deny, then how many
  independent trusted outlets report the same facts; only-social-media,
  date/place mismatch and sensational/no-source/forward patterns count
  against. Thin evidence => **"Abhi verify nahi hua"** with NO invented %.
- Backend `POST /api/news-check` (keys in server environment only):
  `GOOGLE_FACTCHECK_API_KEY` (Google Fact Check Tools API — published
  fact-checks), `TAVILY_API_KEY` (web/news search, free 1,000 credits/month),
  `GROQ_API_KEY` (claim extraction + cited explanation). All free/no-card;
  the owner enters them last in the host's settings. Without keys the news
  mode shows pattern signals labelled NOT source-verified, plus clearly
  labelled **demo samples** showing how a source-checked result looks.
- Screenshot limit: only the OCR text/claim is checked; reverse image
  search (where a photo first came from) is not done. The server never
  fetches user-pasted URLs (SSRF-safe); search APIs do the searching.

## Architecture

```
index.html   page structure
styles.css   mobile-first styling + print report styles
checker.js   pure core logic (rules, categories, link checks, redaction,
             i18n, samples, report text) — runs in browser AND Node tests
news-checker.js  Update 5 evidence-scoring core (Sach/Jhuth %) — browser + Node
app.js       UI wiring (mode tabs), OCR, history, report, optional AI/news calls
server.py    optional stdlib backend: static files + /api/ai-explain +
             /api/news-check + /api/health
tests/       Node test suites: checker.test.js (34) + news-checker.test.js (11)
```

The frontend works fully standalone (`file://` or GitHub Pages) without the
backend: scam mode fully, news mode with pattern signals + labelled demo
samples. The backend (with keys) is needed for AI mode and real
source-checked news percentages.

## Run locally

Static only (rule-based mode):

```bash
# just open index.html in a browser, or:
python3 -m http.server 8000
```

With optional backend + AI mode:

```bash
python3 server.py                       # http://127.0.0.1:8000, rule-based
GROQ_API_KEY=your_key python3 server.py # AI mode enabled (key stays server-side)
# optional: GROQ_MODEL=openai/gpt-oss-20b (default), PORT=8000
```

Tests:

```bash
node tests/checker.test.js
node tests/news-checker.test.js
```

## Deployment options (free / no-card)

1. **GitHub Pages (static, simplest):** publish `index.html`, `styles.css`,
   `checker.js`, `news-checker.js`, `app.js`. Scam mode + link checks + OCR +
   history + report all work; news mode shows pattern signals + demo samples
   and "not verified yet" (no keys can be hidden on static hosting).
2. **Railway / similar (backend, AI + real news checking):** run
   `python3 server.py`, set `GROQ_API_KEY`, `GOOGLE_FACTCHECK_API_KEY` and
   `TAVILY_API_KEY` in the host's Variables/settings (entered by the owner,
   last step), optionally `GROQ_MODEL`. Check the host's current free/trial
   and card terms before signup.

Never put keys in code, chat, or the repository — environment variable
names only: `GROQ_API_KEY`, `GOOGLE_FACTCHECK_API_KEY`, `TAVILY_API_KEY`.

## Privacy & limits

- Message text is checked on the device. History stays in the browser.
- Screenshot OCR runs in the browser; the image is not uploaded.
- AI/news mode sends only redacted text to your own backend, which calls
  Groq / Google Fact Check / Tavily with server-side keys.
- News % is evidence confidence from sources found, not absolute truth.
  No source found = "not verified yet", never an invented percentage.
- Rules can miss new scam styles and can flag innocent messages. Treat the
  verdict as guidance and verify officially before acting.
- OCR quality depends on screenshot clarity and CDN availability.

## 90-second demo flow

1. Tap **Bank / KYC** sample → Likely Scam, score, red flags, fake-domain
   link findings, do/don't, official verification steps.
2. Switch language to **Hinglish / हिन्दी** → same result, localized.
3. Tap **Safe message** sample → Looks Safe, no flags.
4. Tap **Fake news forward** → Suspicious, neutral cross-check advice.
5. Show history + **Save report as PDF**. Mention AI mode needs backend +
   key entered last in host settings; rule mode needs nothing.
