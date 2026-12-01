// Daily Scheme Watch: an opt-in agent that, at most once a day, looks for NEW public schemes (on myScheme) that fit a
// person's saved criteria, reads each one, and records (a) whether it looks open or closed, (b) a likely-eligibility
// call and (c) why it would help that person. Results are stored on the user's account.
const auth = require("./auth");
const { loadData } = require("./rag");
const { hasKey } = require("./env");
const { STATES, CATS, VERIFIED } = loadData();

const MIN_MS = () => Number(process.env.SAHAYAK_WATCH_MIN_HOURS ?? 24) * 3600e3;   // one run per day (tests lower this)
const CACHE_MS = 24 * 3600e3;                                                          // a given search is scraped at most once a day, whoever asks
const MAX_QUERIES = 5, PER_QUERY = 8, MAX_ANALYSE = 6, MAX_ITEMS = 30, MAX_SEEN = 300, RETRY_AFTER_ERROR_MS = 6 * 3600e3;

const deps = { scraper: null, ai: null };
const scraper = () => deps.scraper || require("./scraper");
const ai = () => deps.ai || require("./ai");
function setDeps(d) { Object.assign(deps, d); }

const known = new Set(Object.values(VERIFIED).map(v => v.src.split("/").pop()));   // slugs the app already covers
let runningFor = null;                                                             // one agent run at a time (be gentle with the site)

const OCC_KW = { farmer: "farmer", student: "student scholarship", worker: "unorganised worker", business: "self employed loan", salaried: "employment skill",
  artisan: "artisan", vendor: "street vendor", fisher: "fisherman", homemaker: "women self help group", unemployed: "unemployed youth skill", retired: "senior citizen pension" };

/* What to search for, derived from the saved criteria (students get the most education-focused searches). */
function buildQueries(p) {
  const st = (STATES.find(s => s[0] === p.state) || [])[1] || "";
  const cat = p.cat && p.cat !== "general" ? CATS[p.cat].en : "";
  const q = [];
  if (p.occ === "student") {
    q.push("scholarship student");
    if (st) q.push(`${st} scholarship`);
    if (cat) q.push(`${cat} student scholarship`);
    q.push(p.gender === "female" ? "girl student scheme" : "education loan student");
    q.push(p.dis ? "disability scholarship" : "skill training youth");
  } else {
    const kw = OCC_KW[p.occ] || "welfare";
    q.push(kw); if (st) q.push(`${st} ${kw}`); if (cat) q.push(`${cat} ${kw}`);
    if (p.gender === "female") q.push(`women ${st || kw}`);
    if (p.dis) q.push("disability scheme");
    if (p.age >= 60) q.push("senior citizen scheme");
  }
  return [...new Set(q.map(s => s.trim()).filter(Boolean))].slice(0, MAX_QUERIES);
}
const profileKey = p => JSON.stringify(["age", "gender", "state", "occ", "income", "cat", "dis"].map(k => p[k]));
const profileComplete = p => { try { auth.cleanProfile(p, false); return true; } catch (e) { return false; } };

/* Without an AI key we can still list the schemes; we just can't judge or personalise them. */
function heuristic(page) {
  const t = Object.values(page.sections).join(" ").toLowerCase();
  const closed = !!page.closed || /(scheme|programme|program)( has been| is| was)? (closed|discontinued|stopped)|no longer (accepting|available)|applications? (are|is|have been) closed/.test(t);
  const ben = (page.sections.Benefits || "").split("\n")[0].slice(0, 250);
  return { status: closed ? "closed" : "unknown", closed_note: "", eligibility: "unclear", benefit_en: ben,
    why_en: ben ? `Possible match for your criteria: ${ben}` : "Possible match for your criteria. Open the page for the details.",
    why_hi: "आपके मानदंड से संभावित मेल। विवरण के लिए पेज खोलें।", reasons_en: [], deadline: "" };
}

const isDue = (w, now = Date.now()) => now >= (w.status === "error" ? Math.max(w.lastRun || 0, w.lastTry || 0) + Math.min(MIN_MS(), RETRY_AFTER_ERROR_MS) : (w.lastRun || 0) + MIN_MS());

function status(user) {
  const w = auth.getWatch(user), complete = !!user.profile && profileComplete(user.profile);
  return {
    enabled: w.enabled, status: w.status, error: w.error, lastRun: w.lastRun, summary: w.summary, items: w.items,
    nextRunAt: w.lastRun ? w.lastRun + MIN_MS() : 0, running: runningFor === user.email,
    canRunNow: complete && isDue(w) && runningFor === null, profileComplete: complete
  };
}
function setEnabled(user, on) { const w = auth.getWatch(user); w.enabled = !!on; auth.setWatch(user, w); return status(user); }

async function execute(user) {
  const w0 = auth.getWatch(user), profile = user.profile, key = profileKey(profile), now = Date.now();
  const queries = buildQueries(profile), stats = { queries: queries.length, found: 0, fresh: 0, analysed: 0, added: 0, closed: 0, aiUsed: false };
  let sess;
  try {
    sess = await scraper().session();
    const hits = [];
    for (const q of queries) {                                                    // shared 24h cache: the same search is scraped once a day
      let res = auth.cacheGet("q:" + q.toLowerCase(), CACHE_MS);
      if (!res) { res = await sess.search(q, PER_QUERY); auth.cacheSet("q:" + q.toLowerCase(), res); }
      for (const h of res) if (!hits.some(x => x.slug === h.slug)) hits.push(h);
    }
    stats.found = hits.length;
    const seen = new Set(w0.profileKey === key ? w0.seen : []);                  // changed criteria -> look again at everything
    const fresh = hits.filter(h => !known.has(h.slug) && !seen.has(h.slug)).slice(0, MAX_ANALYSE);
    stats.fresh = fresh.length;
    const useAI = hasKey(), items = [];
    for (const h of fresh) {
      const page = await sess.fetch(h.slug);
      seen.add(h.slug); if (!page) continue;
      let a = null;
      if (useAI) { try { a = await ai().analyzeScheme({ profile: personForAI(profile), scheme: page }); } catch (e) { console.error("watch: analysis failed:", e.status || "", e.message); } }
      const byAI = !!a; if (byAI) stats.aiUsed = true;
      if (!a) a = heuristic(page);
      if (page.closed) { a.status = "closed"; a.closed_note = a.closed_note || "myScheme marks this scheme as closed."; }   // the site's own banner is authoritative
      stats.analysed++;
      if (a.eligibility === "unlikely") continue;                                // the model judged it not for this person
      if (a.status === "closed") stats.closed++;
      items.push({ slug: h.slug, title: page.title, url: page.url, status: a.status, closedNote: a.closed_note, eligibility: a.eligibility, benefit: a.benefit_en,
        why: Object.assign({ en: a.why_en, hi: a.why_hi || a.why_en }, a.why || {}), reasons: a.reasons_en, deadline: a.deadline, runAt: now, ai: byAI });
    }
    stats.added = items.length;
    const merged = [...items, ...w0.items.filter(o => !items.some(n => n.slug === o.slug))].slice(0, MAX_ITEMS);
    auth.setWatch(user, { ...auth.getWatch(user), status: "ok", error: "", lastRun: now, lastTry: now, summary: stats, items: merged, seen: [...seen].slice(-MAX_SEEN), profileKey: key });
  } catch (e) {
    console.error("watch: run failed:", e.message);
    auth.setWatch(user, { ...auth.getWatch(user), status: "error", error: e.message === "browser_unavailable" ? "browser_unavailable" : "scrape_failed", lastTry: Date.now() });
  } finally { if (sess) await sess.close(); runningFor = null; }
}

/* Start a run in the background. manual=true is the student pressing "Run now"; both obey the once-a-day rule. */
function start(user) {
  if (!user.profile || !profileComplete(user.profile)) return { error: "profile_incomplete" };
  if (runningFor !== null) return { error: "busy" };
  if (!isDue(auth.getWatch(user))) return { error: "too_soon" };
  runningFor = user.email;
  auth.setWatch(user, { ...auth.getWatch(user), status: "running", error: "" });
  const done = execute(user);
  return { ok: true, done };                                                    // `done` is for tests; the API doesn't wait for it
}

/* Called by the server every ~30 minutes: runs the agent for opted-in users whose day is up. */
async function tick() {
  for (const u of auth.allUsers()) {
    const w = auth.getWatch(u);
    if (!w.enabled || w.status === "running" || !isDue(w) || !u.profile || !profileComplete(u.profile)) continue;
    const r = start(u); if (r.done) await r.done;
  }
}
/* After a crash/restart a run can't still be 'running'. */
function recover() { for (const u of auth.allUsers()) { const w = auth.getWatch(u); if (w.status === "running") auth.setWatch(u, { ...w, status: "error", error: "interrupted" }); } runningFor = null; }

function personForAI(p) {
  const st = STATES.find(s => s[0] === p.state);
  const { OCC } = loadData();
  return { age: p.age, gender: p.gender, state: st && st[1], occupation: OCC[p.occ] && OCC[p.occ].en, annual_income_inr: p.income, category: CATS[p.cat] && CATS[p.cat].en, disability: p.dis };
}

module.exports = { buildQueries, status, setEnabled, start, tick, recover, isDue, setDeps, heuristic };
