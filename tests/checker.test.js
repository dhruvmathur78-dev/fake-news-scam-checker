/* Automated tests for checker.js — run: node tests/checker.test.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../checker.js');

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok -', name); }
  catch (e) { failed++; console.log('FAIL -', name, '::', e.message); }
}
const byId = id => C.SAMPLES.find(s => s.id === id);

// --- Each scam category sample ---
for (const [id, cat] of [['job','job'],['lottery','lottery'],['bank','bank'],['parcel','parcel'],['investment','investment'],['fakenews','fakenews']]) {
  test(`sample ${id} -> category ${cat}, not safe`, () => {
    const r = C.analyze(byId(id).text, 'en');
    assert.strictEqual(r.category, cat);
    assert.notStrictEqual(r.verdict, 'safe');
    assert.ok(r.flags.length >= 2, 'expected >=2 flags');
    assert.ok(r.senderWants.length > 10 && r.verifySteps.length >= 2);
  });
}
test('scam samples score >=60 (job/lottery/bank/parcel/investment)', () => {
  for (const id of ['job','lottery','bank','parcel','investment']) {
    assert.strictEqual(C.analyze(byId(id).text, 'en').verdict, 'scam', id);
  }
});
test('fake news forward is suspicious (pattern only, neutral)', () => {
  const r = C.analyze(byId('fakenews').text, 'en');
  assert.strictEqual(r.verdict, 'suspicious');
  assert.ok(/does not decide|pattern/i.test(r.senderWants));
});
test('safe sample is safe with score <30 and no flags', () => {
  const r = C.analyze(byId('safe').text, 'en');
  assert.strictEqual(r.verdict, 'safe');
  assert.ok(r.score < 30);
  assert.strictEqual(r.flags.length, 0);
});

// --- Hinglish / Hindi ---
test('Hinglish KYC message is scam with otpAsk+threat', () => {
  const r = C.analyze('aapka account band ho jayega KYC update karo link par click karo OTP batao', 'hinglish');
  assert.strictEqual(r.verdict, 'scam');
  assert.ok(r.flags.some(f => f.id === 'otpAsk'));
  assert.ok(r.flags.some(f => f.id === 'threat'));
  assert.ok(r.verdictLabel.includes('Scam'));
});
test('Hindi Devanagari bank message is scam, Hindi labels', () => {
  const r = C.analyze('प्रिय ग्राहक, आपका खाता बंद हो जाएगा। तुरंत KYC अपडेट करें और OTP बताओ। लिंक पर क्लिक करो।', 'hi');
  assert.strictEqual(r.verdict, 'scam');
  assert.ok(/[ऀ-ॿ]/.test(r.verdictLabel));
  assert.ok(r.flags.length >= 2);
});
test('legit OTP SMS with never-share warning is safe + redacted', () => {
  const r = C.analyze('Dear customer, your OTP for login is 482913. Never share it with anyone. -Your Bank', 'en');
  assert.strictEqual(r.verdict, 'safe');
  assert.ok(!r.flags.some(f => f.id === 'otpAsk'));
  assert.ok(r.sensitiveFound.includes('otp'));
  assert.ok(!r.redactedText.includes('482913'));
});
test('all 3 languages produce localized verdicts for same scam', () => {
  const t = byId('bank').text;
  const labels = ['en','hinglish','hi'].map(l => C.analyze(t, l).verdictLabel);
  assert.strictEqual(new Set(labels).size, 3);
});

// --- Link checks ---
test('extractUrls finds https, www and bare domains, not emails', () => {
  const urls = C.extractUrls('mail me at hr@gmail.com or visit https://example.com/x and www.test.in and sbi-kyc.xyz/verify now');
  assert.ok(urls.some(u => u.includes('example.com')));
  assert.ok(urls.some(u => u.includes('sbi-kyc.xyz')));
  assert.ok(!urls.some(u => u.includes('gmail.com')));
});
test('shortener flagged', () => assert.ok(C.checkLink('https://bit.ly/abc').flags.some(f => f.id === 'shortener')));
test('IP host flagged', () => assert.ok(C.checkLink('http://192.168.1.5/login').flags.some(f => f.id === 'ipHost')));
test('punycode flagged', () => assert.ok(C.checkLink('https://xn--sbi-2ya.example.com').flags.some(f => f.id === 'punycode')));
test('suspicious TLD + http flagged', () => {
  const f = C.checkLink('http://free-prize.xyz/win').flags.map(x => x.id);
  assert.ok(f.includes('badTld') && f.includes('httpOnly'));
});
test('@ trick flagged and real host extracted', () => {
  const r = C.checkLink('https://sbi.co.in@evil-site.com/login');
  assert.strictEqual(r.host, 'evil-site.com');
  assert.ok(r.flags.some(f => f.id === 'atTrick'));
});
test('many subdomains flagged', () => assert.ok(C.checkLink('https://login.secure.verify.bank.example.com').flags.some(f => f.id === 'manySub')));
test('brand impersonation flagged, official domain clean', () => {
  assert.ok(C.checkLink('https://sbi-kyc-update.com').flags.some(f => f.id === 'brandFake'));
  assert.strictEqual(C.checkLink('https://www.sbi.co.in').flags.length, 0);
  assert.strictEqual(C.checkLink('https://www.amazon.in/orders').flags.length, 0);
  assert.strictEqual(C.checkLink('https://uidai.gov.in').flags.length, 0);
});
test('lookalike + apk download flagged', () => {
  assert.ok(C.checkLink('https://amaz0n-offer.com').flags.some(f => f.id === 'lookalike'));
  assert.ok(C.checkLink('https://fastprofit.top/app.apk').flags.some(f => f.id === 'download'));
});
test('bare suspicious link alone raises risk', () => {
  const r = C.analyze('Check this: http://sbi-kyc-update.xyz/verify', 'en');
  assert.ok(r.score >= 30);
  assert.strictEqual(r.links.length, 1);
});

// --- Redaction ---
test('redacts card, aadhaar, password, phone, account', () => {
  const r = C.redactSensitive('card 4111 1111 1111 1111 aadhaar 1234 5678 9012 password: secret123 call 9876543210 account 123456789012');
  for (const secret of ['4111', '1234 5678', 'secret123', '9876543210', '123456789012']) {
    assert.ok(!r.text.includes(secret), 'leaked ' + secret);
  }
  assert.ok(r.found.length >= 3);
});
test('redaction keeps normal text readable', () => {
  const r = C.redactSensitive('Your parcel will arrive tomorrow at 5 pm');
  assert.strictEqual(r.found.length, 0);
  assert.ok(r.text.includes('parcel'));
});

// --- Edge cases ---
test('empty / null input does not crash', () => {
  for (const t of ['', null, undefined, '   ']) {
    const r = C.analyze(t, 'en');
    assert.strictEqual(r.score, 0);
    assert.strictEqual(r.verdict, 'safe');
  }
});
test('very long input truncated at 20000, still analyzed', () => {
  const r = C.analyze('account band ho jayega OTP batao turant '.repeat(2000), 'en');
  assert.strictEqual(r.truncated, true);
  assert.strictEqual(r.verdict, 'scam');
});
test('markup injection stays plain text in result/report (no HTML execution path)', () => {
  const payload = '<script>alert(1)</script><img src=x onerror=alert(2)> OTP batao account band ho jayega';
  const r = C.analyze(payload, 'en');
  assert.ok(r.redactedText.includes('<script>')); // kept as data; UI renders via textContent
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.ok(!/\.innerHTML\s*=/.test(app), 'app.js must not assign innerHTML');
  assert.ok(app.includes('textContent'));
});
test('report text contains verdict, flags, guidance, helpline, redacted msg', () => {
  const r = C.analyze(byId('bank').text + ' OTP is 998877', 'hinglish');
  const rep = C.buildReportText(r, 'hinglish', '25 Dec 2026');
  assert.ok(rep.includes(r.verdictLabel) && rep.includes('1930') && rep.includes('cybercrime.gov.in'));
  assert.ok(!rep.includes('998877'));
});
test('unknown lang falls back to English', () => {
  assert.strictEqual(C.analyze('hello', 'fr').lang, 'en');
});
test('score always within 0..100', () => {
  const r = C.analyze((byId('bank').text + ' ' + byId('investment').text + ' ' + byId('lottery').text), 'en');
  assert.ok(r.score >= 0 && r.score <= 100);
});

// --- Regression: Dhruv's exact example, 2026-12-26 ---
test('OTP ask + bank impersonation is scam (Dhruv example)', () => {
  for (const m of ['mujhe otp do me sbi se hu', 'मुझे OTP दो मैं SBI से हूँ', 'share your otp I am from SBI', 'kisi ko mat batao, mujhe otp do me sbi se hu']) {
    const r = C.analyze(m, 'hinglish');
    assert.strictEqual(r.verdict, 'scam', m + ' => ' + r.verdict + ' ' + r.score);
    assert.ok(r.flags.some(f => f.id === 'otpAsk'));
  }
});
test('OTP ask variants are at least suspicious', () => {
  for (const m of ['mujhe otp chahiye', 'otp dedo', 'cvv number do', 'apna pin batao']) {
    assert.ok(C.analyze(m, 'hinglish').score >= 30, m);
  }
});
test('genuine OTP safety warning stays safe', () => {
  assert.strictEqual(C.analyze('Your OTP is 482913. Never share your OTP with anyone. -SBI', 'en').verdict, 'safe');
  assert.strictEqual(C.analyze('otp mat batao kisi ko, bank kabhi otp nahi mangta', 'hinglish').verdict, 'safe');
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
