# Update 5 Report — News Sach/Jhuth Checker (LOCAL ONLY)

**Status: local only. Nothing pushed to GitHub, nothing deployed, no API
keys added or used.** Live site still shows Updates 1–4 + the OTP bug fix.
Dhruv checks preview + this report first; push/deploy only after his OK.

## What Dhruv asked (2026-12-26)
Not only fraud-or-not: paste news or an Instagram/Facebook screenshot, and
the website should check its sources and say what % the news may be true
and why, and what % false and why.

## What was built
- **Mode tabs:** "Scam Message Check" (existing, unchanged behaviour) |
  "News Sach/Jhuth Check" (new).
- **News mode input:** paste news text/link, or upload screenshot (existing
  in-browser OCR, English+Hindi; extracted text stays editable). Two
  clearly-labelled demo samples (viral forward, official news).
- **Result:** Sach hone ke chances X%, Jhuth hone ke chances Y%, evidence
  confidence, reasons for both sides, claim checked, source list with
  publisher + date + link. EN/Hinglish/Hindi labels.
- **"Abhi verify nahi hua" state:** when sources are not checked (keys
  pending) or evidence is thin, NO percentage is shown — only pattern
  signals (sensational / no-source / forward-pressure) labelled
  "pattern only, not source-verified".
- **Demo mode:** samples carry mocked findings under a clear banner:
  "Demo sources — asli source checking API keys lagne ke baad hogi."
  Viral demo scores Sach 5% / Jhuth 95%; official-news demo Sach 94% /
  Jhuth 6% (demo evidence is deliberately strong so Dhruv can see the
  full result layout).

## How scoring works (`news-checker.js`, transparent)
Evidence points, then a smoothed/capped percentage (never 0/100):
fact-check verdict false/misleading/true/mixed (biggest weight) →
official confirm/deny → independent trusted outlets reporting same facts →
only-social-media, date/place mismatch, wording patterns count against.
Weak evidence caps at 80%; strong fact-check/official evidence caps at 95%.
Political claims: evidence only, no partisan labels.

## Backend (`server.py`, stdlib only)
`POST /api/news-check` — when keys exist in server environment only:
- `GOOGLE_FACTCHECK_API_KEY`: Google Fact Check Tools API `claims:search`
  (published fact-checks with publisher rating + link).
- `TAVILY_API_KEY`: Tavily search for official/news sources; results
  classified official (.gov.in/.nic.in/PIB etc.) / trusted outlet / social.
- `GROQ_API_KEY`: cited explanation from returned sources only (existing
  pattern, explicit User-Agent/Accept).
No keys / API error / quota => structured `sourcesChecked:false` fallback.
Security: keys server-side only; input capped + secrets redacted again
server-side; timeouts; user-pasted URLs are NEVER fetched server-side
(SSRF-safe) — treated as claim text, search APIs do the searching.

## Tests (all run locally 2026-12-26)
- `node tests/checker.test.js` — **34/34 passed** (incl. Dhruv regression
  "mujhe otp do me sbi se hu" = Scam 90/100).
- `node tests/news-checker.test.js` — **11/11 passed** (mocked findings:
  fact-check false => high false %, official+outlets => high true %,
  no sources => not-verified with no %, only-social => low true %,
  sensational forward reasons, Hindi claim, XSS safe, % bounds/coherence).
- JS syntax + `py_compile` OK. Local server smoke: `/` 200,
  `/api/health` shows `newsConfigured:false`, `/api/news-check` no-key
  returns `keys_pending` fallback with OTP redacted, bad JSON 400,
  dotfiles 404. Secret scan clean (env var names only).

## Honest limits
- **Real source checking is NOT live-tested** — it needs the backend
  deployed + Dhruv entering the 3 free keys in host settings (last step).
  API response parsing is written to the documented shapes but untested
  with real keys.
- % = evidence confidence from sources found, not absolute truth.
- Screenshot: OCR text/claim only; no reverse image search.
- OCR still needs internet (Tesseract CDN) and was not end-to-end tested
  locally. Preview PNG is a labelled render from actual UI colours/text,
  not a live screenshot (no headless browser available).

## Next step
Dhruv checks preview/report → changes, or OK → push to GitHub, deploy
backend on a free host, Dhruv enters `GROQ_API_KEY`,
`GOOGLE_FACTCHECK_API_KEY`, `TAVILY_API_KEY` in host settings (one
takeover, create-copy-paste-save), then live-test with a real viral claim
and a real true news item.
