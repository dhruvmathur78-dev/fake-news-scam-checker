# Update 5 Plan — News / Screenshot Truth Checker (Dhruv's idea, 2026-12-26)

## What Dhruv wants
Paste a news item or upload a screenshot (Instagram/Facebook/WhatsApp) and the
website checks it against sources and reports:
- how likely the news is true, in % — and why
- how likely it is false, in % — and why
- with the sources shown, not just a number

## Honest limit (shown to users too)
No website can know absolute truth. The % is an evidence/confidence score
based on sources found: official confirmation, fact-check verdicts, how many
independent trusted outlets report the same facts, date/place match, and
red flags (old photo reused, no source, sensational wording). If no source
is found, the site says "not verified yet" instead of inventing a %.

## How it will work
1. Input: paste text, paste a link, or upload screenshot.
2. Screenshot: OCR (already built, Tesseract.js in browser) extracts text;
   user can correct the text before checking.
3. Claim extraction: Groq AI (backend) pulls the main checkable claim(s):
   who, what, where, when. Without AI key, keyword extraction fallback.
4. Source search (backend, keys in host settings only):
   - Google Fact Check Tools API — searches published fact-checks
     (PIB Fact Check, Alt News, Boom, Factly, AFP, Reuters etc. via
     ClaimReview). Free API key from Google Cloud. This is the strongest
     signal: if a fact-checker already rated the claim, we show their
     verdict + link.
   - Tavily Search API — general web/news search for the claim.
     Free plan: 1,000 credits/month, no card (checked Dec 2026).
     Used to find official sources (gov.in, PIB, police, company) and
     trusted news reporting the same event.
   - GNews API (optional backup) — news-only search, free 100 req/day,
     non-commercial, 12h delay. NewsAPI.org free is development-only, so
     not used for the live site.
5. Scoring (transparent, shown to user):
   - Fact-check verdict found (false/misleading/true): biggest weight.
   - Official source confirms/denies: big weight.
   - Multiple independent trusted outlets, same facts/date: +true.
   - Only social media posts, no outlet: -true.
   - Old/recycled image or date mismatch: +false.
   - No source, sensational, forward-pressure: +false.
   Output: True %, False %, "not enough evidence" when sources are thin,
   reasons for both sides, and every source link with date.
6. Groq AI writes the explanation in Hindi/Hinglish/English from the
   sources found only — it must cite the sources and say when evidence
   is missing. AI never invents a source.

## API keys needed (all free, no card; Dhruv enters in host settings, last)
- GROQ_API_KEY — claim extraction + explanation (already planned)
- GOOGLE_FACTCHECK_API_KEY — Google Cloud, Fact Check Tools API enabled
- TAVILY_API_KEY — tavily.com free Researcher plan
Keys live only in the backend host's settings. GitHub Pages alone cannot
hide keys, so Update 5 needs the small backend deployed (free host).
Without keys the site keeps working in rule-based scam mode and clearly
labels news checking as unavailable/demo.

## Screenshot / image limits
- OCR reads text from the screenshot; it cannot prove where a photo was
  first taken. Google Fact Check image search needs a public image URL,
  so uploaded screenshots are checked by their text/claim, not reverse
  image search. This limit is stated in the UI.

## Build order
1. Bug fix (done locally 2026-12-26): OTP ask + bank impersonation =
   Scam. Dhruv's example "mujhe otp do me sbi se hu" now scores 90/100.
   34/34 tests pass. Push after Dhruv's OK.
2. Update 5 local build: news mode UI, claim extraction fallback,
   backend endpoints for Fact Check + Tavily + Groq with graceful
   no-key fallback, scoring with reasons + sources, tests with mocked
   API responses. Preview + report for Dhruv's check.
3. Deploy backend (free host), Dhruv enters the 3 keys in host settings,
   live test with a real viral claim and a real true news item.
