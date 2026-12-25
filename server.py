#!/usr/bin/env python3
"""
Fake News / Scam Message Checker — optional backend (Update 2).

Serves the static site and exposes POST /api/ai-explain.
- Python standard library only (no pip installs).
- GROQ_API_KEY is read from the environment SERVER-SIDE ONLY.
  It is never sent to the browser and never stored in this repo.
  Dhruv enters it last, in the host's own settings (e.g. Railway Variables).
- Without a key (or if Groq fails) the API returns mode "rule-based"
  and the frontend keeps showing the rule-based result.
- The frontend sends only redacted text (OTP/password/card hidden).

Run locally:  python3 server.py            (http://127.0.0.1:8000)
With AI:      GROQ_API_KEY=... python3 server.py
"""
import json
import os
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
            self._json(200, {"ok": True, "aiConfigured": bool(os.environ.get("GROQ_API_KEY", "").strip())})
            return
        super().do_GET()

    def do_POST(self):
        if self.path.split("?")[0] != "/api/ai-explain":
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
        status, obj = ai_explain(payload)
        self._json(status, obj)

    def log_message(self, fmt, *args):  # keep logs quiet; never log message text
        pass


if __name__ == "__main__":
    server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    print(f"Serving {ROOT} at http://127.0.0.1:{PORT}  (AI configured: {bool(os.environ.get('GROQ_API_KEY'))})")
    server.serve_forever()
