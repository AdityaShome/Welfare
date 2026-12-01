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

  /* ---------- parsing helpers ---------- */
  const deva = s => s.replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d));
  const norm = s => deva(String(s).toLowerCase().trim());
  const hasWord = (t, w) => new RegExp("(^|[^a-z])" + w + "($|[^a-z])").test(t);

  function parseAge(t) { const m = norm(t).match(/\d{1,3}/); if (!m) return null; const n = +m[0]; return n >= 0 && n <= 120 ? n : null; }

  function parseGender(t) {
    t = norm(t);
    if (/female|woman|girl|महिला|औरत|लड़की|स्त्री|\bf\b/.test(t)) return "female";
    if (/\bmale|\bman\b|boy|पुरुष|आदमी|लड़का|\bm\b/.test(t)) return "male";
    if (/other|trans|अन्य|ट्रांस/.test(t)) return "other";
    return null;
  }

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
    return null;
  }

  function parseOcc(t) {
    t = norm(t);
    for (const [k, o] of Object.entries(OCC)) if (o.kw.some(w => t.includes(w))) return k;
    return null;
  }

  function parseIncome(t) {
    t = norm(t).replace(/,/g, "");
    if (/^(none|nil|no income|zero|0|कोई नहीं|शून्य)$/.test(t)) return 0;
    const m = t.match(/(\d+(\.\d+)?)\s*(lakh|lac|lakhs|लाख|l\b|k\b|thousand|हज़ार|हजार|crore|करोड़)?/);
    if (!m) return null;
    let n = parseFloat(m[1]); const u = m[3] || "";
    if (/lakh|lac|लाख|^l$/.test(u)) n *= 100000;
    else if (/^k$|thousand|हज़ार|हजार/.test(u)) n *= 1000;
    else if (/crore|करोड़/.test(u)) n *= 10000000;
    else if (/month|महीन|monthly|pm\b/.test(t)) n *= 12;
    return Math.round(n);
  }

  function parseCat(t) {
    t = norm(t);
    for (const k of ["sc", "st", "obc", "general"]) {
      if (k === "sc" || k === "st") { if (hasWord(t, k) || CATS[k].kw.slice(2).some(w => t.includes(w))) return k; }
      else if (CATS[k].kw.some(w => t.includes(w))) return k;
    }
    return null;
  }

  function parseYesNo(t) {
    t = norm(t);
    if (/^(y|yes|yeah|ha|haan|हाँ|हां|जी|है)/.test(t) || /\byes\b/.test(t)) return true;
    if (/^(n|no|nope|nahi|नहीं|नही|नहि)/.test(t) || /\bno\b/.test(t)) return false;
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

  function speak(text) {
    if (!("speechSynthesis" in window)) { maybeListen(); return; }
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
    rec.continuous = false; rec.interimResults = false; rec.maxAlternatives = 1;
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
      const t = r[0].transcript.trim(), now = Date.now();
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
      : `<div class="src unv">⚠ ${L("Not yet checked against an official page — please verify before applying.", "अभी आधिकारिक पृष्ठ से जाँचा नहीं गया — आवेदन से पहले पुष्टि करें।")}</div>`;
  }

  function eligibleCard(s, r) {
    return `<div class="card ok">
      <div class="ctitle">${esc(tx(s.name))} <span class="tag ${s.level === "state" ? "tag-state" : "tag-central"}">${s.level === "state" ? L("State", "राज्य") : L("Central", "केंद्र")}</span><span class="pill-ok">${L("Eligible", "पात्र")}</span></div>
      <div class="benefit">${esc(tx(s.benefit))}</div>
      <div class="sec">${L("Why you qualify", "आप क्यों पात्र हैं")}</div>${li(r.pass.map(tx))}
      ${r.note ? `<div class="note">${L("Note:", "ध्यान दें:")} ${esc(tx(r.note))}</div>` : ""}
      <div class="sec">${L("Documents needed", "आवश्यक दस्तावेज़")}</div>${li(s.docs.map(d => DOCS[d][lang === "hi" ? 1 : 0]))}
      <a class="apply" href="${s.link}" target="_blank" rel="noopener">${L("Official portal / Apply", "आधिकारिक पोर्टल / आवेदन")} ↗</a>
      ${srcLine(s)}
    </div>`;
  }
  function notCard(s, r) {
    return `<details class="card no"><summary>${esc(tx(s.name))} <span class="miss">${r.fail.length} ${L("reason(s)", "कारण")}</span></summary>
      <div class="sec">${L("Why you're not eligible", "आप पात्र क्यों नहीं हैं")}</div>${li(r.fail.map(tx))}
      <a class="apply sm" href="${s.link}" target="_blank" rel="noopener">${L("Official portal", "आधिकारिक पोर्टल")} ↗</a></details>`;
  }

  function showResults() {
    done = true;
    const p = profile, { el, no } = runAll(p);
    const st = STATES.find(x => x[0] === p.state);
    bot(L(`Thanks! Based on your details (age ${p.age}, ${st[1]}, ${OCC[p.occ].en}, income ${money(p.income)}, ${CATS[p.cat].en}), you appear eligible for ${el.length} scheme(s).`,
          `धन्यवाद! आपकी जानकारी (आयु ${p.age}, ${st[2]}, ${OCC[p.occ].hi}, आय ${money(p.income)}, ${CATS[p.cat].hi}) के अनुसार आप ${el.length} योजना(ओं) के लिए पात्र प्रतीत होते हैं।`));
    if (el.length) bubble(`<div class="cards">${el.map(x => eligibleCard(x.s, x.r)).join("")}</div>`, "bot wide", "");
    if (no.length) {
      bubble(`<div class="sec big">${L("Schemes you don't qualify for (and why)", "जिन योजनाओं के लिए आप पात्र नहीं हैं (और क्यों)")}</div>
        <div class="cards">${no.map(x => notCard(x.s, x.r)).join("")}</div>`, "bot wide", "");
    }
    bot(L("⚠ Eligibility is indicative, based on public guidelines. Please confirm on the official portal before applying. Type a scheme name to see why you do or don't qualify, or press Start over.",
          "⚠ पात्रता सार्वजनिक दिशानिर्देशों पर आधारित एक संकेत है। आवेदन से पहले आधिकारिक पोर्टल पर पुष्टि करें। किसी योजना का नाम लिखें, या फिर से शुरू करें।"));
    setChips([{ l: L("↻ Start over", "↻ फिर से शुरू करें"), v: "__restart" }]);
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
    bot(s.q());
    setChips(s.chips ? s.chips() : []);
    input.placeholder = s.hint ? L("Type your state…", "अपना राज्य लिखें…") : L("Type your answer…", "अपना उत्तर लिखें…");
    input.setAttribute("list", s.hint ? "statelist" : "");
  }

  function handle(raw, label) {
    raw = String(raw).trim(); if (!raw) return;
    if (raw === "__restart") return start(true);
    me(label || raw); input.value = "";
    if (done) {
      if (/start over|restart|reset|फिर से|दोबारा/i.test(raw)) return start(true);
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
    window.dispatchEvent(new CustomEvent("sahayak:step", { detail: { profile: { ...profile }, stepIdx, total: STEPS.length, done: stepIdx >= STEPS.length } }));
    if (stepIdx < STEPS.length) ask(); else { setChips([]); showResults(); }
  }

  function start(keepGreeting) {
    profile = {}; stepIdx = 0; done = false; msgs.innerHTML = ""; setChips([]);
    window.dispatchEvent(new CustomEvent("sahayak:step", { detail: { profile: {}, stepIdx: 0, total: STEPS.length, done: false } }));
    bot(L("Namaste. I can help you find government welfare schemes you may be eligible for. Answer a few short questions by typing, selecting an option, or using the microphone.",
          "नमस्ते। मैं आपको उन सरकारी कल्याणकारी योजनाओं को खोजने में मदद कर सकता हूँ जिनके लिए आप पात्र हो सकते हैं। टाइप करके, विकल्प चुनकर या माइक का उपयोग करके कुछ छोटे प्रश्नों के उत्तर दें।"));
    ask();
  }

  /* ---------- wiring ---------- */
  const TTS_ON_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>';
  const TTS_OFF_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.796 8.796 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z"/></svg>';
  function applyLangUI() {
    document.documentElement.lang = lang;
    langBtn.textContent = lang === "en" ? "हिन्दी" : "English";
    ttsBtn.innerHTML = speakOn ? TTS_ON_SVG : TTS_OFF_SVG;
    ttsBtn.classList.toggle("muted", !speakOn);
    ttsBtn.setAttribute("aria-pressed", String(speakOn));
    window.dispatchEvent(new Event("sahayak:lang"));
  }
  form.addEventListener("submit", e => { e.preventDefault(); handle(input.value); });
  micBtn.onclick = toggleMic;
  const restartBtn = $("#restartBtn");
  if (restartBtn) restartBtn.onclick = () => start(true);
  ttsBtn.onclick = () => { speakOn = !speakOn; localStorage.setItem("tts", speakOn ? "on" : "off"); if (!speakOn && "speechSynthesis" in window) speechSynthesis.cancel(); applyLangUI(); };
  langBtn.onclick = () => { lang = lang === "en" ? "hi" : "en"; localStorage.setItem("lang", lang); applyLangUI(); start(); };

  const dl = $("#statelist");
  STATES.forEach(([, en, hi]) => { dl.insertAdjacentHTML("beforeend", `<option value="${en}"><option value="${hi}">`); });
  if ("speechSynthesis" in window) speechSynthesis.getVoices();
  $("#count").textContent = SCHEMES.length;
  applyLangUI(); start();
})();
