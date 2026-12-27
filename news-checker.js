/*
 * News Sach/Jhuth Checker — evidence scoring core (Update 5).
 * Pure, dependency-free, testable in Node and usable in the browser.
 * No network calls here. Percentages are EVIDENCE confidence, not absolute
 * truth: they are computed only from structured source findings passed in.
 * With thin/no evidence the result is "not verified yet" and no % is shown.
 */
(function (global) {
  'use strict';

  var LANGS = ['en', 'hinglish', 'hi'];
  function normalizeLang(lang) { return LANGS.indexOf(lang) !== -1 ? lang : 'en'; }
  function loc(obj, lang) { return obj[lang] || obj.en; }

  var UI = {
    en: {
      tabScam: 'Scam Message Check', tabNews: 'News Sach/Jhuth Check',
      newsTitle: 'Check a news claim against sources',
      newsPasteLabel: 'Paste the news text or link here',
      newsPlaceholder: 'Paste the news / viral post text or link here… (screenshot text also works)',
      newsCheckBtn: 'Check news with sources',
      newsSamplesLabel: 'Try a sample (demo sources):',
      demoBanner: 'Demo sources — this shows how a source-checked result looks. Real source checking starts after the API keys are added on the backend.',
      claimChecked: 'Claim checked',
      trueChance: 'Chances the news is TRUE',
      falseChance: 'Chances the news is FALSE',
      notVerified: 'Not verified yet — not enough evidence',
      notVerifiedBody: 'Sources could not be checked yet (API keys pending on the backend), or not enough trusted sources were found. No percentage is shown, because inventing one would be wrong. The signals below are pattern-based only, NOT source-verified.',
      notVerifiedCheckedBody: 'Sources were checked, but no strong evidence was found for this claim — no published fact-check and no official confirmation. This often happens with future or prediction claims. No percentage is shown, because inventing one would be wrong. The AI explanation and sources below show what was actually found.',
      reasonsTrue: 'Why it may be true',
      reasonsFalse: 'Why it may be false',
      sourcesTitle: 'Sources checked',
      noSources: 'No sources to show yet.',
      confidence: 'Evidence confidence',
      confHigh: 'High', confMedium: 'Medium', confLow: 'Low',
      preliminary: 'Preliminary signals (pattern only, not source-verified)',
      noSignals: 'No sensational / no-source patterns found in the wording. That alone does not prove the news is true.',
      pctNote: 'Percentage = confidence from evidence found in sources, not a guarantee of absolute truth. Always open the sources and confirm.',
      checking: 'Checking sources…',
      screenshotNote: 'Screenshot: only the text read from it is checked. Where the photo first came from (reverse image search) is not checked.',
      emptyWarn: 'Please paste the news text first.'
    },
    hinglish: {
      tabScam: 'Scam Message Check', tabNews: 'News Sach/Jhuth Check',
      newsTitle: 'News ko sources se check karo',
      newsPasteLabel: 'News ka text ya link yahan paste karo',
      newsPlaceholder: 'News / viral post ka text ya link yahan paste karo… (screenshot ka text bhi chalega)',
      newsCheckBtn: 'Sources se news check karo',
      newsSamplesLabel: 'Sample try karo (demo sources):',
      demoBanner: 'Demo sources — ye dikhata hai ki source-checked result kaisa dikhega. Asli source checking backend par API keys lagne ke baad shuru hogi.',
      claimChecked: 'Jo daava check hua',
      trueChance: 'News ke SACH hone ke chances',
      falseChance: 'News ke JHUTH hone ke chances',
      notVerified: 'Abhi verify nahi hua — saboot kam hai',
      notVerifiedBody: 'Sources abhi check nahi ho paye (backend par API keys pending hain), ya bharosemand sources kaafi nahi mile. Percentage nahi dikhaya gaya, kyunki bina saboot % banana galat hoga. Neeche wale signals sirf pattern-based hain, source-verified NAHI hain.',
      notVerifiedCheckedBody: 'Sources check ho gaye, lekin is daave ke liye mazboot saboot nahi mila — na koi published fact-check, na official confirmation. Future ya prediction wale daavon par aisa aksar hota hai. Percentage nahi dikhaya gaya, kyunki bina saboot % banana galat hoga. Neeche AI explanation aur sources me dikh raha hai ki asal me kya mila.',
      reasonsTrue: 'Sach ho sakti hai, kyunki',
      reasonsFalse: 'Jhuth ho sakti hai, kyunki',
      sourcesTitle: 'Jo sources check hue',
      noSources: 'Abhi dikhane ke liye koi source nahi hai.',
      confidence: 'Saboot par bharosa',
      confHigh: 'Zyada', confMedium: 'Beech ka', confLow: 'Kam',
      preliminary: 'Shuruaati signals (sirf pattern, source-verified nahi)',
      noSignals: 'Wording me sensational / bina-source wala pattern nahi mila. Sirf isse news sach sabit nahi hoti.',
      pctNote: 'Percentage = sources me mile saboot par bharosa, sach ki guarantee nahi. Hamesha sources kholkar confirm karo.',
      checking: 'Sources check ho rahe hain…',
      screenshotNote: 'Screenshot: sirf usse padha gaya text check hota hai. Photo pehle kahan se aayi (reverse image search) check nahi hota.',
      emptyWarn: 'Pehle news ka text paste karo.'
    },
    hi: {
      tabScam: 'स्कैम मैसेज चेक', tabNews: 'न्यूज़ सच/झूठ चेक',
      newsTitle: 'न्यूज़ को स्रोतों से जांचें',
      newsPasteLabel: 'न्यूज़ का टेक्स्ट या लिंक यहाँ पेस्ट करें',
      newsPlaceholder: 'न्यूज़ / वायरल पोस्ट का टेक्स्ट या लिंक यहाँ पेस्ट करें… (स्क्रीनशॉट का टेक्स्ट भी चलेगा)',
      newsCheckBtn: 'स्रोतों से न्यूज़ जांचें',
      newsSamplesLabel: 'सैंपल आज़माएँ (डेमो स्रोत):',
      demoBanner: 'डेमो स्रोत — यह दिखाता है कि स्रोत-जांचा परिणाम कैसा दिखेगा। असली स्रोत जांच बैकएंड पर API कुंजियाँ लगने के बाद शुरू होगी।',
      claimChecked: 'जो दावा जांचा गया',
      trueChance: 'न्यूज़ के सच होने की संभावना',
      falseChance: 'न्यूज़ के झूठ होने की संभावना',
      notVerified: 'अभी सत्यापित नहीं हुआ — सबूत कम है',
      notVerifiedBody: 'स्रोत अभी जांचे नहीं जा सके (बैकएंड पर API कुंजियाँ बाकी हैं), या भरोसेमंद स्रोत पर्याप्त नहीं मिले। प्रतिशत नहीं दिखाया गया, क्योंकि बिना सबूत प्रतिशत बनाना गलत होगा। नीचे के संकेत केवल पैटर्न-आधारित हैं, स्रोत-सत्यापित नहीं हैं।',
      notVerifiedCheckedBody: 'स्रोत जांचे गए, लेकिन इस दावे के लिए मजबूत सबूत नहीं मिला — न कोई प्रकाशित फैक्ट-चेक, न आधिकारिक पुष्टि। भविष्य या भविष्यवाणी वाले दावों पर ऐसा अक्सर होता है। प्रतिशत नहीं दिखाया गया, क्योंकि बिना सबूत प्रतिशत बनाना गलत होगा। नीचे AI स्पष्टीकरण और स्रोतों में दिख रहा है कि असल में क्या मिला।',
      reasonsTrue: 'सच हो सकती है, क्योंकि',
      reasonsFalse: 'झूठ हो सकती है, क्योंकि',
      sourcesTitle: 'जो स्रोत जांचे गए',
      noSources: 'अभी दिखाने के लिए कोई स्रोत नहीं है।',
      confidence: 'सबूत पर भरोसा',
      confHigh: 'ज़्यादा', confMedium: 'बीच का', confLow: 'कम',
      preliminary: 'शुरुआती संकेत (केवल पैटर्न, स्रोत-सत्यापित नहीं)',
      noSignals: 'शब्दों में सनसनीखेज / बिना-स्रोत वाला पैटर्न नहीं मिला। केवल इससे न्यूज़ सच साबित नहीं होती।',
      pctNote: 'प्रतिशत = स्रोतों में मिले सबूत पर भरोसा, सच की गारंटी नहीं। हमेशा स्रोत खोलकर पुष्टि करें।',
      checking: 'स्रोत जांचे जा रहे हैं…',
      screenshotNote: 'स्क्रीनशॉट: केवल उससे पढ़ा गया टेक्स्ट जांचा जाता है। फोटो पहले कहाँ से आई (रिवर्स इमेज सर्च) जांचा नहीं जाता।',
      emptyWarn: 'पहले न्यूज़ का टेक्स्ट पेस्ट करें।'
    }
  };

  // ---- Claim extraction fallback (no AI): first meaningful sentence ----
  function extractClaim(text) {
    var t = String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, 2000);
    if (!t) return '';
    var parts = t.split(/(?<=[.!?।])\s+/).filter(function (p) { return p.trim().length >= 15; });
    // Skip sensational headline fragments like "BREAKING NEWS!!!" — the claim
    // is the first substantive sentence after them.
    var substantive = parts.filter(function (p) {
      var clean = p.replace(/[!\s]/g, '');
      return clean.length >= 40 && !/^(breaking|viral|forward|share|alert)/i.test(p.trim());
    });
    var claim = (substantive[0] || parts[0] || t).trim()
      .replace(/^(breaking news|breaking|viral news)\s*[!:\-]\s*/i, '');
    return claim.slice(0, 300);
  }

  // ---- Pattern signals from wording only (NOT source verification) ----
  var PATTERNS = [
    { id: 'sensational', weight: 6, test: function (t) {
        var bangs = (t.match(/!/g) || []).length;
        var letters = t.replace(/[^A-Za-z]/g, '');
        var caps = t.replace(/[^A-Z]/g, '').length;
        return bangs >= 3 || (letters.length >= 30 && caps / letters.length > 0.6) ||
          /\b(breaking|shocking|badi khabar|viral sach)\b/i.test(t);
      },
      title: { en: 'Sensational style (BREAKING / CAPS / many !!!)', hinglish: 'Sensational style (BREAKING / CAPS / bahut !!!)', hi: 'सनसनीखेज शैली (BREAKING / CAPS / बहुत !!!)' } },
    { id: 'noSource', weight: 6, test: function (t) {
        return /\b(media (nahi|nahin) dikhayegi|andar ki khabar|sach chhupaya|sources? say|forwarded many times)\b/i.test(t) ||
          /(मीडिया नहीं दिखाएगी|सच छिपाया|अंदर की खबर)/.test(t);
      },
      title: { en: 'No named source / "media is hiding this"', hinglish: 'Source ka naam nahi / "media chhupa rahi hai"', hi: 'स्रोत का नाम नहीं / "मीडिया छिपा रही है"' } },
    { id: 'forwardPressure', weight: 6, test: function (t) {
        return /\b(sabko|sabhi ko|everyone|all groups?)\b[^.]{0,30}\b(bhejo|forward|share)\b/i.test(t) ||
          /\b(forward|share)\b[^.]{0,30}\b(\d+\s*(people|logo|logon|groups?)|sabko|everyone)\b/i.test(t) ||
          /(सबको|सभी को)\s*(भेजो|भेजें|फॉरवर्ड)/.test(t);
      },
      title: { en: 'Pressure to forward to everyone', hinglish: 'Sabko forward karne ka pressure', hi: 'सबको फॉरवर्ड करने का दबाव' } }
  ];

  function patternSignals(text, lang) {
    lang = normalizeLang(lang);
    var t = String(text == null ? '' : text);
    return PATTERNS.filter(function (p) { return p.test(t); })
      .map(function (p) { return { id: p.id, weight: p.weight, title: loc(p.title, lang) }; });
  }

  var REASONS = {
    factFalse: { en: 'A fact-checker has rated this claim FALSE ({who}).', hinglish: 'Ek fact-checker ne is daave ko JHUTH (false) bataya hai ({who}).', hi: 'एक फैक्ट-चेकर ने इस दावे को झूठ (false) बताया है ({who})।' },
    factMisleading: { en: 'A fact-checker has rated this claim MISLEADING ({who}).', hinglish: 'Ek fact-checker ne is daave ko gumrah karne wala (misleading) bataya hai ({who}).', hi: 'एक फैक्ट-चेकर ने इस दावे को गुमराह करने वाला (misleading) बताया है ({who})।' },
    factTrue: { en: 'A fact-checker has rated this claim TRUE ({who}).', hinglish: 'Ek fact-checker ne is daave ko SACH (true) bataya hai ({who}).', hi: 'एक फैक्ट-चेकर ने इस दावे को सच (true) बताया है ({who})।' },
    factMixed: { en: 'Fact-checkers give a MIXED rating — part true, part not ({who}).', hinglish: 'Fact-checkers ki rating MIXED hai — kuch hissa sach, kuch nahi ({who}).', hi: 'फैक्ट-चेकर्स की रेटिंग मिश्रित है — कुछ हिस्सा सच, कुछ नहीं ({who})।' },
    officialConfirm: { en: 'An official source confirms this.', hinglish: 'Ek official (sarkari/company) source iski pushti karta hai.', hi: 'एक आधिकारिक (सरकारी/कंपनी) स्रोत इसकी पुष्टि करता है।' },
    officialDeny: { en: 'An official source denies / calls this fake.', hinglish: 'Ek official source isse inkaar karta hai / fake batata hai.', hi: 'एक आधिकारिक स्रोत इससे इनकार करता है / फेक बताता है।' },
    outlets: { en: '{n} independent trusted news outlets report the same facts.', hinglish: '{n} alag-alag bharosemand news outlets yahi khabar de rahe hain.', hi: '{n} अलग-अलग भरोसेमंद न्यूज़ आउटलेट यही खबर दे रहे हैं।' },
    oneOutlet: { en: 'One trusted news outlet reports this; more confirmation would help.', hinglish: 'Ek bharosemand news outlet ye khabar de raha hai; aur pushti mile to behtar.', hi: 'एक भरोसेमंद न्यूज़ आउटलेट यह खबर दे रहा है; और पुष्टि मिले तो बेहतर।' },
    onlySocial: { en: 'This is found only on social media posts, not in trusted news outlets.', hinglish: 'Ye sirf social media posts par mila, bharosemand news outlets me nahi.', hi: 'यह केवल सोशल मीडिया पोस्ट पर मिला, भरोसेमंद न्यूज़ आउटलेट में नहीं।' },
    mismatch: { en: 'Date/place in the post does not match the sources (old news may be re-shared as new).', hinglish: 'Post ki date/jagah sources se match nahi karti (purani khabar nayi bana kar ghum sakti hai).', hi: 'पोस्ट की तारीख/जगह स्रोतों से मेल नहीं खाती (पुरानी खबर नई बनाकर घूम सकती है)।' },
    noFactCheck: { en: 'No published fact-check was found for this claim yet.', hinglish: 'Is daave par abhi koi published fact-check nahi mila.', hi: 'इस दावे पर अभी कोई प्रकाशित फैक्ट-चेक नहीं मिला।' }
  };
  function reason(key, lang, vars) {
    var s = loc(REASONS[key], lang);
    Object.keys(vars || {}).forEach(function (k) { s = s.replace('{' + k + '}', vars[k]); });
    return s;
  }

  /*
   * findings = {
   *   factChecks: [{verdict:'false'|'misleading'|'true'|'mixed', publisher, url, date, title}],
   *   official: {stance:'confirm'|'deny'|null, sources:[...]},
   *   trustedOutletCount: number, onlySocial: bool, datePlaceMismatch: bool,
   *   patternFlags: [{id,weight,title}] (from patternSignals),
   *   sources: [{publisher,url,date,title,kind}]
   * }
   */
  function scoreEvidence(findings, lang) {
    lang = normalizeLang(lang);
    findings = findings || {};
    var factChecks = Array.isArray(findings.factChecks) ? findings.factChecks : [];
    var official = findings.official || {};
    var outlets = Math.max(0, Math.min(10, Number(findings.trustedOutletCount) || 0));
    var patterns = Array.isArray(findings.patternFlags) ? findings.patternFlags : [];

    var truePts = 0, falsePts = 0;
    var reasonsTrue = [], reasonsFalse = [];
    var strong = false; // fact-check or official evidence present

    factChecks.forEach(function (fc) {
      var who = fc.publisher || 'fact-checker';
      if (fc.verdict === 'false') { falsePts += 70; strong = true; reasonsFalse.push(reason('factFalse', lang, { who: who })); }
      else if (fc.verdict === 'misleading') { falsePts += 55; strong = true; reasonsFalse.push(reason('factMisleading', lang, { who: who })); }
      else if (fc.verdict === 'true') { truePts += 70; strong = true; reasonsTrue.push(reason('factTrue', lang, { who: who })); }
      else if (fc.verdict === 'mixed') { truePts += 25; falsePts += 25; strong = true; reasonsTrue.push(reason('factMixed', lang, { who: who })); }
    });
    if (official.stance === 'confirm') { truePts += 45; strong = true; reasonsTrue.push(reason('officialConfirm', lang)); }
    if (official.stance === 'deny') { falsePts += 50; strong = true; reasonsFalse.push(reason('officialDeny', lang)); }
    if (outlets >= 2) { truePts += Math.min(outlets, 5) * 10; reasonsTrue.push(reason('outlets', lang, { n: outlets })); }
    else if (outlets === 1) { truePts += 12; reasonsTrue.push(reason('oneOutlet', lang)); }
    if (findings.onlySocial) { falsePts += 20; reasonsFalse.push(reason('onlySocial', lang)); }
    if (findings.datePlaceMismatch) { falsePts += 30; reasonsFalse.push(reason('mismatch', lang)); }
    var patternPts = Math.min(18, patterns.reduce(function (s, p) { return s + (p.weight || 6); }, 0));
    falsePts += patternPts;
    patterns.forEach(function (p) { reasonsFalse.push(p.title); });

    var evidence = truePts + falsePts;
    var hasSourceEvidence = strong || outlets >= 1 || findings.onlySocial || findings.datePlaceMismatch;
    if (!hasSourceEvidence || evidence < 15) {
      return {
        verified: false, truePct: null, falsePct: null,
        confidence: 'low', reasonsTrue: reasonsTrue, reasonsFalse: reasonsFalse,
        sources: findings.sources || [], lang: lang
      };
    }
    // Smoothing keeps weak evidence away from 0/100; caps by evidence strength.
    var truePct = Math.round(100 * (truePts + 5) / (evidence + 10));
    var cap = strong ? 95 : 80;
    truePct = Math.max(100 - cap, Math.min(cap, truePct));
    var confidence = strong || outlets >= 3 ? 'high' : (outlets >= 1 || evidence >= 30 ? 'medium' : 'low');
    return {
      verified: true, truePct: truePct, falsePct: 100 - truePct,
      confidence: confidence, reasonsTrue: reasonsTrue, reasonsFalse: reasonsFalse,
      sources: findings.sources || [], lang: lang
    };
  }

  // ---- Samples with clearly-labelled DEMO findings (not real sources) ----
  var SAMPLES = [
    { id: 'viral-demo',
      label: { en: 'Viral forward (demo)', hinglish: 'Viral forward (demo)', hi: 'वायरल फॉरवर्ड (डेमो)' },
      text: 'BREAKING NEWS!!! Kal se poore Jaipur me 3 din ka total bandh hoga, sab dukaan aur school band rahenge!!! Media nahi dikhayegi, sach chhupaya ja raha hai. Ye message sabko bhejo, 10 logo ko forward karo warna khabar dab jayegi!!!',
      demoFindings: {
        factChecks: [{ verdict: 'misleading', publisher: 'Demo Fact Check (example)', url: 'https://example.org/demo-fact-check', date: 'Demo date', title: 'Demo: no such bandh order found' }],
        official: { stance: 'deny', sources: [] },
        trustedOutletCount: 0, onlySocial: true, datePlaceMismatch: false,
        sources: [
          { publisher: 'Demo Fact Check (example)', url: 'https://example.org/demo-fact-check', date: 'Demo date', title: 'Demo fact-check result', kind: 'fact-check' },
          { publisher: 'Demo Official Source (example)', url: 'https://example.org/demo-official', date: 'Demo date', title: 'Demo: official denial example', kind: 'official' }
        ]
      } },
    { id: 'true-demo',
      label: { en: 'Official news (demo)', hinglish: 'Official news (demo)', hi: 'आधिकारिक न्यूज़ (डेमो)' },
      text: 'Jila prashasan ne ghoshna ki hai ki tez baarish ke kaaran kal jile ke sabhi school band rahenge. Ye order jila collector ke official order se jari hua hai aur sthaniya samachar patron me bhi chhapa hai.',
      demoFindings: {
        factChecks: [],
        official: { stance: 'confirm', sources: [] },
        trustedOutletCount: 3, onlySocial: false, datePlaceMismatch: false,
        sources: [
          { publisher: 'Demo Official Source (example)', url: 'https://example.org/demo-official-order', date: 'Demo date', title: 'Demo official order', kind: 'official' },
          { publisher: 'Demo News Outlet (example)', url: 'https://example.org/demo-news', date: 'Demo date', title: 'Demo news report', kind: 'news' }
        ]
      } }
  ];

  var api = {
    UI: UI, SAMPLES: SAMPLES, normalizeLang: normalizeLang,
    extractClaim: extractClaim, patternSignals: patternSignals,
    scoreEvidence: scoreEvidence
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.NewsChecker = api;
})(typeof window !== 'undefined' ? window : globalThis);
