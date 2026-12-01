// Retrieval for the Q&A assistant: chunks scraped myScheme pages + the scheme records, ranks them with BM25.
// No embeddings and no external service: pure keyword retrieval (the model rewrites Hindi questions to English keywords).
const fs = require("fs"), path = require("path");
const ROOT = __dirname;

function loadData() {
  const src = fs.readFileSync(path.join(ROOT, "schemes.js"), "utf8") + ";" + fs.readFileSync(path.join(ROOT, "verified.js"), "utf8");
  return new Function(src + ";return {SCHEMES,DOCS,VERIFIED,STATES,OCC,CATS}")();
}

const STOP = new Set("a an the of to in on for and or is are be as at by with from this that it its you your can do does how what which who will shall may must should not no any all if than then also under per".split(" "));
const expand = s => String(s).replace(/\bpm\b/gi, "pradhan mantri").replace(/\bcm\b/gi, "chief minister").replace(/\bmy\s?scheme\b/gi, "myscheme");
const tokens = s => expand(s).toLowerCase().replace(/[^a-z0-9₹ ]+/g, " ").split(/\s+/)
  .filter(w => w.length > 1 && !STOP.has(w)).map(w => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w));

const SECTIONS = ["Benefits", "Eligibility", "Exclusions", "Application Process", "Documents Required", "Frequently Asked Questions"];
const MAXLEN = 650;

function splitText(text) {
  const out = []; let cur = "";
  for (const line of text.split("\n").map(s => s.trim()).filter(Boolean)) {
    if ((cur + " " + line).length > MAXLEN && cur) { out.push(cur); cur = line; } else cur = cur ? cur + " " + line : line;
  }
  if (cur) out.push(cur);
  return out.flatMap(c => { const parts = []; for (let i = 0; i < c.length; i += MAXLEN) parts.push(c.slice(i, i + MAXLEN)); return parts; });
}

function build() {
  const { SCHEMES, DOCS, VERIFIED } = loadData();
  const chunks = [];
  for (const s of SCHEMES) {
    const verified = !!VERIFIED[s.id];
    chunks.push({
      id: s.id, title: s.name.en, section: "Summary", url: s.link, verified,
      text: `${s.name.en} (${s.level === "state" ? "state scheme, " + s.crit.state : "central scheme"}). Benefit: ${s.benefit.en}. Documents: ${s.docs.map(d => DOCS[d][0]).join(", ")}. Official link: ${s.link} ` +
            (verified ? "" : "NOTE: these details are NOT yet verified against an official page.")
    });
  }
  const rawDir = path.join(ROOT, "data", "raw");
  if (fs.existsSync(rawDir)) {
    for (const f of fs.readdirSync(rawDir)) {
      if (f.startsWith("_")) continue;
      const j = JSON.parse(fs.readFileSync(path.join(rawDir, f), "utf8"));
      if (!VERIFIED[j.id]) continue;                                     // only pages we accepted as the right scheme
      for (const sec of SECTIONS) if (j.sections[sec]) for (const t of splitText(j.sections[sec]))
        chunks.push({ id: j.id, title: j.title, section: sec, url: j.source_url, verified: true, text: t });
    }
  }
  // BM25 index
  const docs = chunks.map(c => tokens(c.title + " " + c.section + " " + c.text));
  const df = new Map(); let total = 0;
  for (const d of docs) { total += d.length; for (const w of new Set(d)) df.set(w, (df.get(w) || 0) + 1); }
  const avg = total / docs.length, N = docs.length;
  // distinctive title words per scheme (used to boost chunks of the scheme the question names)
  const GENERIC = new Set(["pradhan", "mantri", "yojana", "yojna", "scheme", "national", "programme", "chief", "minister", "mukhyamantri", "central", "sector"]);
  const names = new Map();
  for (const c of chunks) if (!names.has(c.id)) names.set(c.id, new Set(tokens(c.title + " " + c.id)).size ? [...new Set(tokens(c.title))].filter(w => !GENERIC.has(w)) : []);
  const tf = docs.map(d => { const m = new Map(); for (const w of d) m.set(w, (m.get(w) || 0) + 1); return m; });
  return { chunks, docs, tf, df, avg, N, names };
}

let IDX = null;
function search(query, k = 6, schemeId = null) {
  IDX = IDX || build();
  const { chunks, docs, tf, df, avg, N, names } = IDX, q = [...new Set(tokens(query))], qset = new Set(q);
  const boost = new Map();
  const flat = String(query).toLowerCase().replace(/[^a-z0-9]/g, "");   // "PM Kisan" -> "pmkisan" matches the scheme id
  for (const [id, ws] of names) {
    let v = 1;
    if (ws.length) { const m = ws.filter(w => qset.has(w)).length / ws.length; if (m > 0) v = 1 + 2 * m; }
    if (id.length >= 4 && flat.includes(id)) v = Math.max(v, 4);
    if (v > 1) boost.set(id, v);
  }
  const k1 = 1.5, b = 0.75, scored = [];
  for (let i = 0; i < chunks.length; i++) {
    if (schemeId && chunks[i].id !== schemeId) continue;
    let s = 0;
    for (const w of q) {
      const f = tf[i].get(w); if (!f) continue;
      const idf = Math.log(1 + (N - df.get(w) + 0.5) / (df.get(w) + 0.5));
      s += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * docs[i].length / avg));
    }
    if (s > 0) scored.push([s * (boost.get(chunks[i].id) || 1), i]);
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, k).map(([s, i]) => ({ ...chunks[i], score: +s.toFixed(2) }));
}

module.exports = { loadData, search, schemeIds: () => (IDX = IDX || build(), [...new Set(IDX.chunks.map(c => c.id))]) };
