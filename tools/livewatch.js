// LIVE run of the Scheme Watch agent: real myScheme scraping + real model. Uses a temporary account store.
const os = require("os"), fs = require("fs"), path = require("path");
process.env.SAHAYAK_STORE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "sahayak-live-")), "store.json");
const auth = require("../auth"), watch = require("../watch"), ai = require("../ai");
(async () => {
  const r = auth.register({ name: "Live Test", email: "live@example.com", password: "a long password 1" });
  const user = auth.userFromToken(r.token);
  auth.updateProfile(user, { profile: { age: 20, gender: "female", state: "KA", occ: "student", income: 100000, cat: "obc", dis: false } });
  console.log("model:", ai.model(), "| queries:", JSON.stringify(watch.buildQueries(user.profile)));
  const t = Date.now(), run = watch.start(user);
  if (!run.ok) { console.log("could not start:", run.error); process.exit(1); }
  await run.done;
  const s = watch.status(user);
  console.log(`\nstatus=${s.status} error=${s.error || "-"} in ${((Date.now() - t) / 1000).toFixed(0)}s | summary:`, JSON.stringify(s.summary));
  for (const it of s.items) {
    console.log(`\n- ${it.title}  [${it.status} / ${it.eligibility}]  ${it.url}`);
    console.log(`  benefit : ${it.benefit}`);
    console.log(`  why(en) : ${it.why.en}`);
    console.log(`  why(hi) : ${it.why.hi}`);
    if (it.closedNote) console.log(`  closed  : ${it.closedNote}`);
    if (it.deadline) console.log(`  deadline: ${it.deadline}`);
    if (it.reasons.length) console.log(`  reasons : ${it.reasons.join(" | ")}`);
  }
})().catch(e => { console.error("FAILED:", e.status || "", e.message); process.exit(1); });
