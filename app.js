/* Fake News / Scam Message Checker — UI (Updates 1-5).
 * All user text is rendered with textContent (no innerHTML) to prevent XSS.
 * Works standalone (file:// / GitHub Pages). AI explanation is optional and
 * only works when the optional backend (server.py) is running with a key. */
(function () {
  'use strict';
  var C = window.ScamChecker;
  var N = window.NewsChecker;
  var lang = 'hinglish';
  var mode = 'scam';
  var lastResult = null;
  var lastNews = null; // {text, demo, findings, explanation}
  var HISTORY_KEY = 'fnsCheckerHistoryV1';

  function $(id) { return document.getElementById(id); }
  function ui() { return C.UI[lang]; }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function applyLanguage() {
    var u = ui();
    document.documentElement.lang = lang === 'hi' ? 'hi' : 'en';
    $('appTitle').textContent = u.appTitle;
    $('tagline').textContent = u.tagline;
    $('pasteLabel').textContent = u.pasteLabel;
    $('msgInput').placeholder = u.placeholder;
    $('checkBtn').textContent = u.checkBtn;
    $('clearBtn').textContent = u.clearBtn;
    $('samplesLabel').textContent = u.samplesLabel;
    $('screenshotLabel').textContent = u.screenshotLabel;
    $('screenshotBtn').textContent = u.screenshotBtn;
    $('neverAsk').textContent = u.neverAsk;
    $('historyTitle').textContent = u.historyTitle;
    $('historyClear').textContent = u.historyClear;
    $('aiBtn').textContent = u.aiBtn;
    $('reportBtn').textContent = u.reportBtn;
    $('reportTxtBtn').textContent = u.reportTxtBtn;
    $('aiNote').textContent = u.aiNote;
    $('guidance').textContent = u.guidance;
    $('helpline').textContent = u.helpline;
    $('modeBadge').textContent = lastResult && lastResult.mode === 'ai' ? u.modeAI : u.modeRule;
    document.querySelectorAll('.lang-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-lang') === lang);
    });
    $('tabScam').textContent = N.UI[lang].tabScam;
    $('tabNews').textContent = N.UI[lang].tabNews;
    $('newsTitle').textContent = N.UI[lang].newsTitle;
    $('newsPasteLabel').textContent = N.UI[lang].newsPasteLabel;
    $('newsInput').placeholder = N.UI[lang].newsPlaceholder;
    $('newsCheckBtn').textContent = N.UI[lang].newsCheckBtn;
    $('newsClearBtn').textContent = u.clearBtn;
    $('newsSamplesLabel').textContent = N.UI[lang].newsSamplesLabel;
    $('newsScreenshotLabel').textContent = u.screenshotLabel;
    $('newsScreenshotBtn').textContent = u.screenshotBtn;
    $('newsScreenshotNote').textContent = N.UI[lang].screenshotNote;
    renderSamples();
    renderNewsSamples();
    updateCharCount();
    updateNewsCharCount();
    renderHistory();
    if (lastResult) renderResult(C.analyze($('msgInput').value, lang), false);
    if (lastNews) renderNewsResult(lastNews, false);
  }

  function renderSamples() {
    var box = $('samples');
    box.textContent = '';
    C.SAMPLES.forEach(function (s) {
      var b = el('button', 'chip', s.label[lang] || s.label.en);
      b.type = 'button';
      b.addEventListener('click', function () {
        $('msgInput').value = s.text;
        updateCharCount();
        runCheck();
      });
      box.appendChild(b);
    });
  }

  function updateCharCount() {
    var n = $('msgInput').value.length;
    $('charCount').textContent = n + ' ' + ui().chars;
    var red = C.redactSensitive($('msgInput').value);
    var w = $('sensitiveWarn');
    if (red.found.length && n > 0) { w.textContent = ui().sensitiveWarn; w.hidden = false; }
    else w.hidden = true;
  }

  function listSection(parent, title, items) {
    parent.appendChild(el('h3', null, title));
    var ul = el('ul');
    items.forEach(function (t) { ul.appendChild(el('li', null, t)); });
    parent.appendChild(ul);
  }

  function renderResult(r, save) {
    lastResult = r;
    var u = ui();
    var card = $('resultCard');
    var body = $('resultBody');
    body.textContent = '';
    body.className = 'result';
    card.hidden = false;
    $('modeBadge').textContent = r.mode === 'ai' ? u.modeAI : u.modeRule;

    var v = el('div', 'verdict ' + r.verdict);
    var left = el('div');
    left.appendChild(el('div', 'v-label', r.verdictLabel));
    left.appendChild(el('span', 'cat-chip', u.category + ': ' + r.categoryLabel));
    v.appendChild(left);
    var scoreBox = el('div');
    scoreBox.appendChild(el('div', 'score-num', String(r.score)));
    scoreBox.appendChild(el('div', 'muted small', u.riskScore + ' /100'));
    v.appendChild(scoreBox);
    var bar = el('div', 'score-bar');
    var fill = el('div', 'score-fill fill-' + r.verdict);
    fill.style.width = r.score + '%';
    bar.appendChild(fill);
    v.appendChild(bar);
    body.appendChild(v);

    if (r.truncated) body.appendChild(el('p', 'warn', u.tooLongWarn));
    if (r.sensitiveFound.length) body.appendChild(el('p', 'warn', u.sensitiveWarn));

    body.appendChild(el('h3', null, u.redFlags + ' (' + r.flags.length + ')'));
    if (!r.flags.length) body.appendChild(el('p', 'muted', u.noFlags));
    r.flags.forEach(function (f) {
      var d = el('div', 'flag');
      d.appendChild(el('b', null, '⚠ ' + f.title));
      d.appendChild(el('span', null, f.desc));
      body.appendChild(d);
    });

    body.appendChild(el('h3', null, u.linksTitle));
    if (!r.links.length) body.appendChild(el('p', 'muted', u.noLinks));
    r.links.forEach(function (l) {
      var d = el('div', 'link-item');
      d.appendChild(el('div', 'host', l.host));
      d.appendChild(el('div', 'muted small', l.url));
      if (!l.flags.length) d.appendChild(el('p', 'muted', u.linkOk));
      var ul = el('ul');
      l.flags.forEach(function (f) { ul.appendChild(el('li', null, f.title)); });
      d.appendChild(ul);
      body.appendChild(d);
    });

    body.appendChild(el('h3', null, u.senderWants));
    body.appendChild(el('p', null, r.senderWants));
    listSection(body, u.doTitle, r.doList);
    listSection(body, u.dontTitle, r.dontList);
    listSection(body, u.verifyTitle, r.verifySteps);
    body.appendChild(el('p', 'muted small', u.guidance));
    body.appendChild(el('p', 'muted small', u.helpline));

    $('aiBox').hidden = true;
    $('aiBox').textContent = '';
    if (save) saveHistory(r);
  }

  function runCheck() {
    var text = $('msgInput').value;
    var warn = $('inputWarn');
    if (!text.trim()) { warn.textContent = ui().emptyWarn; warn.hidden = false; return; }
    warn.hidden = true;
    renderResult(C.analyze(text, lang), true);
    $('resultCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---- History (localStorage, redacted snippets only) ----
  function loadHistory() {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); } catch (e) { return []; }
  }
  function storeHistory(items) {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 50))); } catch (e) { /* storage full/blocked: ignore */ }
  }
  function saveHistory(r) {
    var items = loadHistory();
    items.unshift({
      id: Date.now(),
      date: new Date().toISOString(),
      verdict: r.verdict, score: r.score, category: r.category,
      categoryLabel: r.categoryLabel,
      snippet: r.redactedText.replace(/\s+/g, ' ').slice(0, 140)
    });
    storeHistory(items);
    renderHistory();
  }
  function renderHistory() {
    var box = $('historyList');
    box.textContent = '';
    var items = loadHistory();
    if (!items.length) { box.appendChild(el('p', 'muted', ui().historyEmpty)); return; }
    items.forEach(function (it) {
      var row = el('div', 'history-item');
      var grow = el('div', 'grow');
      var head = el('div');
      head.appendChild(el('span', 'pill ' + it.verdict, it.verdict.toUpperCase() + ' ' + it.score + '/100'));
      head.appendChild(el('span', 'muted small', '  ' + it.categoryLabel + ' · ' + new Date(it.date).toLocaleString()));
      grow.appendChild(head);
      grow.appendChild(el('div', 'snippet', it.snippet));
      row.appendChild(grow);
      var del = el('button', 'btn secondary small-btn', ui().deleteBtn);
      del.type = 'button';
      del.addEventListener('click', function () {
        storeHistory(loadHistory().filter(function (x) { return x.id !== it.id; }));
        renderHistory();
      });
      row.appendChild(del);
      box.appendChild(row);
    });
  }

  // ---- Report: print-to-PDF + .txt download ----
  function reportText() {
    return C.buildReportText(lastResult, lang, new Date().toLocaleString());
  }
  $('reportBtn').addEventListener('click', function () {
    if (!lastResult) return;
    $('printReport').textContent = reportText();
    window.print();
  });
  $('reportTxtBtn').addEventListener('click', function () {
    if (!lastResult) return;
    var blob = new Blob([reportText()], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'scam-check-report.txt';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  });

  // ---- Optional AI explanation via own backend (Update 2) ----
  $('aiBtn').addEventListener('click', function () {
    if (!lastResult) return;
    var btn = $('aiBtn');
    var box = $('aiBox');
    btn.disabled = true;
    box.hidden = false;
    box.textContent = ui().aiLoading;
    fetch('/api/ai-explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: lastResult.redactedText.slice(0, 6000),
        lang: lang,
        verdict: lastResult.verdict,
        score: lastResult.score,
        category: lastResult.category,
        flags: lastResult.flags.map(function (f) { return f.id; })
      })
    }).then(function (res) {
      return res.json().then(function (data) { return { ok: res.ok, data: data }; });
    }).then(function (r) {
      if (r.ok && r.data && r.data.mode === 'ai' && r.data.explanation) {
        lastResult.mode = 'ai';
        lastResult.aiExplanation = r.data.explanation;
        $('modeBadge').textContent = ui().modeAI;
        box.textContent = r.data.explanation;
      } else {
        box.textContent = ui().aiFail;
      }
    }).catch(function () {
      box.textContent = ui().aiFail;
    }).finally(function () { btn.disabled = false; });
  });

  // ---- Screenshot OCR in browser (Update 3). Image never leaves device. ----
  var tesseractLoading = null;
  function loadTesseract() {
    if (window.Tesseract) return Promise.resolve();
    if (tesseractLoading) return tesseractLoading;
    tesseractLoading = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
    return tesseractLoading;
  }
  $('ocrFile').addEventListener('change', function (ev) {
    var file = ev.target.files && ev.target.files[0];
    if (!file) return;
    var status = $('ocrStatus');
    status.textContent = ui().ocrReading;
    loadTesseract().then(function () {
      return window.Tesseract.recognize(file, 'eng+hin', {
        logger: function (m) {
          if (m && m.status === 'recognizing text' && typeof m.progress === 'number') {
            status.textContent = ui().ocrReading + ' ' + Math.round(m.progress * 100) + '%';
          }
        }
      });
    }).then(function (res) {
      var text = (res && res.data && res.data.text || '').trim();
      if (!text) throw new Error('empty OCR');
      $('msgInput').value = text;
      updateCharCount();
      status.textContent = ui().ocrDone;
    }).catch(function () {
      status.textContent = ui().ocrFail;
    }).finally(function () { ev.target.value = ''; });
  });


  // ---- Update 5: News Sach/Jhuth mode ----
  function setMode(m) {
    mode = m;
    $('tabScam').classList.toggle('active', m === 'scam');
    $('tabNews').classList.toggle('active', m === 'news');
    $('tabScam').setAttribute('aria-selected', m === 'scam' ? 'true' : 'false');
    $('tabNews').setAttribute('aria-selected', m === 'news' ? 'true' : 'false');
    $('scamSection').hidden = m !== 'scam';
    $('resultCard').hidden = m !== 'scam' || !lastResult;
    $('newsSection').hidden = m !== 'news';
    $('newsResultCard').hidden = m !== 'news' || !lastNews;
  }
  function renderNewsSamples() {
    var box = $('newsSamples');
    if (!box) return;
    box.textContent = '';
    N.SAMPLES.forEach(function (s) {
      var b = el('button', 'chip', s.label[lang] || s.label.en);
      b.type = 'button';
      b.addEventListener('click', function () {
        $('newsInput').value = s.text;
        updateNewsCharCount();
        runNewsCheck(s);
      });
      box.appendChild(b);
    });
  }
  function updateNewsCharCount() {
    var input = $('newsInput');
    if (!input) return;
    var n = input.value.length;
    $('newsCharCount').textContent = n + ' ' + ui().chars;
    var red = C.redactSensitive(input.value);
    var w = $('newsSensitiveWarn');
    if (red.found.length && n > 0) { w.textContent = ui().sensitiveWarn; w.hidden = false; }
    else w.hidden = true;
  }
  function safeUrl(u) {
    try {
      var parsed = new URL(String(u || ''));
      return (parsed.protocol === 'https:' || parsed.protocol === 'http:') ? parsed.href : null;
    } catch (e) { return null; }
  }
  function pctBox(kind, label, pct) {
    var box = el('div', 'pct-box ' + kind);
    box.appendChild(el('div', null, label));
    box.appendChild(el('div', 'pct-num', pct + '%'));
    var bar = el('div', 'pct-bar');
    var fill = el('div', 'pct-fill fill-' + kind);
    fill.style.width = pct + '%';
    bar.appendChild(fill);
    box.appendChild(bar);
    return box;
  }
  function renderNewsResult(state, save) {
    lastNews = state;
    var nu = N.UI[lang];
    var card = $('newsResultCard');
    var body = $('newsResultBody');
    body.textContent = '';
    body.className = 'result';
    card.hidden = mode !== 'news';
    if (state.demo) body.appendChild(el('div', 'demo-banner', nu.demoBanner));
    body.appendChild(el('h3', null, nu.claimChecked));
    body.appendChild(el('div', 'claim-box', state.claim || N.extractClaim(state.text)));
    var patterns = N.patternSignals(state.text, lang);
    var findings = Object.assign({}, state.findings || {}, { patternFlags: patterns });
    var r = state.sourcesChecked || state.demo ? N.scoreEvidence(findings, lang)
      : { verified: false, truePct: null, falsePct: null, confidence: 'low', reasonsTrue: [], reasonsFalse: [], sources: [] };
    if (r.verified) {
      var grid = el('div', 'pct-grid');
      grid.appendChild(pctBox('true', nu.trueChance, r.truePct));
      grid.appendChild(pctBox('false', nu.falseChance, r.falsePct));
      body.appendChild(grid);
      body.appendChild(el('p', 'muted', nu.confidence + ': ' +
        (r.confidence === 'high' ? nu.confHigh : r.confidence === 'medium' ? nu.confMedium : nu.confLow)));
      if (r.reasonsTrue.length) listSection(body, nu.reasonsTrue, r.reasonsTrue);
      if (r.reasonsFalse.length) listSection(body, nu.reasonsFalse, r.reasonsFalse);
    } else {
      var nv = el('div', 'not-verified');
      nv.appendChild(el('div', 'v-label', nu.notVerified));
      nv.appendChild(el('p', null, nu.notVerifiedBody));
      body.appendChild(nv);
      body.appendChild(el('h3', null, nu.preliminary));
      if (!patterns.length) body.appendChild(el('p', 'muted', nu.noSignals));
      patterns.forEach(function (f) {
        var d = el('div', 'flag');
        d.appendChild(el('b', null, '⚠ ' + f.title));
        body.appendChild(d);
      });
    }
    if (state.explanation) {
      body.appendChild(el('h3', null, ui().modeAI));
      body.appendChild(el('p', null, state.explanation));
    }
    body.appendChild(el('h3', null, nu.sourcesTitle));
    var sources = (state.findings && state.findings.sources) || r.sources || [];
    if (!sources.length) body.appendChild(el('p', 'muted', nu.noSources));
    sources.forEach(function (src) {
      var d = el('div', 'source-item');
      var href = safeUrl(src.url);
      if (href) {
        var a = el('a', null, src.publisher || href);
        a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
        d.appendChild(a);
      } else {
        d.appendChild(el('b', null, src.publisher || 'Source'));
      }
      if (src.title) d.appendChild(el('div', null, src.title));
      if (src.date) d.appendChild(el('div', 'muted small', src.date));
      body.appendChild(d);
    });
    body.appendChild(el('p', 'muted small', nu.pctNote));
    body.appendChild(el('p', 'muted small', nu.screenshotNote));
    if (save) {
      var items = loadHistory();
      items.unshift({
        id: Date.now(), date: new Date().toISOString(),
        verdict: r.verified ? (r.falsePct >= 60 ? 'scam' : r.truePct >= 60 ? 'safe' : 'suspicious') : 'suspicious',
        score: r.verified ? r.falsePct : 0,
        category: 'news', categoryLabel: nu.tabNews + (state.demo ? ' (demo)' : ''),
        snippet: C.redactSensitive(state.text).text.replace(/\s+/g, ' ').slice(0, 140)
      });
      storeHistory(items);
      renderHistory();
    }
  }
  function runNewsCheck(demoSample) {
    var text = $('newsInput').value;
    var warn = $('newsInputWarn');
    if (!text.trim()) { warn.textContent = N.UI[lang].emptyWarn; warn.hidden = false; return; }
    warn.hidden = true;
    if (demoSample) {
      renderNewsResult({ text: text, demo: true, sourcesChecked: false,
        claim: N.extractClaim(text), findings: demoSample.demoFindings }, true);
      $('newsResultCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    var btn = $('newsCheckBtn');
    btn.disabled = true;
    btn.textContent = N.UI[lang].checking;
    fetch('/api/news-check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: C.redactSensitive(text).text.slice(0, 6000), lang: lang })
    }).then(function (res) {
      return res.json().then(function (data) { return { ok: res.ok, data: data }; });
    }).then(function (r) {
      var d = r.data || {};
      renderNewsResult({ text: text, demo: false,
        sourcesChecked: !!(r.ok && d.sourcesChecked),
        claim: d.claim || N.extractClaim(text),
        findings: d.findings || {}, explanation: d.explanation || null }, true);
    }).catch(function () {
      renderNewsResult({ text: text, demo: false, sourcesChecked: false,
        claim: N.extractClaim(text), findings: {} }, true);
    }).finally(function () {
      btn.disabled = false;
      btn.textContent = N.UI[lang].newsCheckBtn;
      $('newsResultCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
  $('newsOcrFile').addEventListener('change', function (ev) {
    var file = ev.target.files && ev.target.files[0];
    if (!file) return;
    var status = $('newsOcrStatus');
    status.textContent = ui().ocrReading;
    loadTesseract().then(function () {
      return window.Tesseract.recognize(file, 'eng+hin', {
        logger: function (m) {
          if (m && m.status === 'recognizing text' && typeof m.progress === 'number') {
            status.textContent = ui().ocrReading + ' ' + Math.round(m.progress * 100) + '%';
          }
        }
      });
    }).then(function (res) {
      var text = (res && res.data && res.data.text || '').trim();
      if (!text) throw new Error('empty OCR');
      $('newsInput').value = text;
      updateNewsCharCount();
      status.textContent = ui().ocrDone;
    }).catch(function () {
      status.textContent = ui().ocrFail;
    }).finally(function () { ev.target.value = ''; });
  });

  // ---- Wire up ----
  document.querySelectorAll('.lang-btn').forEach(function (b) {
    b.addEventListener('click', function () { lang = b.getAttribute('data-lang'); applyLanguage(); });
  });
  $('checkBtn').addEventListener('click', runCheck);
  $('clearBtn').addEventListener('click', function () {
    $('msgInput').value = '';
    $('resultCard').hidden = true;
    lastResult = null;
    $('modeBadge').textContent = ui().modeRule;
    updateCharCount();
  });
  $('msgInput').addEventListener('input', updateCharCount);
  $('historyClear').addEventListener('click', function () { storeHistory([]); renderHistory(); });
  $('tabScam').addEventListener('click', function () { setMode('scam'); });
  $('tabNews').addEventListener('click', function () { setMode('news'); });
  $('newsCheckBtn').addEventListener('click', function () { runNewsCheck(null); });
  $('newsClearBtn').addEventListener('click', function () {
    $('newsInput').value = '';
    $('newsResultCard').hidden = true;
    lastNews = null;
    updateNewsCharCount();
  });
  $('newsInput').addEventListener('input', updateNewsCharCount);

  applyLanguage();

  // Standalone preview can preload a sample: window.__PRELOAD_SAMPLE = 'bank'
  var preloadNews = window.__PRELOAD_NEWS_DEMO;
  if (preloadNews) {
    var ns = N.SAMPLES.filter(function (x) { return x.id === preloadNews; })[0];
    if (ns) {
      setMode('news');
      $('newsInput').value = ns.text;
      updateNewsCharCount();
      renderNewsResult({ text: ns.text, demo: true, sourcesChecked: false,
        claim: N.extractClaim(ns.text), findings: ns.demoFindings }, false);
    }
  }
  var preload = window.__PRELOAD_SAMPLE;
  if (preload) {
    var s = C.SAMPLES.filter(function (x) { return x.id === preload; })[0];
    if (s) { $('msgInput').value = s.text; updateCharCount(); renderResult(C.analyze(s.text, lang), false); }
  }
})();
