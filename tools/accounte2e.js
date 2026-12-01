// Browser end-to-end: accounts + saved profile + tolerant voice answers. Real server, temp store, Microsoft Edge.
const os = require("os"), fs = require("fs"), path = require("path"), assert = require("assert");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sahayak-e2e-"));
process.env.SAHAYAK_STORE = path.join(tmp, "store.json");
const { chromium } = require("playwright-core");
const server = require("../serve.js");
const ok = m => console.log("PASS", m);

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const url = "http://127.0.0.1:" + server.address().port + "/";
  const b = await chromium.launch({ channel: "msedge", headless: true });
  const ctx = await b.newContext({ viewport: { width: 1500, height: 950 } });
  const p = await ctx.newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => d.accept());
  await p.goto(url); await p.waitForTimeout(900);
  const say = async t => { await p.fill("#input", t); await p.press("#input", "Enter"); await p.waitForTimeout(140); };
  const visible = sel => p.$eval(sel, e => !e.hidden && getComputedStyle(e).display !== "none");

  // 1. logged out
  assert(await visible("#loginBtn") && !(await visible("#userMenu"))); assert(/Log in to save/i.test(await p.textContent("#profileBody")));
  ok("logged out: Login button + profile prompt");

  // 2. register through the modal
  await p.click("#loginBtn"); assert(await visible("#authModal"));
  await p.click("#tabReg"); await p.fill("#authName", "Asha Kumari"); await p.fill("#authEmail", "asha@example.com"); await p.fill("#authPass", "a long password 1");
  await p.click("#authGo"); await p.waitForTimeout(700);
  assert(!(await visible("#authModal")) && (await visible("#userMenu")) && !(await visible("#loginBtn")));
  assert.strictEqual((await p.textContent("#avatarBtn")).trim(), "A"); ok("register: modal closes, avatar shows initial");

  // 3. wrong-looking inputs are rejected with a message (duplicate email)
  await p.click("#avatarBtn"); await p.click("#ddLogout"); await p.waitForTimeout(400);
  await p.click("#loginBtn"); await p.click("#tabReg"); await p.fill("#authName", "X"); await p.fill("#authEmail", "asha@example.com"); await p.fill("#authPass", "another password");
  await p.click("#authGo"); await p.waitForTimeout(500);
  assert(/already exists/i.test(await p.textContent("#authErr"))); ok("duplicate email shows a clear error");
  await p.click("#tabLogin"); await p.fill("#authEmail", "asha@example.com"); await p.fill("#authPass", "wrong password!"); await p.click("#authGo"); await p.waitForTimeout(500);
  assert(/Wrong email or password/i.test(await p.textContent("#authErr"))); ok("wrong password shows a clear error");
  await p.fill("#authPass", "a long password 1"); await p.click("#authGo"); await p.waitForTimeout(700);
  assert(await visible("#userMenu")); ok("login works");

  // 4. answer the questions with messy, speech-style phrases
  for (const a of ["twenty five", "Mail", "karnataka", "student", "one lakh", "O B C", "I don't have"]) await say(a);
  await p.waitForTimeout(900);
  assert(await p.$$eval(".card.ok", e => e.length) > 3, "results shown");
  const prog = await p.$$eval("#prog span.done", e => e.length); assert.strictEqual(prog, 5); ok("messy answers understood: 'twenty five' / 'Mail' / 'one lakh' / 'O B C' / \"I don't have\"");

  // 5. saved automatically; survives a reload
  await p.reload(); await p.waitForTimeout(900);
  assert(await visible("#userMenu"), "still logged in after reload");
  assert.strictEqual(await p.inputValue("#pAge"), "25"); assert.strictEqual(await p.inputValue("#pGender"), "male"); assert.strictEqual(await p.inputValue("#pState"), "KA");
  assert.strictEqual(await p.inputValue("#pOcc"), "student"); assert.strictEqual(await p.inputValue("#pIncome"), "100000"); assert.strictEqual(await p.inputValue("#pCat"), "obc"); assert.strictEqual(await p.inputValue("#pDis"), "no");
  ok("profile auto-saved and still there after reload (session cookie)");
  assert(/1 \S*scheme|scheme\(s\)/.test(await p.textContent("#histList")) || (await p.$$eval("#histList .hist", e => e.length)) === 1); ok("history stored in the account");

  // 6. "Use my saved profile" in the chat
  assert(await visible("#useProfile")); await p.click("#useProfile"); await p.waitForTimeout(700);
  assert(await p.$$eval(".card.ok", e => e.length) > 3); assert(/saved profile/i.test((await p.$$eval(".msg.me", e => e.at(-1).textContent)))); ok("'Use my saved profile' skips the questions and shows results");

  // 7. edit the profile and use it
  await p.fill("#pAge", "70"); await p.click("#pForm .primary"); await p.waitForTimeout(600);
  assert.strictEqual(await p.inputValue("#pAge"), "70");
  await p.click("#pFind"); await p.waitForTimeout(1200);
  assert(await p.$$eval(".card.ok .ctitle", e => e.some(x => /Vay Vandana|Senior|Old Age|Vayoshri/i.test(x.textContent))), "age 70 now matches senior schemes"); ok("edited profile saved and used (age 70 -> senior-citizen schemes)");

  // 8. Hindi labels
  await p.click("#langHi"); await p.waitForTimeout(500);
  assert(/नाम/.test(await p.textContent("#pForm")) && /प्रोफ़ाइल/.test(await p.textContent("nav"))); await p.click("#langEn"); await p.waitForTimeout(400); ok("profile section switches to Hindi and back");

  // 9. logout -> guest again
  await p.click("#avatarBtn"); await p.click("#ddLogout"); await p.waitForTimeout(500);
  assert(await visible("#loginBtn") && /Log in to save/i.test(await p.textContent("#profileBody"))); ok("logout returns to guest view");
  await p.reload(); await p.waitForTimeout(700); assert(await visible("#loginBtn")); ok("session is really gone after logout + reload");

  // 10. delete account
  await p.click("#loginBtn"); await p.fill("#authEmail", "asha@example.com"); await p.fill("#authPass", "a long password 1"); await p.click("#authGo"); await p.waitForTimeout(700);
  await p.fill("#pDelPw", "wrong"); await p.click("#pDelete"); await p.waitForTimeout(500); assert(/Wrong email or password/i.test(await p.textContent("#pDelErr")));
  await p.fill("#pDelPw", "a long password 1"); await p.click("#pDelete"); await p.waitForTimeout(600);
  assert(await visible("#loginBtn")); ok("delete account needs the password and logs out");
  await p.click("#loginBtn"); await p.fill("#authEmail", "asha@example.com"); await p.fill("#authPass", "a long password 1"); await p.click("#authGo"); await p.waitForTimeout(500);
  assert(/Wrong email or password/i.test(await p.textContent("#authErr"))); ok("deleted account can no longer log in");

  // 11. VOICE: first recogniser guess is garbage, the second alternative is right
  const vctx = await b.newContext(); const vp = await vctx.newPage();
  await vp.addInitScript(`
    window.__says = [["thirty four"], ["banana", "fe male", "female"], ["Karnataka"]];
    class FakeSR { start(){ setTimeout(()=>{ this.onstart&&this.onstart(); const alts=__says.shift(); if(alts){ const ev={resultIndex:0,results:[Object.assign(alts.map(t=>({transcript:t})),{isFinal:true})]}; this.onresult(ev);} setTimeout(()=>this.onend&&this.onend(),40); },30);} abort(){} }
    window.SpeechRecognition = window.webkitSpeechRecognition = FakeSR;
    window.SpeechSynthesisUtterance = function(t){ this.text=t; };
    Object.defineProperty(window,'speechSynthesis',{value:{cancel(){},getVoices(){return[]},speak(u){ setTimeout(()=>u.onend&&u.onend(),60); }}});`);
  await vp.goto(url); await vp.waitForTimeout(700); await vp.click("#mic"); await vp.waitForTimeout(3500);
  const answers = await vp.$$eval(".msg.me", e => e.map(x => x.textContent));
  console.log("   voice answers accepted:", JSON.stringify(answers));
  assert.deepStrictEqual(answers.slice(0, 3), ["thirty four", "fe male", "Karnataka"], "picked the alternative that the current question understands");
  assert.strictEqual(await vp.$$eval("#prog span.done", e => e.length), 2, "age + state chips lit (gender has no chip)"); ok("voice: picks the right transcription alternative (garbage first guess ignored)");

  assert.deepStrictEqual(errs, [], "no page errors");
  await b.close(); server.close(); fs.rmSync(tmp, { recursive: true, force: true }); console.log("ALL PASS");
})().catch(e => { console.error("FAIL:", e.message.split("\n").slice(0, 4).join("\n")); process.exit(1); });
