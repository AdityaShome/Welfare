const { chromium } = require('playwright-core');
const MOCK = `
  window.__log = []; window.__mode = 'ok'; window.__says = ['34', 'female'];
  class FakeSR {
    start() {
      __log.push('start:' + this.lang);
      setTimeout(() => {
        this.onstart && this.onstart();
        if (__mode === 'denied') { this.onerror({ error: 'not-allowed' }); this.onend && this.onend(); return; }
        const t = __says.shift();
        if (t) {
          const ev = { resultIndex: 0, results: [Object.assign([{ transcript: t }], { isFinal: true })] };
          this.onresult(ev); this.onresult(ev); this.onresult(ev);          // deliver the SAME result 3 times
        }
        setTimeout(() => this.onend && this.onend(), 50);
      }, 30);
    }
    abort() { __log.push('abort'); }
  }
  window.SpeechRecognition = window.webkitSpeechRecognition = FakeSR;
  // fake TTS: finishes immediately
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  const synth = { cancel() {}, getVoices() { return []; }, speak(u) { __log.push('tts'); setTimeout(() => u.onend && u.onend(), 80); } };
  Object.defineProperty(window, 'speechSynthesis', { value: synth });
`;
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(MOCK);
  await p.goto('http://localhost:5173/'); await p.waitForTimeout(600);

  await p.click('#mic'); await p.waitForTimeout(2500);
  const mine = await p.$$eval('.msg.me', e => e.map(x => x.textContent));
  console.log('answers submitted:', mine, '(expect ["34","female"] — each once despite 3x duplicate delivery)');
  console.log('mic button ON (hands-free):', await p.$eval('#mic', e => e.classList.contains('on')));
  console.log('listen restarts:', (await p.evaluate(() => __log)).filter(x => x.startsWith('start')).length, '(>1 = it re-listens after each question)');

  await p.click('#mic'); await p.waitForTimeout(300);
  console.log('after 2nd tap mic OFF:', !(await p.$eval('#mic', e => e.classList.contains('on'))));

  // denied permission -> clear message
  await p.evaluate(() => { __mode = 'denied'; }); await p.click('#mic'); await p.waitForTimeout(800);
  const last = await p.$$eval('.msg.bot', e => e.at(-1).textContent);
  console.log('denied message:', last.slice(0, 110));
  console.log('ERRORS:', errs);
  await b.close();
})();
