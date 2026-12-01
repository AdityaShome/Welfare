/* Welfare Scheme Finder – chat logic (no backend; runs fully in the browser) */
(() => {
  const $ = s => document.querySelector(s);
  const msgs = $("#messages"), chips = $("#chips"), form = $("#form"), input = $("#input");
  const micBtn = $("#mic"), ttsBtn = $("#tts"), langBtn = $("#lang");

  let lang = localStorage.getItem("lang") || "en";
  let speakOn = localStorage.getItem("tts") !== "off";
  let profile = {};
  let stepIdx = 0;
  let done = false;

  const L = (en, hi) => (lang === "hi" ? hi : en);
  const tx = o => o[lang];
  const money = n => "₹" + Number(n).toLocaleString("en-IN");

  /* ---------- parsing helpers (typed AND spoken answers) ---------- */
  const deva = s => s.replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d));
  // Speech recognisers return "Mail." for male, "o b c" for OBC, "twenty five" for 25... normalise first.
  const norm = s => {
    let t = deva(String(s).toLowerCase())
      .replace(/['’‘]/g, "").replace(/(?<!\d)[.,]|[.,](?!\d)/g, " ").replace(/[!?;:"“”।()]/g, " ")
      .replace(/\s+/g, " ").trim();
    return t.replace(/\b[a-z](?: [a-z]){1,3}\b/g, m => m.replace(/ /g, ""));        // "o b c" -> "obc"
  };
  const hasWord = (t, w) => new RegExp("(^|[^a-z])" + w + "($|[^a-z])").test(t);

  const lev = (a, b) => {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  };
  // table = { value: [aliases...] } in priority order. Exact word, then spaced-out word, then one-letter-off.
  function fuzzy(text, table) {
    const t = norm(text), words = t.split(" ").filter(Boolean), compact = words.join("");
    for (const [v, al] of Object.entries(table)) for (const a of al) if (words.includes(a) || compact === a || (a.includes(" ") && t.includes(a))) return v;
    for (const [v, al] of Object.entries(table)) for (const a of al) if (a.length >= 5 && compact.includes(a)) return v;
    for (const [v, al] of Object.entries(table)) for (const a of al)
      if (a.length >= 4) for (const w of words) if (w.length >= 4 && lev(w, a) <= 1) return v;
    return null;
  }

  const HI_NUMS = ("एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस " +
    "इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास " +
    "इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर " +
    "पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे").split(" ");
  const NUMW = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
    sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, "पाँच": 5, "पांच": 5, "छः": 6, "छे": 6 };
  HI_NUMS.forEach((w, i) => { if (!(w in NUMW)) NUMW[w] = i + 1; });
  // "twenty five" -> "25", "two lakh" -> "2 lakh", "one point five lakh" -> "1.5 lakh", "डेढ़ लाख" -> "1.5 लाख"
  function numberWords(t) {
    t = t.replace(/डेढ़|डेढ/g, "1.5").replace(/ढाई/g, "2.5").replace(/\bhalf\b/g, "0.5");
    const w = t.split(" "), out = []; let i = 0;
    while (i < w.length) {
      let n = NUMW[w[i]];
      if (n === undefined) { out.push(w[i]); i++; continue; }
      i++;
      if (n >= 20 && n % 10 === 0 && NUMW[w[i]] !== undefined && NUMW[w[i]] < 10) { n += NUMW[w[i]]; i++; }
      if (w[i] === "hundred" || w[i] === "सौ") { n *= 100; i++; if (w[i] === "and") i++; if (NUMW[w[i]] !== undefined) { let m = NUMW[w[i]]; i++; if (m >= 20 && m % 10 === 0 && NUMW[w[i]] !== undefined && NUMW[w[i]] < 10) { m += NUMW[w[i]]; i++; } n += m; } }
      if (w[i] === "thousand") { n *= 1000; i++; }
      out.push(String(n));
    }
    return out.join(" ").replace(/(\d+) point (\d+)/g, "$1.$2");
  }

  function parseAge(t) { const m = numberWords(norm(t)).match(/\d{1,3}/); if (!m) return null; const n = +m[0]; return n >= 0 && n <= 120 ? n : null; }

  const G_ALIAS = {
    female: ["female", "females", "woman", "women", "girl", "lady", "femail", "feemale", "fimale", "famale", "feamle", "फीमेल", "फिमेल", "फेमेल", "महिला", "औरत", "लड़की", "स्त्री", "लेडी", "गर्ल"],
    male: ["male", "males", "man", "boy", "gent", "mail", "mel", "meal", "mayle", "मेल", "मैल", "पुरुष", "आदमी", "लड़का", "मर्द", "बॉय"],
    other: ["other", "others", "orther", "transgender", "trans", "अन्य", "अदर", "ट्रांसजेंडर", "तीसरा"]
  };
  function parseGender(t) { return fuzzy(t, G_ALIAS); }

  function parseState(t) {
    t = norm(t);
    let best = null;
    for (const [code, en, hi] of STATES) {
      const e = en.toLowerCase();
      if (t.includes(e) || t.includes(hi)) { if (!best || e.length > best.len) best = { code, len: e.length }; }
    }
    if (best) return best.code;
    for (const [code] of STATES) if (hasWord(t, code.toLowerCase()) && t.length <= 3) return code;
    if (/orissa/.test(t)) return "OD";
    if (/bengal/.test(t)) return "WB";
    if (/jammu|kashmir/.test(t)) return "JK";
    if (/andaman/.test(t)) return "AN";
    const names = {}; for (const [code, en] of STATES) names[code] = [en.toLowerCase().replace(/ /g, "")];   // "madhya pradesh" spoken oddly
    const f = fuzzy(t, names); if (f) return f;
    return null;
  }

  const OCC_EXTRA = {
    unemployed: ["अनएम्प्लॉयड", "बेरोज़गार", "बेरोजगार", "jobless", "seeker", "unemployed"],
    farmer: ["फार्मर", "फारमर", "फॉर्मर", "kheti", "farming"], student: ["स्टूडेंट", "स्टूडैंट", "studant"],
    worker: ["वर्कर", "मजदूर", "मज़दूर", "labourer", "labor"], business: ["बिजनेस", "बिज़नेस", "बिजिनेस", "businessman", "दुकानदार", "dukaan"],
    salaried: ["सैलरी", "सैलरीड", "नौकरी", "नौकरीपेशा"], artisan: ["आर्टिसन", "कारीगर"], vendor: ["वेंडर", "विक्रेता", "रेहड़ी"],
    fisher: ["फिशर", "फिशरमैन", "मछुआरा", "fisherman"], homemaker: ["होममेकर", "हाउसवाइफ", "गृहिणी"], retired: ["रिटायर्ड", "रिटायर", "सेवानिवृत्त", "pensioner"]
  };
  function parseOcc(t) {
    t = norm(t);
    const order = ["unemployed", ...Object.keys(OCC).filter(k => k !== "unemployed")];      // "job seeker" must not read as salaried
    for (const k of order) if ([...OCC[k].kw, ...(OCC_EXTRA[k] || [])].some(w => t.includes(w))) return k;
    const table = {}; for (const k of Object.keys(OCC)) table[k] = [OCC[k].en.toLowerCase().split(/[ /]+/)[0], ...(OCC_EXTRA[k] || []).filter(w => /^[a-z]+$/.test(w))];
    return fuzzy(t, table);
  }

  function parseIncome(t) {
    t = numberWords(norm(t)).replace(/,/g, "");
    if (/^(none|nil|nothing|no income|zero|0|कोई नहीं|शून्य)$/.test(t)) return 0;
    const m = t.match(/(\d+(\.\d+)?)\s*(lakh|lac|lakhs|lacs|लाख|l\b|k\b|thousand|हज़ार|हजार|crore|करोड़)?/);
    if (!m) return null;
    let n = parseFloat(m[1]); const u = m[3] || "";
    if (/lakh|lac|लाख|^l$/.test(u)) n *= 100000;
    else if (/^k$|thousand|हज़ार|हजार/.test(u)) n *= 1000;
    else if (/crore|करोड़/.test(u)) n *= 10000000;
    else if (/month|महीन|monthly|pm\b/.test(t)) n *= 12;
    return Math.round(n);
  }

  const C_ALIAS = {
    sc: ["sc", "एससी", "एस सी", "scheduled caste", "अनुसूचित जाति", "dalit", "दलित"],
    st: ["st", "एसटी", "एस टी", "tribal", "scheduled tribe", "अनुसूचित जनजाति", "adivasi", "आदिवासी"],
    obc: ["obc", "ओबीसी", "backward", "पिछड़ा", "पिछड़ी"],
    general: ["general", "gen", "जनरल", "सामान्य", "ews", "unreserved", "open"]
  };
  function parseCat(t) { return fuzzy(t, C_ALIAS); }

  const YES = ["yes", "yeah", "yep", "yup", "ya", "yess", "haan", "han", "haa", "ha", "हाँ", "हां", "हा", "जी", "है", "correct", "sure", "i do", "have"];
  const NO = ["no", "nope", "nah", "nahi", "nahin", "नहीं", "नही", "नहि", "ना", "न", "dont", "donot", "not", "none", "nothing"];
  function parseYesNo(t) {
    const words = norm(t).split(" ").filter(Boolean);
    if (words.some(w => NO.includes(w))) return false;
    if (words.some(w => YES.includes(w))) return true;
    if (/^y/.test(words[0] || "") && words[0].length <= 4) return true;
    return null;
  }

  /* ---------- conversation steps ---------- */
  const yn = () => [{ l: L("Yes", "हाँ"), v: "yes" }, { l: L("No", "नहीं"), v: "no" }];
  const STEPS = [
    { key: "age", parse: parseAge,
      q: () => L("How old are you? (age in years)", "आपकी आयु कितनी है? (वर्षों में)") },
    { key: "gender", parse: parseGender,
      q: () => L("What is your gender?", "आपका लिंग क्या है?"),
      chips: () => [{ l: L("Female", "महिला"), v: "female" }, { l: L("Male", "पुरुष"), v: "male" }, { l: L("Other", "अन्य"), v: "other" }] },
    { key: "state", parse: parseState,
      q: () => L("Which state or UT do you live in?", "आप किस राज्य/केंद्रशासित प्रदेश में रहते हैं?"),
      hint: true },
    { key: "occ", parse: parseOcc,
      q: () => L("What best describes your occupation?", "आपका पेशा क्या है?"),
      chips: () => Object.entries(OCC).map(([k, o]) => ({ l: tx(o), v: k })) },
    { key: "income", parse: parseIncome,
      q: () => L("What is your family's yearly income? Type an amount (e.g. 2 lakh, 150000) or pick a range.", "आपके परिवार की वार्षिक आय कितनी है? राशि लिखें (जैसे 2 लाख, 150000) या विकल्प चुनें।"),
      chips: () => [
        { l: L("Below ₹1 lakh", "₹1 लाख से कम"), v: "50000" },
        { l: "₹1 – 2.5 lakh", v: "175000" }, { l: "₹2.5 – 5 lakh", v: "375000" },
        { l: "₹5 – 9 lakh", v: "700000" }, { l: L("Above ₹9 lakh", "₹9 लाख से अधिक"), v: "1200000" }] },
    { key: "cat", parse: parseCat,
      q: () => L("Which social category do you belong to?", "आप किस श्रेणी से हैं?"),
      chips: () => Object.entries(CATS).map(([k, c]) => ({ l: tx(c), v: k })) },
    { key: "dis", parse: parseYesNo,
      q: () => L("Do you have a disability (40% or more, certified)?", "क्या आपको प्रमाणित दिव्यांगता (40% या अधिक) है?"),
      chips: yn }
  ];
  const BAD = {
    age: () => L("Please type your age as a number, like 34.", "कृपया आयु संख्या में लिखें, जैसे 34।"),
    gender: () => L("Please choose Female, Male or Other.", "कृपया महिला, पुरुष या अन्य चुनें।"),
    state: () => L("I couldn't recognise that state. Try the full name, e.g. Maharashtra.", "यह राज्य पहचान नहीं पाया। पूरा नाम लिखें, जैसे महाराष्ट्र।"),
    occ: () => L("Please pick one of the options, or type e.g. farmer, student.", "कृपया कोई विकल्प चुनें, या लिखें जैसे किसान, विद्यार्थी।"),
    income: () => L("Please type an amount like 2 lakh or 150000.", "कृपया राशि लिखें जैसे 2 लाख या 150000।"),
    cat: () => L("Please choose General, OBC, SC or ST.", "कृपया सामान्य, ओबीसी, SC या ST चुनें।"),
    dis: () => L("Please answer yes or no.", "कृपया हाँ या नहीं में उत्तर दें।")
  };

  /* ---------- UI primitives ---------- */
  function bubble(html, who, plain) {
    const d = document.createElement("div");
    d.className = "msg " + who;
    d.innerHTML = html;
    msgs.appendChild(d);
    msgs.scrollTop = msgs.scrollHeight;
    if (who === "bot" && plain !== "") { if (speakOn) speak(plain != null ? plain : d.textContent); else maybeListen(); }
    return d;
  }
  const bot = (text, plain) => bubble(esc(text).replace(/\n/g, "<br>"), "bot", plain || text);
  const me = text => bubble(esc(text), "me");
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

  function setChips(list) {
    chips.innerHTML = "";
    (list || []).forEach(c => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.textContent = c.l;
      b.onclick = () => handle(c.v, c.l);
      chips.appendChild(b);
    });
  }

  /* ---------- voice ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  /* Hands-free voice mode: tap 🎤 once -> it listens after every spoken question until tapped again.
   * The mic is paused while the bot is speaking (so it never hears itself), duplicate phrases are
   * ignored, and every failure is explained instead of being swallowed. */
  let rec = null, voiceMode = false, listening = false, speaking = false;
  let speakId = 0, lastT = "", lastAt = 0, silent = 0, listenTimer = null, fileNoted = false;

  function say(en, hi) { bubble(esc(L(en, hi)), "bot", ""); }   // visible message, not spoken

  /* Speaking Hindi needs a Hindi voice on the device. Without one the browser stays silent or mangles Devanagari,
   * so we don't try: the answer stays on screen, we explain once how to add a voice, and listening carries on. */
  let voicesTimedOut = false, hiNoticeShown = false;
  function hindiVoiceState() {
    const v = speechSynthesis.getVoices();
    if (!v.length) return voicesTimedOut ? "no" : "unknown";                    // voices load asynchronously
    return v.some(x => /^hi/i.test(x.lang.replace("_", "-"))) ? "yes" : "no";
  }
  function whenVoicesLoaded(cb) {
    let fired = false; const go = () => { if (!fired) { fired = true; cb(); } };
    speechSynthesis.addEventListener("voiceschanged", go, { once: true });
    setTimeout(() => { if (!speechSynthesis.getVoices().length) voicesTimedOut = true; go(); }, 1500);
  }
  function noHindiVoiceNotice() {
    if (hiNoticeShown) return; hiNoticeShown = true;
    say("ℹ️ No Hindi voice is installed on this device, so I can't speak Hindi aloud. My answers stay on screen, and speaking to me in Hindi still works. To add a voice: Windows → Settings → Time & language → Speech → Manage voices → Add voices → Hindi, then reload this page (Edge may also offer online Hindi voices). On a phone or Mac, install a Hindi text-to-speech voice in the system's speech settings.",
        "ℹ️ इस डिवाइस पर हिन्दी आवाज़ (voice) इंस्टॉल नहीं है, इसलिए मैं हिन्दी में बोलकर जवाब नहीं दे सकता। मेरे उत्तर स्क्रीन पर दिखते रहेंगे, और माइक से हिन्दी में बोलना फिर भी काम करेगा। आवाज़ जोड़ने के लिए: Windows → Settings → Time & language → Speech → Manage voices → Add voices → Hindi चुनें, फिर यह पेज रीलोड करें (Edge में ऑनलाइन हिन्दी आवाज़ें भी मिल सकती हैं)। फ़ोन या Mac पर सिस्टम की स्पीच सेटिंग में हिन्दी टेक्स्ट-टू-स्पीच आवाज़ इंस्टॉल करें।");
  }

  function speak(text) {
    if (!("speechSynthesis" in window)) { maybeListen(); return; }
    if (lang === "hi") {
      const st = hindiVoiceState();
      if (st === "unknown") { whenVoicesLoaded(() => speak(text)); return; }
      if (st === "no") { noHindiVoiceNotice(); speaking = false; maybeListen(); return; }
    }
    stopListen();
    speechSynthesis.cancel();
    const id = ++speakId;
    const u = new SpeechSynthesisUtterance(text.replace(/[₹•✓✗]/g, m => (m === "₹" ? "rupees " : "")));
    u.lang = lang === "hi" ? "hi-IN" : "en-IN";
    const v = speechSynthesis.getVoices().find(v => v.lang.replace("_", "-").toLowerCase().startsWith(u.lang.toLowerCase()))
           || speechSynthesis.getVoices().find(v => v.lang.toLowerCase().startsWith(lang));
    if (v) u.voice = v;
    speaking = true;
    const done = () => { if (id === speakId) { speaking = false; maybeListen(); } };
    u.onend = done; u.onerror = done;
    speechSynthesis.speak(u);
  }

  function setMicUI() { micBtn.classList.toggle("on", voiceMode); micBtn.title = voiceMode ? L("Mic is ON – tap to turn off", "माइक चालू है – बंद करने के लिए दबाएँ") : L("Voice input", "वॉइस इनपुट"); }

  function stopListen() { if (rec) { try { rec.abort(); } catch (e) {} } listening = false; }

  function maybeListen() {
    clearTimeout(listenTimer);
    listenTimer = setTimeout(() => { if (voiceMode && !speaking && !listening) startListen(); }, 500);
  }

  function startListen() {
    rec = new SR();
    rec.lang = lang === "hi" ? "hi-IN" : "en-IN";
    rec.continuous = false; rec.interimResults = false; rec.maxAlternatives = 3;
    rec.onstart = () => { listening = true; };
    rec.onend = () => { listening = false; if (voiceMode && !speaking) maybeListen(); };
    rec.onerror = e => {
      listening = false;
      if (e.error === "no-speech") {
        if (++silent >= 3) { voiceMode = false; setMicUI(); say("Mic paused because I heard nothing. Tap 🎤 to continue.", "कुछ सुनाई नहीं दिया, इसलिए माइक रुका है। जारी रखने के लिए 🎤 दबाएँ।"); }
        return;
      }
      if (e.error === "aborted") return;
      voiceMode = false; setMicUI();
      if (e.error === "not-allowed" || e.error === "service-not-allowed")
        say("Microphone access is blocked. Click the 🔒 icon in the address bar → allow Microphone, then tap 🎤 again. (Tip: open the app at http://localhost:5173 so the browser remembers this choice.)",
            "माइक की अनुमति बंद है। एड्रेस बार में 🔒 पर क्लिक करके माइक की अनुमति दें, फिर 🎤 दबाएँ। (सुझाव: ऐप को http://localhost:5173 पर खोलें ताकि ब्राउज़र चुनाव याद रखे।)");
      else if (e.error === "audio-capture") say("No microphone was found. Please connect one.", "कोई माइक नहीं मिला। कृपया माइक जोड़ें।");
      else if (e.error === "network") say("Voice recognition needs an internet connection (the browser uses an online speech service).", "वॉइस पहचान के लिए इंटरनेट चाहिए (ब्राउज़र ऑनलाइन सेवा उपयोग करता है)।");
      else say("Voice input stopped (" + e.error + "). Tap 🎤 to try again.", "वॉइस इनपुट रुक गया (" + e.error + ")। फिर से 🎤 दबाएँ।");
    };
    rec.onresult = e => {
      const r = e.results[e.resultIndex]; if (!r || !r.isFinal) return;
      // the recogniser offers several guesses ("male" / "mail" / "mel"): take the first one the current question can understand
      const alts = [...r].map(a => a.transcript.trim()).filter(Boolean);
      const cur = !done && STEPS[stepIdx];
      const t = (cur && alts.find(a => cur.parse(a) !== null)) || alts[0] || "", now = Date.now();
      if (!t || (t === lastT && now - lastAt < 4000)) return;      // ignore duplicate deliveries
      lastT = t; lastAt = now; silent = 0;
      handle(t, t);
    };
    try { rec.start(); } catch (e) { /* already started */ }
  }

  function toggleMic() {
    if (!SR) { say("Voice input isn't supported in this browser. Please use Chrome or Edge.", "इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है। कृपया Chrome या Edge उपयोग करें।"); return; }
    if (voiceMode) { voiceMode = false; stopListen(); clearTimeout(listenTimer); setMicUI(); return; }
    if (location.protocol === "file:" && !fileNoted) {
      fileNoted = true;
      say("Note: you opened this as a local file, so the browser asks for the mic every time. Run  node serve.js  and open http://localhost:5173 to make it remember.",
          "ध्यान दें: आपने इसे लोकल फ़ाइल के रूप में खोला है, इसलिए ब्राउज़र हर बार माइक की अनुमति माँगेगा। node serve.js चलाकर http://localhost:5173 खोलें।");
    }
    voiceMode = true; silent = 0; setMicUI();
    if ("speechSynthesis" in window) { speakId++; speechSynthesis.cancel(); speaking = false; }
    startListen();
  }

  /* ---------- eligibility engine ---------- */
  function evaluate(s, p) {
    const c = s.crit, pass = [], fail = [];
    const occName = tx(OCC[p.occ]);
    if (c.age) {
      const [a, b] = c.age;
      if (p.age < a) fail.push({ en: `Minimum age is ${a}; you are ${p.age}.`, hi: `न्यूनतम आयु ${a} वर्ष है; आपकी आयु ${p.age} है।` });
      else if (p.age > b) fail.push({ en: `Maximum age is ${b}; you are ${p.age}.`, hi: `अधिकतम आयु ${b} वर्ष है; आपकी आयु ${p.age} है।` });
      else if (b >= 120) pass.push({ en: `Age ${p.age} meets the minimum of ${a}.`, hi: `आपकी आयु ${p.age} न्यूनतम ${a} वर्ष की शर्त पूरी करती है।` });
      else pass.push({ en: `Age ${p.age} is within ${a}–${b} years.`, hi: `आपकी आयु ${p.age} वर्ष, ${a}–${b} वर्ष की सीमा में है।` });
    }
    if (c.gender) {
      if (p.gender !== c.gender) fail.push({ en: "This scheme is only for women/girls.", hi: "यह योजना केवल महिलाओं/बालिकाओं के लिए है।" });
      else pass.push({ en: "Open to women/girls.", hi: "महिलाओं/बालिकाओं के लिए उपलब्ध।" });
    }
    if (c.occ) {
      if (!c.occ.includes(p.occ)) fail.push({
        en: `For ${c.occ.map(k => OCC[k].en.toLowerCase()).join(" / ")} only; you are a ${OCC[p.occ].en.toLowerCase()}.`,
        hi: `केवल ${c.occ.map(k => OCC[k].hi).join(" / ")} के लिए; आप ${OCC[p.occ].hi} हैं।` });
      else pass.push({ en: `Your occupation (${OCC[p.occ].en}) is covered.`, hi: `आपका पेशा (${OCC[p.occ].hi}) इसमें शामिल है।` });
    }
    if (c.cat) {
      if (!c.cat.includes(p.cat)) fail.push({
        en: `For ${c.cat.map(k => CATS[k].en).join("/")} category only; you selected ${CATS[p.cat].en}.`,
        hi: `केवल ${c.cat.map(k => CATS[k].hi).join("/")} श्रेणी के लिए; आपने ${CATS[p.cat].hi} चुना।` });
      else pass.push({ en: `Your category (${CATS[p.cat].en}) qualifies.`, hi: `आपकी श्रेणी (${CATS[p.cat].hi}) पात्र है।` });
    }
    if (c.inc != null) {
      if (p.income > c.inc) fail.push({ en: `Family income must be at most ${money(c.inc)}/year; yours is ${money(p.income)}.`, hi: `पारिवारिक आय अधिकतम ${money(c.inc)}/वर्ष होनी चाहिए; आपकी ${money(p.income)} है।` });
      else pass.push({ en: `Income ${money(p.income)} is within the ${money(c.inc)} limit.`, hi: `आय ${money(p.income)}, ${money(c.inc)} की सीमा के भीतर है।` });
    }
    if (c.dis) {
      if (!p.dis) fail.push({ en: "Requires a certified disability (40%+).", hi: "प्रमाणित दिव्यांगता (40%+) आवश्यक है।" });
      else pass.push({ en: "Your disability status qualifies.", hi: "आपकी दिव्यांगता की स्थिति पात्र है।" });
    }
    if (c.state) {
      const nm = STATES.find(s => s[0] === c.state);
      pass.push({ en: `Available to residents of ${nm[1]}.`, hi: `${nm[2]} के निवासियों के लिए उपलब्ध।` });
    }
    if (c.custom) {
      const r = c.custom(p);
      if (r) fail.push(r); else if (s.id === "standup") pass.push({ en: "You qualify as a woman / SC / ST entrepreneur.", hi: "आप महिला / SC / ST उद्यमी के रूप में पात्र हैं।" });
    }
    if (!pass.length && !fail.length) pass.push({ en: "Open to all citizens.", hi: "सभी नागरिकों के लिए उपलब्ध।" });
    return { ok: fail.length === 0, pass, fail, note: c.note };
  }

  function runAll(p) {
    const el = [], no = [];
    for (const s of SCHEMES) {
      if (s.crit.state && s.crit.state !== p.state) continue;   // other states' schemes aren't relevant
      const r = evaluate(s, p);
      (r.ok ? el : no).push({ s, r });
    }
    no.sort((a, b) => a.r.fail.length - b.r.fail.length);
    return { el, no };
  }

  /* ---------- rendering ---------- */
  const li = arr => "<ul>" + arr.map(x => `<li>${esc(x)}</li>`).join("") + "</ul>";

  function srcLine(s) {
    const v = VERIFIED[s.id];
    return v
      ? `<div class="src ver">✔ ${L("Rules checked on myScheme", "नियम myScheme पर जाँचे गए")} (${v.date}) · <a href="${v.src}" target="_blank" rel="noopener">${L("source", "स्रोत")} ↗</a></div>`
      : "";
  }

  function eligibleCard(s, r) {
    return `<div class="card ok">
      <div class="ctitle">${esc(tx(s.name))} <span class="tag">${s.level === "state" ? L("State", "राज्य") : L("Central", "केंद्र")}</span><span class="pill-ok">${L("Eligible", "पात्र")}</span></div>
      <div class="benefit">🎁 ${esc(tx(s.benefit))}</div>
      <div class="help">💡 <b>${L("How it helps you", "आपको कैसे मदद करेगी")}:</b> ${esc(helpFor(s, profile, lang))}</div>
      <div class="sec">✅ ${L("Why you qualify", "आप क्यों पात्र हैं")}</div>${li(r.pass.map(tx))}
      ${r.note ? `<div class="note">⚠ ${L("Also check:", "यह भी देखें:")} ${esc(tx(r.note))}</div>` : ""}
      <div class="sec">📄 ${L("Documents needed", "आवश्यक दस्तावेज़")}</div>${li(s.docs.map(d => DOCS[d][lang === "hi" ? 1 : 0]))}
      <a class="apply" href="${s.link}" target="_blank" rel="noopener">${L("Official link / Apply", "आधिकारिक लिंक / आवेदन")} ↗</a>
      ${srcLine(s)}
    </div>`;
  }
  /* schemes that were open before but are closed now, filtered by the same criteria */
  const matchClosed = p => CLOSED.map(c => ({ c, r: evaluate({ id: c.id, crit: c.crit }, p) })).filter(x => x.r.ok);
  function closedCard(c, r) {
    const alts = (c.alt || []).map(id => SCHEMES.find(s => s.id === id)).filter(s => s && evaluate(s, profile).ok);
    return `<div class="card closed">
      <div class="ctitle">${esc(tx(c.name))} <span class="pill-closed">${L("Closed", "बंद")}</span></div>
      <div class="benefit">🕘 ${L("It offered", "यह देती थी")}: ${esc(tx(c.offered))}</div>
      <div class="when">🔒 <b>${esc(tx(c.closed))}</b> — ${esc(tx(c.why))}</div>
      ${r.note ? `<div class="note">⚠ ${esc(tx(r.note))}</div>` : ""}
      ${alts.length ? `<div class="sec">➡ ${L("Open now and matching your profile", "अभी खुली और आपकी प्रोफ़ाइल से मेल खाती")}: ${alts.map(s => esc(tx(s.name))).join(", ")}</div>` : ""}
      ${c.alsoSee ? `<div class="sec">ℹ ${esc(tx(c.alsoSee.title))} <a href="${c.alsoSee.url}" target="_blank" rel="noopener">${L("details", "विवरण")} ↗</a></div>` : ""}
      <div class="src ver">${L("Source", "स्रोत")}: <a href="${c.source.url}" target="_blank" rel="noopener">${esc(c.source.name)} ↗</a></div>
    </div>`;
  }
  function notCard(s, r) {
    return `<details class="card no"><summary>${esc(tx(s.name))} <span class="miss">${r.fail.length} ${L("reason(s)", "कारण")}</span></summary>
      <div class="sec">❌ ${L("Why you're not eligible", "आप पात्र क्यों नहीं हैं")}</div>${li(r.fail.map(tx))}
      <a class="apply sm" href="${s.link}" target="_blank" rel="noopener">${L("Official link", "आधिकारिक लिंक")} ↗</a></details>`;
  }

  function showResults() {
    done = true;
    const p = profile, { el, no } = runAll(p);
    const st = STATES.find(x => x[0] === p.state);
    bot(L(`Thanks! Based on your details (age ${p.age}, ${st[1]}, ${OCC[p.occ].en}, income ${money(p.income)}, ${CATS[p.cat].en}), you appear eligible for ${el.length} scheme(s).`,
          `धन्यवाद! आपकी जानकारी (आयु ${p.age}, ${st[2]}, ${OCC[p.occ].hi}, आय ${money(p.income)}, ${CATS[p.cat].hi}) के अनुसार आप ${el.length} योजना(ओं) के लिए पात्र प्रतीत होते हैं।`));
    if (el.length) bubble(`<div class="cards">${el.map(x => eligibleCard(x.s, x.r)).join("")}</div>`, "bot wide", "");
    const cl = matchClosed(p);
    if (cl.length) bubble(`<div class="sec big">🔒 ${L("Closed schemes that matched your criteria (they were open before)", "आपके मानदंड से मेल खाने वाली बंद योजनाएँ (पहले खुली थीं)")}</div>
        <div class="cards">${cl.map(x => closedCard(x.c, x.r)).join("")}</div>`, "bot wide", "");
    if (no.length) {
      bubble(`<div class="sec big">${L("Schemes you don't qualify for (and why)", "जिन योजनाओं के लिए आप पात्र नहीं हैं (और क्यों)")}</div>
        <div class="cards">${no.map(x => notCard(x.s, x.r)).join("")}</div>`, "bot wide", "");
    }
    bot(L("⚠ Eligibility is indicative, based on public guidelines. Please confirm on the official portal before applying. Type a scheme name to see why you do or don't qualify, or press Start over.",
          "⚠ पात्रता सार्वजनिक दिशानिर्देशों पर आधारित एक संकेत है। आवेदन से पहले आधिकारिक पोर्टल पर पुष्टि करें। किसी योजना का नाम लिखें, या फिर से शुरू करें।"));
    setChips([{ l: L("↻ Start over", "↻ फिर से शुरू करें"), v: "__restart" }, { l: L("🤖 Daily scheme watch", "🤖 रोज़ की योजना निगरानी"), v: "__watch" }]);
    window.dispatchEvent(new CustomEvent("sahayak:results", { detail: { profile: { ...p }, ids: el.map(x => x.s.id) } }));
  }

  function explainScheme(text) {
    const t = norm(text).replace(/[^a-z0-9ऀ-ॿ ]/g, " ");
    const words = t.split(/\s+/).filter(w => w.length > 2 && !["why","not","the","scheme","yojana","योजना","for","can","get","क्यों","नहीं"].includes(w));
    if (!words.length) return false;
    let best = null, bs = 0;
    for (const s of SCHEMES) {
      const n = (s.name.en + " " + s.name.hi + " " + s.id).toLowerCase();
      const sc = words.filter(w => n.includes(w)).length;
      if (sc > bs) { bs = sc; best = s; }
    }
    if (!best) return false;
    const r = evaluate(best, profile);
    if (best.crit.state && best.crit.state !== profile.state) {
      const nm = STATES.find(x => x[0] === best.crit.state);
      bot(L(`${best.name.en} is only for residents of ${nm[1]}.`, `${best.name.hi} केवल ${nm[2]} के निवासियों के लिए है।`));
    } else if (r.ok) bubble(eligibleCard(best, r), "bot wide", L(`You qualify for ${best.name.en}.`, `आप ${best.name.hi} के लिए पात्र हैं।`));
    else bubble(`<div class="cards">${notCard(best, r).replace("<details", "<details open")}</div>`, "bot wide",
      L(`You don't qualify for ${best.name.en}. ` + r.fail.map(f => f.en).join(" "), `आप ${best.name.hi} के लिए पात्र नहीं हैं। ` + r.fail.map(f => f.hi).join(" ")));
    return true;
  }

  /* ---------- flow ---------- */
  function ask() {
    const s = STEPS[stepIdx];
    // for pick-one questions, read the options aloud too so a voice user knows what to say
    const spoken = s.chips && ["gender", "cat", "dis"].includes(s.key) ? s.q() + " " + s.chips().map(c => c.l).join(", ") : undefined;
    bot(s.q(), spoken);
    setChips(s.chips ? s.chips() : []);
    input.placeholder = s.hint ? L("Type your state…", "अपना राज्य लिखें…") : L("Type your answer…", "अपना उत्तर लिखें…");
    input.setAttribute("list", s.hint ? "statelist" : "");
  }

  /* ---------- Q&A assistant (needs the local server + a Claude key; otherwise the app works without it) ---------- */
  let aiOn = false, aiBusy = false;
  const QWORDS = /\?|^(what|how|why|can|could|which|where|when|who|does|do|is|are|will|should|tell me|explain)\b|^(क्या|कैसे|क्यों|कौन|कहाँ|कहां|कब|कितन|बताओ|बताइए|समझाओ)/i;
  const looksLikeQuestion = t => t.trim().split(/\s+/).length >= 3 && QWORDS.test(t.trim());

  function aiContext() {                                   // the rules engine's verdicts: the model must not contradict these
    const st = STATES.find(x => x[0] === profile.state);
    const ctx = { profile: { age: profile.age, gender: profile.gender, state: st && st[1], occupation: profile.occ && OCC[profile.occ].en, annual_income_inr: profile.income, category: profile.cat && CATS[profile.cat].en, disability: profile.dis } };
    if (done) {
      const { el, no } = runAll(profile);
      ctx.eligible = el.map(x => x.s.name.en);
      ctx.not_eligible = no.slice(0, 20).map(x => ({ scheme: x.s.name.en, reasons: x.r.fail.map(f => f.en) }));
    }
    return ctx;
  }

  function renderAnswer(j) {
    const srcByN = {}; (j.sources || []).forEach(s => { srcByN[s.n] = s; });
    const safeUrl = u => (/^https:\/\//.test(u) ? u : "#");
    let h = esc(j.answer)
      .replace(/(https:\/\/[^\s<>)\]]+[^\s<>)\].,;:!?])/g, (u) => `<a href="${safeUrl(u)}" target="_blank" rel="noopener">${u} ↗</a>`)
      .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/\[(S\d+(?:\s*[,;]\s*S\d+)*)\]/g, (m, list) => [...list.matchAll(/S(\d+)/g)].map(x => x[1]).filter(n => srcByN[n])
        .map(n => `<sup><a href="${safeUrl(srcByN[n].url)}" target="_blank" rel="noopener">[${n}]</a></sup>`).join(""))
      .split("\n").map(l => (/^\s*[-*•]\s+/.test(l) ? "<li>" + l.replace(/^\s*[-*•]\s+/, "") + "</li>" : l)).join("\n")
      .replace(/(<li>.*<\/li>\n?)+/gs, m => "<ul>" + m.replace(/\n/g, "") + "</ul>").replace(/\n/g, "<br>");
    const srcs = (j.sources || []).map(s => `<a href="${safeUrl(s.url)}" target="_blank" rel="noopener">[${s.n}] ${esc(s.title)} – ${esc(s.section)} ↗</a>`).join("<br>");
    const plain = j.answer.replace(/\[S\d+(?:\s*[,;]\s*S\d+)*\]/g, "").replace(/\*\*/g, "").replace(/^\s*[-*•]\s+/gm, "");
    bubble(`<span class="ai-tag">✨ AI</span> ${h}${srcs ? `<div class="srcs">${srcs}</div>` : ""}<div class="aiwarn">${L("AI-generated from scheme pages. Confirm on the official site before applying.", "AI द्वारा योजना पृष्ठों से बनाया गया। आवेदन से पहले आधिकारिक साइट पर पुष्टि करें।")}</div>`, "bot", plain);
  }

  async function askAI(q) {
    if (aiBusy) { say("Still thinking about your last question…", "पिछले प्रश्न पर अभी काम चल रहा है…"); return; }
    aiBusy = true;
    const wait = bubble("…", "bot", "");
    try {
      const r = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: q, lang, context: aiContext() }) });
      const j = await r.json().catch(() => ({}));
      wait.remove();
      if (r.ok && j.answer) renderAnswer(j);
      else if (r.status === 503) { aiOn = false; say("The Q&A assistant isn't set up (it needs a Claude API key on the server).", "प्रश्नोत्तर सहायक चालू नहीं है (सर्वर पर Claude API key चाहिए)।"); }
      else if (r.status === 429) say("Too many questions at once. Please wait a minute and try again.", "एक साथ बहुत प्रश्न हो गए। कृपया एक मिनट बाद फिर कोशिश करें।");
      else say("Sorry, I couldn't answer that right now. Please try again.", "क्षमा करें, अभी उत्तर नहीं दे पाया। कृपया फिर कोशिश करें।");
    } catch (e) {
      wait.remove(); say("Couldn't reach the assistant. Is the server running?", "सहायक तक नहीं पहुँच पाया। क्या सर्वर चालू है?");
    } finally { aiBusy = false; }
  }
  const aiHint = () => say("💬 You can also ask me questions anytime, e.g. “What documents are needed for PM Kisan?”", "💬 आप कभी भी प्रश्न पूछ सकते हैं, जैसे “पीएम किसान के लिए कौन से दस्तावेज़ चाहिए?”");
  if (location.protocol.startsWith("http")) {
    fetch("/api/health").then(r => r.json()).then(j => { aiOn = !!j.ai; if (aiOn) aiHint(); }).catch(() => {});
  }

  function handle(raw, label) {
    raw = String(raw).trim(); if (!raw) return;
    if (raw === "__restart") return start(true);
    if (raw === "__watch") { window.dispatchEvent(new Event("sahayak:watch")); return; }
    me(label || raw); input.value = "";
    if (!done && aiOn && looksLikeQuestion(raw)) { askAI(raw).then(() => { if (!done) ask(); }); return; }
    if (done) {
      if (/start over|restart|reset|फिर से|दोबारा/i.test(raw)) return start(true);
      if (aiOn && (looksLikeQuestion(raw) || raw.split(/\s+/).length > 3)) { askAI(raw); return; }
      if (!explainScheme(raw)) bot(L("Type a scheme name (e.g. PM Kisan) to see why you do or don't qualify, or press Start over.", "योजना का नाम लिखें (जैसे पीएम किसान), या फिर से शुरू करें।"));
      return;
    }
    const s = STEPS[stepIdx];
    let v = s.parse(raw);
    if (v === null) { bot(BAD[s.key]()); return; }
    if (s.key === "dis") v = !!v;
    if (s.key === "income" && /^\d+$/.test(raw) && +raw < 1000 && +raw > 0) { /* ambiguous small number */
      bot(L(`I read that as ${money(+raw)} per year. Type the full amount if that's wrong.`, `मैंने इसे ${money(+raw)} प्रति वर्ष समझा। गलत हो तो पूरी राशि लिखें।`));
    }
    profile[s.key] = v; stepIdx++;
    window.dispatchEvent(new CustomEvent("sahayak:step", { detail: { profile: { ...profile } } }));
    if (stepIdx < STEPS.length) ask(); else { setChips([]); showResults(); }
  }

  function start(keepGreeting) {
    profile = {}; stepIdx = 0; done = false; msgs.innerHTML = ""; setChips([]);
    window.dispatchEvent(new CustomEvent("sahayak:step", { detail: { profile: {} } }));
    bot(L("Namaste! 🙏 I'll help you find government welfare schemes you may be eligible for. I'll ask a few quick questions. You can type, tap an option, or use the 🎤 mic.",
          "नमस्ते! 🙏 मैं आपको उन सरकारी कल्याणकारी योजनाओं को खोजने में मदद करूँगा जिनके लिए आप पात्र हो सकते हैं। कुछ छोटे प्रश्न पूछूँगा। आप लिख सकते हैं, विकल्प चुन सकते हैं या 🎤 माइक उपयोग कर सकते हैं।"));
    ask();
    if (aiOn) aiHint();
  }

  /* ---------- wiring ---------- */
  function applyLangUI() {
    document.documentElement.lang = lang;
    langBtn.textContent = lang === "en" ? "हिन्दी" : "English";
    ttsBtn.textContent = speakOn ? "🔊" : "🔇";
    window.dispatchEvent(new Event("sahayak:lang"));
  }
  form.addEventListener("submit", e => { e.preventDefault(); handle(input.value); });
  micBtn.onclick = toggleMic;
  ttsBtn.onclick = () => { speakOn = !speakOn; localStorage.setItem("tts", speakOn ? "on" : "off"); if (!speakOn && "speechSynthesis" in window) speechSynthesis.cancel(); applyLangUI(); };
  langBtn.onclick = () => { lang = lang === "en" ? "hi" : "en"; localStorage.setItem("lang", lang); applyLangUI(); start(); };

  const dl = $("#statelist");
  STATES.forEach(([, en, hi]) => { dl.insertAdjacentHTML("beforeend", `<option value="${en}"><option value="${hi}">`); });
  if ("speechSynthesis" in window) speechSynthesis.getVoices();
  $("#count").textContent = SCHEMES.length;
  /* ---------- hooks for the dashboard (saved profile) ---------- */
  window.sahayak = {
    getProfile: () => ({ ...profile }),
    isComplete: p => STEPS.every(s => p && p[s.key] !== undefined && p[s.key] !== null && p[s.key] !== ""),
    useProfile(p) {                                    // skip the questions and show results for a saved profile
      profile = {}; STEPS.forEach(s => { profile[s.key] = p[s.key]; });
      stepIdx = STEPS.length; done = false; setChips([]);
      window.dispatchEvent(new CustomEvent("sahayak:step", { detail: { profile: { ...profile } } }));
      me(L("Use my saved profile", "मेरी सेव की गई प्रोफ़ाइल उपयोग करें"));
      showResults();
    },
    _parse: { age: parseAge, gender: parseGender, state: parseState, occ: parseOcc, income: parseIncome, cat: parseCat, yesno: parseYesNo }   // for tests
  };

  applyLangUI(); start();
})();
