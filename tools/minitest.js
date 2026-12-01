const assert = require("assert"), { chromium } = require("playwright-core");
const ok = m => console.log("PASS", m);
const FAKE_SR = `class FakeSR { start(){ setTimeout(() => { this.onstart && this.onstart(); }, 20); } abort(){} }
  window.SpeechRecognition = window.webkitSpeechRecognition = FakeSR;`;
(async () => {
  const b = await chromium.launch({ channel: "msedge", headless: true, args: ["--disable-gpu"] });
  const ctx = await b.newContext({ viewport: { width: 1500, height: 900 } }); await ctx.addInitScript(FAKE_SR);
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto("file:///D:/Welfare/index.html"); await p.waitForTimeout(900);
  const to = async y => { await p.evaluate(v => scrollTo({ top: v, behavior: "instant" }), y); await p.waitForTimeout(450); };
  const tap = async sel => { const c = await p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, hit = document.elementFromPoint(x, y); return { x, y, ok: !!hit && (hit.closest(s) !== null) }; }, sel); assert(c.ok, sel + " is not covered by anything else"); await p.mouse.click(c.x, c.y); };
  const state = () => p.evaluate(() => { const m = document.querySelector("#mini"), cs = getComputedStyle(m), r = m.getBoundingClientRect(); return { vis: cs.visibility, op: cs.opacity, top: r.top, bottom: r.bottom, left: r.left, right: r.right, text: m.querySelector(".mtitle").textContent.replace(/\s+/g, " ").trim() }; });

  // 1. hidden while the big banner is on screen
  assert.strictEqual((await state()).vis, "hidden"); const h0 = await p.evaluate(() => document.documentElement.scrollHeight); ok("hidden while the big banner is on screen");

  // 2. visible at every depth, in the right place, never covering the controls
  for (const [name, y] of [["just past the banner", 420], ["middle", 2000], ["bottom", 99999]]) {
    await to(y); const s = await state();
    assert(s.vis === "visible" && Number(s.op) > 0.9, `visible ${name}`); assert(/Your Personal\s+Welfare Scheme Finder/.test(s.text), "shows the banner title: " + s.text);
    assert(s.top >= 0 && s.bottom <= 900 && s.left >= 0 && s.right <= 1500, "inside the viewport");
    const ctrl = await p.evaluate(() => Math.max(...["#q", "#langEn", "#loginBtn"].map(sel => { const e = document.querySelector(sel); return e && e.offsetParent ? e.getBoundingClientRect().bottom : 0; })));
    assert(s.top >= ctrl - 8, `${name}: the slim bar sits below the search/language/login controls (bar top ${s.top.toFixed(0)}, controls bottom ${ctrl.toFixed(0)})`);
  }
  ok("stays on screen at every scroll depth, showing \"Your Personal Welfare Scheme Finder\", below (not over) the top controls");

  // 3. appearing causes no layout shift
  await to(420); assert.strictEqual(await p.evaluate(() => document.documentElement.scrollHeight), h0, "page height unchanged when the bar appears"); ok("no layout shift when it appears (page height identical)");

  // 4. progress counter follows the chat
  await to(0); const say = async t => { await p.fill("#input", t); await p.press("#input", "Enter"); await p.waitForTimeout(140); };
  await say("34"); await say("female"); await to(420); assert.strictEqual((await p.textContent("#mprog")).trim(), "2/7");
  await to(0); for (const a of ["Karnataka", "student", "1 lakh", "OBC", "no"]) await say(a); await p.waitForTimeout(700); await to(420);
  assert.strictEqual((await p.textContent("#mprog")).trim(), "7/7"); assert(await p.$eval("#mprog", e => e.classList.contains("full"))); ok("progress counter: 2/7 then 7/7 (turns green)");

  // 5. buttons
  await to(3000); await tap("#mChat"); await p.waitForTimeout(1200);
  const gap = await p.evaluate(() => document.querySelector(".chat").getBoundingClientRect().top - document.querySelector("#mini").getBoundingClientRect().bottom);
  assert(gap >= -2, "chat panel is not hidden under the slim bar (gap " + gap.toFixed(0) + "px)"); ok("💬 Chat jumps to the chat panel, fully visible below the bar");
  await tap("#mMic"); await p.waitForTimeout(500); assert(await p.$eval("#mMic", e => e.classList.contains("on")) && await p.$eval("#mic", e => e.classList.contains("on"))); await tap("#mMic"); await p.waitForTimeout(300);
  assert(!(await p.$eval("#mMic", e => e.classList.contains("on")))); ok("🎤 toggles voice mode from the slim bar and mirrors its on/off state");
  await tap("#mTop"); await p.waitForTimeout(1500); assert((await p.evaluate(() => scrollY)) < 5 && (await state()).vis === "hidden"); ok("↑ returns to the top and the bar hides again");

  // 6. anchors land below the bar, Hindi text
  await to(420); await p.click("nav a[data-nav=schemes]"); await p.waitForTimeout(1500);
  const land = await p.evaluate(() => document.querySelector("#schemes h2").getBoundingClientRect().top - document.querySelector("#mini").getBoundingClientRect().bottom); assert(land >= -2, "section heading lands below the bar (" + land.toFixed(0) + "px)"); ok("menu links scroll so headings land below the slim bar");
  await p.click("#langHi"); await p.waitForTimeout(500); const hi = await state(); assert(/आपका अपना\s+कल्याण योजना खोजक/.test(hi.text) && hi.vis === "visible"); await p.click("#langEn"); ok("title switches to Hindi (आपका अपना कल्याण योजना खोजक)");

  // 7. narrow screens
  const nw = await (await b.newContext({ viewport: { width: 700, height: 800 } })).newPage(); await nw.goto("file:///D:/Welfare/index.html"); await nw.waitForTimeout(700);
  await nw.evaluate(() => scrollTo({ top: 900, behavior: "instant" })); await nw.waitForTimeout(500);
  const n = await nw.evaluate(() => ({ vis: getComputedStyle(document.querySelector("#mini")).visibility, overflow: document.documentElement.scrollWidth > innerWidth, em: getComputedStyle(document.querySelector(".mtitle em")).display }));
  assert(n.vis === "visible" && !n.overflow && n.em === "none"); ok("narrow screen: bar still shows (compact), no horizontal scrolling");

  assert.deepStrictEqual(errs, []);
  await to(1700); await p.screenshot({ path: "mini_mid.png" });
  await b.close(); console.log("ALL PASS");
})().catch(e => { console.error("FAIL:", e.message.split("\n").slice(0, 4).join("\n")); process.exit(1); });
