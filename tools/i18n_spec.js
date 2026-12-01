// What a language pack must contain. Extracted from the code itself, so it cannot drift from what the app actually shows.
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
const rd = f => fs.readFileSync(path.join(root, f), "utf8");

const DEVA = /[ऀ-ॿ]/;

// A small JavaScript scanner: returns every "…" / '…' string literal that appears in CODE (including inside ${ } of template
// literals), skipping comments, regex literals and the static text of templates. Order = position in the file.
function literals(s) {
  const out = [];
  function skipString(i, q) {
    let j = i + 1, v = "";
    while (j < s.length) { const c = s[j]; if (c === "\\") { v += s.slice(j, j + 2); j += 2; continue; } if (c === q) return [j + 1, v]; if (c === "\n") return [j, v]; v += c; j++; }
    return [j, v];
  }
  function scanTemplate(i) {
    let j = i + 1;
    while (j < s.length) {
      const c = s[j];
      if (c === "\\") { j += 2; continue; }
      if (c === "`") return j + 1;
      if (c === "$" && s[j + 1] === "{") { j = scanCode(j + 2, true); continue; }
      j++;
    }
    return j;
  }
  function scanCode(i, inExpr) {
    let depth = 0, prev = ";";
    while (i < s.length) {
      const c = s[i];
      if (c === '"' || c === "'") { const [e, v] = skipString(i, c); out.push({ start: i, end: e, value: v }); i = e; prev = '"'; continue; }
      if (c === "`") { i = scanTemplate(i); prev = "`"; continue; }
      if (c === "/" && s[i + 1] === "/") { while (i < s.length && s[i] !== "\n") i++; continue; }
      if (c === "/" && s[i + 1] === "*") { const e = s.indexOf("*/", i + 2); i = e < 0 ? s.length : e + 2; continue; }
      if (c === "/" && /[(,=:[!&|?{};]/.test(prev)) {                          // regex literal (may contain quotes)
        let j = i + 1, inClass = false;
        while (j < s.length) { const d = s[j]; if (d === "\\") { j += 2; continue; } if (d === "[") inClass = true; else if (d === "]") inClass = false; else if (d === "/" && !inClass) break; else if (d === "\n") break; j++; }
        i = j + 1; while (/[a-z]/.test(s[i] || "")) i++; prev = "r"; continue;
      }
      if (inExpr) { if (c === "{") depth++; else if (c === "}") { if (depth === 0) return i + 1; depth--; } }
      if (!/\s/.test(c)) prev = c;
      i++;
    }
    return i;
  }
  scanCode(0, false);
  return out;
}
const unescape = v => v.replace(/\\(["'`\\])/g, "$1").replace(/\\n/g, "\n");

// answer-vocabulary words that sit next to Hindi words in the parsing tables but are never shown to the user
const NOT_UI = new Set(["hundred", "1.5 lakh", "feamle", "mayle", "trans", "crore", "sc", "st", "scheduled tribe", "adivasi", "obc", "backward", "nahin", "yojana", "get"]);
// strings chosen with a ternary (so the two literals are not comma-adjacent) — listed explicitly
const EXTRA_UI = ["Daily watch is on.", "Daily watch is off.", "More…"];

function uiPairs() {
  const out = new Map();
  for (const f of ["app.js", "ui.js"]) {
    let s = rd(f);
    if (f === "app.js") { const a0 = s.indexOf("/* ---------- parsing helpers"), b0 = s.indexOf("/* ---------- conversation steps"); if (a0 > 0 && b0 > a0) s = s.slice(0, a0) + s.slice(b0); }   // skip the answer-parsing tables
    const L = literals(s);
    for (let k = 0; k + 1 < L.length; k++) {                                   // overlapping pairs: ("all","All","सभी") -> ("All","सभी")
      if (!/^\s*,\s*$/.test(s.slice(L[k].end, L[k + 1].start))) continue;
      const en = unescape(L[k].value), hi = L[k + 1].value;
      if (!DEVA.test(hi) || DEVA.test(en) || NOT_UI.has(en) || !/[A-Za-z]/.test(en)) continue;
      out.set(en, hi);
    }
  }
  const html = rd("index.html");
  for (const m of html.matchAll(/data-en="([^"]+)"[^>]*?data-hi="([^"]+)"/g)) out.set(m[1].replace(/&amp;/g, "&"), m[2]);
  for (const m of html.matchAll(/data-ph-en="([^"]+)"[^>]*?data-ph-hi="([^"]+)"/g)) out.set(m[1], m[2]);
  return { pairs: out, interpolated: [] };
}

function data() {
  const ctx = { module: { exports: {} } };
  vm.createContext(ctx);
  vm.runInContext(rd("schemes.js") + ";" + rd("closed.js") + ";" + rd("help.js") + ";this.__d={SCHEMES,STATES,OCC,CATS,DOCS,CLOSED,HELP_TEXT,HELP_KIND}", ctx);
  return ctx.__d;
}

function spec() {
  const { pairs, interpolated } = uiPairs(), d = data();
  const I18N = require("../i18n");
  const msgKeys = Object.keys(I18N.baseMsg.en);
  const ui = [...new Set([...pairs.keys(), ...EXTRA_UI])];
  const schemes = d.SCHEMES.map(s => ({ id: s.id, name: s.name.en, benefit: s.benefit.en, note: s.crit.note ? s.crit.note.en : null }));
  const closed = d.CLOSED.map(c => ({ id: c.id, name: c.name.en, offered: c.offered.en, closed: c.closed.en, why: c.why.en, alsoSee: c.alsoSee ? c.alsoSee.title.en : null, note: c.crit.note ? c.crit.note.en : null }));
  const helpKinds = [...new Set(Object.values(d.HELP_KIND))].concat(["pension_young_age", "scholar_student"]);
  return {
    ui, uiHindi: pairs, interpolated, msgKeys, msgEn: I18N.baseMsg.en,
    states: d.STATES.map(s => [s[0], s[1]]), occ: Object.entries(d.OCC).map(([k, o]) => [k, o.en]), cats: Object.entries(d.CATS).map(([k, c]) => [k, c.en]),
    docs: Object.entries(d.DOCS).map(([k, v]) => [k, v[0]]), schemes, closed, helpKinds,
    helpEn: Object.fromEntries(Object.entries(d.HELP_TEXT).map(([k, f]) => [k, f({ age: 50 })[0]]).concat([["pension_young_age", "Small contributions now, at age {age}, build a guaranteed monthly pension after 60, so old age does not depend on family support."], ["scholar_student", "Pays tuition, fees and living costs so money does not stop you studying, and you borrow less for education."]])),
    occKeys: Object.keys(d.OCC)
  };
}

if (require.main === module) {
  const sp = spec();
  console.log("UI strings:", sp.ui.length);
  console.log("msg templates:", sp.msgKeys.length, "| states:", sp.states.length, "| occ:", sp.occ.length, "| cats:", sp.cats.length, "| docs:", sp.docs.length);
  console.log("schemes:", sp.schemes.length, "(notes:", sp.schemes.filter(s => s.note).length + ") | closed:", sp.closed.length, "| help kinds:", sp.helpKinds.length);
}
module.exports = { spec };
