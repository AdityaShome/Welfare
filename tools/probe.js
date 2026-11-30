const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  const p = await b.newPage();
  await p.goto('https://www.myscheme.gov.in/schemes/pm-kisan', { waitUntil: 'networkidle', timeout: 60000 });
  await p.waitForTimeout(2000);
  const t = await p.evaluate(() => document.querySelector('main')?.innerText || document.body.innerText);
  console.log(t.length); console.log(t.slice(0, 2500));
  await b.close();
})();
