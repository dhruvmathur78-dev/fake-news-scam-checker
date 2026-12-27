#!/usr/bin/env python3
"""Security Phase 1 tests: rate limit, static allowlist, security headers.

Run: python3 tests/test_server_security.py   (stdlib unittest, no network
beyond loopback, no API keys needed — keys are explicitly unset so the
endpoints fall back without calling Groq/Tavily/Google.)
"""
import contextlib
import http.client
import io
import json
import os
import sys
import threading
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
for var in ("GROQ_API_KEY", "GOOGLE_FACTCHECK_API_KEY", "TAVILY_API_KEY"):
    os.environ.pop(var, None)
import server  # noqa: E402


class RateLimiterUnit(unittest.TestCase):
    def test_per_minute_limit_and_window_recovery(self):
        rl = server.RateLimiter({"/api/news-check": {"per_minute": 3, "per_day": 100}})
        for i in range(3):
            ok, _, _ = rl.check("/api/news-check", "1.2.3.4", now=1000 + i)
            self.assertTrue(ok)
        ok, retry, scope = rl.check("/api/news-check", "1.2.3.4", now=1003)
        self.assertFalse(ok)
        self.assertEqual(scope, "per_minute")
        self.assertGreaterEqual(retry, 1)
        # After the 60s window slides past, allowed again.
        ok, _, _ = rl.check("/api/news-check", "1.2.3.4", now=1065)
        self.assertTrue(ok)

    def test_per_ip_isolation(self):
        rl = server.RateLimiter({"/api/news-check": {"per_minute": 1, "per_day": 100}})
        self.assertTrue(rl.check("/api/news-check", "1.1.1.1", now=1000)[0])
        self.assertFalse(rl.check("/api/news-check", "1.1.1.1", now=1001)[0])
        self.assertTrue(rl.check("/api/news-check", "2.2.2.2", now=1001)[0])

    def test_daily_global_cap_across_ips(self):
        rl = server.RateLimiter({"/api/ai-explain": {"per_minute": 100, "per_day": 2}})
        self.assertTrue(rl.check("/api/ai-explain", "1.1.1.1", now=1000)[0])
        self.assertTrue(rl.check("/api/ai-explain", "2.2.2.2", now=1001)[0])
        ok, retry, scope = rl.check("/api/ai-explain", "3.3.3.3", now=1002)
        self.assertFalse(ok)
        self.assertEqual(scope, "daily")
        self.assertGreater(retry, 60)

    def test_endpoints_have_separate_buckets(self):
        rl = server.RateLimiter({
            "/api/news-check": {"per_minute": 1, "per_day": 100},
            "/api/ai-explain": {"per_minute": 1, "per_day": 100}})
        self.assertTrue(rl.check("/api/news-check", "1.1.1.1", now=1000)[0])
        self.assertTrue(rl.check("/api/ai-explain", "1.1.1.1", now=1000)[0])

    def test_production_limits(self):
        self.assertEqual(server.RATE_LIMITS["/api/ai-explain"],
                         {"per_minute": 10, "per_day": 500})
        self.assertEqual(server.RATE_LIMITS["/api/news-check"],
                         {"per_minute": 5, "per_day": 300})


class HttpSecurity(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        cls.port = cls.httpd.server_address[1]
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()

    def setUp(self):
        server.RATE_LIMITER = server.RateLimiter()  # fresh counters per test

    def request(self, method, path, body=None, headers=None):
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        payload = json.dumps(body) if body is not None else None
        conn.request(method, path, body=payload,
                     headers={"Content-Type": "application/json", **(headers or {})})
        resp = conn.getresponse()
        raw = resp.read()
        conn.close()
        return resp.status, dict(resp.getheaders()), raw

    def test_homepage_and_assets_served(self):
        for path in ("/", "/index.html", "/styles.css", "/app.js",
                     "/checker.js", "/news-checker.js"):
            status, _, raw = self.request("GET", path)
            self.assertEqual(status, 200, path)
            self.assertTrue(raw, path)

    def test_repo_files_blocked(self):
        for path in ("/server.py", "/Procfile", "/README.md",
                     "/REPORT_UPDATE5.md", "/NEWS_VERIFICATION_PLAN.md",
                     "/tests/checker.test.js", "/tests/test_server_security.py",
                     "/.gitignore", "/.env", "/../server.py",
                     "/%2e%2e/server.py", "/tests/", "/nonexistent.js"):
            status, _, _ = self.request("GET", path)
            self.assertEqual(status, 404, path)

    def test_security_headers_on_pages_api_and_404(self):
        for path in ("/", "/api/health", "/server.py"):
            status, headers, _ = self.request("GET", path)
            csp = headers.get("Content-Security-Policy", "")
            self.assertIn("default-src 'self'", csp, path)
            self.assertIn("https://cdn.jsdelivr.net", csp, path)      # Tesseract
            self.assertIn("https://tessdata.projectnaptha.com", csp, path)
            self.assertIn("frame-ancestors 'none'", csp, path)
            self.assertEqual(headers.get("X-Frame-Options"), "DENY", path)
            self.assertEqual(headers.get("X-Content-Type-Options"), "nosniff", path)
            self.assertEqual(headers.get("Referrer-Policy"), "no-referrer", path)
            self.assertIn("camera=()", headers.get("Permissions-Policy", ""), path)

    def test_health_still_works(self):
        status, _, raw = self.request("GET", "/api/health")
        self.assertEqual(status, 200)
        self.assertTrue(json.loads(raw)["ok"])

    def test_news_rate_limit_429_with_retry_after(self):
        body = {"text": "koi khabar check karo", "lang": "hinglish"}
        for _ in range(5):  # production limit: 5/min/IP
            status, _, _ = self.request("POST", "/api/news-check", body)
            self.assertEqual(status, 200)  # keys unset -> keys_pending, no quota used
        status, headers, raw = self.request("POST", "/api/news-check", body)
        self.assertEqual(status, 429)
        self.assertGreaterEqual(int(headers["Retry-After"]), 1)
        data = json.loads(raw)
        self.assertEqual(data["error"], "rate_limited")
        self.assertIn("ruk kar", data["message"])

    def test_ai_rate_limit_and_forwarded_for_isolation(self):
        body = {"text": "otp do", "lang": "hinglish"}
        for _ in range(10):  # production limit: 10/min/IP
            status, _, _ = self.request(
                "POST", "/api/ai-explain", body,
                headers={"X-Forwarded-For": "9.9.9.9, 10.0.0.1"})
            self.assertEqual(status, 503)  # no key locally; still counted
        status, _, _ = self.request(
            "POST", "/api/ai-explain", body,
            headers={"X-Forwarded-For": "9.9.9.9, 10.0.0.1"})
        self.assertEqual(status, 429)
        # A different client IP is unaffected.
        status, _, _ = self.request(
            "POST", "/api/ai-explain", body,
            headers={"X-Forwarded-For": "8.8.8.8"})
        self.assertEqual(status, 503)

    def test_spoofed_forwarded_for_falls_back(self):
        body = {"text": "otp do", "lang": "en"}
        status, _, _ = self.request(
            "POST", "/api/ai-explain", body,
            headers={"X-Forwarded-For": "not-an-ip"})
        self.assertEqual(status, 503)  # handled, counted under socket IP


class StructuredLogging(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        cls.port = cls.httpd.server_address[1]
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()

    def setUp(self):
        server.RATE_LIMITER = server.RateLimiter()

    def request(self, method, path, body=None, headers=None):
        return HttpSecurity.request(self, method, path, body, headers)

    def test_ip_hash_hides_ip(self):
        h = server._ip_hash("203.0.113.7")
        self.assertNotIn("203.0.113.7", h)
        self.assertEqual(len(h), 12)

    def test_log_event_json_no_content_fields(self):
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            server.log_event("api_result", path="/api/news-check", status=200,
                             ipHash=server._ip_hash("203.0.113.7"),
                             text="SECRET CLAIM TEXT", claim="SECRET",
                             apiKey="SECRETKEY")
        out = buf.getvalue()
        rec = json.loads(out)
        self.assertEqual(rec["event"], "api_result")
        self.assertNotIn("SECRET", out)
        self.assertNotIn("203.0.113.7", out)

    def test_blocked_path_log_has_no_query_secret(self):
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            status, _, _ = self.request("GET", "/server.py?key=TOPSECRETVALUE")
        self.assertEqual(status, 404)
        self.assertIn("blocked_static", buf.getvalue())
        self.assertNotIn("TOPSECRETVALUE", buf.getvalue())

    def test_rate_limit_logged_without_message_text(self):
        body = {"text": "PRIVATE MESSAGE BODY xyz", "lang": "en"}
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            for _ in range(6):
                self.request("POST", "/api/news-check", body)
        out = buf.getvalue()
        self.assertIn("rate_limited", out)
        self.assertNotIn("PRIVATE MESSAGE", out)

    def test_health_extended_no_secrets(self):
        status, _, raw = self.request("GET", "/api/health")
        data = json.loads(raw)
        self.assertEqual(status, 200)
        self.assertEqual(data["status"], "ok")
        self.assertIn("version", data)
        self.assertGreaterEqual(data["uptimeSeconds"], 0)
        self.assertEqual(set(data["keysConfigured"]),
                         {"groq", "googleFactCheck", "tavily"})
        self.assertTrue(all(isinstance(v, bool)
                            for v in data["keysConfigured"].values()))


if __name__ == "__main__":
    unittest.main(verbosity=2)
