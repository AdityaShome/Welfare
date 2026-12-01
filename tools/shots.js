const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-gpu', '--disable-gpu-compositing'] });
  const p = await b.newPage({ viewport: { width: 1672, height: 940 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('file:///D:/Welfare/index.html'); await p.waitForTimeout(1800);
  const say = async t => { await p.fill('#input', t); await p.press('#input', 'Enter'); await p.waitForTimeout(120); };
  await p.screenshot({ path: 'shot1.png' });
  for (const a of ['25', 'female', 'Karnataka', 'student', '1 lakh', 'OBC', 'no']) await say(a);
  await p.waitForTimeout(400); await p.screenshot({ path: 'shot2.png' });
  await p.evaluate(() => scrollTo({top:1100,behavior:'instant'})); await p.waitForTimeout(900); await p.screenshot({ path: 'shot3.png' });
  await p.evaluate(() => scrollTo({top:99999,behavior:'instant'})); await p.waitForTimeout(900); await p.screenshot({ path: 'shot4.png' });
  const t = await p.evaluate(() => ({ hero: document.querySelector('#heroScene .stage').style.transform, side: document.querySelector('#sideScene .stage').style.transform, cubes: document.querySelectorAll('.cube').length }));
  console.log(t, 'ERRORS:', errs);
  await b.close();
})();
