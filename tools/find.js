// node find.js "query one" "query two" ...  -> prints top myScheme search results (slug | title)
const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  for (const q of process.argv.slice(2)) {
    await p.goto('https://www.myscheme.gov.in/search', { waitUntil: 'networkidle', timeout: 60000 });
    const box = p.locator('input[placeholder=Search]').first();
    await box.fill(q); await box.press('Enter'); await p.waitForTimeout(3500);
    const res = await p.evaluate(() => [...document.querySelectorAll('a[href^="/schemes/"]')].map(a => a.getAttribute('href').replace('/schemes/', '') + ' | ' + a.innerText.split(String.fromCharCode(10))[0]));
    console.log('## ' + q); res.slice(0, 6).forEach(r => console.log('   ' + r));
  }
  await b.close();
})();
