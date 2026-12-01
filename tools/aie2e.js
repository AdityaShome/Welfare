// Browser end-to-end for the Q&A assistant. The model is stubbed in-process; everything else is real.
process.env.SAHAYAK_AI = "1";
const assert = require("assert");
const { chromium } = require("playwright-core");
const ai = require("../ai");
const server = require("../serve.js");

const seen = [];
ai.setClient({ messages: { create: async req => {
  seen.push(req);
  const last = req.messages.at(-1);
  if (req.messages.length === 1) return { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "search_schemes", input: { query: "PM Kisan documents required", scheme_id: "pmkisan" } }] };
  assert.strictEqual(last.content[0].type, "tool_result");
  return { stop_reason: "end_turn", content: [{ type: "text", text: "You need:\n- Aadhaar card\n- Landholding papers\n- Savings bank account [S1]" }] };
} } });

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const url = "http://127.0.0.1:" + server.address().port + "/";
  const b = await chromium.launch({ channel: "msedge", headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 900 } });
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(url); await p.waitForTimeout(800);
  const say = async t => { await p.fill("#input", t); await p.press("#input", "Enter"); };

  // 1. hint appears because /api/health says ai:true
  assert(/ask me questions/i.test(await p.$$eval(".msg.bot", e => e.map(x => x.textContent).join(" "))), "AI hint shown");

  // 2. a question during the questionnaire is answered, then the current question is repeated
  await say("What documents are needed for PM Kisan?"); await p.waitForTimeout(900);
  const html = await p.$$eval(".msg.bot", e => e.at(-2).innerHTML);
  assert(html.includes("ai-tag") && html.includes("<li>") && html.includes('<sup><a href="https://www.myscheme.gov.in/schemes/pm-kisan"'), "answer has AI tag, list, and a cited source link");
  assert(/How old are you/.test(await p.$$eval(".msg.bot", e => e.at(-1).textContent)), "questionnaire resumes");
  assert.strictEqual(await p.$$eval(".msg.me", e => e.length), 1, "question shown once");
  console.log("question mid-questionnaire: PASS");

  // 3. finish the questionnaire, then ask a follow-up: context must carry the rules-engine verdicts
  for (const a of ["25", "female", "Karnataka", "student", "1 lakh", "OBC", "no"]) { await say(a); await p.waitForTimeout(120); }
  await p.waitForTimeout(400);
  seen.length = 0;
  await say("Why am I not eligible for PM Kisan?"); await p.waitForTimeout(900);
  const ctx = JSON.parse(seen[0].messages[0].content.split("App context (JSON, from the rules engine):\n")[1].split("\n\nQuestion:")[0]);
  assert.strictEqual(ctx.profile.state, "Karnataka"); assert.strictEqual(ctx.profile.annual_income_inr, 100000);
  assert(ctx.eligible.length > 0 && ctx.not_eligible.some(x => x.scheme.includes("PM-KISAN") && x.reasons.length), "context has eligible list + PM-KISAN reasons");
  console.log("context carries rules-engine verdicts: PASS | eligible:", ctx.eligible.length, "| not eligible listed:", ctx.not_eligible.length);

  // 4. short scheme name still uses the local explainer (no API call)
  seen.length = 0; await say("pm kisan"); await p.waitForTimeout(400);
  assert.strictEqual(seen.length, 0, "short scheme-name lookups stay local");
  console.log("local explainer unchanged: PASS");

  // 5. XSS: model output is escaped
  ai.setClient({ messages: { create: async () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "<img src=x onerror=window.__x=1> [S1]" }] }) } });
  await say("tell me something about the schemes please"); await p.waitForTimeout(700);
  assert.strictEqual(await p.evaluate(() => window.__x), undefined, "no script injection from model output");
  console.log("output escaping: PASS");

  assert.deepStrictEqual(errs, []);
  await p.screenshot({ path: "ai1.png" });
  await b.close(); server.close(); console.log("ALL PASS");
})().catch(e => { console.error("FAIL:", e.message); process.exit(1); });
