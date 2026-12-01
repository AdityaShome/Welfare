// Browser e2e: "How it helps you", closed schemes, and the daily Scheme Watch panel. Scraper + model are stubbed.
const os = require("os"), fs = require("fs"), path = require("path"), assert = require("assert");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sahayak-feat-"));
process.env.SAHAYAK_STORE = path.join(tmp, "store.json"); process.env.SAHAYAK_AI = "1";
const { chromium } = require("playwright-core");
const watch = require("../watch"), server = require("../serve.js");
const ok = m => console.log("PASS", m);

watch.setDeps({
  scraper: { session: async () => ({
    search: async q => (q === "scholarship student" ? [{ slug: "pm-kisan", title: "known" }, { slug: "new-sch-a", title: "New Scholarship A" }, { slug: "closed-sch-b", title: "Old Scheme B" }] : []),
    fetch: async slug => ({ slug, title: slug === "new-sch-a" ? "New Scholarship A" : "Old Scheme B", url: "https://www.myscheme.gov.in/schemes/" + slug, sections: { Benefits: "x", Eligibility: "y" } }),
    close: async () => {} }) },
  ai: { analyzeScheme: async ({ scheme }) => scheme.slug === "closed-sch-b"
    ? { status: "closed", closed_note: "Discontinued in 2023.", eligibility: "unclear", benefit_en: "Old benefit", why_en: "It would have helped with fees.", why_hi: "इससे फ़ीस में मदद मिलती।", reasons_en: [], deadline: "" }
    : { status: "open", closed_note: "", eligibility: "likely", benefit_en: "₹20,000 per year", why_en: "Covers tuition so you borrow less.", why_hi: "ट्यूशन का खर्च उठाती है ताकि कम कर्ज़ लेना पड़े।", reasons_en: ["Student in Karnataka"], deadline: "31 Dec" } }
});

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const url = "http://127.0.0.1:" + server.address().port + "/";
  const b = await chromium.launch({ channel: "msedge", headless: true });
  const p = await (await b.newContext({ viewport: { width: 1500, height: 950 } })).newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(url); await p.waitForTimeout(900);
  const say = async t => { await p.fill("#input", t); await p.press("#input", "Enter"); await p.waitForTimeout(130); };
  const vis = sel => p.$eval(sel, e => !e.hidden && getComputedStyle(e).display !== "none");

  // --- a 21-year-old female OBC student from Karnataka ---
  for (const a of ["21", "female", "Karnataka", "student", "1 lakh", "OBC", "no"]) await say(a);
  await p.waitForTimeout(900);

  // 1. every recommended scheme says how it helps
  const nOk = await p.$$eval(".card.ok", e => e.length), nHelp = await p.$$eval(".card.ok .help", e => e.length);
  assert(nOk > 3 && nHelp === nOk, `every eligible card has a help line (${nHelp}/${nOk})`);
  const helpTexts = await p.$$eval(".card.ok .help", e => e.map(x => x.textContent));
  assert(helpTexts.every(t => /How it helps you:/.test(t) && t.length > 50)); assert(helpTexts.some(t => /tuition|studying|education/i.test(t)), "student gets student-specific wording");
  ok(`every recommended scheme (${nOk}) shows "How it helps you", e.g. "${helpTexts.find(t => /tuition|studying/i.test(t)).slice(0, 95)}…"`);

  // 2. closed schemes that match THIS person
  const closedHtml = await p.$$eval(".card.closed", e => e.map(x => x.innerText.replace(/\s+/g, " ")));
  const names = closedHtml.map(t => t.slice(0, 60));
  assert(closedHtml.some(t => /Mahila Samman/.test(t) && /31 March 2025/.test(t)), "women see Mahila Samman (closed 31 Mar 2025)");
  assert(closedHtml.some(t => /Maulana Azad/.test(t) && /minority/i.test(t)), "students see MANF with the minority note");
  assert(closedHtml.some(t => /Minority Affairs scholarships/.test(t) && /YASASVI/i.test(t)), "and the open alternatives that match their profile");
  assert(!closedHtml.some(t => /ABRY|Emergency Credit/.test(t)), "business/salaried-only schemes are not shown to a student");
  assert(closedHtml.every(t => /Source:/.test(t)), "every closed scheme cites a source"); ok("closed schemes shown only when they matched the criteria, with reason, alternatives and source: " + names.map(n => n.split(" Closed")[0]).join(" | "));

  // 3. a different person sees different closed schemes
  await p.evaluate(() => window.sahayak.useProfile({ age: 30, gender: "male", state: "MH", occ: "salaried", income: 100000, cat: "general", dis: false })); await p.waitForTimeout(700);
  const c2 = await p.$$eval(".card.closed", e => e.map(x => x.innerText.replace(/\s+/g, " ")).slice(-3));
  assert(c2.some(t => /ABRY/.test(t) && /PM Viksit Bharat/.test(t)) && c2.some(t => /COVID-era extra free grain/.test(t)) && !c2.some(t => /Mahila Samman/.test(t)));
  ok("a 30-year-old salaried man sees ABRY (+ its newer replacement) and COVID grain, not Mahila Samman");

  // 4. Hindi
  await p.click("#langHi"); await p.waitForTimeout(500);
  await p.evaluate(() => window.sahayak.useProfile({ age: 21, gender: "female", state: "KA", occ: "student", income: 100000, cat: "obc", dis: false })); await p.waitForTimeout(700);
  assert(/आपको कैसे मदद करेगी/.test(await p.$$eval(".card.ok .help", e => e.at(-1).textContent)) && /बंद/.test(await p.$$eval(".card.closed", e => e.at(-1).textContent)));
  await p.click("#langEn"); await p.waitForTimeout(400); ok("help lines and closed-scheme cards are in Hindi too");

  // 5. the watch chip asks guests to log in (switching language restarted the chat, so show results again first)
  await p.evaluate(() => window.sahayak.useProfile({ age: 21, gender: "female", state: "KA", occ: "student", income: 100000, cat: "obc", dis: false })); await p.waitForTimeout(700);
  await p.click(".chip:has-text('Daily scheme watch')"); await p.waitForTimeout(400);
  assert(await vis("#authModal"), "guest is sent to login"); await p.click("#authClose");

  // 6. register -> profile auto-saved -> watch panel
  await p.click("#loginBtn"); await p.click("#tabReg"); await p.fill("#authName", "Asha"); await p.fill("#authEmail", "asha@example.com"); await p.fill("#authPass", "a long password 1"); await p.click("#authGo"); await p.waitForTimeout(700);
  await p.evaluate(() => window.sahayak.useProfile({ age: 21, gender: "female", state: "KA", occ: "student", income: 100000, cat: "obc", dis: false })); await p.waitForTimeout(1200);   // results -> auto-save
  await p.click(".chip:has-text('Daily scheme watch')"); await p.waitForTimeout(900);
  assert((await p.evaluate(() => location.hash)) === "#profile"); assert(await vis("#watchPanel")); assert(/Daily Scheme Watch/.test(await p.textContent("#watchPanel"))); ok("chat chip jumps to the watch panel for a logged-in student");
  assert(await p.$eval("#wRun", e => !e.disabled), "Run now is available (profile saved)");

  await p.check("#wOn"); await p.waitForTimeout(500); assert(await p.isChecked("#wOn")); ok("opt-in switch");
  await p.click("#wRun"); await p.waitForTimeout(300);
  assert(/Searching and reading|⏳/.test(await p.textContent("#watchPanel")) || (await p.$$eval("#watchPanel .card", e => e.length)) > 0, "shows progress or finished");
  await p.waitForSelector("#watchPanel .card", { timeout: 15000 });
  const wcards = await p.$$eval("#watchPanel .card", e => e.map(x => x.innerText.replace(/\s+/g, " ")));
  assert(wcards.length === 2); const a = wcards.find(t => /New Scholarship A/.test(t)), c = wcards.find(t => /Old Scheme B/.test(t));
  assert(/NEW/.test(a) && /Likely eligible/.test(a) && /How it helps you: Covers tuition so you borrow less/.test(a) && /31 Dec/.test(a), "open scheme: NEW, likely eligible, why it helps, deadline");
  assert(/Closed/.test(c) && /Discontinued in 2023/.test(c), "closed scheme listed under closed with the reason");
  assert(/New for you/.test(await p.textContent("#watchPanel")) && /they were open before/.test(await p.textContent("#watchPanel"))); ok("agent results: new scheme (NEW, likely eligible, why it helps, deadline) and a closed one with its reason");

  // 7. once a day
  assert(await p.$eval("#wRun", e => e.disabled), "Run now is disabled after today's run"); assert(/Once a day: next run after/.test(await p.textContent("#watchPanel"))); ok("Run now is locked for the day, with the next-run time shown");

  // 8. Hindi in the watch panel, then logout hides the panel
  await p.click("#langHi"); await p.waitForTimeout(600);
  assert(/ट्यूशन का खर्च उठाती है/.test(await p.textContent("#watchPanel")) && /रोज़ की योजना निगरानी/.test(await p.textContent("#watchPanel"))); await p.click("#langEn"); await p.waitForTimeout(300); ok("watch panel switches to Hindi (AI's Hindi explanation shown)");
  await p.click("#avatarBtn"); await p.click("#ddLogout"); await p.waitForTimeout(500); assert((await p.$$eval("#watchPanel", e => e.length)) === 0); ok("logout removes the watch panel");

  assert.deepStrictEqual(errs, [], "no page errors");
  await p.screenshot({ path: "feat_final.png" });
  await b.close(); server.close(); fs.rmSync(tmp, { recursive: true, force: true }); console.log("ALL PASS");
})().catch(e => { console.error("FAIL:", e.message.split("\n").slice(0, 4).join("\n")); process.exit(1); });
