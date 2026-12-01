const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--disable-gpu'] });
  const p = await b.newPage({ viewport: { width: 1672, height: 940 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///D:/Welfare/index.html'); await p.waitForTimeout(800);
  for (const y of [0, 2200, 99999]) {
    await p.evaluate(v => scrollTo({ top: v, behavior: 'instant' }), y); await p.waitForTimeout(300);
    console.log('scrollY', y, '-> active nav:', await p.$eval('nav a.on', e => e.dataset.nav));
  }
  // Hindi + search + history
  await p.click('#langHi'); await p.waitForTimeout(300);
  console.log('hindi nav:', await p.$$eval('nav a span', e => e.map(x => x.textContent).join(', ')));
  await p.fill('#q', 'किसान'); await p.waitForTimeout(300);
  console.log('search "किसान" ->', await p.$$eval('#schemeGrid .ctitle', e => e.length), 'cards');
  console.log('ERRORS:', errs);
  await p.screenshot({ path: 'shot5.png' });
  await b.close();
})();
