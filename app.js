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
  var RATE_LIMIT_MSG = {
    en: 'Too many checks — please wait a bit and try again. The rule-based result above still applies.',
    hinglish: 'Bahut zyada checks ho gaye hain — thodi der ruk kar phir try karo. Upar wala rule-based result ab bhi sahi hai.',
    hi: 'बहुत ज़्यादा जांच हो गई हैं — थोड़ी देर रुककर फिर कोशिश करें। ऊपर वाला नियम-आधारित परिणाम अभी भी सही है।'
  };
  function rateLimitText(data) {
    return (data && data.message) || RATE_LIMIT_MSG[lang] || RATE_LIMIT_MSG.hinglish;
  }

  function $(id) { return document.getElementById(id); }
  function ui() { return C.UI[lang]; }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }


  // Redesign marketing copy (hero/sections), switched with the language toggle.
  var COPY = {
    en: { heroEyebrow:'Scam + Fake News Checker', heroTitle:'Before you forward it, check the <em>truth</em>.', chipHelpline:'Cyber helpline', chipOtp:'Never asked here', chipLang:'Hindi · Hinglish · English', statSamples:'ready samples', statModes:'check modes', statKeys:'keys needed to start', dzHint1:'Screenshot is read on your phone — never uploaded', dzHint2:'Text is read from your Instagram / Facebook screenshot', howEyebrow:'How it works', howTitle:'Three steps. Ten seconds. The full truth.', step1Title:'Paste or screenshot', step1Body:'A WhatsApp forward, SMS, job email, link — or an Instagram/Facebook screenshot. Text is read on your phone.', step2Title:'Red flags + sources', step2Body:'Scam patterns, fake links and threatening language are caught. News is matched against fact-check and official sources.', step3Title:'Verdict + what to do', step3Body:'Safe / Suspicious / Scam with a score, or Sach% / Jhuth% with reasons and source links. Plus a clear do / don\'t list.', catchEyebrow:'What it catches', catchTitle:'Everyday fraud, checked in one place.', bentoBank:'“Share the OTP or your account will close” — asking for OTP while posing as the bank is caught as a scam outright.', bentoJob:'Jobs that ask for a registration fee and documents.', bentoLottery:'A prize lure, with a processing fee first.', bentoParcel:'A small customs-duty payment that costs big.', bentoInvest:'Guaranteed returns and fake trading apps.', bentoNews:'Viral news with no source — Sach% / Jhuth% with evidence and sources, and a clear “not verified yet” when evidence is missing.', safetyTitle:'Our safety promise', safetyBody:'This website will never ask for your OTP, PIN, password or bank details. Screenshots never leave your phone. A verdict is guidance, not a guarantee — always confirm on the official app, website or the number printed on your card.', helplineLabel:'Money already gone?' },
    hinglish: { heroEyebrow:'Scam + Fake News Checker', heroTitle:'Forward karne se pehle, <em>sach</em> check karo.', chipHelpline:'Cyber helpline', chipOtp:'Kabhi nahi manga jayega', chipLang:'Hindi · Hinglish · English', statSamples:'ready samples', statModes:'check modes', statKeys:'keys needed to start', dzHint1:'Screenshot phone se hi padha jayega — upload nahi hota', dzHint2:'Instagram / Facebook screenshot ka text padha jayega', howEyebrow:'Kaise kaam karta hai', howTitle:'Teen step. Das second. Poora sach.', step1Title:'Paste ya screenshot', step1Body:'WhatsApp forward, SMS, job email, link — ya Instagram/Facebook ka screenshot. Text phone par hi padha jata hai.', step2Title:'Red flags + sources', step2Body:'Scam patterns, fake links aur dhamki wali bhasha pakdi jati hai. News ko fact-check aur official sources se milaya jata hai.', step3Title:'Verdict + kya karein', step3Body:'Safe / Suspicious / Scam score ke saath, ya Sach% / Jhuth% wajah aur source links ke saath. Saath me clear do / don\'t.', catchEyebrow:'Kya-kya pakadta hai', catchTitle:'Roz wale fraud, ek hi jagah check.', bentoBank:'“OTP do, account band ho jayega” — bank ban kar OTP mangna seedha scam pakda jata hai.', bentoJob:'Registration fee aur documents mangne wali naukri.', bentoLottery:'Jeet ka lalach, pehle processing fee.', bentoParcel:'Customs duty ke naam par chhoti payment, bada nuksan.', bentoInvest:'Guaranteed return aur fake trading app.', bentoNews:'Bina source wali viral khabar — Sach% / Jhuth% saboot aur sources ke saath, aur saboot na mile to saaf “abhi verify nahi hua”.', safetyTitle:'Hamara safety promise', safetyBody:'Ye website aapse kabhi OTP, PIN, password ya bank details nahi mangegi. Screenshot phone se bahar nahi jata. Verdict guidance hai, guarantee nahi — final confirm hamesha official app, website ya card par chhape number se karein.', helplineLabel:'Paisa chala gaya?' },
    hi: { heroEyebrow:'स्कैम + फ़ेक न्यूज़ चेकर', heroTitle:'फ़ॉरवर्ड करने से पहले, <em>सच</em> जांचो।', chipHelpline:'साइबर हेल्पलाइन', chipOtp:'यहाँ कभी नहीं मांगा जाएगा', chipLang:'हिन्दी · हिंग्लिश · English', statSamples:'तैयार सैंपल', statModes:'जांच मोड', statKeys:'शुरू करने हेतु कुंजी', dzHint1:'स्क्रीनशॉट फ़ोन पर ही पढ़ा जाएगा — अपलोड नहीं होता', dzHint2:'Instagram / Facebook स्क्रीनशॉट का टेक्स्ट पढ़ा जाएगा', howEyebrow:'यह कैसे काम करता है', howTitle:'तीन कदम। दस सेकंड। पूरा सच।', step1Title:'पेस्ट या स्क्रीनशॉट', step1Body:'WhatsApp फ़ॉरवर्ड, SMS, नौकरी ईमेल, लिंक — या Instagram/Facebook का स्क्रीनशॉट। टेक्स्ट फ़ोन पर ही पढ़ा जाता है।', step2Title:'रेड फ्लैग + स्रोत', step2Body:'स्कैम पैटर्न, नकली लिंक और धमकी वाली भाषा पकड़ी जाती है। खबर को फ़ैक्ट-चेक और आधिकारिक स्रोतों से मिलाया जाता है।', step3Title:'परिणाम + क्या करें', step3Body:'स्कोर के साथ Safe / Suspicious / Scam, या वजह और स्रोत लिंक के साथ Sach% / Jhuth%। साथ में स्पष्ट do / don\'t सूची।', catchEyebrow:'यह क्या-क्या पकड़ता है', catchTitle:'रोज़ के फ़्रॉड, एक ही जगह जांच।', bentoBank:'“OTP दो, खाता बंद हो जाएगा” — बैंक बनकर OTP मांगना सीधा स्कैम पकड़ा जाता है।', bentoJob:'पंजीकरण शुल्क और दस्तावेज़ मांगने वाली नौकरी।', bentoLottery:'जीत का लालच, पहले प्रोसेसिंग शुल्क।', bentoParcel:'कस्टम ड्यूटी के नाम पर छोटा भुगतान, बड़ा नुकसान।', bentoInvest:'गारंटीड रिटर्न और नकली ट्रेडिंग ऐप।', bentoNews:'बिना स्रोत वाली वायरल खबर — सबूत और स्रोतों के साथ Sach% / Jhuth%, और सबूत न मिले तो स्पष्ट “अभी सत्यापित नहीं हुआ”।', safetyTitle:'हमारा सुरक्षा वादा', safetyBody:'यह वेबसाइट आपसे कभी OTP, PIN, पासवर्ड या बैंक विवरण नहीं मांगेगी। स्क्रीनशॉट फ़ोन से बाहर नहीं जाता। परिणाम मार्गदर्शन है, गारंटी नहीं — अंतिम पुष्टि हमेशा आधिकारिक ऐप, वेबसाइट या कार्ड पर छपे नंबर से करें।', helplineLabel:'पैसे चले गए?' }
  };
  function applyCopy() {
    var c = COPY[lang] || COPY.hinglish;
    Object.keys(c).forEach(function (id) {
      var node = $(id);
      if (!node) return;
      if (id === 'heroTitle') {
        // Fixed in-code copy only (never user text): split around <em> safely.
        node.textContent = '';
        var parts = c[id].split(/<em>|<\/em>/);
        node.appendChild(document.createTextNode(parts[0]));
        var em = document.createElement('em'); em.textContent = parts[1] || '';
        node.appendChild(em);
        node.appendChild(document.createTextNode(parts[2] || ''));
      } else node.textContent = c[id];
    });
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
    applyCopy();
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

  function listSection(parent, title, items, cls) {
    var wrap = el('div', cls || null);
    wrap.appendChild(el('h3', null, title));
    var ul = el('ul');
    items.forEach(function (t) { ul.appendChild(el('li', null, t)); });
    wrap.appendChild(ul);
    parent.appendChild(wrap);
    return wrap;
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
    var scoreBox = el('div', 'score-ring-wrap');
    var ring = el('div', 'score-ring');
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 92 92');
    var track = document.createElementNS(NS, 'circle');
    track.setAttribute('cx', '46'); track.setAttribute('cy', '46'); track.setAttribute('r', '40');
    track.setAttribute('class', 'ring-track'); track.setAttribute('stroke-width', '8');
    var arc = document.createElementNS(NS, 'circle');
    var CIRC = 2 * Math.PI * 40;
    arc.setAttribute('cx', '46'); arc.setAttribute('cy', '46'); arc.setAttribute('r', '40');
    arc.setAttribute('class', 'ring-fill ' + (r.verdict === 'scam' ? 'ring-red' : r.verdict === 'suspicious' ? 'ring-susp' : 'ring-safe'));
    arc.setAttribute('stroke-width', '8');
    arc.setAttribute('stroke-dasharray', String(CIRC));
    arc.setAttribute('stroke-dashoffset', String(CIRC));
    svg.appendChild(track); svg.appendChild(arc);
    ring.appendChild(svg);
    var center = el('div', 'score-center');
    center.appendChild(el('div', 'score-num', String(r.score)));
    center.appendChild(el('small', null, '/ 100'));
    ring.appendChild(center);
    scoreBox.appendChild(ring);
    v.appendChild(scoreBox);
    requestAnimationFrame(function () {
      arc.setAttribute('stroke-dashoffset', String(CIRC * (1 - Math.max(0, Math.min(100, r.score)) / 100)));
    });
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
    var dd = el('div', 'do-dont');
    body.appendChild(dd);
    listSection(dd, u.doTitle, r.doList, 'do-box');
    listSection(dd, u.dontTitle, r.dontList, 'dont-box');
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
      if (r.data && r.data.error === 'rate_limited') {
        box.textContent = rateLimitText(r.data);
      } else if (r.ok && r.data && r.data.mode === 'ai' && r.data.explanation) {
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
      // Pinned exact version + SRI (Security Phase 2): browser refuses the
      // script if CDN bytes differ from this hash. Worker/WASM/lang-data
      // still load from jsdelivr/tessdata per CSP; phone OCR test after deploy.
      s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
      s.integrity = 'sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F';
      s.crossOrigin = 'anonymous';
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
    if (state.notice) body.appendChild(el('div', 'demo-banner', state.notice));
    body.appendChild(el('h3', null, nu.claimChecked));
    body.appendChild(el('div', 'claim-box', state.claim || N.extractClaim(state.text)));
    var patterns = N.patternSignals(state.text, lang);
    var findings = Object.assign({}, state.findings || {}, { patternFlags: patterns });
    var r = state.sourcesChecked || state.demo ? N.scoreEvidence(findings, lang)
      : { verified: false, truePct: null, falsePct: null, confidence: 'low', reasonsTrue: [], reasonsFalse: [], sources: [] };
    if (r.verified) {
      var split = el('div', 'split-bar');
      var st = el('span', 'split-true'); st.style.width = r.truePct + '%';
      var sf = el('span', 'split-false'); sf.style.width = r.falsePct + '%';
      split.appendChild(st); split.appendChild(sf);
      body.appendChild(split);
      var legend = el('div', 'split-legend');
      legend.appendChild(el('span', 'lt', nu.trueChance + ' ' + r.truePct + '%'));
      legend.appendChild(el('span', 'lf', nu.falseChance + ' ' + r.falsePct + '%'));
      body.appendChild(legend);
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
      nv.appendChild(el('p', null, state.sourcesChecked ? (nu.notVerifiedCheckedBody || nu.notVerifiedBody) : nu.notVerifiedBody));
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
        notice: d.error === 'rate_limited' ? rateLimitText(d) : null,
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
