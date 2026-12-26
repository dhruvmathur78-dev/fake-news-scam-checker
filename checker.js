/*
 * Fake News / Scam Message Checker — core logic (Update 1 + 3 link checks).
 * Pure, dependency-free, testable in Node and usable in the browser.
 * No network calls. Suspicious URLs are parsed as text only, never visited.
 */
(function (global) {
  'use strict';

  var LANGS = ['en', 'hinglish', 'hi'];

  var UI = {
    en: {
      appTitle: 'Fake News / Scam Message Checker',
      tagline: 'Paste any WhatsApp forward, job email, SMS or link. Get a simple verdict before you click, pay or reply.',
      pasteLabel: 'Paste the message here',
      placeholder: 'Paste the full message, email, SMS or link here…',
      checkBtn: 'Check message',
      clearBtn: 'Clear',
      samplesLabel: 'Try a sample:',
      screenshotLabel: 'Or upload a screenshot (text is read on your device only)',
      screenshotBtn: 'Upload screenshot',
      ocrReading: 'Reading text from screenshot…',
      ocrDone: 'Text added below. Please check it once, then press Check.',
      ocrFail: 'Could not read this screenshot. Please paste the message text manually.',
      resultTitle: 'Result',
      riskScore: 'Risk score',
      category: 'Type',
      redFlags: 'Red flags found',
      noFlags: 'No common scam red flags found in this message.',
      senderWants: 'What the sender probably wants',
      doTitle: 'What to do',
      dontTitle: 'What NOT to do',
      verifyTitle: 'How to verify officially',
      linksTitle: 'Link check (links are never opened by this app)',
      noLinks: 'No links found in this message.',
      linkOk: 'No obvious problem found in this link. Still open official apps/websites yourself instead of tapping links.',
      modeRule: 'Rule-based mode',
      modeAI: 'AI mode',
      aiBtn: 'Get AI explanation (needs backend + key)',
      aiLoading: 'Asking AI…',
      aiFail: 'AI explanation is not available here (no backend/key, or it failed). The rule-based result above still applies.',
      aiNote: 'Only the redacted text is sent to your own backend for AI explanation.',
      historyTitle: 'History (saved only on this device)',
      historyEmpty: 'No checks saved yet.',
      historyClear: 'Clear history',
      deleteBtn: 'Delete',
      reportBtn: 'Save report as PDF (print)',
      reportTxtBtn: 'Download report (.txt)',
      sensitiveWarn: 'Warning: this message seems to contain a secret code / number (OTP, password, card or account number). Never share it with anyone. It has been hidden (redacted) in history and report.',
      emptyWarn: 'Please paste a message first.',
      tooLongWarn: 'Message is very long. Only the first 20,000 characters were checked.',
      guidance: 'This verdict is guidance, not a guarantee. Always confirm on the official website/app or official number before acting.',
      neverAsk: 'This app will never ask for your OTP, password, PIN or bank details.',
      verdictSafe: 'Looks Safe',
      verdictSuspicious: 'Suspicious — be careful',
      verdictScam: 'Likely Scam — do not act on it',
      chars: 'characters',
      reportTitle: 'Scam Message Check Report',
      checkedOn: 'Checked on',
      messageRedacted: 'Message (secrets hidden)',
      helpline: 'If you already paid or shared details: call 1930 (National Cyber Crime Helpline, India) and report at cybercrime.gov.in as soon as possible.'
    },
    hinglish: {
      appTitle: 'Fake News / Scam Message Checker',
      tagline: 'Koi bhi WhatsApp forward, job email, SMS ya link paste karo. Click, payment ya reply karne se pehle simple verdict jaan lo.',
      pasteLabel: 'Message yahan paste karo',
      placeholder: 'Poora message, email, SMS ya link yahan paste karo…',
      checkBtn: 'Message check karo',
      clearBtn: 'Clear karo',
      samplesLabel: 'Sample try karo:',
      screenshotLabel: 'Ya screenshot upload karo (text sirf aapke device par padha jata hai)',
      screenshotBtn: 'Screenshot upload karo',
      ocrReading: 'Screenshot se text padh rahe hain…',
      ocrDone: 'Text neeche add ho gaya. Ek baar check karke phir Check dabao.',
      ocrFail: 'Screenshot padh nahi paye. Please message text khud paste karo.',
      resultTitle: 'Result',
      riskScore: 'Risk score',
      category: 'Type',
      redFlags: 'Red flags mile',
      noFlags: 'Is message me aam scam wale red flags nahi mile.',
      senderWants: 'Sender shayad kya chahta hai',
      doTitle: 'Kya karein',
      dontTitle: 'Kya bilkul na karein',
      verifyTitle: 'Official tareeke se verify kaise karein',
      linksTitle: 'Link check (ye app links kabhi open nahi karti)',
      noLinks: 'Is message me koi link nahi mila.',
      linkOk: 'Is link me koi saaf problem nahi dikhi. Phir bhi link tap karne ke bajaye official app/website khud open karo.',
      modeRule: 'Rule-based mode',
      modeAI: 'AI mode',
      aiBtn: 'AI explanation lo (backend + key chahiye)',
      aiLoading: 'AI se pooch rahe hain…',
      aiFail: 'AI explanation yahan available nahi hai (backend/key nahi hai, ya fail ho gaya). Upar wala rule-based result phir bhi sahi hai.',
      aiNote: 'AI explanation ke liye sirf redacted (secret chhupaya hua) text aapke apne backend ko bheja jata hai.',
      historyTitle: 'History (sirf isi device par save hoti hai)',
      historyEmpty: 'Abhi koi check save nahi hai.',
      historyClear: 'History clear karo',
      deleteBtn: 'Delete',
      reportBtn: 'Report PDF save karo (print)',
      reportTxtBtn: 'Report download karo (.txt)',
      sensitiveWarn: 'Warning: is message me secret code / number lagta hai (OTP, password, card ya account number). Ye kisi ke saath share mat karo. History aur report me ise chhupa (redact) diya gaya hai.',
      emptyWarn: 'Pehle message paste karo.',
      tooLongWarn: 'Message bahut lamba hai. Sirf pehle 20,000 characters check hue.',
      guidance: 'Ye verdict guidance hai, guarantee nahi. Kuch bhi karne se pehle official website/app ya official number par confirm karo.',
      neverAsk: 'Ye app aapse kabhi OTP, password, PIN ya bank details nahi mangegi.',
      verdictSafe: 'Safe lagta hai',
      verdictSuspicious: 'Suspicious — dhyaan do',
      verdictScam: 'Likely Scam — is par action mat lo',
      chars: 'characters',
      reportTitle: 'Scam Message Check Report',
      checkedOn: 'Check kiya gaya',
      messageRedacted: 'Message (secrets chhupaye hue)',
      helpline: 'Agar paisa de diya ya details share kar di hain: turant 1930 (National Cyber Crime Helpline, India) par call karo aur cybercrime.gov.in par report karo.'
    },
    hi: {
      appTitle: 'फ़ेक न्यूज़ / स्कैम मैसेज चेकर',
      tagline: 'कोई भी WhatsApp फॉरवर्ड, नौकरी का ईमेल, SMS या लिंक पेस्ट करें। क्लिक, भुगतान या जवाब देने से पहले सरल परिणाम जानें।',
      pasteLabel: 'मैसेज यहाँ पेस्ट करें',
      placeholder: 'पूरा मैसेज, ईमेल, SMS या लिंक यहाँ पेस्ट करें…',
      checkBtn: 'मैसेज चेक करें',
      clearBtn: 'साफ़ करें',
      samplesLabel: 'सैंपल आज़माएँ:',
      screenshotLabel: 'या स्क्रीनशॉट अपलोड करें (टेक्स्ट केवल आपके डिवाइस पर पढ़ा जाता है)',
      screenshotBtn: 'स्क्रीनशॉट अपलोड करें',
      ocrReading: 'स्क्रीनशॉट से टेक्स्ट पढ़ा जा रहा है…',
      ocrDone: 'टेक्स्ट नीचे जोड़ दिया गया है। एक बार देखकर फिर चेक दबाएँ।',
      ocrFail: 'स्क्रीनशॉट पढ़ा नहीं जा सका। कृपया मैसेज का टेक्स्ट स्वयं पेस्ट करें।',
      resultTitle: 'परिणाम',
      riskScore: 'जोखिम स्कोर',
      category: 'प्रकार',
      redFlags: 'मिले हुए रेड फ्लैग',
      noFlags: 'इस मैसेज में आम स्कैम वाले रेड फ्लैग नहीं मिले।',
      senderWants: 'भेजने वाला संभवतः क्या चाहता है',
      doTitle: 'क्या करें',
      dontTitle: 'क्या बिल्कुल न करें',
      verifyTitle: 'आधिकारिक तरीके से सत्यापन कैसे करें',
      linksTitle: 'लिंक चेक (यह ऐप लिंक कभी नहीं खोलती)',
      noLinks: 'इस मैसेज में कोई लिंक नहीं मिला।',
      linkOk: 'इस लिंक में कोई स्पष्ट समस्या नहीं दिखी। फिर भी लिंक दबाने के बजाय आधिकारिक ऐप/वेबसाइट स्वयं खोलें।',
      modeRule: 'रूल-आधारित मोड',
      modeAI: 'AI मोड',
      aiBtn: 'AI व्याख्या लें (बैकएंड + कुंजी चाहिए)',
      aiLoading: 'AI से पूछा जा रहा है…',
      aiFail: 'AI व्याख्या यहाँ उपलब्ध नहीं है (बैकएंड/कुंजी नहीं है, या विफल हो गई)। ऊपर का रूल-आधारित परिणाम फिर भी लागू है।',
      aiNote: 'AI व्याख्या के लिए केवल छिपाया हुआ (रिडैक्टेड) टेक्स्ट आपके अपने बैकएंड को भेजा जाता है।',
      historyTitle: 'इतिहास (केवल इसी डिवाइस पर सेव होता है)',
      historyEmpty: 'अभी कोई चेक सेव नहीं है।',
      historyClear: 'इतिहास साफ़ करें',
      deleteBtn: 'हटाएँ',
      reportBtn: 'रिपोर्ट PDF सेव करें (प्रिंट)',
      reportTxtBtn: 'रिपोर्ट डाउनलोड करें (.txt)',
      sensitiveWarn: 'चेतावनी: इस मैसेज में गुप्त कोड / नंबर लगता है (OTP, पासवर्ड, कार्ड या खाता नंबर)। इसे किसी के साथ साझा न करें। इतिहास और रिपोर्ट में इसे छिपा दिया गया है।',
      emptyWarn: 'पहले मैसेज पेस्ट करें।',
      tooLongWarn: 'मैसेज बहुत लंबा है। केवल पहले 20,000 अक्षर चेक हुए।',
      guidance: 'यह परिणाम मार्गदर्शन है, गारंटी नहीं। कुछ भी करने से पहले आधिकारिक वेबसाइट/ऐप या आधिकारिक नंबर पर पुष्टि करें।',
      neverAsk: 'यह ऐप आपसे कभी OTP, पासवर्ड, PIN या बैंक विवरण नहीं मांगेगी।',
      verdictSafe: 'सुरक्षित लगता है',
      verdictSuspicious: 'संदिग्ध — सावधान रहें',
      verdictScam: 'संभावित स्कैम — इस पर कार्रवाई न करें',
      chars: 'अक्षर',
      reportTitle: 'स्कैम मैसेज चेक रिपोर्ट',
      checkedOn: 'चेक किया गया',
      messageRedacted: 'मैसेज (गुप्त जानकारी छिपाई हुई)',
      helpline: 'यदि आपने पैसे दे दिए हैं या जानकारी साझा कर दी है: तुरंत 1930 (राष्ट्रीय साइबर अपराध हेल्पलाइन, भारत) पर कॉल करें और cybercrime.gov.in पर रिपोर्ट करें।'
    }
  };

  var CATEGORIES = {
    job: {
      name: { en: 'Job offer scam', hinglish: 'Job offer scam', hi: 'नौकरी ऑफ़र स्कैम' },
      keywords: ['job', 'naukri', 'नौकरी', 'vacancy', 'hiring', 'work from home', 'ghar baithe', 'part time job', 'salary', 'interview', 'hr department', 'resume bhejo', 'data entry job', 'online job', 'job offer', 'joining letter', 'रोजगार'],
      wants: {
        en: 'Registration/training fee, your documents (Aadhaar, PAN, bank details) for identity theft, or to trap you in a fake task/like-and-earn scheme.',
        hinglish: 'Registration/training fee, aapke documents (Aadhaar, PAN, bank details) identity theft ke liye, ya fake task/like-and-earn scheme me phasana.',
        hi: 'रजिस्ट्रेशन/ट्रेनिंग फ़ीस, पहचान चोरी के लिए आपके दस्तावेज़ (आधार, PAN, बैंक विवरण), या नकली टास्क/लाइक-एंड-अर्न योजना में फंसाना।'
      },
      verify: {
        en: ['Open the company official website yourself and check its Careers page — real vacancies are listed there.', 'A real company never asks for money for a job, interview or joining letter.', 'Check the email domain: it should be the company domain, not Gmail/Yahoo.'],
        hinglish: ['Company ki official website khud open karke Careers page check karo — asli vacancy wahi hoti hai.', 'Asli company job, interview ya joining letter ke liye paisa kabhi nahi mangti.', 'Email domain check karo: company ka domain hona chahiye, Gmail/Yahoo nahi.'],
        hi: ['कंपनी की आधिकारिक वेबसाइट स्वयं खोलकर Careers पेज देखें — असली नौकरियाँ वहीं होती हैं।', 'असली कंपनी नौकरी, इंटरव्यू या जॉइनिंग लेटर के लिए पैसे कभी नहीं मांगती।', 'ईमेल डोमेन देखें: वह कंपनी का डोमेन होना चाहिए, Gmail/Yahoo नहीं।']
      }
    },
    lottery: {
      name: { en: 'Lottery / prize scam', hinglish: 'Lottery / prize scam', hi: 'लॉटरी / इनाम स्कैम' },
      keywords: ['lottery', 'लॉटरी', 'won', 'jeet', 'जीत', 'prize', 'इनाम', 'lucky draw', 'crore', 'करोड़', 'kaun banega', 'kbc', 'gift voucher', 'free iphone', 'winner', 'jackpot', 'reward points expire'],
      wants: {
        en: 'A "processing/tax fee" before releasing a prize that does not exist, and/or your bank details.',
        hinglish: 'Jo prize hai hi nahi, use release karne ke naam par "processing/tax fee", aur/ya aapki bank details.',
        hi: 'जो इनाम है ही नहीं, उसे देने के नाम पर "प्रोसेसिंग/टैक्स फ़ीस", और/या आपका बैंक विवरण।'
      },
      verify: {
        en: ['If you never bought a ticket or entered a contest, you cannot win it.', 'Real prizes never need an advance fee or tax payment to a personal account/UPI.', 'Check the official website of the named company/show yourself.'],
        hinglish: ['Agar ticket kharida hi nahi ya contest me hissa liya hi nahi, to jeet bhi nahi sakte.', 'Asli prize ke liye advance fee ya personal account/UPI par tax kabhi nahi dena padta.', 'Batayi gayi company/show ki official website khud check karo.'],
        hi: ['यदि आपने टिकट खरीदा ही नहीं या प्रतियोगिता में भाग लिया ही नहीं, तो जीत भी नहीं सकते।', 'असली इनाम के लिए अग्रिम फ़ीस या व्यक्तिगत खाते/UPI पर टैक्स कभी नहीं देना पड़ता।', 'बताई गई कंपनी/शो की आधिकारिक वेबसाइट स्वयं देखें।']
      }
    },
    bank: {
      name: { en: 'Bank / KYC scam', hinglish: 'Bank / KYC scam', hi: 'बैंक / KYC स्कैम' },
      keywords: ['kyc', 'bank account', 'खाता', 'account band', 'account blocked', 'account freeze', 'debit card', 'credit card', 'atm', 'net banking', 'upi pin', 'pan card update', 'aadhaar update', 'बैंक', 'खाता बंद', 'sbi', 'hdfc', 'icici', 'paytm kyc', 'wallet band'],
      wants: {
        en: 'Your OTP, PIN, password or card details to empty your account, or to make you install a remote-access app.',
        hinglish: 'Aapka OTP, PIN, password ya card details, taaki account khali kar sake, ya remote-access app install karwana.',
        hi: 'आपका OTP, PIN, पासवर्ड या कार्ड विवरण ताकि खाता खाली कर सके, या रिमोट-एक्सेस ऐप इंस्टॉल करवाना।'
      },
      verify: {
        en: ['Call the number printed on your debit card / passbook, or open your bank official app yourself.', 'No bank ever asks for OTP, PIN, CVV or password — not even bank staff.', 'KYC updates happen in the bank branch or official app, never through a WhatsApp/SMS link.'],
        hinglish: ['Debit card/passbook par chhapa number par call karo, ya bank ki official app khud open karo.', 'Koi bank kabhi OTP, PIN, CVV ya password nahi mangta — bank staff bhi nahi.', 'KYC update bank branch ya official app me hota hai, WhatsApp/SMS link se kabhi nahi.'],
        hi: ['डेबिट कार्ड/पासबुक पर छपे नंबर पर कॉल करें, या बैंक का आधिकारिक ऐप स्वयं खोलें।', 'कोई बैंक कभी OTP, PIN, CVV या पासवर्ड नहीं मांगता — बैंक कर्मचारी भी नहीं।', 'KYC अपडेट बैंक शाखा या आधिकारिक ऐप में होता है, WhatsApp/SMS लिंक से कभी नहीं।']
      }
    },
    parcel: {
      name: { en: 'Parcel / delivery scam', hinglish: 'Parcel / delivery scam', hi: 'पार्सल / डिलीवरी स्कैम' },
      keywords: ['parcel', 'पार्सल', 'courier', 'delivery charge', 'custom duty', 'customs', 'package held', 'india post', 'डाक', 'fedex', 'dhl', 'bluedart', 'delivery failed', 'address update karo parcel'],
      wants: {
        en: 'A small "delivery/custom fee" payment on a fake page that steals your card/UPI details — the real loss is much bigger.',
        hinglish: 'Fake page par chhota sa "delivery/custom fee" payment, jisse card/UPI details chori ho jati hain — asli nuksan bahut bada hota hai.',
        hi: 'नकली पेज पर छोटा "डिलीवरी/कस्टम फ़ीस" भुगतान, जिससे कार्ड/UPI विवरण चोरी हो जाता है — असली नुकसान बहुत बड़ा होता है।'
      },
      verify: {
        en: ['Track the parcel only on the courier official website/app using your tracking ID.', 'India Post / courier companies do not collect fees through WhatsApp or random links.', 'If you ordered nothing, there is no parcel to pay for.'],
        hinglish: ['Parcel sirf courier ki official website/app par tracking ID se track karo.', 'India Post / courier company WhatsApp ya random link se fee nahi leti.', 'Agar kuch order hi nahi kiya, to parcel ke liye paisa bhi nahi dena.'],
        hi: ['पार्सल केवल कूरियर की आधिकारिक वेबसाइट/ऐप पर ट्रैकिंग ID से ट्रैक करें।', 'इंडिया पोस्ट / कूरियर कंपनी WhatsApp या रैंडम लिंक से फ़ीस नहीं लेती।', 'यदि कुछ ऑर्डर ही नहीं किया, तो पार्सल के लिए पैसे भी नहीं देने।']
      }
    },
    investment: {
      name: { en: 'Investment / crypto scam', hinglish: 'Investment / crypto scam', hi: 'निवेश / क्रिप्टो स्कैम' },
      keywords: ['investment', 'invest', 'निवेश', 'crypto', 'bitcoin', 'trading', 'share market tips', 'double money', 'paisa double', 'guaranteed return', 'daily profit', 'मुनाफा', 'stock tips', 'forex', 'binary', 'earn daily', 'roz kamao'],
      wants: {
        en: 'Your investment money into a fake trading app/group. Small early "profits" are bait; withdrawal later needs more fees, then they vanish.',
        hinglish: 'Aapka investment paisa fake trading app/group me. Shuru ka chhota "profit" chaara hota hai; baad me withdrawal ke liye aur fee mangte hain, phir gayab.',
        hi: 'आपका निवेश का पैसा नकली ट्रेडिंग ऐप/ग्रुप में। शुरुआती छोटा "मुनाफ़ा" चारा होता है; बाद में निकासी के लिए और फ़ीस मांगते हैं, फिर गायब।'
      },
      verify: {
        en: ['Guaranteed/high fixed returns are a classic fraud sign — real markets never guarantee profit.', 'Check SEBI-registered advisors/intermediaries on sebi.gov.in before investing.', 'Never invest through a WhatsApp/Telegram group or an app sent as an APK link.'],
        hinglish: ['Guaranteed/high fixed return fraud ki classic nishani hai — asli market profit ki guarantee kabhi nahi deta.', 'Invest karne se pehle sebi.gov.in par SEBI-registered advisor/intermediary check karo.', 'WhatsApp/Telegram group ya APK link se bheji app se kabhi invest mat karo.'],
        hi: ['गारंटीड/ऊंचा निश्चित रिटर्न धोखाधड़ी का क्लासिक संकेत है — असली बाज़ार मुनाफ़े की गारंटी कभी नहीं देता।', 'निवेश से पहले sebi.gov.in पर SEBI-पंजीकृत सलाहकार/मध्यस्थ देखें।', 'WhatsApp/Telegram ग्रुप या APK लिंक से भेजे ऐप से कभी निवेश न करें।']
      }
    },
    fakenews: {
      name: { en: 'Fake news / viral forward', hinglish: 'Fake news / viral forward', hi: 'फ़ेक न्यूज़ / वायरल फॉरवर्ड' },
      keywords: ['forward karo', 'sabko bhejo', 'viral', 'media nahi dikhayegi', 'sach chhupaya', 'breaking news', 'forwarded many times', 'share karo warna', 'सरकार छिपा', 'मीडिया नहीं दिखाएगी', 'सबको भेजो', 'फॉरवर्ड', 'ghar par raho kal se', 'kal se band', 'free recharge sabko', 'muft'],
      wants: {
        en: 'To spread an unverified claim quickly, create panic/anger, or push you to a link. This checker flags the pattern only — it does not decide whether a political claim is true or false.',
        hinglish: 'Bina verify kiya daava tezi se phailana, panic/gussa banana, ya link par le jana. Ye checker sirf pattern batata hai — kisi political daave ko sach/jhooth nahi kehta.',
        hi: 'बिना सत्यापित दावा तेज़ी से फैलाना, घबराहट/गुस्सा पैदा करना, या लिंक पर ले जाना। यह चेकर केवल पैटर्न बताता है — किसी राजनीतिक दावे को सच/झूठ नहीं कहता।'
      },
      verify: {
        en: ['Search the claim on 2-3 trusted news sites yourself before forwarding.', 'For government schemes/claims, check the official .gov.in website or PIB Fact Check.', 'No source, no date and "forward to everyone" = do not forward.'],
        hinglish: ['Forward karne se pehle daave ko 2-3 bharosemand news sites par khud search karo.', 'Sarkari scheme/daave ke liye official .gov.in website ya PIB Fact Check dekho.', 'Source nahi, date nahi aur "sabko bhejo" = forward mat karo.'],
        hi: ['फॉरवर्ड करने से पहले दावे को 2-3 विश्वसनीय समाचार साइटों पर स्वयं खोजें।', 'सरकारी योजना/दावे के लिए आधिकारिक .gov.in वेबसाइट या PIB Fact Check देखें।', 'स्रोत नहीं, तारीख नहीं और "सबको भेजो" = फॉरवर्ड न करें।']
      }
    },
    phishing: {
      name: { en: 'Phishing / impersonation', hinglish: 'Phishing / nakli pehchan', hi: 'फ़िशिंग / नकली पहचान' },
      keywords: ['verify your account', 'account verify', 'login here', 'password reset', 'suspended', 'unusual activity', 'confirm your details', 'update your information', 'customer care', 'helpline number', 'refund', 'cashback claim'],
      wants: {
        en: 'Your login, OTP or payment details through a fake page that looks like a real company/bank/government site.',
        hinglish: 'Fake page ke through aapka login, OTP ya payment details, jo asli company/bank/sarkari site jaisa dikhta hai.',
        hi: 'नकली पेज के माध्यम से आपका लॉगिन, OTP या भुगतान विवरण, जो असली कंपनी/बैंक/सरकारी साइट जैसा दिखता है।'
      },
      verify: {
        en: ['Do not use the link in the message. Open the official app/website yourself by typing its address.', 'Check the sender email/domain letter by letter.', 'When in doubt, call the official number from the company card/website.'],
        hinglish: ['Message wala link use mat karo. Official app/website khud address type karke open karo.', 'Sender ka email/domain akshar-akshar check karo.', 'Shak ho to company ke card/website wale official number par call karo.'],
        hi: ['मैसेज वाला लिंक उपयोग न करें। आधिकारिक ऐप/वेबसाइट स्वयं पता टाइप करके खोलें।', 'भेजने वाले का ईमेल/डोमेन अक्षर-अक्षर देखें।', 'संदेह हो तो कंपनी के कार्ड/वेबसाइट वाले आधिकारिक नंबर पर कॉल करें।']
      }
    },
    unknown: {
      name: { en: 'General message', hinglish: 'Aam message', hi: 'सामान्य मैसेज' },
      keywords: [],
      wants: {
        en: 'Not clear from this message. If it asks for money, OTP, documents or a link click, treat it as suspicious.',
        hinglish: 'Is message se saaf nahi hai. Agar paisa, OTP, documents ya link click mange, to suspicious samjho.',
        hi: 'इस मैसेज से स्पष्ट नहीं है। यदि पैसे, OTP, दस्तावेज़ या लिंक क्लिक मांगे, तो संदिग्ध समझें।'
      },
      verify: {
        en: ['Confirm with the sender through a number/app you already trust — not the one in this message.', 'Never act only because a message says "urgent".'],
        hinglish: ['Sender se us number/app par confirm karo jispar pehle se bharosa hai — is message wale par nahi.', 'Sirf "urgent" likha hai isliye action mat lo.'],
        hi: ['भेजने वाले से उस नंबर/ऐप पर पुष्टि करें जिस पर पहले से भरोसा है — इस मैसेज वाले पर नहीं।', 'केवल "अत्यावश्यक" लिखा है इसलिए कार्रवाई न करें।']
      }
    }
  };

  // ---- Red-flag signals: transparent rules, each with a plain explanation ----
  var FLAGS = [
    {
      id: 'otpAsk', weight: 45,
      patterns: [/\b(otp|pin|cvv|password)\b[^.]{0,40}\b(batao|bata|bhejo|bhej|share|tell|send|do|dedo|de do|boliye|batayein|chahiye|mang raha|maang raha)\b/i, /\b(share|tell|send|batao|bhejo|give me|need your|mujhe)\b[^.]{0,30}\b(otp|pin|cvv|password)\b/i, /(otp|ओटीपी|पासवर्ड|पिन)\s*(बताओ|बताएं|भेजो|भेजें|शेयर|दो|दे दो|चाहिए)/i, /\b(pin|cvv|password)\s*(number\s*)?(batao|bhejo|do|dedo|chahiye|share karo|send karo)\b/i, /\b(cvv|pin)\s+number\s+(do|batao|bhejo)\b/i],
      title: { en: 'Asks for OTP / PIN / password', hinglish: 'OTP / PIN / password mang raha hai', hi: 'OTP / PIN / पासवर्ड मांग रहा है' },
      desc: { en: 'No bank, company or government officer ever needs your OTP, PIN, CVV or password. Sharing it gives full control of your account.', hinglish: 'Koi bank, company ya sarkari officer aapka OTP, PIN, CVV ya password kabhi nahi mangta. Share karte hi account ka poora control chala jata hai.', hi: 'कोई बैंक, कंपनी या सरकारी अधिकारी आपका OTP, PIN, CVV या पासवर्ड कभी नहीं मांगता। साझा करते ही खाते का पूरा नियंत्रण चला जाता है।' }
    },
    {
      id: 'apkRemote', weight: 25,
      patterns: [/\.apk\b/i, /\b(anydesk|teamviewer|quicksupport|screen share|screen sharing)\b/i, /\bapp\s+(install|download)\s+(karo|karein|kar lo)\b/i, /ऐप\s*(इंस्टॉल|डाउनलोड)/],
      title: { en: 'Asks to install an app / APK / screen sharing', hinglish: 'App / APK / screen sharing install karne ko keh raha hai', hi: 'ऐप / APK / स्क्रीन शेयरिंग इंस्टॉल करने को कह रहा है' },
      desc: { en: 'Fraudsters use remote-access apps and fake APKs to see your screen and steal OTPs and money. Official apps come only from Play Store/App Store.', hinglish: 'Fraud wale remote-access app aur fake APK se aapki screen dekhkar OTP aur paisa churate hain. Official app sirf Play Store/App Store se aati hai.', hi: 'धोखेबाज़ रिमोट-एक्सेस ऐप और नकली APK से आपकी स्क्रीन देखकर OTP और पैसे चुराते हैं। आधिकारिक ऐप केवल Play Store/App Store से आता है।' }
    },
    {
      id: 'moneyAsk', weight: 22,
      patterns: [/\b(registration|processing|joining|training|security|custom|delivery|verification|activation)\s*(fee|charge|fees)\b/i, /\b(fee|charge|paisa|paise|amount|₹|rs\.?|inr)\b[^.]{0,40}\b(pay|bhejo|bhej|jama|deposit|transfer|karo|karein|do)\b/i, /\b(pay|bhejo|deposit|transfer)\b[^.]{0,40}(₹|rs\.?|inr|fee|charge|paisa)/i, /(फीस|पैसे|राशि)[^.]{0,30}(भेजो|भेजें|जमा|दो|दें)/, /\bupi\b[^.]{0,30}\b(pay|bhejo|karo)\b/i],
      title: { en: 'Asks for money / fee payment', hinglish: 'Paisa / fee payment mang raha hai', hi: 'पैसे / फ़ीस भुगतान मांग रहा है' },
      desc: { en: 'Advance fee is the heart of most scams: job fee, prize tax, parcel charge. Real organisations do not collect like this over chat/SMS links.', hinglish: 'Advance fee zyadatar scam ki jaan hai: job fee, prize tax, parcel charge. Asli sanstha chat/SMS link se aise paisa nahi leti.', hi: 'अग्रिम फ़ीस अधिकांश स्कैम का मूल है: नौकरी फ़ीस, इनाम टैक्स, पार्सल शुल्क। असली संस्था चैट/SMS लिंक से ऐसे पैसे नहीं लेती।' }
    },
    {
      id: 'threat', weight: 20,
      patterns: [/\b(account|khata|wallet|card|sim|number)\b[^.]{0,30}\b(band|block|freeze|frozen|suspend|close|deactivate)\b/i, /\b(legal action|arrest|police case|court case|jail|fir)\b/i, /(खाता|अकाउंट)[^.]{0,20}(बंद|ब्लॉक|फ्रीज)/, /\b(band|block)\s+ho\s+jayega\b/i, /\bwarna\b[^.]{0,40}\b(band|block|cancel|return|legal)\b/i],
      title: { en: 'Threat: account block / legal action / arrest', hinglish: 'Dhamki: account band / legal action / arrest', hi: 'धमकी: खाता बंद / कानूनी कार्रवाई / गिरफ्तारी' },
      desc: { en: 'Fear makes people act without thinking. Real banks/agencies send proper notices and never demand instant payment or OTP on chat.', hinglish: 'Dar ke kaaran log bina soche action le lete hain. Asli bank/agency proper notice bhejti hai, chat par turant paisa ya OTP kabhi nahi mangti.', hi: 'डर के कारण लोग बिना सोचे कार्रवाई कर लेते हैं। असली बैंक/एजेंसी उचित नोटिस भेजती है, चैट पर तुरंत पैसे या OTP कभी नहीं मांगती।' }
    },
    {
      id: 'tooGood', weight: 20,
      patterns: [/\b(lottery|jackpot|lucky draw)\b[^.]{0,40}\b(won|jeet|winner|prize)\b/i, /\b(you have won|aap jeet|jeet gaye|winner ho)\b/i, /\b(double|triple)\s+(money|paisa|paise|return)\b/i, /\bguaranteed\s+(return|profit|income)\b/i, /\b(free iphone|free laptop|crorepati)\b/i, /(लॉटरी|इनाम)[^.]{0,30}(जीत|मिला)/, /\b\d+\s*%\s*(daily|monthly|per day|roz)\s*(return|profit)\b/i],
      title: { en: 'Too good to be true: prize / guaranteed profit', hinglish: 'Hadd se zyada achha: prize / guaranteed profit', hi: 'हद से ज़्यादा अच्छा: इनाम / गारंटीड मुनाफ़ा' },
      desc: { en: 'Free crores, lottery wins and guaranteed returns do not come by WhatsApp/SMS. If it sounds too good, it is the bait.', hinglish: 'Muft ke crore, lottery jeet aur guaranteed return WhatsApp/SMS se nahi aate. Agar hadd se zyada achha lage, wahi chaara hai.', hi: 'मुफ़्त के करोड़, लॉटरी जीत और गारंटीड रिटर्न WhatsApp/SMS से नहीं आते। यदि हद से ज़्यादा अच्छा लगे, वही चारा है।' }
    },
    {
      id: 'personalData', weight: 18,
      patterns: [/\b(aadhaar|aadhar|pan card|bank details|account number|documents?)\b[^.]{0,40}\b(bhejo|bhej|send|share|photo|whatsapp)\b/i, /(आधार|पैन कार्ड|दस्तावेज़)[^.]{0,30}(भेजो|भेजें|फोटो)/, /\b(photo|copy)\b[^.]{0,20}\b(aadhaar|pan)\b/i],
      title: { en: 'Asks for documents / bank details', hinglish: 'Documents / bank details mang raha hai', hi: 'दस्तावेज़ / बैंक विवरण मांग रहा है' },
      desc: { en: 'Aadhaar/PAN photos and bank details are used for identity theft and fake loans/accounts in your name.', hinglish: 'Aadhaar/PAN photo aur bank details se identity theft aur aapke naam par fake loan/account banta hai.', hi: 'आधार/PAN फ़ोटो और बैंक विवरण से पहचान चोरी और आपके नाम पर नकली ऋण/खाता बनता है।' }
    },
    {
      id: 'impersonation', weight: 15,
      patterns: [/\b(bank|branch|customer care|rbi|police|income tax|customs?|courier|sbi|hdfc|icici|axis|pnb|kotak|paytm|phonepe)\s*(bank\s*)?(se|from)\s*(bol|calling|baat|hu|hoon|call)\b/i, /\b(main|mein|me|hum|i am|i'm)\b[^.]{0,30}\b(bank|rbi|police|customer care|sbi|hdfc|icici|axis|pnb|kotak)\b[^.]{0,20}\b(se|from)\b/i, /\b(calling|call kar raha|call kar rahe)\b[^.]{0,30}\b(bank|sbi|hdfc|icici|axis|pnb|rbi|police)\b/i, /\bfrom (sbi|hdfc|icici|axis|pnb|kotak|the bank)\b/i, /(बैंक|पुलिस|कस्टमर केयर|sbi)\s*से\s*(बोल|बात|हूँ|हूं|हु)/i, /\bbank manager\b[^.]{0,30}\b(bol|baat|speaking|hu|hoon)\b/i],
      title: { en: 'Claims to be bank / police / official', hinglish: 'Khud ko bank / police / officer bata raha hai', hi: 'खुद को बैंक / पुलिस / अधिकारी बता रहा है' },
      desc: { en: 'Anyone can claim any identity on chat/call. Verify by calling the official number yourself — never trust the number that contacted you.', hinglish: 'Chat/call par koi bhi koi bhi pehchan bata sakta hai. Official number par khud call karke verify karo — jis number se message aaya uspar bharosa mat karo.', hi: 'चैट/कॉल पर कोई भी कोई भी पहचान बता सकता है। आधिकारिक नंबर पर स्वयं कॉल करके सत्यापित करें — जिस नंबर से मैसेज आया उस पर भरोसा न करें।' }
    },
    {
      id: 'urgency', weight: 12,
      patterns: [/\b(urgent|immediately|turant|abhi|aaj hi|last chance|final warning|within \d+\s*(hour|hours|ghante)|expire|expiring today|jaldi karo)\b/i, /(तुरंत|अभी|आज ही|जल्दी)/, /\b\d+\s*(ghante|hours?)\s*(me|mein|ke andar)\b/i],
      title: { en: 'Urgency / time pressure', hinglish: 'Jaldi / time pressure', hi: 'जल्दी / समय का दबाव' },
      desc: { en: '"Do it now, last chance, expires today" stops you from checking. Real organisations give you time and proper channels.', hinglish: '"Abhi karo, last chance, aaj expire" aapko check karne se rokta hai. Asli sanstha time aur proper channel deti hai.', hi: '"अभी करो, अंतिम मौका, आज समाप्त" आपको जांचने से रोकता है। असली संस्था समय और उचित माध्यम देती है।' }
    },
    {
      id: 'secrecy', weight: 10,
      patterns: [/\b(don'?t tell|do not tell|kisi ko mat|kisi ko na|secret rakho|keep (it )?secret|confidential offer)\b/i, /(किसी को मत|किसी को न बताएं|गुप्त रखो)/],
      title: { en: 'Asks to keep it secret', hinglish: 'Secret rakhne ko keh raha hai', hi: 'गुप्त रखने को कह रहा है' },
      desc: { en: 'Scammers isolate you so family/friends cannot warn you. Real offers do not need secrecy from your own family.', hinglish: 'Scammer aapko akela karta hai taaki family/dost warning na de saken. Asli offer ko apni family se chhupane ki zaroorat nahi hoti.', hi: 'स्कैमर आपको अकेला करता है ताकि परिवार/दोस्त चेतावनी न दे सकें। असली ऑफ़र को अपने परिवार से छिपाने की ज़रूरत नहीं होती।' }
    },
    {
      id: 'forwardPressure', weight: 10,
      patterns: [/\b(forward|share)\b[^.]{0,30}\b(\d+\s*(people|logo|logon|groups?)|sabko|everyone|all)\b/i, /\b(sabko|sabhi ko)\s*(bhejo|share karo|forward)\b/i, /(सबको|सभी को)\s*(भेजो|भेजें|फॉरवर्ड)/, /\bshare karo warna\b/i],
      title: { en: 'Pressure to forward to everyone', hinglish: 'Sabko forward karne ka pressure', hi: 'सबको फॉरवर्ड करने का दबाव' },
      desc: { en: 'Viral forwards spread before anyone verifies. A true, sourced news item does not need chain-forwarding.', hinglish: 'Viral forward verify hone se pehle phail jata hai. Sachi, source wali khabar ko chain-forward ki zaroorat nahi hoti.', hi: 'वायरल फॉरवर्ड सत्यापन से पहले फैल जाता है। सच्ची, स्रोत वाली खबर को चेन-फॉरवर्ड की ज़रूरत नहीं होती।' }
    },
    {
      id: 'noSource', weight: 10,
      patterns: [/\b(media (nahi|nahin) dikhayegi|sources? say|andar ki khabar|sach chhupaya|govt chhupa|sarkar chhupa)\b/i, /(मीडिया नहीं दिखाएगी|सच छिपाया|अंदर की खबर)/, /\bforwarded many times\b/i],
      title: { en: 'No source / "media is hiding this"', hinglish: 'Source nahi / "media chhupa rahi hai"', hi: 'स्रोत नहीं / "मीडिया छिपा रही है"' },
      desc: { en: 'Claims without a named source, date or official link cannot be checked. Cross-check before believing or forwarding.', hinglish: 'Bina source, date ya official link wala daava check nahi ho sakta. Maanne ya forward karne se pehle cross-check karo.', hi: 'बिना स्रोत, तारीख या आधिकारिक लिंक वाला दावा जांचा नहीं जा सकता। मानने या फॉरवर्ड करने से पहले क्रॉस-चेक करें।' }
    },
    {
      id: 'linkPush', weight: 8,
      patterns: [/\b(click here|link par click|click karo|tap here|link open karo|is link par)\b/i, /(लिंक पर क्लिक|क्लिक करो|क्लिक करें)/],
      title: { en: 'Pushes you to click a link', hinglish: 'Link click karne ka pressure', hi: 'लिंक क्लिक करने का दबाव' },
      desc: { en: 'The link usually opens a fake page that looks real. Open the official app/website yourself instead.', hinglish: 'Link aam taur par fake page kholta hai jo asli jaisa dikhta hai. Uske bajaye official app/website khud open karo.', hi: 'लिंक आमतौर पर नकली पेज खोलता है जो असली जैसा दिखता है। उसके बजाय आधिकारिक ऐप/वेबसाइट स्वयं खोलें।' }
    },
    {
      id: 'sensational', weight: 8,
      patterns: [], // computed: many !!! or mostly CAPS
      title: { en: 'Sensational style (CAPS / many !!!)', hinglish: 'Sensational style (CAPS / bahut !!!)', hi: 'सनसनीखेज शैली (CAPS / बहुत !!!)' },
      desc: { en: 'Shouting style is used to trigger emotion before you think. Calm, sourced information rarely looks like this.', hinglish: 'Chillane wala style emotion jagata hai taaki aap soche bina react karo. Shaant, source wali jaankari aisi nahi dikhti.', hi: 'चिल्लाने वाली शैली भावना जगाती है ताकि आप सोचे बिना प्रतिक्रिया दें। शांत, स्रोत वाली जानकारी ऐसी नहीं दिखती।' }
    },
    {
      id: 'genericGreeting', weight: 5,
      patterns: [/\bdear (customer|user|sir\/madam|friend)\b/i, /\bpriya grahak\b/i, /प्रिय ग्राहक/],
      title: { en: 'Generic greeting (Dear Customer)', hinglish: 'Generic greeting (Dear Customer)', hi: 'सामान्य अभिवादन (प्रिय ग्राहक)' },
      desc: { en: 'Mass-sent scam messages do not know your name. Alone this is weak, but with other flags it adds up.', hinglish: 'Mass bheje gaye scam message ko aapka naam nahi pata hota. Akela ye kamzor hai, par dusre flags ke saath jud jata hai.', hi: 'सामूहिक भेजे गए स्कैम मैसेज को आपका नाम नहीं पता होता। अकेला यह कमज़ोर है, पर अन्य फ्लैग के साथ जुड़ जाता है।' }
    }
  ];

  var DO_LIST = {
    en: ['Stop and verify on the official app/website or the number on your card/passbook.', 'Ask a family member/friend before paying or sharing anything.', 'Block and report the sender on WhatsApp/SMS/email.', 'If money/details are already shared, call 1930 and report at cybercrime.gov.in immediately.'],
    hinglish: ['Ruko aur official app/website ya card/passbook wale number par verify karo.', 'Paisa dene ya kuch share karne se pehle family/dost se pooch lo.', 'Sender ko WhatsApp/SMS/email par block aur report karo.', 'Agar paisa/details de diye hain, turant 1930 par call karo aur cybercrime.gov.in par report karo.'],
    hi: ['रुकें और आधिकारिक ऐप/वेबसाइट या कार्ड/पासबुक वाले नंबर पर सत्यापित करें।', 'पैसे देने या कुछ साझा करने से पहले परिवार/दोस्त से पूछ लें।', 'भेजने वाले को WhatsApp/SMS/ईमेल पर ब्लॉक और रिपोर्ट करें।', 'यदि पैसे/विवरण दे दिए हैं, तुरंत 1930 पर कॉल करें और cybercrime.gov.in पर रिपोर्ट करें।']
  };
  var DONT_LIST = {
    en: ['Do not share OTP, PIN, CVV, password or screen with anyone.', 'Do not pay any fee/tax/charge to a personal UPI/account.', 'Do not click the link or install any APK/app from the message.', 'Do not forward unverified messages to family/groups.'],
    hinglish: ['OTP, PIN, CVV, password ya screen kisi ke saath share mat karo.', 'Personal UPI/account par koi fee/tax/charge mat do.', 'Message wala link click mat karo, APK/app install mat karo.', 'Bina verify kiya message family/group me forward mat karo.'],
    hi: ['OTP, PIN, CVV, पासवर्ड या स्क्रीन किसी के साथ साझा न करें।', 'व्यक्तिगत UPI/खाते पर कोई फ़ीस/टैक्स/शुल्क न दें।', 'मैसेज वाला लिंक क्लिक न करें, APK/ऐप इंस्टॉल न करें।', 'बिना सत्यापित मैसेज परिवार/ग्रुप में फॉरवर्ड न करें।']
  };

  // ---- Link / domain checks (Update 3). Parse only; never fetch. ----
  var SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'rb.gy', 'cutt.ly', 'shorturl.at', 'is.gd', 'ow.ly', 'rebrand.ly', 'tiny.cc', 's.id'];
  var SUSPICIOUS_TLDS = ['xyz', 'top', 'click', 'loan', 'win', 'buzz', 'rest', 'icu', 'cfd', 'sbs', 'quest', 'bond', 'gq', 'tk', 'ml', 'cf', 'work', 'live', 'online', 'site', 'fun', 'monster'];
  var BRAND_OFFICIAL = {
    sbi: ['sbi.co.in', 'onlinesbi.sbi'], hdfc: ['hdfcbank.com'], icici: ['icicibank.com'],
    axis: ['axisbank.com'], paytm: ['paytm.com'], phonepe: ['phonepe.com'],
    amazon: ['amazon.in', 'amazon.com'], flipkart: ['flipkart.com'],
    irctc: ['irctc.co.in'], uidai: ['uidai.gov.in'], rbi: ['rbi.org.in'],
    incometax: ['incometax.gov.in'], indiapost: ['indiapost.gov.in'],
    google: ['google.com', 'google.co.in'], whatsapp: ['whatsapp.com'],
    telegram: ['telegram.org'], kbc: ['sonyliv.com'], jio: ['jio.com'],
    airtel: ['airtel.in'], gov: ['gov.in', 'nic.in']
  };
  var LOOKALIKES = [/amaz0n/i, /paytrn/i, /g00gle/i, /faceb00k/i, /whatsapps?-?free/i, /sb[i1]-?kyc/i, /hdfc-?kyc/i, /paytm-?(kyc|verify|secure|update)/i, /amazon-?(offer|gift|prize|free)/i, /flipkart-?(offer|sale|gift)/i, /irctc-?(refund|offer)/i, /uidai-?(update|kyc)/i];

  function extractUrls(text) {
    var found = [];
    var re = /\b(?:https?:\/\/|www\.)[^\s<>"')\]]+/gi;
    var m;
    while ((m = re.exec(text)) !== null) found.push(m[0].replace(/[.,;:!?]+$/, ''));
    // bare domains like sbi-kyc-update.xyz/verify (not emails: no @ before)
    var re2 = /(^|[\s(])((?:[a-z0-9-]+\.)+(?:com|in|co\.in|org|net|xyz|top|click|loan|win|buzz|rest|icu|cfd|sbs|online|site|live|fun|info|me|io|app)(?:\/[^\s<>"')\]]*)?)/gi;
    while ((m = re2.exec(text)) !== null) {
      var cand = m[2].replace(/[.,;:!?]+$/, '');
      var dup = found.some(function (u) { return u.toLowerCase().indexOf(cand.toLowerCase()) !== -1; });
      if (!dup && cand.indexOf('.') !== -1) found.push(cand);
    }
    return found.slice(0, 10);
  }

  function parseHost(url) {
    var u = url.trim();
    var scheme = null;
    var sm = u.match(/^([a-z][a-z0-9+.-]*):\/\//i);
    if (sm) { scheme = sm[1].toLowerCase(); u = u.slice(sm[0].length); }
    var atTrick = false;
    var slash = u.indexOf('/');
    var authority = slash === -1 ? u : u.slice(0, slash);
    var path = slash === -1 ? '' : u.slice(slash);
    if (authority.indexOf('@') !== -1) { atTrick = true; authority = authority.slice(authority.lastIndexOf('@') + 1); }
    var host = authority.split(':')[0].toLowerCase();
    return { scheme: scheme, host: host, path: path, atTrick: atTrick };
  }

  function registrable(host) {
    var parts = host.split('.').filter(Boolean);
    if (parts.length <= 2) return host;
    var last2 = parts.slice(-2).join('.');
    if (['co.in', 'gov.in', 'nic.in', 'org.in', 'ac.in', 'co.uk'].indexOf(last2) !== -1) return parts.slice(-3).join('.');
    return last2;
  }

  var LINK_FLAG_TEXT = {
    shortener: { weight: 15, title: { en: 'Shortened link hides the real website', hinglish: 'Short link asli website chhupata hai', hi: 'छोटा लिंक असली वेबसाइट छिपाता है' } },
    ipHost: { weight: 20, title: { en: 'Link uses a raw IP address, not a website name', hinglish: 'Link me website naam ki jagah IP address hai', hi: 'लिंक में वेबसाइट नाम की जगह IP पता है' } },
    punycode: { weight: 15, title: { en: 'Punycode domain (can fake look-alike letters)', hinglish: 'Punycode domain (nakli milte-julte akshar ho sakte hain)', hi: 'पुनीकोड डोमेन (नकली मिलते-जुलते अक्षर हो सकते हैं)' } },
    badTld: { weight: 12, title: { en: 'Suspicious domain ending (often used for scams)', hinglish: 'Suspicious domain ending (scam me aksar use hoti hai)', hi: 'संदिग्ध डोमेन अंत (स्कैम में अक्सर उपयोग होता है)' } },
    httpOnly: { weight: 8, title: { en: 'Not secure: http instead of https', hinglish: 'Secure nahi: https ki jagah http', hi: 'सुरक्षित नहीं: https की जगह http' } },
    atTrick: { weight: 20, title: { en: '"@" trick: the real site is after the @', hinglish: '"@" trick: asli site @ ke baad hai', hi: '"@" चाल: असली साइट @ के बाद है' } },
    manySub: { weight: 10, title: { en: 'Too many subdomains (used to look official)', hinglish: 'Bahut zyada subdomain (official dikhne ke liye)', hi: 'बहुत अधिक सबडोमेन (आधिकारिक दिखने के लिए)' } },
    brandFake: { weight: 25, title: { en: 'Uses a famous brand name but is NOT its official domain', hinglish: 'Bade brand ka naam hai par official domain NAHI hai', hi: 'बड़े ब्रांड का नाम है पर आधिकारिक डोमेन नहीं है' } },
    lookalike: { weight: 20, title: { en: 'Look-alike domain spelling (fake brand copy)', hinglish: 'Milti-julti domain spelling (brand ki nakli copy)', hi: 'मिलती-जुलती डोमेन वर्तनी (ब्रांड की नकली प्रति)' } },
    download: { weight: 25, title: { en: 'Direct app/program download (.apk/.exe)', hinglish: 'Direct app/program download (.apk/.exe)', hi: 'सीधा ऐप/प्रोग्राम डाउनलोड (.apk/.exe)' } }
  };

  function checkLink(url) {
    var p = parseHost(url);
    var flags = [];
    function add(id) { flags.push({ id: id, weight: LINK_FLAG_TEXT[id].weight, title: LINK_FLAG_TEXT[id].title }); }
    var host = p.host;
    var reg = registrable(host);
    if (SHORTENERS.indexOf(reg) !== -1 || SHORTENERS.indexOf(host) !== -1) add('shortener');
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) add('ipHost');
    if (host.indexOf('xn--') !== -1) add('punycode');
    var tld = host.split('.').pop();
    if (SUSPICIOUS_TLDS.indexOf(tld) !== -1) add('badTld');
    if (p.scheme === 'http') add('httpOnly');
    if (p.atTrick) add('atTrick');
    if (host.split('.').filter(Boolean).length >= 5) add('manySub');
    Object.keys(BRAND_OFFICIAL).forEach(function (brand) {
      var officials = BRAND_OFFICIAL[brand];
      var isOfficial = officials.some(function (o) { return reg === o || host === o || host.slice(-(o.length + 1)) === '.' + o; });
      if (!isOfficial && host.replace(/[^a-z]/g, '').indexOf(brand) !== -1) {
        if (!flags.some(function (f) { return f.id === 'brandFake'; })) add('brandFake');
      }
    });
    if (LOOKALIKES.some(function (re) { return re.test(host); })) add('lookalike');
    if (/\.(apk|exe|msi|dmg|bat|scr)(\?|#|$)/i.test(p.path)) add('download');
    var score = flags.reduce(function (s, f) { return s + f.weight; }, 0);
    return { url: url, host: host, flags: flags, score: Math.min(score, 60) };
  }

  // ---- Redaction of secrets before history/report/AI ----
  function redactSensitive(text) {
    var found = [];
    var out = String(text == null ? '' : text);
    function rep(re, label, kind) {
      out = out.replace(re, function (match, g1) {
        if (found.indexOf(kind) === -1) found.push(kind);
        return label.replace('$1', g1 || '');
      });
    }
    rep(/\b(?:\d[ -]?){12,18}\d\b/g, '[CARD NUMBER HIDDEN]', 'card');
    rep(/\b\d{4}[ -]\d{4}[ -]\d{4}\b/g, '[AADHAAR HIDDEN]', 'aadhaar');
    rep(/((?:otp|one[- ]time password|verification code|code)\D{0,20})\d{4,8}\b/gi, '$1[OTP HIDDEN]', 'otp');
    rep(/((?:password|passwd|pin|cvv)\s*(?:is|:|=)\s*)\S+/gi, '$1[HIDDEN]', 'password');
    rep(/(\+91[ -]?)?\b[6-9]\d{4}[ -]?\d{5}\b/g, '[PHONE HIDDEN]', 'phone');
    rep(/\b\d{9,18}\b/g, '[LONG NUMBER HIDDEN]', 'account');
    return { text: out, found: found };
  }

  function normalizeLang(lang) { return LANGS.indexOf(lang) !== -1 ? lang : 'en'; }
  function loc(obj, lang) { return obj[lang] || obj.en; }

  function detectCategory(lower) {
    var best = 'unknown', bestHits = 0, scores = {};
    Object.keys(CATEGORIES).forEach(function (key) {
      if (key === 'unknown') return;
      var hits = 0;
      CATEGORIES[key].keywords.forEach(function (kw) { if (lower.indexOf(kw) !== -1) hits++; });
      scores[key] = hits;
      if (hits > bestHits) { bestHits = hits; best = key; }
    });
    return { category: bestHits >= 1 ? best : 'unknown', hits: bestHits, scores: scores };
  }

  function analyze(rawText, lang) {
    lang = normalizeLang(lang);
    var text = String(rawText == null ? '' : rawText);
    var truncated = text.length > 20000;
    if (truncated) text = text.slice(0, 20000);
    var lower = text.toLowerCase();

    // Legit safety warning ("never share your OTP") suppresses otpAsk.
    var hasSafetyWarning = /(never share|do not share|don't share|share na karein|otp kisi ko mat|otp mat batao|otp mat bhejo|bank kabhi[^.]{0,30}otp[^.]{0,20}nahi mangta|never asks? for (your )?otp|किसी के साथ साझा न|किसी को न बताएं|otp किसी को मत)/i.test(text)
      && !/\b(mujhe|muje|humein|hamein)\b[^.]{0,30}\b(otp|pin|cvv|password)\b/i.test(text);

    var flags = [];
    FLAGS.forEach(function (flag) {
      if (flag.id === 'otpAsk' && hasSafetyWarning) return;
      var hit = false;
      if (flag.id === 'sensational') {
        var bangs = (text.match(/!/g) || []).length;
        var letters = text.replace(/[^A-Za-z]/g, '');
        var caps = text.replace(/[^A-Z]/g, '').length;
        hit = bangs >= 4 || (letters.length >= 30 && caps / letters.length > 0.6);
      } else {
        hit = flag.patterns.some(function (re) { return re.test(text); });
      }
      if (hit) flags.push({ id: flag.id, weight: flag.weight, title: loc(flag.title, lang), desc: loc(flag.desc, lang) });
    });

    var cat = detectCategory(lower);
    var links = extractUrls(text).map(function (u) {
      var r = checkLink(u);
      return {
        url: r.url, host: r.host, score: r.score,
        flags: r.flags.map(function (f) { return { id: f.id, weight: f.weight, title: loc(f.title, lang) }; })
      };
    });
    var linkRisk = links.reduce(function (mx, l) { return Math.max(mx, l.score); }, 0);

    var score = flags.reduce(function (s, f) { return s + f.weight; }, 0);
    score += Math.min(linkRisk, 30);
    if (cat.category !== 'unknown' && cat.hits >= 2 && flags.length >= 2) score += 8; // strong category + multiple flags
    // OTP ask + claiming to be the bank/official is a textbook scam on its own.
    var flagIds = flags.map(function (f) { return f.id; });
    if (flagIds.indexOf('otpAsk') !== -1 && flagIds.indexOf('impersonation') !== -1) score += 30;
    else if (flagIds.indexOf('otpAsk') !== -1 && cat.category === 'bank') score += 20;
    if (hasSafetyWarning) score -= 10;
    // A bare link with serious link flags is risky even with no text flags.
    score = Math.max(0, Math.min(100, Math.round(score)));

    var verdict = score >= 60 ? 'scam' : (score >= 30 ? 'suspicious' : 'safe');
    var ui = UI[lang];
    var redacted = redactSensitive(text);

    return {
      verdict: verdict,
      verdictLabel: verdict === 'scam' ? ui.verdictScam : (verdict === 'suspicious' ? ui.verdictSuspicious : ui.verdictSafe),
      score: score,
      category: cat.category,
      categoryLabel: loc(CATEGORIES[cat.category].name, lang),
      flags: flags,
      links: links,
      senderWants: loc(CATEGORIES[cat.category].wants, lang),
      doList: DO_LIST[lang].slice(),
      dontList: DONT_LIST[lang].slice(),
      verifySteps: loc(CATEGORIES[cat.category].verify, lang).slice(),
      sensitiveFound: redacted.found,
      redactedText: redacted.text,
      truncated: truncated,
      lang: lang,
      mode: 'rule-based'
    };
  }

  var SAMPLES = [
    { id: 'job', label: { en: 'Job offer', hinglish: 'Job offer', hi: 'नौकरी ऑफ़र' },
      text: 'Congratulations! You are selected for Work From Home Data Entry Job. Salary Rs 45,000/month. Only today offer, urgent joining. Pay registration fee Rs 999 on UPI to confirm your seat. Send Aadhaar and PAN card photo on WhatsApp. HR Department.' },
    { id: 'lottery', label: { en: 'Lottery', hinglish: 'Lottery', hi: 'लॉटरी' },
      text: 'Dear Customer, aap KBC lucky draw me 25 lakh jeet gaye hain! Prize lene ke liye processing fee Rs 5,500 turant pay karo. Kisi ko mat batao, ye confidential offer hai. Claim: bit.ly/kbc-prize-claim' },
    { id: 'bank', label: { en: 'Bank / KYC', hinglish: 'Bank / KYC', hi: 'बैंक / KYC' },
      text: 'Dear Customer, aapka bank account band ho jayega. KYC update karo abhi, link par click karo: http://sbi-kyc-update.xyz/verify aur OTP batao warna account freeze ho jayega.' },
    { id: 'parcel', label: { en: 'Parcel', hinglish: 'Parcel', hi: 'पार्सल' },
      text: 'India Post: Aapka parcel customs me ruka hai. Custom duty Rs 499 turant pay karein warna parcel return ho jayega. Payment link: https://bit.ly/parcel-duty-pay' },
    { id: 'investment', label: { en: 'Investment', hinglish: 'Investment', hi: 'निवेश' },
      text: 'Sir, hamari crypto trading scheme me paisa double guaranteed return ke saath. Daily profit 5% pakka. Sirf Rs 10,000 deposit karo aur kisi ko mat batao. App install karo: http://fastprofit-trade.top/app.apk' },
    { id: 'fakenews', label: { en: 'Fake news forward', hinglish: 'Fake news forward', hi: 'फ़ेक न्यूज़ फॉरवर्ड' },
      text: 'BREAKING NEWS!!! Media nahi dikhayegi, sach chhupaya ja raha hai!!! Kal se sab band hone wala hai, ghar par raho. Ye message sabko bhejo, 10 logo ko forward karo warna khabar dab jayegi!!!' },
    { id: 'safe', label: { en: 'Safe message', hinglish: 'Safe message', hi: 'सुरक्षित मैसेज' },
      text: 'Reminder: Your dentist appointment is tomorrow at 11:00 AM at City Dental Clinic, Raja Park. Please arrive 10 minutes early. Reply C to confirm or call the clinic number on your appointment card.' }
  ];

  function buildReportText(result, lang, dateStr) {
    lang = normalizeLang(lang || result.lang);
    var ui = UI[lang];
    var lines = [];
    lines.push(ui.reportTitle);
    lines.push(ui.checkedOn + ': ' + (dateStr || new Date().toISOString()));
    lines.push(ui.modeRule + ' / ' + ui.modeAI + ': ' + (result.mode === 'ai' ? ui.modeAI : ui.modeRule));
    lines.push('');
    lines.push(ui.resultTitle + ': ' + result.verdictLabel);
    lines.push(ui.riskScore + ': ' + result.score + '/100');
    lines.push(ui.category + ': ' + result.categoryLabel);
    lines.push('');
    lines.push(ui.redFlags + ':');
    if (!result.flags.length) lines.push('- ' + ui.noFlags);
    result.flags.forEach(function (f) { lines.push('- ' + f.title + ' — ' + f.desc); });
    lines.push('');
    lines.push(ui.linksTitle + ':');
    if (!result.links.length) lines.push('- ' + ui.noLinks);
    result.links.forEach(function (l) {
      lines.push('- ' + l.url + ' (' + l.host + ')');
      if (!l.flags.length) lines.push('  ' + ui.linkOk);
      l.flags.forEach(function (f) { lines.push('  * ' + f.title); });
    });
    lines.push('');
    lines.push(ui.senderWants + ': ' + result.senderWants);
    lines.push('');
    lines.push(ui.doTitle + ':');
    result.doList.forEach(function (d) { lines.push('- ' + d); });
    lines.push('');
    lines.push(ui.dontTitle + ':');
    result.dontList.forEach(function (d) { lines.push('- ' + d); });
    lines.push('');
    lines.push(ui.verifyTitle + ':');
    result.verifySteps.forEach(function (d) { lines.push('- ' + d); });
    if (result.aiExplanation) { lines.push(''); lines.push(ui.modeAI + ':'); lines.push(result.aiExplanation); }
    lines.push('');
    lines.push(ui.messageRedacted + ':');
    lines.push(result.redactedText);
    lines.push('');
    lines.push(ui.guidance);
    lines.push(ui.helpline);
    lines.push(ui.neverAsk);
    return lines.join('\n');
  }

  var api = {
    UI: UI, CATEGORIES: CATEGORIES, FLAGS: FLAGS, SAMPLES: SAMPLES,
    analyze: analyze, extractUrls: extractUrls, checkLink: checkLink,
    redactSensitive: redactSensitive, buildReportText: buildReportText,
    normalizeLang: normalizeLang
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.ScamChecker = api;
})(typeof window !== 'undefined' ? window : globalThis);
