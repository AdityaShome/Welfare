const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  const p = await b.newPage();
  for (const s of ['pm-kisan','mvy']) {
    await p.goto('https://www.myscheme.gov.in/schemes/' + s, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
    console.log(s, JSON.stringify(await p.evaluate(() => ({ dt: document.title, h: [...document.querySelectorAll('h1,h2')].map(e => e.tagName + ':' + e.innerText).slice(0, 4), og: document.querySelector('meta[property="og:title"]')?.content }))));
  }
  await b.close();
})();
