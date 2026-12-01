// Hindi speech-output notice: no Hindi voice / Hindi voice present / voices that load late / voices that never load.
const assert = require("assert"), { chromium } = require("playwright-core");
const ok = m => console.log("PASS", m);
const MOCK = (voices, lateMs) => `
  window.__spoken = []; window.__recStarts = 0;
  const all = ${JSON.stringify(voices)}; let ready = ${lateMs === null ? "false" : lateMs === 0 ? "true" : "false"};
  const listeners = [];
  const synth = { getVoices: () => (ready ? all : []), cancel(){}, addEventListener(t, f){ if (t === 'voiceschanged') listeners.push(f); },
    speak(u){ window.__spoken.push({ text: u.text, lang: u.lang, voice: u.voice && u.voice.name }); setTimeout(() => u.onend && u.onend(), 30); } };
  ${typeof lateMs === "number" && lateMs > 0 ? `setTimeout(() => { ready = true; listeners.splice(0).forEach(f => f()); }, ${lateMs});` : ""}
  Object.defineProperty(window, 'speechSynthesis', { value: synth });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  class FakeSR { start(){ window.__recStarts++; setTimeout(() => { this.onstart && this.onstart(); setTimeout(() => this.onend && this.onend(), 40); }, 20); } abort(){} }
  window.SpeechRecognition = window.webkitSpeechRecognition = FakeSR;`;
const EN = [{ name: "Microsoft Heera - English (India)", lang: "en-IN" }, { name: "Microsoft Ravi - English (India)", lang: "en-IN" }];
const HI = [...EN, { name: "Microsoft Swara - Hindi (India)", lang: "hi-IN" }];

(async () => {
  const b = await chromium.launch({ channel: "msedge", headless: true });
  const run = async (voices, lateMs, fn) => {
    const ctx = await b.newContext(); await ctx.addInitScript("localStorage.setItem('tts','on');"); await ctx.addInitScript(MOCK(voices, lateMs));
    const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.goto("file:///D:/Welfare/index.html"); await p.waitForTimeout(700); await fn(p); assert.deepStrictEqual(errs, []); await ctx.close();
  };
  const notices = p => p.$$eval(".msg.bot", e => e.filter(x => /Hindi voice|हिन्दी आवाज़/.test(x.textContent)).length);
  const hindiSpoken = p => p.evaluate(() => window.__spoken.filter(s => /[\u0900-\u097F]/.test(s.text)).length);

  // A. English-only voices (this machine): switch to Hindi
  await run(EN, 0, async p => {
    assert.strictEqual(await notices(p), 0, "no notice in English mode");
    assert((await p.evaluate(() => window.__spoken.length)) > 0, "English is spoken normally");
    await p.click("#langHi"); await p.waitForTimeout(900);
    assert.strictEqual(await notices(p), 1, "notice appears once"); assert.strictEqual(await hindiSpoken(p), 0, "never tries to speak Devanagari without a Hindi voice");
    const txt = await p.$$eval(".msg.bot", e => e.find(x => /हिन्दी आवाज़/.test(x.textContent)).textContent); assert(/Speech → Manage voices → Add voices → Hindi/.test(txt) && /माइक/.test(txt));
    for (const a of ["34", "female"]) { await p.fill("#input", a); await p.press("#input", "Enter"); await p.waitForTimeout(200); }
    assert.strictEqual(await notices(p), 1, "not repeated on later messages"); assert.strictEqual(await hindiSpoken(p), 0);
    assert((await p.$$eval(".msg.bot", e => e.at(-1).textContent)).includes("राज्य"), "the conversation continues on screen in Hindi");
    ok("no Hindi voice: one clear notice with install steps, nothing garbled is spoken, chat continues in Hindi");
    // listening carries on in voice mode even though nothing can be spoken
    await p.click("#mic"); await p.waitForTimeout(400); const s0 = await p.evaluate(() => window.__recStarts);
    await p.fill("#input", "karnataka"); await p.press("#input", "Enter"); await p.waitForTimeout(1500);
    assert((await p.evaluate(() => window.__recStarts)) > s0, "mic keeps re-listening after each question");
    ok("voice mode keeps listening in Hindi even without a Hindi voice");
    await p.click("#langEn"); await p.waitForTimeout(700); assert((await p.evaluate(() => window.__spoken.filter(s => !/[\u0900-\u097F]/.test(s.text)).length)) > 1, "back to English: speaking resumes"); ok("switching back to English speaks again");
  });

  // B. Hindi voice present
  await run(HI, 0, async p => {
    await p.click("#langHi"); await p.waitForTimeout(900);
    assert.strictEqual(await notices(p), 0, "no notice when a Hindi voice exists");
    const sp = await p.evaluate(() => window.__spoken.filter(s => /[\u0900-\u097F]/.test(s.text))); assert(sp.length > 0 && sp.every(s => s.lang === "hi-IN" && /Swara/.test(s.voice)), "spoken with the Hindi voice");
    ok("Hindi voice present: no notice, Hindi spoken with that voice (hi-IN)");
  });

  // C. voices arrive late
  await run(HI, 600, async p => {
    await p.click("#langHi"); await p.waitForTimeout(1600);
    assert.strictEqual(await notices(p), 0, "no false alarm while voices are still loading"); assert((await hindiSpoken(p)) > 0, "speaks once the voices load");
    ok("voices that load late: no false notice, Hindi spoken once available");
  });

  // D. voices never load
  await run([], null, async p => {
    await p.click("#langHi"); await p.waitForTimeout(2600);
    assert.strictEqual(await notices(p), 1, "after the wait, the notice appears"); assert.strictEqual(await hindiSpoken(p), 0);
    ok("no voices at all: notice after a short wait, nothing spoken");
  });

  await b.close(); console.log("ALL PASS");
})().catch(e => { console.error("FAIL:", e.message.split("\n").slice(0, 4).join("\n")); process.exit(1); });
