# Fake News / Scam Message Checker — Report: All 4 Updates

**Status: LOCAL ONLY.** Nothing has been pushed to GitHub. Nothing is deployed.
No API key was added or used. Dhruv checks the preview + this report first;
GitHub/deploy only after his OK.

Date: 25 December 2026 · Built as Dhruv asked: "Do all the 4 updates."

## What was built

### Update 1 — Checker website demo (rule-based, no key)
- Paste WhatsApp forward / job email / SMS / link → **Safe / Suspicious /
  Scam** verdict, risk score 0–100, category, red-flag list with plain
  explanations, what the sender probably wants, do / don't lists, and
  official verification steps per category (bank official number/app,
  company Careers page, SEBI, PIB Fact Check, 1930 + cybercrime.gov.in).
- Categories: job, lottery/prize, bank/KYC, parcel/delivery,
  investment/crypto, fake-news forward, phishing/impersonation, general.
- 14 transparent weighted rules (OTP ask, advance fee, threat, too-good
  prize/return, document ask, impersonation, urgency, secrecy, forward
  pressure, no-source, link push, sensational CAPS/!!!, generic greeting,
  APK/remote-access). English + Hinglish + Hindi (Devanagari) patterns.
- Language toggle **English / Hinglish / Hindi** for UI, verdicts, flags,
  do/don't and verification steps.
- 7 one-click samples: job, lottery, bank/KYC, parcel, investment,
  fake-news forward, and one safe message.
- Fake-news handling is neutral: flags unverified/no-source/sensational
  patterns and advises cross-checking; it does not declare political claims
  true/false. A legit OTP SMS with a "never share" warning scores safe.

### Update 2 — AI explanation (Groq, key last, graceful fallback)
- Optional Python **standard-library-only** backend `server.py` (no pip
  installs): serves the site, `GET /api/health`, `POST /api/ai-explain`.
- `GROQ_API_KEY` is read from the **server environment only** — never in the
  frontend or repo. Dhruv enters it last in the host's own settings.
- Groq call sends explicit `User-Agent`/`Accept` headers (known fix for
  Groq edge rejecting Python-urllib's default UA with 403), model from
  `GROQ_MODEL` (default `openai/gpt-oss-20b`, `reasoning_effort: low`).
- UI labels **Rule-based mode** by default; only a successful AI response
  switches the badge to **AI mode**. No key / failure → clear fallback
  message, rule result still applies. Only redacted text is sent.
- **AI mode was NOT tested with a real key** (by design — key comes last,
  entered by Dhruv). The no-key fallback path was tested end-to-end locally.

### Update 3 — Link/domain checks + screenshot OCR
- Links parsed as text only, **never visited**: shorteners (bit.ly etc.),
  raw IP hosts, punycode, suspicious TLDs (.xyz/.top/.click…), http-not-https,
  `@` trick, many subdomains, brand impersonation (brand name on a
  non-official domain, e.g. `sbi-kyc-update.xyz`; official domains like
  `sbi.co.in`, `amazon.in`, `uidai.gov.in` pass clean), look-alike spellings
  (amaz0n, paytrn…), direct `.apk/.exe` downloads. Per-link findings shown.
- Screenshot OCR in the browser via Tesseract.js CDN (`eng+hin`), with
  progress %, error state and manual-paste fallback. Image never leaves the
  device. **OCR was not end-to-end tested locally** (needs browser + CDN
  download); code path, loading and failure states are in place. Dhruv can
  test it from the preview HTML with internet on.

### Update 4 — History, report PDF, company-ready polish
- History in `localStorage` (device only, max 50): date, verdict, score,
  category, redacted snippet; delete one / clear all.
- Secret detection + redaction (OTP, password/PIN/CVV, card, Aadhaar,
  account, phone) with an on-screen warning; secrets are hidden before
  history, report and AI.
- Report: print-friendly view → **Save report as PDF** (browser print),
  plus `.txt` report download.
- Mobile-first responsive UI, XSS-safe rendering (user text via
  `textContent` only — tested), README with architecture, run instructions,
  free/no-card deployment options (GitHub Pages static vs backend host for
  AI mode), privacy/safety limits, 90-second demo flow, `.gitignore`.

## What was used / how
- Plain HTML/CSS/JS frontend; core logic in `checker.js` (pure, no deps,
  runs in browser and Node). Frontend works standalone (`file://`, GitHub
  Pages) without backend.
- Python 3 stdlib only for the optional backend.
- Tesseract.js via CDN for OCR (loaded on demand, only when uploading).

## Tests (all run locally)
- **31/31 automated Node tests passed** (`node tests/checker.test.js`):
  every scam category sample, safe sample (score 0), Hinglish KYC scam,
  Hindi Devanagari scam, legit OTP SMS safe + redacted, 3-language labels,
  link checks (shortener/IP/punycode/TLD/http/@-trick/subdomains/brand
  impersonation vs official domains/lookalike/APK), redaction of
  card/Aadhaar/password/phone/account, empty/null input, 20k truncation,
  markup-injection/XSS guard, report contents, score bounds.
- JS syntax check (`node --check`) passed for `checker.js` and `app.js`;
  `python3 -m py_compile server.py` passed.
- Local server check: `GET /` → 200, `GET /checker.js` → 200,
  `GET /api/health` → `{"ok": true, "aiConfigured": false}`,
  `POST /api/ai-explain` without key → 503 rule-based fallback JSON,
  bad JSON → 400, dotfile request → 404.
- Secret scan: clean — no key-like values anywhere; only the environment
  variable **name** `GROQ_API_KEY` appears.
- Sample scores (Hinglish): job 60 Scam, lottery 77 Scam, bank/KYC 100 Scam,
  parcel 77 Scam, investment 100 Scam, fake-news 36 Suspicious, safe 0 Safe.
- One real bug was found by tests and fixed: Hindi "OTP बताओ" pattern missed
  uppercase OTP (missing case-insensitive flag).

## Deliverables for Dhruv's check
- `preview.html` — standalone single file (Bank/KYC sample preloaded and
  checked), open it on the phone; all samples/languages/history/report work.
  AI button will show the fallback message (no backend) — that is expected.
  Screenshot OCR needs internet (CDN).
- `preview.png` — labelled preview rendered from the app's actual colours/
  text + real checker output (no headless browser was available, so this is
  **not** a live screenshot; the image says so).
- This report + `fake-news-scam-checker.zip` (full project, no secrets,
  no node_modules).

## Limits (honest)
- Verdict is guidance, not a guarantee; new scam styles can be missed and
  innocent messages can be flagged. Always verify officially.
- AI mode needs the backend deployed + key entered by Dhruv in host
  settings; untested with a real key until then.
- OCR depends on CDN + screenshot clarity; untested end-to-end locally.
- History is per-browser/per-device; no accounts or cloud sync.

## Next step
Dhruv checks `preview.html` + this report and tells changes, or gives OK.
Only after his OK: create GitHub repo + push, then deploy (GitHub Pages
static first, or backend host if he wants AI mode; key last, entered by him
in host settings). Free/no-card options are in the README.
