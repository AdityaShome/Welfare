// End-to-end proof that a language pack works as a real language in the browser (typed native answers, no English leaking,
// voice language + notice, Q&A language, accounts, closed schemes, watch panel). Usage: node tools/lange2e.js mr
process.env.SAHAYAK_AI = "1";
const os = require("os"), fs = require("fs"), path = require("path"), assert = require("assert");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sahayak-lang-")); process.env.SAHAYAK_STORE = path.join(tmp, "store.json");
const code = process.argv[2]; if (!code) { console.error("usage: node tools/lange2e.js <code>"); process.exit(2); }
const { chromium } = require("playwright-core");
const I18N = require("../i18n"); require("../lang");
const P = I18N.packs[code]; if (!P) { console.error("no pack", code); process.exit(2); }
const watch = require("../watch"), ai = require("../ai"), server = require("../serve.js");
const ok = m => console.log("PASS", m);

// per-language fixtures: native answers a real user would type, and parse expectations
const FIX = require("./langfixtures")[code]; assert(FIX, "no fixtures for " + code);

const seen = { aiReq: null };
ai.setClient({ messages: { create: async req => { seen.aiReq = req; return { stop_reason: "refusal", content: [] }; } } });
watch.setDeps({
  scraper: { session: async () => ({ search: async q => (q === "scholarship student" ? [{ slug: "new-sch-a", title: "New Scholarship A" }] : []),
    fetch: async slug => ({ slug, title: "New Scholarship A", url: "https://www.myscheme.gov.in/schemes/" + slug, sections: { Benefits: "x", Eligibility: "y" } }), close: async () => {} }) },
  ai: { analyzeScheme: async () => ({ status: "open", closed_note: "", eligibility: "likely", benefit_en: "₹20,000", why_en: "Covers tuition.", why_hi: "ट्यूशन।", why: { en: "Covers tuition.", hi: "ट्यूशन।", [code]: FIX.whyText }, reasons_en: ["Student"], deadline: "" }) }
});

const SCRIPT = { mr: /[ऀ-ॿ]/, bn: /[ঀ-৿]/, ta: /[஀-௿]/, te: /[ఀ-౿]/, gu: /[઀-૿]/ }[code];
const latin = s => (String(s).replace(/https?:\/\/\S+/g, " ").match(/[A-Za-z][A-Za-z'’]{3,}/g) || []).map(w => w.toLowerCase());
// Latin words the translators deliberately kept (they occur somewhere in the pack itself) + technical tokens
const KEPT = new Set(latin(JSON.stringify(P)).concat(["localhost", "http", "https", "myscheme", "chrome", "edge", "node", "serve", "ctrl", "claude", "example", "com", "rajya", "sabha", "lok", "official", "record", "dept", "employment", "financial", "services", "pib", "dge"]));

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const url = "http://127.0.0.1:" + server.address().port + "/";
  const b = await chromium.launch({ channel: "msedge", headless: true });
  const ctx = await b.newContext({ viewport: { width: 1500, height: 950 } });
  await ctx.addInitScript(`window.__recLangs = []; window.__spoken = [];
    class FakeSR { start(){ window.__recLangs.push(this.lang); setTimeout(() => this.onstart && this.onstart(), 20); } abort(){} }
    window.SpeechRecognition = window.webkitSpeechRecognition = FakeSR;
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    const L = []; Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [{ name: 'Microsoft Heera - English (India)', lang: 'en-IN' }], cancel(){}, addEventListener(){}, speak(u){ window.__spoken.push({ text: u.text, lang: u.lang }); setTimeout(() => u.onend && u.onend(), 20); } } });`);
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => d.accept());
  await p.goto(url); await p.waitForTimeout(900);
  const say = async t => { await p.fill("#input", t); await p.press("#input", "Enter"); await p.waitForTimeout(160); };
  const text = sel => p.$$eval(sel, e => e.map(x => x.innerText.replace(/\s+/g, " ")).join(" | "));

  // 1. the language is offered and switches the whole page
  assert(await p.$eval("#langSel", (e, c) => !e.hidden && [...e.options].some(o => o.value === c), code), "language is in the drop-down");
  await p.selectOption("#langSel", code); await p.waitForTimeout(700);
  assert.strictEqual(await p.evaluate(() => document.documentElement.lang), code);
  const navText = await text("nav"); assert(FIX.nav.every(w => navText.includes(w)), "navigation translated: " + navText);
  assert.strictEqual(await p.evaluate(() => localStorage.getItem("lang")), code);
  await p.reload(); await p.waitForTimeout(1300); assert.strictEqual(await p.evaluate(() => document.documentElement.lang), code); ok(`${code}: selectable, whole page switches, choice survives a reload`);
  const note0 = await text(".msg.bot"); assert(note0.includes(FIX.voiceNoticeWord), "no-voice notice shown (once, in the language) when the page opens in it: " + note0.slice(0, 160));

  // 2. understanding native typed answers (parse tables)
  for (const [kind, rows] of Object.entries(FIX.parse)) for (const [input, want] of rows) {
    const got = await p.evaluate(([k, i]) => window.sahayak._parse[k](i), [kind, input]);
    assert.strictEqual(got, want, `parse ${kind}(${JSON.stringify(input)}) -> ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  }
  ok(`${code}: ${Object.values(FIX.parse).reduce((n, r) => n + r.length, 0)} native-script answers understood (words, native digits, number words, lakh)`);

  // 3. full questionnaire in the language
  assert(await p.$eval("#input", e => /[^\x00-\x7F]/.test(e.placeholder)), "input placeholder translated");
  for (const a of FIX.answers) await say(a); await p.waitForTimeout(1000);
  assert((await p.$$eval(".card.ok", e => e.length)) > 3, "results shown");
  const summary = await p.$$eval(".msg.bot", (e, w) => e.find(x => x.innerText.includes(w))?.innerText || "", FIX.summaryWord);
  assert(summary && SCRIPT.test(summary), "results summary in the language: " + summary); ok(`${code}: questionnaire answered in ${code}; summary: "${summary.slice(0, 90)}…"`);

  // 4. every visible piece of the results is in the language (no English leaking from the code or data)
  const all = await text("#messages"); const leaks = [...new Set(latin(all).filter(w => !KEPT.has(w)))];
  assert.deepStrictEqual(leaks, [], "English words leaking into the results: " + leaks.join(", "));
  assert(await p.$$eval(".card.ok .help", (e, src) => e.length > 3 && e.every(x => new RegExp(src).test(x.textContent)), SCRIPT.source), "'How it helps you' in the language on every card");
  assert((await p.$$eval(".card.closed", e => e.length)) >= 2 && await p.$$eval(".card.closed", e => e.every(x => /[^\x00-\x7F]/.test(x.textContent))), "closed schemes shown in the language");
  const reasons = await text(".card.ok li"); assert(SCRIPT.test(reasons), "rule reasons ('why you qualify') in the language");
  ok(`${code}: results page fully in the language (scheme names/benefits, reasons, 'how it helps', closed schemes) with no English leaking`);

  // 5. not-eligible explanations + scheme explainer by native name
  await p.$eval("details.no", e => e.open = true); const why = await text("details.no[open] li"); assert(SCRIPT.test(why), "why-not reasons in the language");
  await say(FIX.explainName); await p.waitForTimeout(500); assert(SCRIPT.test(await p.$$eval(".msg.bot", e => e.at(-1).innerText)), "typing a scheme's name in the language explains it"); ok(`${code}: "why not eligible" and the by-name scheme explainer work in the language`);

  // 6. voice: recognition language, spoken-answer notice
  await p.click("#mic"); await p.waitForTimeout(700);
  assert.strictEqual(await p.evaluate(() => window.__recLangs.at(-1)), P.meta.speech, "microphone listens in " + P.meta.speech);
  await p.click("#mic"); await p.click("#langEn"); await p.waitForTimeout(500); await p.selectOption("#langSel", code); await p.waitForTimeout(1500);
  const spokenNative = await p.evaluate(src => window.__spoken.filter(s => new RegExp(src).test(s.text)).map(s => s.text.slice(0, 60)), SCRIPT.source);
  assert.deepStrictEqual(spokenNative, [], "does not try to speak the language with an English voice (spoken: " + JSON.stringify(spokenNative) + ")");
  ok(`${code}: microphone uses ${P.meta.speech}; clear notice (in ${code}) when the device has no voice for it; nothing garbled is spoken`);

  // 7. Q&A: the model is told the language
  await say(FIX.question); await p.waitForTimeout(900);
  assert(seen.aiReq && seen.aiReq.messages[0].content.includes(`language: ${P.meta.english} (code ${code})`), "model is told to answer in " + P.meta.english);
  assert(/language named in the user context/.test(seen.aiReq.system)); assert((await text(".msg.bot")).includes(FIX.refusalWord), "the refusal/fallback answer is in the language");
  ok(`${code}: Q&A sends language "${P.meta.english}" to the model; fallback answers are in the language`);

  // 8. accounts + profile + history + watch panel
  await p.click("#loginBtn"); await p.waitForTimeout(300);
  assert((await text("#authModal")).includes(FIX.loginWord) && SCRIPT.test(await text("#authModal")), "login window translated"); await p.click("#tabReg");
  await p.fill("#authName", FIX.userName); await p.fill("#authEmail", "t@example.com"); await p.fill("#authPass", "a long password 1"); await p.click("#authGo"); await p.waitForTimeout(800);
  assert(SCRIPT.test(await p.textContent("#toast")), "welcome toast in the language: " + await p.textContent("#toast"));
  await p.evaluate(() => window.sahayak.useProfile({ age: 21, gender: "female", state: "KA", occ: "student", income: 100000, cat: "obc", dis: false })); await p.waitForTimeout(1300);
  await p.evaluate(() => document.querySelector("#profile").scrollIntoView({ behavior: "instant" })); await p.waitForTimeout(500);
  assert(SCRIPT.test(await text("#pForm")) && (await text("#pForm")).includes(FIX.profileWord), "profile form translated");
  assert((await p.$$eval("#pState option", e => e.map(x => x.textContent))).includes(FIX.kaName), "state list in the language (" + FIX.kaName + ")");
  assert(SCRIPT.test(await text("#histList")), "history entry in the language: " + await text("#histList")); await p.check("#wOn"); await p.waitForTimeout(500);
  await p.click("#wRun"); await p.waitForSelector("#watchPanel .card", { timeout: 15000 }); const wp = await text("#watchPanel");
  assert(wp.includes(FIX.whyText) && SCRIPT.test(wp), "watch panel shows the AI's explanation in the language"); assert(SCRIPT.test(await text("#watchPanel .wstat")), "watch status line in the language: " + await text("#watchPanel .wstat"));
  ok(`${code}: login, welcome, profile form, state list, history, and the Daily Watch panel (AI explanation) all in the language`);
  await p.click("#avatarBtn"); await p.click("#ddLogout"); await p.waitForTimeout(500);
  await p.click("#loginBtn"); await p.fill("#authEmail", "t@example.com"); await p.fill("#authPass", "wrong password"); await p.click("#authGo"); await p.waitForTimeout(600);
  assert(SCRIPT.test(await p.textContent("#authErr")), "error message in the language: " + await p.textContent("#authErr")); ok(`${code}: server errors shown in the language`);

  // 9. no untranslated keys were requested anywhere along the way
  const miss = await p.evaluate(() => [...I18N.missing]); assert.deepStrictEqual(miss, [], "strings requested but missing from the pack: " + JSON.stringify(miss.slice(0, 8)));
  ok(`${code}: nothing the app displayed was missing from the pack`);

  // 10. the agent asks the model for this language too
  let sys = ""; ai.setClient({ messages: { create: async req => { sys = req.system; return { stop_reason: "end_turn", content: [{ type: "text", text: "{}" }] }; } } });
  await ai.analyzeScheme({ profile: {}, scheme: { title: "x", sections: {} } }); assert(sys.includes(`"${code}" = ${P.meta.english}`)); ok(`${code}: the daily agent asks the model for explanations in ${P.meta.english}`);

  assert.deepStrictEqual(errs, [], "no page errors");
  await p.screenshot({ path: `lang_${code}.png` });
  await b.close(); server.close(); fs.rmSync(tmp, { recursive: true, force: true }); console.log("ALL PASS");
})().catch(e => { console.error("FAIL:", e.message.split("\n").slice(0, 5).join("\n")); process.exit(1); });
