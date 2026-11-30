const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('file:///D:/Welfare/index.html');
  const say = async t => { await p.fill('#input', t); await p.press('#input', 'Enter'); await p.waitForTimeout(150); };
  for (const a of ['34', 'female', 'Maharashtra', 'farmer', '2 lakh', 'OBC', 'no']) await say(a);
  await p.waitForTimeout(300);
  const names = await p.$$eval('.card.ok .ctitle', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
  const nots = await p.$$eval('details.no summary', e => e.length);
  console.log('ELIGIBLE (' + names.length + '):\n - ' + names.join('\n - '));
  console.log('NOT ELIGIBLE cards:', nots);
  console.log('first not-eligible reasons:', await p.$$eval('details.no', e => e.slice(0, 2).map(x => x.innerText.replace(/\s+/g, ' ').slice(0, 220))));
  await say('why not pm kisan'); await say('ladki bahin');
  console.log('last bot msg:', (await p.$$eval('.msg.bot', e => e.at(-1).innerText.replace(/\s+/g, ' '))).slice(0, 200));
  // Hindi run
  await p.click('#lang'); await p.waitForTimeout(200);
  for (const a of ['६५', 'पुरुष', 'उत्तर प्रदेश', 'सेवानिवृत्त', '८०००० ', 'सामान्य', 'नहीं']) await say(a);
  const hi = await p.$$eval('.card.ok .ctitle', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
  console.log('HINDI eligible (' + hi.length + '):', hi.join(' | '));
  console.log('ERRORS:', errs);
  await b.close();
})();
