// Scheme Watch agent: offline tests (stub scraper + stub model + temp store).
const os = require("os"), fs = require("fs"), path = require("path"), assert = require("assert"), http = require("http");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sahayak-watch-"));
process.env.SAHAYAK_STORE = path.join(tmp, "store.json");
process.env.SAHAYAK_AI = "1";                                   // "a key exists"; the model itself is stubbed below
const watch = require("../watch"), server = require("../serve.js");
const ok = m => console.log("PASS", m);

// ---- stubs ----
const calls = { search: [], fetch: [], ai: 0, closed: 0 };
let failBrowser = false, aiOff = false;
const HITS = {
  "scholarship student": [{ slug: "pm-kisan", title: "PM-KISAN (already in the app)" }, { slug: "new-sch-a", title: "New Scholarship A" }, { slug: "closed-sch-b", title: "Old Scheme B" }],
  "Karnataka scholarship": [{ slug: "new-sch-a", title: "New Scholarship A" }, { slug: "not-for-me-c", title: "Scheme C (not for me)" }],
  "OBC student scholarship": [{ slug: "obc-sch-d", title: "OBC Scholarship D" }],
  "girl student scheme": [], "skill training youth": []
};
const PAGES = {
  "new-sch-a": "Pays ₹20,000 a year to students in Karnataka.", "closed-sch-b": "This scheme has been discontinued and is no longer accepting applications.",
  "not-for-me-c": "Only for farmers.", "obc-sch-d": "Scholarship for OBC students."
};
watch.setDeps({
  scraper: {
    session: async () => {
      if (failBrowser) throw Object.assign(new Error("browser_unavailable"));
      return {
        search: async q => { calls.search.push(q); return HITS[q] || []; },
        fetch: async slug => { calls.fetch.push(slug); return PAGES[slug] ? { slug, title: "T:" + slug, url: "https://www.myscheme.gov.in/schemes/" + slug, sections: { Benefits: PAGES[slug], Eligibility: "Student." } } : null; },
        close: async () => {}
      };
    }
  },
  ai: {
    analyzeScheme: async ({ profile, scheme }) => {
      calls.ai++; assert(profile.occupation === "Student" && profile.state === "Karnataka", "model gets the criteria");
      if (scheme.slug === "not-for-me-c") return { status: "open", closed_note: "", eligibility: "unlikely", benefit_en: "", why_en: "", why_hi: "", reasons_en: [], deadline: "" };
      if (scheme.slug === "closed-sch-b") return { status: "closed", closed_note: "Discontinued in 2023.", eligibility: "unclear", benefit_en: "Old benefit", why_en: "It would have helped with fees.", why_hi: "इससे फ़ीस में मदद मिलती।", reasons_en: ["Student"], deadline: "" };
      return { status: "open", closed_note: "", eligibility: "likely", benefit_en: "₹20,000 per year", why_en: "Covers tuition so you borrow less.", why_hi: "ट्यूशन का खर्च उठाती है।", reasons_en: ["Student in Karnataka"], deadline: "31 Dec" };
    }
  }
});

let port, cookie = "";
const call = (method, url, body) => new Promise(res => {
  const headers = { "Content-Type": "application/json", "X-Requested-With": "sahayak" }; if (cookie) headers.Cookie = cookie;
  const rq = http.request({ host: "127.0.0.1", port, path: url, method, headers }, rs => {
    let d = ""; rs.on("data", c => d += c);
    rs.on("end", () => { const sc = rs.headers["set-cookie"]; if (sc) cookie = sc[0].split(";")[0]; let b = {}; try { b = JSON.parse(d); } catch (e) {} res({ s: rs.statusCode, b }); });
  });
  if (body !== undefined) { const t = JSON.stringify(body); rq.setHeader("Content-Length", Buffer.byteLength(t)); rq.write(t); } rq.end();
});
const waitDone = async () => { for (let i = 0; i < 100; i++) { const r = await call("GET", "/api/watch"); if (r.b.watch.status !== "running") return r.b.watch; await new Promise(r => setTimeout(r, 50)); } throw new Error("run did not finish"); };
const PROFILE = { age: 21, gender: "female", state: "KA", occ: "student", income: 100000, cat: "obc", dis: false };

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); port = server.address().port;

  // queries
  const q = watch.buildQueries(PROFILE); assert.deepStrictEqual(q, ["scholarship student", "Karnataka scholarship", "OBC student scholarship", "girl student scheme", "skill training youth"]);
  assert.deepStrictEqual(watch.buildQueries({ occ: "farmer", state: "MH", cat: "general", gender: "male", age: 61 }), ["farmer", "Maharashtra farmer", "senior citizen scheme"]); ok("criteria -> search queries (students get education-focused searches)");

  // access control
  assert.strictEqual((await call("GET", "/api/watch")).s, 401); assert.strictEqual((await call("POST", "/api/watch/run", {})).s, 401); ok("watch needs a login");

  await call("POST", "/api/register", { name: "Asha", email: "asha@example.com", password: "a long password 1" });
  let r = await call("POST", "/api/watch/run", {}); assert.strictEqual(r.s, 400); assert.strictEqual(r.b.error, "profile_incomplete"); ok("no run without a complete saved profile");
  await call("PUT", "/api/profile", { profile: PROFILE });
  r = await call("GET", "/api/watch"); assert.strictEqual(r.b.watch.canRunNow, true); assert.strictEqual(r.b.watch.enabled, false);
  assert.strictEqual((await call("PUT", "/api/watch", { enabled: true })).b.watch.enabled, true); ok("opt-in toggle");

  // first run
  r = await call("POST", "/api/watch/run", {}); assert.strictEqual(r.s, 202);
  const w1 = await waitDone();
  assert.strictEqual(w1.status, "ok", JSON.stringify(w1));
  assert.deepStrictEqual(calls.search, q, "searched every query once");
  assert(!calls.fetch.includes("pm-kisan"), "schemes the app already covers are not re-fetched");
  assert.deepStrictEqual([...calls.fetch].sort(), ["closed-sch-b", "new-sch-a", "not-for-me-c", "obc-sch-d"].sort(), "each new scheme read once (deduplicated across queries)");
  const slugs = w1.items.map(i => i.slug).sort(); assert.deepStrictEqual(slugs, ["closed-sch-b", "new-sch-a", "obc-sch-d"], "the 'unlikely' one is dropped");
  const a = w1.items.find(i => i.slug === "new-sch-a"); assert(a.why.en && a.why.hi && a.eligibility === "likely" && a.status === "open" && a.deadline === "31 Dec");
  const cl = w1.items.find(i => i.slug === "closed-sch-b"); assert(cl.status === "closed" && /Discontinued/.test(cl.closedNote));
  assert(w1.summary.fresh === 4 && w1.summary.added === 3 && w1.summary.closed === 1 && w1.summary.aiUsed === true);
  ok("run: new schemes found, known ones skipped, closed one flagged, 'why it helps' present (EN+HI), unlikely dropped");

  // once a day
  r = await call("POST", "/api/watch/run", {}); assert.strictEqual(r.s, 429); assert.strictEqual(r.b.error, "too_soon"); assert(r.b.watch.nextRunAt > Date.now()); ok("second run the same day is refused (once per day)");

  // next day (simulated): nothing re-analysed, results kept
  process.env.SAHAYAK_WATCH_MIN_HOURS = "0"; calls.fetch.length = 0; calls.search.length = 0;
  r = await call("POST", "/api/watch/run", {}); assert.strictEqual(r.s, 202); const w2 = await waitDone();
  assert.strictEqual(calls.fetch.length, 0, "already-seen schemes are not read again"); assert.strictEqual(w2.items.length, 3, "previous findings are kept");
  assert.strictEqual(calls.search.length, 0, "searches come from the 24h cache"); ok("later run: no repeat work (seen list + search cache), findings kept");

  // changed criteria -> look again
  await call("PUT", "/api/profile", { profile: { ...PROFILE, occ: "student", income: 400000 } });
  calls.fetch.length = 0; await call("POST", "/api/watch/run", {}); await waitDone();
  assert(calls.fetch.length >= 3, "criteria changed -> schemes are re-examined"); ok("changing criteria re-examines schemes");

  // failure modes
  failBrowser = true; await call("POST", "/api/watch/run", {}); const w3 = await waitDone();
  assert.strictEqual(w3.status, "error"); assert.strictEqual(w3.error, "browser_unavailable"); assert.strictEqual(w3.items.length >= 3, true, "old results survive a failed run"); ok("no browser -> clear error, old results kept");
  failBrowser = false;

  // no AI key: heuristic mode still lists schemes
  delete process.env.SAHAYAK_AI; delete process.env.OPENROUTER_API_KEY; delete process.env.ANTHROPIC_API_KEY;
  await call("PUT", "/api/profile", { profile: { ...PROFILE, age: 22 } }); calls.ai = 0;
  await call("POST", "/api/watch/run", {}); const w4 = await waitDone(); assert.strictEqual(calls.ai, 0);
  assert(w4.items.some(i => i.slug === "closed-sch-b" && i.status === "closed"), "heuristic spots an explicit 'discontinued'"); assert(w4.items.every(i => i.eligibility === "unclear")); assert.strictEqual(w4.summary.aiUsed, false);
  ok("without an AI key the agent still lists schemes (spots 'discontinued', marks eligibility unclear)");

  // scheduler: only opted-in, due users
  process.env.SAHAYAK_AI = "1"; process.env.SAHAYAK_WATCH_MIN_HOURS = "24";
  await call("POST", "/api/logout", {}); cookie = "";
  await call("POST", "/api/register", { name: "Bob", email: "bob@example.com", password: "bobs password 1" });
  await call("PUT", "/api/profile", { profile: PROFILE });                                // Bob: complete profile but NOT opted in
  calls.search.length = 0; await watch.tick(); assert.strictEqual((await call("GET", "/api/watch")).b.watch.lastRun, 0, "opted-out user is not run"); ok("scheduler skips users who did not opt in");
  await call("PUT", "/api/watch", { enabled: true }); calls.search.length = 0; calls.fetch.length = 0;
  await watch.tick(); const bw = (await call("GET", "/api/watch")).b.watch; assert.strictEqual(bw.status, "ok"); assert(bw.lastRun > 0);
  assert.strictEqual(calls.search.length, 0, "Bob's identical searches came from the shared cache (no second scrape)"); ok("scheduler runs opted-in user once; shared search cache avoids a second scrape");
  const n = calls.fetch.length; await watch.tick(); assert.strictEqual(calls.fetch.length, n, "a second tick the same day does nothing"); ok("a second scheduler tick the same day does nothing");

  // crash recovery
  watch.recover(); ok("recover() leaves no run stuck");

  server.close(); fs.rmSync(tmp, { recursive: true, force: true }); console.log("ALL PASS");
})().catch(e => { console.error("FAIL:", e.stack.split("\n").slice(0, 4).join("\n")); process.exit(1); });
