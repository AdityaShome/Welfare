// Gate for language packs. A language is only listed in index.html if it passes this completely.
//   node tools/i18ntest.js            -> all packs in lang/
//   node tools/i18ntest.js mr bn      -> just these
const fs = require("fs"), path = require("path");
const I18N = require("../i18n");
const { spec } = require("./i18n_spec");
const sp = spec();

const RANGES = { devanagari: [0x0900, 0x097F], bengali: [0x0980, 0x09FF], gurmukhi: [0x0A00, 0x0A7F], gujarati: [0x0A80, 0x0AFF], odia: [0x0B00, 0x0B7F], tamil: [0x0B80, 0x0BFF], telugu: [0x0C00, 0x0C7F], kannada: [0x0C80, 0x0CFF], malayalam: [0x0D00, 0x0D7F] };
const OWN = { mr: ["devanagari"], hi: ["devanagari"], bn: ["bengali"], ta: ["tamil"], te: ["telugu"], gu: ["gujarati"], kn: ["kannada"], ml: ["malayalam"], pa: ["gurmukhi"], or: ["odia"] };
const inRange = (ch, [a, b]) => { const c = ch.codePointAt(0); return c >= a && c <= b; };
const scriptsIn = s => { const f = new Set(); for (const ch of s) for (const [n, r] of Object.entries(RANGES)) if (inRange(ch, r)) f.add(n); return f; };
const hasLetters = s => /[A-Za-z]/.test(s);
const nums = s => (I18N.digits(s).replace(/(\d),(?=\d)/g, "$1").match(/\d+(?:\.\d+)?/g) || []).sort().join("|");
const phs = s => (String(s).match(/\{\w+\}/g) || []).sort().join("|");
const latinWords = s => (String(s).replace(/https?:\/\/\S+/g, " ").match(/[A-Za-z][A-Za-z'’]{3,}/g) || []).map(w => w.toLowerCase());

function checkPack(code) {
  const P = I18N.packs[code], errs = [], own = OWN[code];
  const add = (where, msg) => errs.push(`${where}: ${msg}`);
  if (!P) return [`no pack registered for "${code}"`];
  if (!own) add("meta", `unknown language code "${code}" (add its script to OWN in i18ntest.js)`);
  const m = P.meta || {};
  for (const k of ["label", "english", "speech", "rupees"]) if (!m[k] || typeof m[k] !== "string") add("meta", `missing ${k}`);
  if (m.speech && !/^[a-z]{2,3}-IN$/.test(m.speech)) add("meta", `speech must look like ${code}-IN, got ${m.speech}`);

  // one string against its English source
  const checkStr = (where, en, tr, opts = {}) => {
    if (typeof tr !== "string" || !tr.trim()) return add(where, "missing/empty translation");
    if (/TODO|\?\?\?|FIXME/.test(tr)) add(where, "placeholder marker left in");
    if (nums(en) !== nums(tr)) add(where, `numbers/amounts differ: English "${nums(en)}" vs translation "${nums(tr)}"  [${tr.slice(0, 60)}]`);
    if (phs(en) !== phs(tr)) add(where, `placeholders differ: ${phs(en) || "none"} vs ${phs(tr) || "none"}`);
    const urls = (en.match(/https?:\/\/\S+/g) || []).map(u => u.replace(/[.,;:)]+$/, "")); for (const u of urls) if (!tr.includes(u)) add(where, "URL changed or missing: " + u);
    if (hasLetters(en) && !opts.allowSame) {
      if (tr.trim() === en.trim()) add(where, "identical to English (untranslated)");
      const sc = scriptsIn(tr);
      if (own && ![...own].some(o => sc.has(o))) add(where, `no ${own.join("/")} characters at all  [${tr.slice(0, 50)}]`);
      for (const s of sc) if (own && !own.includes(s) && !(s === "devanagari" && code === "mr")) add(where, `contains ${s} script (wrong language/copy-paste?)  [${tr.slice(0, 50)}]`);
    }
    const r = tr.length / Math.max(1, en.length); if (hasLetters(en) && en.length > 12 && (r > 4.5 || r < 0.2)) add(where, `suspicious length ratio ${r.toFixed(2)}`);
    // untranslated English leftovers: any English word (4+ letters) in the translation must also occur in the English source
    const ok = new Set(latinWords(en).concat(latinWords(opts.extraAllowed || ""), (m.allowLatin || []).map(w => w.toLowerCase())));
    const left = [...new Set(latinWords(tr).filter(w => !ok.has(w)))]; if (left.length) add(where, `English words left: ${left.slice(0, 5).join(", ")}`);
  };

  for (const en of sp.ui) checkStr("ui[" + en.slice(0, 70).replace(/\n/g, " ") + "]", en, P.ui && P.ui[en], { allowSame: !hasLetters(en) });
  for (const k of sp.msgKeys) checkStr(`msg.${k}`, sp.msgEn[k] || "x", P.msg && P.msg[k], { allowSame: false, extraAllowed: I18N.baseMsg.hi[k] || "" });
  const sn = P.names || {};
  for (const [c, en] of sp.states) checkStr(`names.states.${c}`, en, sn.states && sn.states[c]);
  for (const [k, en] of sp.occ) checkStr(`names.occ.${k}`, en, sn.occ && sn.occ[k]);
  for (const [k, en] of sp.cats) checkStr(`names.cats.${k}`, en, sn.cats && sn.cats[k], { allowSame: false });
  for (const [k, en] of sp.docs) checkStr(`names.docs.${k}`, en, sn.docs && sn.docs[k]);
  for (const s of sp.schemes) {
    const d = P.schemes && P.schemes[s.id]; if (!d) { add(`schemes.${s.id}`, "missing"); continue; }
    checkStr(`schemes.${s.id}.name`, s.name, d.name); checkStr(`schemes.${s.id}.benefit`, s.benefit, d.benefit); if (s.note) checkStr(`schemes.${s.id}.note`, s.note, d.note);
  }
  for (const c of sp.closed) {
    const d = P.closed && P.closed[c.id]; if (!d) { add(`closed.${c.id}`, "missing"); continue; }
    for (const f of ["name", "offered", "closed", "why"]) checkStr(`closed.${c.id}.${f}`, c[f], d[f]);
    if (c.alsoSee) checkStr(`closed.${c.id}.alsoSee`, c.alsoSee, d.alsoSee); if (c.note) checkStr(`closed.${c.id}.note`, c.note, d.note);
  }
  for (const k of sp.helpKinds) checkStr(`help.${k}`, sp.helpEn[k], P.help && P.help[k]);

  // spoken/typed-answer vocabulary
  const q = P.parse || {};
  for (const k of ["female", "male", "other", "general", "obc", "sc", "st", "yes", "no", "lakh", "thousand", "crore", "restart", "q", "stop"]) if (!Array.isArray(q[k]) || !q[k].length) add(`parse.${k}`, "needs at least one word");
  for (const k of sp.occKeys) if (!q.occ || !Array.isArray(q.occ[k]) || !q.occ[k].length) add(`parse.occ.${k}`, "needs at least one word");
  const nu = q.numbers || {}; for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90]) if (!Object.values(nu).includes(n)) add("parse.numbers", `no word for ${n}`);
  for (const [w, v] of Object.entries(nu)) if (!Number.isInteger(v)) add("parse.numbers", `${w} -> ${v} is not an integer`);
  const conflict = (a, b, name) => { const B = new Set((q[b] || []).map(x => x.toLowerCase())); for (const w of q[a] || []) if (B.has(w.toLowerCase())) add("parse", `"${w}" is in both ${name}`); };
  conflict("female", "male", "female/male"); conflict("yes", "no", "yes/no"); conflict("sc", "st", "sc/st"); conflict("obc", "general", "obc/general");
  for (const [k, arr] of Object.entries({ ...q, ...Object.fromEntries(Object.entries(q.occ || {}).map(([a, b]) => ["occ." + a, b])) })) {
    if (!Array.isArray(arr)) continue; for (const w of arr) { if (typeof w !== "string" || !w.trim()) add(`parse.${k}`, "empty word"); else if (/\d/.test(I18N.digits(w))) add(`parse.${k}`, `"${w}" contains a digit`); }
  }
  // no stray extra keys that nothing uses (typos)
  for (const k of Object.keys(P.ui || {})) if (!sp.ui.includes(k)) add("ui[" + k.slice(0, 70) + "]", "unused key (typo or no longer in the app)");
  return errs;
}

function baseline() {
  const errs = [];
  for (const k of sp.msgKeys) if (!I18N.baseMsg.hi[k] && k !== "no_voice") errs.push(`built-in Hindi is missing msg.${k}`);
  for (const k of sp.msgKeys) if (I18N.baseMsg.en[k] === undefined) errs.push(`English missing msg.${k}`);
  return errs;
}

const want = process.argv.slice(2);
require("../lang");                                    // registers every pack in lang/
const packs = want.length ? want : Object.keys(I18N.packs);
let bad = 0;
const b = baseline(); console.log(b.length ? "FAIL built-in en/hi: " + b.join("; ") : "PASS built-in English/Hindi templates complete (" + sp.msgKeys.length + " templates)"); bad += b.length;
for (const code of packs) {
  const errs = checkPack(code);
  if (errs.length) { bad++; console.log(`FAIL ${code}: ${errs.length} problem(s)`); errs.slice(0, 60).forEach(e => console.log("   - " + e)); if (errs.length > 60) console.log(`   … ${errs.length - 60} more`); }
  else console.log(`PASS ${code} (${I18N.meta(code).english}): all ${sp.ui.length + sp.msgKeys.length + sp.states.length + sp.occ.length + sp.cats.length + sp.docs.length + sp.schemes.length * 2 + sp.closed.length * 4 + sp.helpKinds.length}+ strings present, numbers/amounts/placeholders identical, correct script, no English left over`);
}
if (!packs.length) console.log("(no language packs yet: only built-in English and Hindi)");
process.exit(bad ? 1 : 0);
