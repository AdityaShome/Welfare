const assert = require("assert"), { chromium } = require("playwright-core");
const ok = m => console.log("PASS", m);
(async () => {
  const b = await chromium.launch({ channel: "msedge", headless: true, args: ["--disable-gpu", "--disable-gpu-compositing"] });
  const ctx = await b.newContext({ viewport: { width: 1500, height: 900 } });
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto("file:///D:/Welfare/index.html"); await p.waitForTimeout(900);
  const scrollTo = async y => { await p.evaluate(v => scrollTo({ top: v, behavior: "instant" }), y); await p.waitForTimeout(250); };
  const poses = () => p.$$eval("#rail .fl-in", e => e.map(x => x.style.transform));
  const rects = () => p.$$eval("#rail .fl", e => e.map(x => { const r = x.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }));

  // 1. exists, small, light
  const info = await p.evaluate(() => ({ objs: document.querySelectorAll("#rail .fl").length, nodes: document.querySelectorAll("#rail *").length, pe: getComputedStyle(document.querySelector("#rail")).pointerEvents, pos: getComputedStyle(document.querySelector("#rail")).position }));
  assert.strictEqual(info.objs, 6); assert(info.nodes <= 45, "light: " + info.nodes + " elements"); assert.strictEqual(info.pe, "none"); assert.strictEqual(info.pos, "fixed");
  ok(`${info.objs} 3D objects, only ${info.nodes} elements in total, fixed to the viewport, click-through`);

  // 2. always visible, at the top, middle and bottom of the page
  const seen = {};
  for (const [name, y] of [["top", 0], ["middle", 1800], ["bottom", 99999]]) {
    await scrollTo(y); const rs = await rects(); seen[name] = await poses();
    assert(rs.every(r => r.l >= 1500 - 100 && r.r <= 1500 + 2 && r.t >= 0 && r.b <= 900), `all six inside the viewport at ${name}: ` + JSON.stringify(rs.find(r => !(r.l >= 1400 && r.r <= 1502 && r.t >= 0 && r.b <= 900))));
  }
  ok("all six stay inside the viewport at the top, middle and bottom of the page");

  // 3. they move with scroll
  const moved = seen.top.filter((t, i) => t !== seen.middle[i] && seen.middle[i] !== seen.bottom[i]).length;
  assert.strictEqual(moved, 6, "every object has a different pose at each scroll position"); ok("every object tumbles to a different pose as you scroll");
  await scrollTo(1800); const a1 = await poses(); await scrollTo(0); await scrollTo(1800); assert.deepStrictEqual(await poses(), a1, "same scroll position -> same pose (pure function of scroll)"); ok("pose depends only on scroll position (no hidden state or drift)");

  // 4. lightweight by construction: no animations, no will-change, no filters
  await scrollTo(600);
  const cost = await p.evaluate(() => ({ anims: document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest("#rail")).length,
    bad: [...document.querySelectorAll("#rail, #rail *")].filter(e => { const c = getComputedStyle(e); return (c.willChange && c.willChange !== "auto") || (c.filter && c.filter !== "none") || (c.backdropFilter && c.backdropFilter !== "none"); }).length }));
  assert.strictEqual(cost.anims, 0, "no running CSS animations"); assert.strictEqual(cost.bad, 0, "no will-change / filter / backdrop-filter"); ok("no running animations, no will-change, no filters, no backdrop-blur");

  // 5. never covers content
  const gap = await p.evaluate(() => { const rl = document.querySelector("#rail .fl").getBoundingClientRect().left; return Math.min(...[...document.querySelectorAll(".hero, .chat, .right, .scheme-grid, .panel")].filter(e => e.offsetParent).map(e => rl - e.getBoundingClientRect().right)); });
  assert(gap >= -1, "content ends before the rail starts (gap " + gap.toFixed(0) + "px)"); ok(`content never goes under the rail (smallest gap ${gap.toFixed(0)}px)`);

  // 6. frame cost while scrolling (software rendering): with vs without the rail
  const frames = async () => p.evaluate(async () => {
    const dts = []; let last = performance.now();
    for (let i = 0; i < 90; i++) { window.scrollTo(0, i * 40); await new Promise(r => requestAnimationFrame(r)); const n = performance.now(); dts.push(n - last); last = n; }
    dts.shift(); dts.sort((a, b) => a - b); return { avg: dts.reduce((a, c) => a + c, 0) / dts.length, p95: dts[Math.floor(dts.length * .95)] };
  });
  await scrollTo(0); const withRail = await frames();
  await p.evaluate(() => { document.querySelector("#rail").style.display = "none"; dispatchEvent(new Event("resize")); }); await scrollTo(0); const without = await frames();
  console.log(`   frame time while scrolling (no GPU): with rail avg ${withRail.avg.toFixed(1)}ms / p95 ${withRail.p95.toFixed(1)}ms; without rail avg ${without.avg.toFixed(1)}ms / p95 ${without.p95.toFixed(1)}ms`);
  assert(withRail.avg < 34, "stays smooth in software rendering"); ok("smooth while scrolling even with the GPU disabled");
  await p.evaluate(() => { document.querySelector("#rail").style.display = ""; dispatchEvent(new Event("resize")); });

  // 7. reduced motion: objects stay put
  const rm = await (await b.newContext({ viewport: { width: 1500, height: 900 }, reducedMotion: "reduce" })).newPage();
  await rm.goto("file:///D:/Welfare/index.html"); await rm.waitForTimeout(700);
  const r0 = await rm.$$eval("#rail .fl-in", e => e.map(x => x.style.transform)); await rm.evaluate(() => scrollTo({ top: 2000, behavior: "instant" })); await rm.waitForTimeout(300);
  assert.deepStrictEqual(await rm.$$eval("#rail .fl-in", e => e.map(x => x.style.transform)), r0); ok("'reduce motion' users: objects stay still");

  // 8. narrow screens: rail hidden, no gutter wasted
  const nw = await (await b.newContext({ viewport: { width: 1000, height: 800 } })).newPage(); await nw.goto("file:///D:/Welfare/index.html"); await nw.waitForTimeout(600);
  assert.strictEqual(await nw.$eval("#rail", e => getComputedStyle(e).display), "none"); ok("narrow screens: rail hidden");

  assert.deepStrictEqual(errs, []);
  await scrollTo(0); await p.screenshot({ path: "rail_top.png" }); await scrollTo(1700); await p.screenshot({ path: "rail_mid.png" });
  await b.close(); console.log("ALL PASS");
})().catch(e => { console.error("FAIL:", e.message.split("\n").slice(0, 4).join("\n")); process.exit(1); });
