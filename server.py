#!/usr/bin/env python3
"""
Fake News / Scam Message Checker — optional backend (Update 2).

Serves the static site and exposes POST /api/ai-explain and POST /api/news-check.
- Python standard library only (no pip installs).
- GROQ_API_KEY is read from the environment SERVER-SIDE ONLY.
  It is never sent to the browser and never stored in this repo.
  Dhruv enters it last, in the host's own settings (e.g. Railway Variables).
- Update 5 news checking additionally uses GOOGLE_FACTCHECK_API_KEY
  (published fact-checks) and TAVILY_API_KEY (web/news search), also
  server-environment only. Without those keys /api/news-check returns
  sourcesChecked=false and the frontend shows "not verified yet" —
  it never invents a percentage.
- Without a key (or if an API fails) the frontend keeps showing the
  rule-based / not-verified result.
- The frontend sends only redacted text (OTP/password/card hidden).

Run locally:  python3 server.py            (http://127.0.0.1:8000)
With AI:      GROQ_API_KEY=... python3 server.py
"""
import json
import os
import re
import urllib.parse
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PORT = int(os.environ.get("PORT", "8000"))
GROQ_MODEL = os.environ.get("GROQ_MODEL", "openai/gpt-oss-20b")
MAX_BODY = 32_000

LANG_NAMES = {"en": "simple English", "hinglish": "Hinglish (Hindi in Roman script, simple words)", "hi": "simple Hindi (Devanagari)"}


def ai_explain(payload):
    """Return (status, dict). Never raises."""
    key = os.environ.get("GROQ_API_KEY", "").strip()
    if not key:
        return 503, {"mode": "rule-based", "error": "no_key",
                     "message": "AI key not configured on server. Rule-based result applies."}
    text = str(payload.get("text", ""))[:6000].strip()
    if not text:
        return 400, {"mode": "rule-based", "error": "empty_text"}
    lang = LANG_NAMES.get(str(payload.get("lang", "en")), LANG_NAMES["en"])
    prompt = (
        "You help ordinary Indian users understand scam/fake-news messages. "
        f"Reply in {lang}. Be calm, clear and short (max 180 words). "
        "Structure: 1) What this message is trying to do. 2) The biggest red flags. "
        "3) Exactly what the user should do now. "
        "Never ask for OTP/password/bank details. Say the verdict is guidance, not a guarantee, "
        "and to verify on the official website/app/number. "
        "For news/political claims, do not declare them true or false; advise cross-checking trusted sources and PIB Fact Check for government claims. "
        f"Rule-based checker result: verdict={payload.get('verdict')}, score={payload.get('score')}/100, "
        f"category={payload.get('category')}, flags={payload.get('flags')}.\n\n"
        f"Message (secrets already hidden):\n{text}"
    )
    body = {
        "model": GROQ_MODEL,
        "messages": [
            {"role": "system", "content": "You are a careful scam-awareness assistant for India."},
            {"role": "user", "content": prompt},
        ],
        "max_completion_tokens": 800,
        "temperature": 0.3,
    }
    if GROQ_MODEL.startswith("openai/gpt-oss"):
        body["reasoning_effort"] = "low"
    req = urllib.request.Request(
        "https://api.groq.com/openai/v1/chat/completions",
        data=json.dumps(body).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
            # Explicit UA/Accept: Groq edge rejects Python-urllib default UA (403).
            "User-Agent": "FakeNewsScamChecker/1.0 (+https://github.com)",
            "Accept": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        explanation = data["choices"][0]["message"]["content"].strip()
        if not explanation:
            raise ValueError("empty explanation")
        return 200, {"mode": "ai", "explanation": explanation, "model": GROQ_MODEL}
    except Exception as exc:  # network, HTTP, parse — all fall back gracefully
        return 502, {"mode": "rule-based", "error": "ai_failed",
                     "message": f"AI explanation failed ({type(exc).__name__}). Rule-based result applies."}



# ---- Update 5: News Sach/Jhuth source checking ----
OFFICIAL_SUFFIXES = (".gov.in", ".nic.in", ".gov", ".mil.in")
OFFICIAL_HOSTS = {"pib.gov.in", "mygov.in", "india.gov.in", "rbi.org.in", "sebi.gov.in", "eci.gov.in"}
TRUSTED_HOSTS = {
    "thehindu.com", "indianexpress.com", "ndtv.com", "aajtak.in", "bbc.com",
    "bbc.co.uk", "reuters.com", "apnews.com", "ptinews.com", "aninews.in",
    "hindustantimes.com", "timesofindia.indiatimes.com", "livemint.com",
    "altnews.in", "boomlive.in", "factly.in", "vishvasnews.com",
}
SOCIAL_HOSTS = {"instagram.com", "facebook.com", "x.com", "twitter.com",
                "youtube.com", "whatsapp.com", "t.me", "threads.net"}


def _host(url):
    try:
        return (urllib.parse.urlparse(str(url or "")).hostname or "").lower().removeprefix("www.")
    except Exception:
        return ""


def _is_official(host):
    return host in OFFICIAL_HOSTS or host.endswith(OFFICIAL_SUFFIXES)


def _redact(text):
    """Hide secrets before text leaves this server (defence in depth;
    the frontend already sends redacted text)."""
    text = re.sub(r"((?:otp|one[- ]time password|verification code|code)\D{0,20})\d{4,8}\b",
                  r"\1[OTP HIDDEN]", text, flags=re.I)
    text = re.sub(r"\b\d{4}[ -]?\d{4}[ -]?\d{4}([ -]?\d{4})?\b", "[NUMBER HIDDEN]", text)
    text = re.sub(r"((?:password|pin|cvv)\s*[:=]?\s*)\S+", r"\1[HIDDEN]", text, flags=re.I)
    return text


def _claim_fallback(text):
    t = re.sub(r"\s+", " ", text).strip()
    parts = [p.strip() for p in re.split(r"(?<=[.!?।])\s+", t) if len(p.strip()) >= 15]
    # Skip sensational headline fragments like "BREAKING NEWS!!!" — the claim
    # is the first substantive sentence after them (mirrors news-checker.js).
    substantive = [p for p in parts
                   if len(re.sub(r"[!\s]", "", p)) >= 40
                   and not re.match(r"(breaking|viral|forward|share|alert)", p, re.I)]
    claim = substantive[0] if substantive else (parts[0] if parts else t)
    claim = re.sub(r"^(breaking news|breaking|viral news)\s*[!:\-]\s*", "", claim, flags=re.I)
    return claim[:300]


def _http_json(req, timeout=12):
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _rating_verdict(rating):
    r = str(rating or "").lower()
    if any(w in r for w in ("false", "fake", "incorrect", "no evidence", "untrue", "झूठ")):
        return "false"
    if any(w in r for w in ("misleading", "partly false", "half true", "missing context", "out of context")):
        return "misleading"
    if any(w in r for w in ("true", "correct", "accurate", "सच")) and "false" not in r:
        return "true"
    if any(w in r for w in ("mixed", "partly true", "mixture")):
        return "mixed"
    return None


def _factcheck_search(claim, lang):
    key = os.environ.get("GOOGLE_FACTCHECK_API_KEY", "").strip()
    if not key:
        return None
    qs = urllib.parse.urlencode({
        "key": key, "query": claim[:200],
        "languageCode": {"hi": "hi", "hinglish": "hi"}.get(lang, "en"),
        "pageSize": 5,
    })
    req = urllib.request.Request(
        "https://factchecktools.googleapis.com/v1alpha1/claims:search?" + qs,
        headers={"User-Agent": "FakeNewsScamChecker/1.0", "Accept": "application/json"})
    data = _http_json(req)
    fact_checks, sources = [], []
    for claim_item in (data.get("claims") or [])[:5]:
        for review in (claim_item.get("claimReview") or [])[:2]:
            publisher = ((review.get("publisher") or {}).get("name") or "Fact-checker")
            url = review.get("url") or ""
            verdict = _rating_verdict(review.get("textualRating"))
            entry = {"publisher": publisher, "url": url,
                     "date": str(review.get("reviewDate") or "")[:10],
                     "title": review.get("title") or claim_item.get("text") or "",
                     "kind": "fact-check"}
            sources.append(entry)
            if verdict:
                fact_checks.append({**entry, "verdict": verdict})
    return {"factChecks": fact_checks, "sources": sources}


def _tavily_search(claim):
    key = os.environ.get("TAVILY_API_KEY", "").strip()
    if not key:
        return None
    body = {"query": claim[:300], "search_depth": "basic", "max_results": 8,
            "include_answer": False}
    req = urllib.request.Request(
        "https://api.tavily.com/search",
        data=json.dumps(body).encode("utf-8"),
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json",
                 "User-Agent": "FakeNewsScamChecker/1.0", "Accept": "application/json"},
        method="POST")
    data = _http_json(req)
    sources, trusted, official_sources = [], set(), []
    social = 0
    stance = None
    for item in (data.get("results") or [])[:8]:
        url = item.get("url") or ""
        host = _host(url)
        if not host:
            continue
        snippet = str(item.get("content") or "")[:500]
        kind = "web"
        if _is_official(host):
            kind = "official"
            official_sources.append(url)
            low = snippet.lower()
            if any(w in low for w in ("fake", "false", "denies", "denied", "no such", "not true", "झूठ", "फर्जी")):
                stance = "deny"
            elif any(w in low for w in ("confirm", "announced", "official order", "पुष्टि")) and stance != "deny":
                stance = "confirm"
        elif host in TRUSTED_HOSTS or any(host.endswith("." + h) for h in TRUSTED_HOSTS):
            kind = "news"
            trusted.add(host)
        elif host in SOCIAL_HOSTS or any(host.endswith("." + h) for h in SOCIAL_HOSTS):
            kind = "social"
            social += 1
        sources.append({"publisher": host, "url": url,
                        "date": str(item.get("published_date") or "")[:10],
                        "title": item.get("title") or "", "kind": kind})
    return {"sources": sources, "trustedOutletCount": len(trusted),
            "official": {"stance": stance, "sources": official_sources},
            "onlySocial": bool(sources) and social == len(sources)}


def _groq_news_explanation(claim, findings, lang):
    key = os.environ.get("GROQ_API_KEY", "").strip()
    if not key or not findings.get("sources"):
        return None
    lang_name = LANG_NAMES.get(lang, LANG_NAMES["en"])
    source_lines = "\n".join(
        f"[{i + 1}] {s.get('publisher')} ({s.get('date') or 'no date'}): {s.get('title')} {s.get('url')}"
        for i, s in enumerate(findings["sources"][:8]))
    prompt = (
        f"Reply in {lang_name}. Max 160 words. Explain, ONLY from the sources below, "
        "why this news claim may be true and why it may be false. Cite sources like [1], [2]. "
        "Never invent a source or fact. If evidence is missing or one-sided, say so clearly. "
        "Do not use partisan labels; evidence only.\n\n"
        f"Claim: {claim}\n\nSources:\n{source_lines}")
    body = {"model": GROQ_MODEL,
            "messages": [{"role": "system", "content": "You are a careful fact-checking assistant for India."},
                         {"role": "user", "content": prompt}],
            "max_completion_tokens": 700, "temperature": 0.2}
    if GROQ_MODEL.startswith("openai/gpt-oss"):
        body["reasoning_effort"] = "low"
    req = urllib.request.Request(
        "https://api.groq.com/openai/v1/chat/completions",
        data=json.dumps(body).encode("utf-8"),
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json",
                 "User-Agent": "FakeNewsScamChecker/1.0 (+https://github.com)",
                 "Accept": "application/json"}, method="POST")
    data = _http_json(req, timeout=30)
    return data["choices"][0]["message"]["content"].strip() or None


def news_check(payload):
    """Return (status, dict). Never raises. Never fetches user URLs (SSRF-safe):
    the pasted link/text is treated as a claim; Fact Check + Tavily search."""
    text = _redact(str(payload.get("text", ""))[:6000].strip())
    if not text:
        return 400, {"sourcesChecked": False, "error": "empty_text"}
    lang = str(payload.get("lang", "en"))
    if lang not in LANG_NAMES:
        lang = "en"
    claim = _claim_fallback(text)
    keys = {"GOOGLE_FACTCHECK_API_KEY": bool(os.environ.get("GOOGLE_FACTCHECK_API_KEY", "").strip()),
            "TAVILY_API_KEY": bool(os.environ.get("TAVILY_API_KEY", "").strip()),
            "GROQ_API_KEY": bool(os.environ.get("GROQ_API_KEY", "").strip())}
    if not keys["GOOGLE_FACTCHECK_API_KEY"] and not keys["TAVILY_API_KEY"]:
        return 200, {"sourcesChecked": False, "error": "keys_pending",
                     "message": "Source-check API keys not configured on server yet.",
                     "claim": claim, "keysConfigured": keys, "findings": {}}
    findings = {"factChecks": [], "official": {"stance": None, "sources": []},
                "trustedOutletCount": 0, "onlySocial": False,
                "datePlaceMismatch": False, "sources": []}
    errors = []
    try:
        fc = _factcheck_search(claim, lang)
        if fc:
            findings["factChecks"] = fc["factChecks"]
            findings["sources"].extend(fc["sources"])
    except Exception as exc:
        errors.append(f"factcheck:{type(exc).__name__}")
    try:
        tv = _tavily_search(claim)
        if tv:
            findings["sources"].extend(tv["sources"])
            findings["trustedOutletCount"] = tv["trustedOutletCount"]
            findings["official"] = tv["official"]
            findings["onlySocial"] = tv["onlySocial"]
    except Exception as exc:
        errors.append(f"tavily:{type(exc).__name__}")
    explanation = None
    try:
        explanation = _groq_news_explanation(claim, findings, lang)
    except Exception as exc:
        errors.append(f"groq:{type(exc).__name__}")
    return 200, {"sourcesChecked": True, "claim": claim, "findings": findings,
                 "explanation": explanation, "keysConfigured": keys,
                 "partialErrors": errors}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        super().end_headers()

    def _json(self, status, obj):
        raw = json.dumps(obj).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        path = self.path.split("?")[0]
        if any(part.startswith(".") and part not in (".", "..") for part in path.split("/")):
            self._json(404, {"error": "not_found"})  # never serve dotfiles (.env, .git, ...)
            return
        if path == "/api/health":
            self._json(200, {"ok": True,
                             "aiConfigured": bool(os.environ.get("GROQ_API_KEY", "").strip()),
                             "newsConfigured": bool(os.environ.get("GOOGLE_FACTCHECK_API_KEY", "").strip()
                                                    or os.environ.get("TAVILY_API_KEY", "").strip())})
            return
        super().do_GET()

    def do_POST(self):
        path = self.path.split("?")[0]
        if path not in ("/api/ai-explain", "/api/news-check"):
            self._json(404, {"error": "not_found"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_BODY:
            self._json(413, {"mode": "rule-based", "error": "bad_size"})
            return
        try:
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
            if not isinstance(payload, dict):
                raise ValueError("payload must be object")
        except Exception:
            self._json(400, {"mode": "rule-based", "error": "bad_json"})
            return
        status, obj = ai_explain(payload) if path == "/api/ai-explain" else news_check(payload)
        self._json(status, obj)

    def log_message(self, fmt, *args):  # keep logs quiet; never log message text
        pass


if __name__ == "__main__":
    server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    print(f"Serving {ROOT} at http://127.0.0.1:{PORT}  (AI configured: {bool(os.environ.get('GROQ_API_KEY'))})")
    server.serve_forever()
