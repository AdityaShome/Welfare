// The "You can also ask me questions…" hint must come BEFORE the first question.
process.env.SAHAYAK_AI = "1";
const assert = require("assert"), { chromium } = require("playwright-core");
const server = require("../serve.js");
const ok = m => console.log("PASS", m);
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const url = "http://127.0.0.1:" + server.address().port + "/";
  const b = await chromium.launch({ channel: "msedge", headless: true });
  const kinds = p => p.$$eval(".msg.bot", e => e.map(x => /Namaste|नमस्ते/.test(x.textContent) ? "greeting" : /ask me questions|प्रश्न पूछ सकते/.test(x.textContent) ? "hint" : /How old are you|आपकी आयु/.test(x.textContent) ? "question" : "other")).then(a => a.filter(k => k !== "other"));   // ignore the "no Hindi voice" notice

  const p = await (await b.newContext()).newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(url); await p.waitForTimeout(1200);
  assert.deepStrictEqual(await kinds(p), ["greeting", "hint", "question"], "first load"); ok("first load: greeting -> hint -> first question");

  await p.click("#langHi"); await p.waitForTimeout(700);
  assert.deepStrictEqual(await kinds(p), ["greeting", "hint", "question"]); assert(/प्रश्न पूछ सकते/.test(await p.textContent("#messages"))); ok("after switching to Hindi: same order, hint in Hindi");
  await p.click("#langEn"); await p.waitForTimeout(700);

  for (const a of ["25", "female", "Karnataka", "student", "1 lakh", "OBC", "no"]) { await p.fill("#input", a); await p.press("#input", "Enter"); await p.waitForTimeout(120); }
  await p.waitForTimeout(600); await p.click(".chip:has-text('Start over')"); await p.waitForTimeout(600);
  assert.deepStrictEqual(await kinds(p), ["greeting", "hint", "question"]); ok("after Start over: greeting -> hint -> first question");

  // a question asked before the hint arrived must not be disturbed: the hint is added once, never duplicated
  assert.strictEqual((await kinds(p)).filter(k => k === "hint").length, 1); ok("hint appears exactly once");

  // assistant off: no hint at all
  for (const k of ["SAHAYAK_AI", "ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENROUTER_API_KEY"]) delete process.env[k];
  const q = await (await b.newContext()).newPage(); await q.goto(url); await q.waitForTimeout(1200);
  assert.deepStrictEqual(await kinds(q), ["greeting", "question"]); ok("assistant off: no hint, just greeting -> question");

  assert.deepStrictEqual(errs, []); await b.close(); server.close(); console.log("ALL PASS");
})().catch(e => { console.error("FAIL:", e.message.split("\n").slice(0, 4).join("\n")); process.exit(1); });
