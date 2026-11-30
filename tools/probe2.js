const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  await p.goto('https://www.myscheme.gov.in/search', { waitUntil: 'networkidle', timeout: 60000 });
  await p.waitForTimeout(2000);
  console.log(await p.evaluate(() => [...document.querySelectorAll('input,[role=combobox],[role=searchbox],[contenteditable]')].filter(i => i.offsetParent && i.type !== 'checkbox').map(i => i.tagName + '|' + i.type + '|' + i.placeholder + '|' + i.id + '|' + i.getAttribute('aria-label'))));
  for (const u of ['?keyword=Ladli%20Behna', '?q=Ladli%20Behna']) {
    await p.goto('https://www.myscheme.gov.in/search' + u, { waitUntil: 'networkidle' }); await p.waitForTimeout(3000);
    console.log(u, await p.evaluate(() => [...document.querySelectorAll('a[href^="/schemes/"]')].slice(0, 4).map(a => a.getAttribute('href'))));
  }
  await b.close();
})();
