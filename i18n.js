/* Language core. English and Hindi are built in (unchanged behaviour); every other language is a data-only "pack"
 * (lang/xx.js) registered with I18N.register(). Works in the browser (window.I18N) and in Node (server/agent).
 * A pack is only offered to users if it passes tools/i18ntest.js (every string translated, numbers/amounts identical,
 * placeholders intact, correct script). */
(function (root) {
  "use strict";

  const g = n => { try { return (0, eval)("typeof " + n + " !== 'undefined' ? " + n + " : undefined"); } catch (e) { return undefined; } };
  const GL = { get SCHEMES() { return g("SCHEMES"); }, get CLOSED() { return g("CLOSED"); }, get STATES() { return g("STATES"); }, get OCC() { return g("OCC"); }, get CATS() { return g("CATS"); }, get DOCS() { return g("DOCS"); } };

  const BASE = {
    en: { label: "English", speech: "en-IN", english: "English", rupees: "rupees" },
    hi: { label: "हिन्दी", speech: "hi-IN", english: "Hindi", rupees: "rupees" }
  };

  /* English + Hindi reason templates (moved here unchanged from the old inline strings). {name} placeholders. */
  const MSG = {
    en: {
      age_min: "Minimum age is {a}; you are {p}.", age_max: "Maximum age is {b}; you are {p}.",
      age_ok_min: "Age {p} meets the minimum of {a}.", age_ok_range: "Age {p} is within {a}–{b} years.",
      gender_fail: "This scheme is only for women/girls.", gender_ok: "Open to women/girls.",
      occ_fail: "For {occs_l} only; you are a {occ_l}.", occ_ok: "Your occupation ({occ}) is covered.",
      cat_fail: "For {cats} category only; you selected {cat}.", cat_ok: "Your category ({cat}) qualifies.",
      inc_fail: "Family income must be at most {max}/year; yours is {inc}.", inc_ok: "Income {inc} is within the {max} limit.",
      dis_fail: "Requires a certified disability (40%+).", dis_ok: "Your disability status qualifies.",
      state_ok: "Available to residents of {state}.", open_all: "Open to all citizens.",
      standup_ok: "You qualify as a woman / SC / ST entrepreneur.", standup_fail: "Reserved for women, SC or ST entrepreneurs", adult_fail: "You must be an adult household owner",
      results_summary: "Thanks! Based on your details (age {age}, {state}, {occ}, income {income}, {cat}), you appear eligible for {n} scheme(s).",
      explain_state_only: "{name} is only for residents of {state}.", explain_yes: "You qualify for {name}.", explain_no: "You don't qualify for {name}. {reasons}",
      income_read_as: "I read that as {amount} per year. Type the full amount if that's wrong.",
      welcome: "Welcome, {name}!", hist_line: "Age {age} · {state} · {occ} · {income}",
      watch_summary: "searched {q} topics, checked {a} new scheme(s), kept {k}",
      no_voice: "",
      voice_stopped: "Voice input stopped ({err}). Tap 🎤 to try again.",
      ai_refusal: "Sorry, I can't help with that question.", ai_none: "I could not find an answer.",
      ai_unclear: "I couldn't find a clear answer in the sources. Please check the scheme's official link."
    },
    hi: {
      age_min: "न्यूनतम आयु {a} वर्ष है; आपकी आयु {p} है।", age_max: "अधिकतम आयु {b} वर्ष है; आपकी आयु {p} है।",
      age_ok_min: "आपकी आयु {p} न्यूनतम {a} वर्ष की शर्त पूरी करती है।", age_ok_range: "आपकी आयु {p} वर्ष, {a}–{b} वर्ष की सीमा में है।",
      gender_fail: "यह योजना केवल महिलाओं/बालिकाओं के लिए है।", gender_ok: "महिलाओं/बालिकाओं के लिए उपलब्ध।",
      occ_fail: "केवल {occs} के लिए; आप {occ} हैं।", occ_ok: "आपका पेशा ({occ}) इसमें शामिल है।",
      cat_fail: "केवल {cats} श्रेणी के लिए; आपने {cat} चुना।", cat_ok: "आपकी श्रेणी ({cat}) पात्र है।",
      inc_fail: "पारिवारिक आय अधिकतम {max}/वर्ष होनी चाहिए; आपकी {inc} है।", inc_ok: "आय {inc}, {max} की सीमा के भीतर है।",
      dis_fail: "प्रमाणित दिव्यांगता (40%+) आवश्यक है।", dis_ok: "आपकी दिव्यांगता की स्थिति पात्र है।",
      state_ok: "{state} के निवासियों के लिए उपलब्ध।", open_all: "सभी नागरिकों के लिए उपलब्ध।",
      standup_ok: "आप महिला / SC / ST उद्यमी के रूप में पात्र हैं।", standup_fail: "केवल महिला, SC या ST उद्यमियों के लिए", adult_fail: "आपको वयस्क मकान मालिक होना चाहिए",
      results_summary: "धन्यवाद! आपकी जानकारी (आयु {age}, {state}, {occ}, आय {income}, {cat}) के अनुसार आप {n} योजना(ओं) के लिए पात्र प्रतीत होते हैं।",
      explain_state_only: "{name} केवल {state} के निवासियों के लिए है।", explain_yes: "आप {name} के लिए पात्र हैं।", explain_no: "आप {name} के लिए पात्र नहीं हैं। {reasons}",
      income_read_as: "मैंने इसे {amount} प्रति वर्ष समझा। गलत हो तो पूरी राशि लिखें।",
      welcome: "स्वागत है, {name}!", hist_line: "आयु {age} · {state} · {occ} · {income}",
      watch_summary: "{q} विषय खोजे, {a} नई योजना(एँ) जाँचीं, {k} रखीं",
      no_voice: "ℹ️ इस डिवाइस पर हिन्दी आवाज़ (voice) इंस्टॉल नहीं है, इसलिए मैं हिन्दी में बोलकर जवाब नहीं दे सकता। मेरे उत्तर स्क्रीन पर दिखते रहेंगे, और माइक से हिन्दी में बोलना फिर भी काम करेगा। आवाज़ जोड़ने के लिए: Windows → Settings → Time & language → Speech → Manage voices → Add voices → Hindi चुनें, फिर यह पेज रीलोड करें (Edge में ऑनलाइन हिन्दी आवाज़ें भी मिल सकती हैं)। फ़ोन या Mac पर सिस्टम की स्पीच सेटिंग में हिन्दी टेक्स्ट-टू-स्पीच आवाज़ इंस्टॉल करें।",
      voice_stopped: "वॉइस इनपुट रुक गया ({err})। फिर से 🎤 दबाएँ।",
      ai_refusal: "क्षमा करें, मैं इस प्रश्न का उत्तर नहीं दे सकता।", ai_none: "उत्तर नहीं मिला।",
      ai_unclear: "मुझे स्रोतों में स्पष्ट उत्तर नहीं मिला। कृपया आधिकारिक लिंक देखें।"
    }
  };

  /* Unicode decimal digits -> ASCII (Devanagari, Bengali, Gurmukhi, Gujarati, Odia, Tamil, Telugu, Kannada, Malayalam). */
  const ZEROS = [0x0966, 0x09E6, 0x0A66, 0x0AE6, 0x0B66, 0x0BE6, 0x0C66, 0x0CE6, 0x0D66];
  const digits = s => String(s).replace(/[०-९০-৯੦-੯૦-૯୦-୯௦-௯౦-౯೦-೯൦-൯]/g, ch => {
    const c = ch.codePointAt(0); for (const z of ZEROS) if (c >= z && c <= z + 9) return String(c - z); return ch;
  });

  const I = {
    packs: {}, order: ["en", "hi"], missing: new Set(),
    digits,
    baseMsg: MSG,
    register(code, pack) { this.packs[code] = pack; if (!this.order.includes(code)) this.order.push(code); this.apply(code); },
    has(code) { return code === "en" || code === "hi" || !!this.packs[code]; },
    codes() { return this.order.slice(); },
    meta(code) { return Object.assign({ rupees: "rupees" }, BASE[code] || {}, (this.packs[code] && this.packs[code].meta) || {}); },

    /* translate a static UI string. en/hi come from the call site; other languages from the pack's `ui` table. */
    t(lang, en, hi) {
      if (lang === "en") return en; if (lang === "hi") return hi;
      const v = this.packs[lang] && this.packs[lang].ui && this.packs[lang].ui[en];
      if (v === undefined || v === "") { this.missing.add(en); return en; }
      return v;
    },

    /* data lookups */
    state(code, lang) {
      const s = (GL.STATES || []).find(x => x[0] === code); if (!s) return code;
      if (lang === "hi") return s[2]; if (lang === "en") return s[1];
      const v = this.packs[lang] && this.packs[lang].names && this.packs[lang].names.states && this.packs[lang].names.states[code];
      if (!v) this.missing.add("state:" + code); return v || s[1];
    },
    name(kind, key, lang) {
      const t = kind === "occ" ? GL.OCC : GL.CATS, o = t && t[key]; if (!o) return key;
      if (o[lang] === undefined && lang !== "en" && lang !== "hi") this.missing.add(kind + ":" + key);
      return o[lang] !== undefined ? o[lang] : o.en;
    },
    doc(key, lang) {
      const d = (GL.DOCS || {})[key]; if (!d) return key;
      if (lang === "hi") return d[1]; if (lang === "en") return d[0];
      const v = this.packs[lang] && this.packs[lang].names && this.packs[lang].names.docs && this.packs[lang].names.docs[key];
      if (!v) this.missing.add("doc:" + key); return v || d[0];
    },

    /* templates: I18N.msg("mr", "age_min", {a: 18, p: 14}) */
    msg(lang, code, v) {
      const own = lang === "en" || lang === "hi" ? MSG[lang] : (this.packs[lang] && this.packs[lang].msg) || {};
      let tpl = own[code];
      if (tpl === undefined || tpl === "") { if (lang !== "en" && lang !== "hi") this.missing.add("msg:" + code); tpl = MSG.en[code]; if (tpl === undefined) return ""; }
      v = v || {};
      const names = (kind, keys, sep, lower) => keys.map(k => { const n = this.name(kind, k, lang); return lower ? n.toLowerCase() : n; }).join(sep);
      return tpl.replace(/\{(\w+)\}/g, (m, k) => {
        if (k === "occs") return names("occ", v.occs || [], " / ", false);
        if (k === "occs_l") return names("occ", v.occs || [], " / ", true);
        if (k === "occ") return v.occ !== undefined && GL.OCC && GL.OCC[v.occ] ? this.name("occ", v.occ, lang) : (v.occ ?? "");
        if (k === "occ_l") return this.name("occ", v.occ, lang).toLowerCase();
        if (k === "cats") return names("cat", v.cats || [], "/", false);
        if (k === "cat") return this.name("cat", v.cat, lang);
        if (k === "state") return this.state(v.state, lang);
        return v[k] === undefined ? m : String(v[k]);
      });
    },

    /* "how it helps you": pack.help[kind] with {age} */
    help(lang, kind, age) {
      const h = this.packs[lang] && this.packs[lang].help; const t = h && h[kind];
      if (!t) { this.missing.add("help:" + kind); return null; }
      return t.replace(/\{age\}/g, age === undefined ? "" : String(age));
    },

    /* merge a pack's translated data into the global tables (SCHEMES, CLOSED, OCC, CATS) so `obj[lang]` just works */
    apply(code) {
      const p = this.packs[code]; if (!p) return;
      for (const s of GL.SCHEMES || []) {
        const d = p.schemes && p.schemes[s.id];
        if (d) { if (d.name) s.name[code] = d.name; if (d.benefit) s.benefit[code] = d.benefit; if (d.note && s.crit.note) s.crit.note[code] = d.note; }
      }
      for (const c of GL.CLOSED || []) {
        const d = p.closed && p.closed[c.id]; if (!d) continue;
        if (d.name) c.name[code] = d.name; if (d.offered) c.offered[code] = d.offered; if (d.closed) c.closed[code] = d.closed; if (d.why) c.why[code] = d.why;
        if (d.alsoSee && c.alsoSee) c.alsoSee.title[code] = d.alsoSee; if (d.note && c.crit.note) c.crit.note[code] = d.note;
      }
      for (const [k, v] of Object.entries((p.names && p.names.occ) || {})) if (GL.OCC && GL.OCC[k]) GL.OCC[k][code] = v;
      for (const [k, v] of Object.entries((p.names && p.names.cats) || {})) if (GL.CATS && GL.CATS[k]) GL.CATS[k][code] = v;
    },
    applyAll() { for (const c of this.order) this.apply(c); },

    /* spoken/typed-answer vocabulary contributed by every pack (all languages are always accepted) */
    parseAll() {
      const out = { female: [], male: [], other: [], general: [], obc: [], sc: [], st: [], yes: [], no: [], occ: {}, numbers: {}, lakh: [], thousand: [], crore: [], hundred: [], point: [], states: {}, decimals: {}, restart: [], q: [], stop: [] };
      for (const p of Object.values(this.packs)) {
        const q = p.parse || {};
        for (const k of ["female", "male", "other", "general", "obc", "sc", "st", "yes", "no", "lakh", "thousand", "crore", "hundred", "point", "restart", "q", "stop"]) out[k].push(...(q[k] || []));
        Object.assign(out.decimals, q.decimals || {});
        for (const [k, v] of Object.entries(q.occ || {})) (out.occ[k] = out.occ[k] || []).push(...v);
        Object.assign(out.numbers, q.numbers || {});
        for (const [code, name] of Object.entries((p.names && p.names.states) || {})) (out.states[code] = out.states[code] || []).push(name);
      }
      return out;
    }
  };

  root.I18N = I;
  if (typeof module !== "undefined" && module.exports) module.exports = I;
})(typeof window !== "undefined" ? window : globalThis);
