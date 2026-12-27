/* Automated tests for news-checker.js (Update 5) — run: node tests/news-checker.test.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const N = require('../news-checker.js');
const C = require('../checker.js');

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok -', name); }
  catch (e) { failed++; console.log('FAIL -', name, '::', e.message); }
}
const src = (publisher) => ({ publisher, url: 'https://example.org/x', date: '2026-12-26', title: 't', kind: 'news' });

test('fact-check FALSE verdict => high false %', () => {
  const r = N.scoreEvidence({
    factChecks: [{ verdict: 'false', publisher: 'PIB Fact Check', url: 'https://example.org', date: '2026-12-26' }],
    sources: [src('PIB Fact Check')]
  }, 'hinglish');
  assert.strictEqual(r.verified, true);
  assert.ok(r.falsePct >= 75, 'falsePct=' + r.falsePct);
  assert.ok(r.reasonsFalse.some(x => x.includes('PIB Fact Check')));
});

test('official confirm + multiple outlets => high true %', () => {
  const r = N.scoreEvidence({
    official: { stance: 'confirm', sources: [] },
    trustedOutletCount: 4, sources: [src('a'), src('b')]
  }, 'en');
  assert.strictEqual(r.verified, true);
  assert.ok(r.truePct >= 80, 'truePct=' + r.truePct);
  assert.strictEqual(r.confidence, 'high');
  assert.ok(r.reasonsTrue.length >= 2);
});

test('no sources => not verified, no invented %', () => {
  const r = N.scoreEvidence({}, 'hinglish');
  assert.strictEqual(r.verified, false);
  assert.strictEqual(r.truePct, null);
  assert.strictEqual(r.falsePct, null);
});

test('pattern-only signals do not create a source-verified %', () => {
  const patterns = N.patternSignals('BREAKING!!! media nahi dikhayegi, sabko bhejo forward karo!!!', 'hinglish');
  assert.ok(patterns.length >= 2);
  const r = N.scoreEvidence({ patternFlags: patterns }, 'hinglish');
  assert.strictEqual(r.verified, false);
  assert.strictEqual(r.truePct, null);
});

test('only social media => low true %', () => {
  const r = N.scoreEvidence({ onlySocial: true, sources: [src('instagram.com')] }, 'en');
  assert.strictEqual(r.verified, true);
  assert.ok(r.truePct <= 35, 'truePct=' + r.truePct);
});

test('sensational forward + only social => false-leaning reasons', () => {
  const text = N.SAMPLES[0].text;
  const patterns = N.patternSignals(text, 'hinglish');
  assert.ok(patterns.length >= 2, 'patterns=' + patterns.map(p => p.id));
  const r = N.scoreEvidence({ onlySocial: true, patternFlags: patterns, sources: [src('facebook.com')] }, 'hinglish');
  assert.ok(r.falsePct > r.truePct);
  assert.ok(r.reasonsFalse.length >= 3);
});

test('demo samples score in the expected direction', () => {
  const viral = N.SAMPLES.find(s => s.id === 'viral-demo');
  const official = N.SAMPLES.find(s => s.id === 'true-demo');
  const rv = N.scoreEvidence({ ...viral.demoFindings, patternFlags: N.patternSignals(viral.text, 'hinglish') }, 'hinglish');
  const ro = N.scoreEvidence({ ...official.demoFindings, patternFlags: N.patternSignals(official.text, 'hinglish') }, 'hinglish');
  assert.ok(rv.falsePct >= 75, 'viral falsePct=' + rv.falsePct);
  assert.ok(ro.truePct >= 75, 'official truePct=' + ro.truePct);
});

test('Hindi/Hinglish claim extraction + localized reasons', () => {
  const claim = N.extractClaim('कल से स्कूल बंद रहेंगे। यह खबर वायरल हो रही है, सबको भेजो।');
  const viralClaim = N.extractClaim('BREAKING NEWS!!! Kal se Jaipur bandh rahega, sab dukane band rahengi. Forward karo sabko!');
  assert.ok(viralClaim.includes('Jaipur bandh'), 'claim skips BREAKING headline: ' + viralClaim);
  assert.ok(claim.includes('स्कूल'));
  const r = N.scoreEvidence({
    factChecks: [{ verdict: 'true', publisher: 'Factly', url: 'https://example.org', date: '' }]
  }, 'hi');
  assert.ok(r.reasonsTrue[0].includes('सच'));
});

test('percentages bounded, coherent, never absolute from weak evidence', () => {
  const cases = [
    { trustedOutletCount: 1 },
    { onlySocial: true },
    { factChecks: [{ verdict: 'mixed', publisher: 'X' }] },
    { official: { stance: 'deny', sources: [] }, trustedOutletCount: 5 }
  ];
  for (const f of cases) {
    const r = N.scoreEvidence(f, 'en');
    if (r.verified) {
      assert.strictEqual(r.truePct + r.falsePct, 100);
      assert.ok(r.truePct >= 5 && r.truePct <= 95, 'truePct=' + r.truePct);
    }
  }
  const weak = N.scoreEvidence({ trustedOutletCount: 1 }, 'en');
  assert.ok(weak.truePct <= 80);
});

test('XSS payload stays data; app.js has no innerHTML assignment', () => {
  const payload = '<script>alert(1)</script><img src=x onerror=alert(2)> kal school band hoga';
  assert.ok(N.extractClaim(payload).includes('<script>')); // data only; UI uses textContent
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.ok(!/\.innerHTML\s*=/.test(app), 'app.js must not assign innerHTML');
  assert.ok(app.includes('textContent'));
});

test('existing scam checker regression still holds', () => {
  const r = C.analyze('mujhe otp do me sbi se hu', 'hinglish');
  assert.strictEqual(r.verdict, 'scam');
  assert.strictEqual(r.score, 90);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
