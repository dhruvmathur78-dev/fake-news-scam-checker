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

## Features (Updates 1–4)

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

## Architecture

```
index.html   page structure
styles.css   mobile-first styling + print report styles
checker.js   pure core logic (rules, categories, link checks, redaction,
             i18n, samples, report text) — runs in browser AND Node tests
app.js       UI wiring, OCR, history, report, optional AI call
server.py    optional stdlib backend: static files + /api/ai-explain + /api/health
tests/       Node test suite for checker.js (31 tests)
```

The frontend works fully standalone (`file://` or GitHub Pages) without the
backend. The backend is only needed for AI mode.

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
```

## Deployment options (free / no-card)

1. **GitHub Pages (static, simplest):** publish `index.html`, `styles.css`,
   `checker.js`, `app.js`. Rule-based mode + link checks + OCR + history +
   report all work. AI button shows the graceful fallback message.
2. **Railway / similar (backend, AI mode):** run `python3 server.py`, set
   `GROQ_API_KEY` in the host's Variables/settings (entered by the owner,
   last step), optionally `GROQ_MODEL`. Check the host's current free/trial
   and card terms before signup.

Never put the key in code, chat, or the repository — environment variable
name only: `GROQ_API_KEY`.

## Privacy & limits

- Message text is checked on the device. History stays in the browser.
- Screenshot OCR runs in the browser; the image is not uploaded.
- AI mode sends only redacted text to your own backend, which calls Groq.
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
