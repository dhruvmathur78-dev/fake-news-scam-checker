# Redesign Report — SachCheck (Fake News / Scam Message Checker)

**Status: LOCAL ONLY.** Nothing pushed to GitHub, nothing deployed, no keys added.
Live sites unchanged: GitHub Pages + Railway still show the previous design.
This redesign goes live only after Dhruv checks the preview and says OK.

## New identity
- Name/wordmark: **SachCheck** (shield-check logo, inline SVG) with
  "Fake News / Scam Message Checker" as the descriptor — same project, premium brand.
- Palette: deep charcoal/near-black (`#070b0a`) + emerald/mint primary,
  amber = suspicious, red = scam, off-white text. Distinct from AI PDF
  Assistant (ink-navy/violet/coral) and Gulabi Naksha (dark plum/Jaipur).
- Ambient background: subtle emerald grid + blurred glows, glassmorphism
  cards, large soft shadows, generous spacing, Inter font with system +
  Devanagari fallback (works if the font CDN fails / offline).

## What changed visually
- Sticky glass top bar: logo, wordmark, mode badge, pill language toggle.
- Hero: "Forward karne se pehle, **sach** check karo." with gradient accent,
  trust chips (1930 helpline, OTP never asked, 3 languages), stats row, and a
  layered pure-CSS verdict-card visual (Likely Scam 90 ring, red-flag pills,
  Sach/Jhuth split bar, floating chips) — no external images.
- Mode tabs as a large segmented control; checker card is the focal point:
  big dark textarea with emerald focus glow, sample chips with hover lift,
  dashed screenshot dropzone, prominent gradient Check button.
- Results: verdict banner with animated SVG score ring + gradient score bar,
  red-flag cards, do/don't two-column boxes (green/red), link cards.
  News: Sach/Jhuth split bar + legend above the % boxes, source list cards,
  demo banner and "abhi verify nahi hua" state kept clearly visible.
- New sections: How it works (3 steps), What it catches (bento grid:
  bank/KYC, job, lottery, parcel, investment, fake news), safety-promise
  band with tap-to-call 1930 CTA, history, footer with guidance disclaimer.
- All new marketing copy switches with EN / Hinglish / Hindi toggle.
- Micro-interactions: hover lifts, focus rings, animated bars/ring,
  `prefers-reduced-motion` respected. Mobile-first responsive, no horizontal
  overflow by design (fluid grids, min-width:0, wrap everywhere).

## What was preserved (behaviour unchanged)
- Scam/News tabs, paste/link/screenshot OCR (editable), 7 scam samples +
  news demo samples, verdict/score/red flags/sender-wants/do/don't/verify
  steps, Sach%/Jhuth% with reasons + sources + demo labelling +
  "abhi verify nahi hua", history with redaction, report copy/.txt/PDF print,
  EN/Hinglish/Hindi, rule-based/AI mode labels, keys-pending honesty.
- XSS-safe `textContent` rendering kept (no `innerHTML` assignment in app.js;
  hero title built from fixed in-code copy via text nodes).
- All DOM ids/hooks kept stable; checker.js / news-checker.js / server.py
  logic untouched. Files changed: `index.html`, `styles.css`, `app.js`
  (copy dict + score ring + split bar + do/don't grid only).

## Tests & checks
- `node tests/checker.test.js` — **34/34 passed** (incl. Dhruv regression
  "mujhe otp do me sbi se hu" = Scam 90/100, re-verified separately).
- `node tests/news-checker.test.js` — **11/11 passed**. Total **45/45**.
- `node --check app.js` OK. Local server smoke: `/` 200, `/styles.css` 200,
  `/api/health` ok with `aiConfigured:false, newsConfigured:false`.
- Secret scan clean (env var names only, no key values).
- Contrast (computed): body text 18.3:1, muted 9.5:1, faint 5.9:1,
  mint 13.0:1, ink-on-mint button 10.7:1, amber 11.9:1, red 7.2:1 — all
  pass WCAG AA for their sizes.
- DOM id audit: every id app.js references exists exactly once.

## Honest limits
- No headless browser in this environment, so `preview.png` /
  `preview-mobile.png` are **clearly labelled renders** drawn from the actual
  UI colours/text, not live screenshots. The standalone `preview.html` is the
  real redesigned page (bank sample result preloaded; news demo reachable via
  the News tab) — open it on the phone for the true look and feel.
- Real source checking still needs the 3 keys in Railway Variables (last
  step, unchanged by this redesign); demo/keys-pending labels remain honest.
- Screenshot OCR still needs internet for the Tesseract CDN, as before.

## Next step
Dhruv checks preview.html + images → changes, or OK → push to GitHub
(Pages updates; Railway auto-deploys from GitHub) → live verify desktop +
mobile, including his OTP example and the news demo.
