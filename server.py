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
import hashlib
import ipaddress
import json
import os
import re
import urllib.parse
import urllib.error
import threading
import time
import urllib.request
from collections import deque
from datetime import datetime, timedelta, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PORT = int(os.environ.get("PORT", "8000"))
GROQ_MODEL = os.environ.get("GROQ_MODEL", "openai/gpt-oss-20b")
MAX_BODY = 32_000
START_TIME = time.time()
APP_VERSION = os.environ.get("APP_VERSION", "1.0.0")

# ---- Security Phase 1: rate limiting + headers + static allowlist ----
# Per-IP limits protect the free Groq/Tavily/Google quota from script abuse.
# A normal user checks a few messages; 10 AI + 5 news checks per minute is
# generous for a human and useless for a quota-draining script. Daily global
# caps are the second wall: even many IPs together cannot burn the whole
# free quota in one day (Tavily free = 1,000 searches/month, so 300/day is
# already an emergency ceiling, not a target).
RATE_LIMITS = {
    "/api/ai-explain": {"per_minute": 10, "per_day": 500},
    "/api/news-check": {"per_minute": 5, "per_day": 300},
}
RATE_LIMIT_MESSAGE = (
    "Bahut zyada checks ho gaye hain — thodi der ruk kar phir try karo. "
    "Scam checker ka rule-based result ab bhi kaam kar raha hai. / "
    "Too many checks — please wait a bit and try again. "
    "The rule-based scam result still works."
)

# Only these files are public. Everything else in the repo (server.py,
# tests/, reports, Procfile, dotfiles) returns 404 — the site needs none
# of it, so it is not served even though the code is public on GitHub.
STATIC_ALLOWLIST = {"/index.html", "/styles.css", "/app.js",
                    "/checker.js", "/news-checker.js", "/favicon.ico"}

# CSP: scripts only from self + the Tesseract.js CDN (jsdelivr). Tesseract
# also loads its worker + WASM core from jsdelivr and language data from
# tessdata.projectnaptha.com, hence worker-src/connect-src entries and
# 'wasm-unsafe-eval' (WASM compile; not general eval). Google Fonts CSS +
# font files are allowed. style 'unsafe-inline' is needed for the inline
# width styles on score bars (style attributes only — no inline scripts
# exist). Images: self/data/blob only (favicon is a data: SVG; OCR preview
# uses object URLs). No framing, no plugins, no form posts elsewhere.
CONTENT_SECURITY_POLICY = (
    "default-src 'self'; "
    "script-src 'self' https://cdn.jsdelivr.net 'wasm-unsafe-eval'; "
    "style-src 'self' https://fonts.googleapis.com 'unsafe-inline'; "
    "font-src 'self' https://fonts.gstatic.com data:; "
    "img-src 'self' data: blob:; "
    "connect-src 'self' https://cdn.jsdelivr.net https://tessdata.projectnaptha.com; "
    "worker-src 'self' blob: https://cdn.jsdelivr.net; "
    "media-src 'self' blob:; "
    "object-src 'none'; base-uri 'self'; form-action 'self'; "
    "frame-ancestors 'none'"
)
SECURITY_HEADERS = {
    "Content-Security-Policy": CONTENT_SECURITY_POLICY,
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    # no-referrer: claim/message text is never in URLs, but source links
    # clicked from results should not leak that the user came from here.
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": ("camera=(), microphone=(), geolocation=(), "
                           "payment=(), usb=(), interest-cohort=()"),
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
}


class RateLimiter:
    """In-memory sliding-window per-IP limiter + daily global cap.

    Single Railway instance, so in-memory is enough; counters reset on
    restart/redeploy (documented limit). Thread-safe; expired entries are
    pruned on every check so memory stays bounded by active IPs.
    """

    def __init__(self, limits=None):
        self.limits = limits or RATE_LIMITS
        self._lock = threading.Lock()
        self._hits = {}    # (path, ip) -> deque[timestamps]
        self._daily = {}   # (path, 'YYYY-MM-DD') -> count

    def check(self, path, ip, now=None):
        """Return (allowed, retry_after_seconds, scope)."""
        cfg = self.limits.get(path)
        if not cfg:
            return True, 0, None
        now = time.time() if now is None else now
        day = datetime.fromtimestamp(now, timezone.utc).strftime("%Y-%m-%d")
        with self._lock:
            self._prune(now, day)
            if self._daily.get((path, day), 0) >= cfg["per_day"]:
                midnight = (datetime.fromtimestamp(now, timezone.utc)
                            .replace(hour=0, minute=0, second=0, microsecond=0)
                            + timedelta(days=1))
                retry = max(1, int(midnight.timestamp() - now))
                return False, retry, "daily"
            bucket = self._hits.setdefault((path, ip), deque())
            while bucket and bucket[0] <= now - 60:
                bucket.popleft()
            if len(bucket) >= cfg["per_minute"]:
                retry = max(1, int(bucket[0] + 60 - now) + 1)
                return False, retry, "per_minute"
            bucket.append(now)
            self._daily[(path, day)] = self._daily.get((path, day), 0) + 1
            return True, 0, None

    def _prune(self, now, today):
        for key in [k for k, dq in self._hits.items()
                    if not dq or dq[-1] <= now - 60]:
            del self._hits[key]
        for key in [k for k in self._daily if k[1] != today]:
            del self._daily[key]


RATE_LIMITER = RateLimiter()


# ---- Security Phase 2: structured logging (no user content, ever) ----
# JSON-lines to stdout for Railway logs. Only event names, endpoint paths,
# status codes, scopes and a HASHED client IP are logged — never message or
# claim text, never query strings, never headers, never keys/secrets.
def _ip_hash(ip):
    return hashlib.sha256(str(ip).encode()).hexdigest()[:12]


def log_event(event, **fields):
    record = {"ts": datetime.now(timezone.utc).isoformat(timespec="seconds"),
              "event": event}
    for key in ("path", "status", "scope", "ipHash", "error", "durationMs",
                "version", "commit", "aiConfigured", "newsConfigured"):
        if key in fields and fields[key] is not None:
            record[key] = fields[key]
    print(json.dumps(record, ensure_ascii=False), flush=True)


def _safe_path(path):
    """Path for logs: no query string, safe charset, truncated."""
    clean = re.sub(r"[^A-Za-z0-9/._-]", "_", str(path).split("?")[0])
    return clean[:80]


def client_ip(handler):
    """Client IP behind Railway's proxy.

    Railway terminates TLS and forwards requests, so remote_addr is the
    proxy, not the user. X-Forwarded-For's FIRST entry is the original
    client as recorded by the first proxy hop; later entries are the
    proxy chain and are ignored. Spoofing note: a client sending its own
    X-Forwarded-For could prepend a fake first entry only if the proxy
    appends instead of overwriting — the daily global cap still bounds
    total quota damage in that case. Invalid values fall back to the
    socket address.
    """
    forwarded = handler.headers.get("X-Forwarded-For", "")
    if forwarded:
        first = forwarded.split(",")[0].strip()
        try:
            return str(ipaddress.ip_address(first))
        except ValueError:
            pass
    return handler.client_address[0]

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
        for name, value in SECURITY_HEADERS.items():
            self.send_header(name, value)
        super().end_headers()

    def _json(self, status, obj, extra_headers=None):
        raw = json.dumps(obj).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        for name, value in (extra_headers or {}).items():
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(raw)

    def _static_path(self):
        """Normalised request path if it is an allowlisted public file."""
        raw = urllib.parse.urlsplit(self.path).path
        path = urllib.parse.unquote(raw)
        if path in ("", "/"):
            path = "/index.html"
        # Reject traversal/dotfiles outright; allowlist is the real gate.
        if ".." in path.split("/") or any(
                part.startswith(".") for part in path.split("/") if part):
            return None
        return path if path in STATIC_ALLOWLIST else None

    def do_GET(self):
        path = urllib.parse.urlsplit(self.path).path
        if path == "/api/health":
            keys = {"groq": bool(os.environ.get("GROQ_API_KEY", "").strip()),
                    "googleFactCheck": bool(os.environ.get("GOOGLE_FACTCHECK_API_KEY", "").strip()),
                    "tavily": bool(os.environ.get("TAVILY_API_KEY", "").strip())}
            self._json(200, {"ok": True, "status": "ok",
                             "version": APP_VERSION,
                             "commit": (os.environ.get("RAILWAY_GIT_COMMIT_SHA", "")[:7] or None),
                             "uptimeSeconds": int(time.time() - START_TIME),
                             "aiConfigured": keys["groq"],
                             "newsConfigured": keys["googleFactCheck"] or keys["tavily"],
                             "keysConfigured": keys})
            return
        static = self._static_path()
        if static is None:
            log_event("blocked_static", path=_safe_path(path), status=404,
                      ipHash=_ip_hash(client_ip(self)))
            self._json(404, {"error": "not_found"})
            return
        self.path = static
        super().do_GET()

    def do_HEAD(self):
        static = self._static_path()
        if static is None:
            log_event("blocked_static", path=_safe_path(self.path), status=404,
                      ipHash=_ip_hash(client_ip(self)))
            self._json(404, {"error": "not_found"})
            return
        self.path = static
        super().do_HEAD()

    def do_POST(self):
        path = self.path.split("?")[0]
        if path not in ("/api/ai-explain", "/api/news-check"):
            log_event("blocked_static", path=_safe_path(path), status=404,
                      ipHash=_ip_hash(client_ip(self)))
            self._json(404, {"error": "not_found"})
            return
        ip = client_ip(self)
        allowed, retry_after, scope = RATE_LIMITER.check(path, ip)
        if not allowed:
            log_event("rate_limited", path=path, status=429, scope=scope,
                      ipHash=_ip_hash(ip))
            self._json(429,
                       {"error": "rate_limited", "scope": scope,
                        "retryAfterSeconds": retry_after,
                        "message": RATE_LIMIT_MESSAGE,
                        "mode": "rule-based", "sourcesChecked": False},
                       extra_headers={"Retry-After": str(retry_after)})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_BODY:
            log_event("api_error", path=path, status=413, error="bad_size",
                      ipHash=_ip_hash(ip))
            self._json(413, {"mode": "rule-based", "error": "bad_size"})
            return
        try:
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
            if not isinstance(payload, dict):
                raise ValueError("payload must be object")
        except Exception:
            log_event("api_error", path=path, status=400, error="bad_json",
                      ipHash=_ip_hash(ip))
            self._json(400, {"mode": "rule-based", "error": "bad_json"})
            return
        started = time.time()
        status, obj = ai_explain(payload) if path == "/api/ai-explain" else news_check(payload)
        # Status + error code only; obj may contain claim/explanation text
        # which must NEVER reach logs.
        log_event("api_result", path=path, status=status,
                  error=obj.get("error") if isinstance(obj, dict) else None,
                  durationMs=int((time.time() - started) * 1000),
                  ipHash=_ip_hash(ip))
        self._json(status, obj)

    def log_message(self, fmt, *args):  # keep logs quiet; never log message text
        pass


if __name__ == "__main__":
    server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    log_event("startup", version=APP_VERSION,
              commit=(os.environ.get("RAILWAY_GIT_COMMIT_SHA", "")[:7] or None),
              aiConfigured=bool(os.environ.get("GROQ_API_KEY", "").strip()),
              newsConfigured=bool(os.environ.get("GOOGLE_FACTCHECK_API_KEY", "").strip()
                                  or os.environ.get("TAVILY_API_KEY", "").strip()))
    server.serve_forever()
