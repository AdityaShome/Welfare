// Scrapes myScheme scheme pages (rendered, like a normal visitor) into ../data/raw/<id>.json
// Usage: node scrape.js [id ...]   (no args = all)
const { chromium } = require('playwright-core');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', 'data', 'raw'); fs.mkdirSync(OUT, { recursive: true });

// id (matches schemes.js) -> [slug guess, search query]
const LIST = {
  pmkisan:['pm-kisan','PM Kisan Samman Nidhi'], pmfby:['pmfby','Pradhan Mantri Fasal Bima Yojana'], kcc:['kcc','Kisan Credit Card'],
  pmkmy:['pm-kmy','Pradhan Mantri Kisan Maandhan'], pmmsy:['pmmsy','Pradhan Mantri Matsya Sampada Yojana'],
  eshram:['e-shram','e-Shram'], pmsym:['pm-sym','Pradhan Mantri Shram Yogi Maandhan'], apy:['apy','Atal Pension Yojana'],
  pmjjby:['pmjjby','Pradhan Mantri Jeevan Jyoti Bima Yojana'], pmsby:['pmsby','Pradhan Mantri Suraksha Bima Yojana'],
  pmjdy:['pmjdy','Pradhan Mantri Jan Dhan Yojana'], pmjay:['ab-pmjay','Ayushman Bharat Pradhan Mantri Jan Arogya Yojana'],
  vayvandana:['ab-pmjay-vvy','Ayushman Vay Vandana'], pmmvy:['pmmvy','Pradhan Mantri Matru Vandana Yojana'],
  pmay:['pmay-u','Pradhan Mantri Awas Yojana'], pmuy:['pmuy','Pradhan Mantri Ujjwala Yojana'],
  nfsa:['nfsa','National Food Security Act ration'], suryaghar:['pmsgmbny','PM Surya Ghar Muft Bijli Yojana'],
  ssy:['ssy','Sukanya Samriddhi Yojana'], mahilasamman:['mssc','Mahila Samman Savings Certificate'],
  standup:['sui','Stand-Up India'], mudra:['pmmy','Pradhan Mantri Mudra Yojana'], pmegp:['pmegp','Prime Minister Employment Generation Programme'],
  svanidhi:['pmsvanidhi','PM Street Vendor AtmaNirbhar Nidhi'], vishwakarma:['pm-vishwakarma','PM Vishwakarma'],
  pmkvy:['pmkvy-stt','Pradhan Mantri Kaushal Vikas Yojana'],
  pmsc:['pmssc','Post Matric Scholarship for Scheduled Castes'], pmst:['pmsst','Post Matric Scholarship for Scheduled Tribes'],
  yasasvi:['pm-yasasvipmsobcebcdnts','PM YASASVI OBC scholarship'], nmmss:['nmmss','National Means cum Merit Scholarship'],
  cssscholar:['cssscheme','Central Sector Scheme of Scholarship for College and University Students'],
  divyangsch:['pmsps','Post Matric Scholarship for Students with Disabilities'],
  ignoaps:['nsap-ignoaps','Indira Gandhi National Old Age Pension Scheme'], scss:['scss','Senior Citizens Savings Scheme'],
  vayoshri:['rvy','Rashtriya Vayoshri Yojana'], igndps:['igndps','Indira Gandhi National Disability Pension Scheme'],
  adip:['adip','Assistance to Disabled Persons for Purchase Fitting of Aids and Appliances'],
  ladli:['lby','Ladli Behna Yojana'], ladki:['mmlby','Mukhyamantri Majhi Ladki Bahin Yojana'], gruhalakshmi:['gl','Gruha Lakshmi'],
  kmut:['kmut','Kalaignar Magalir Urimai Thogai'], pudhumai:['pp','Pudhumai Penn'], rythu:['rb','Rythu Bharosa'],
  kanyashree:['kp','Kanyashree Prakalpa'], lakshmir:['lb','Lakshmir Bhandar'], mahtari:['mvy','Mahtari Vandan Yojana'],
  subhadra:['subhadra','Subhadra Yojana'], kanyasumangala:['ksy','Mukhyamantri Kanya Sumangala'], kanyautthan:['cmkuy','Mukhyamantri Kanya Utthan Yojana'],
  maiyan:['mmsy','Maiyan Samman Yojana'], haryanaold:['oasa','Old Age Samman Allowance Haryana'], keralapension:['sssp','Kerala Social Security Pension']
};

const SECTIONS = ['Details','Benefits','Eligibility','Exclusions','Application Process','Documents Required','Frequently Asked Questions','Sources And References'];
function split(text) {
  const lines = text.split('\n').map(s => s.trim()).filter(Boolean);
  const out = {}; let cur = null;
  const start = lines.lastIndexOf('Details') >= 0 ? lines.indexOf('Details', 10) : 0;
  for (let i = Math.max(start, 0); i < lines.length; i++) {
    const l = lines[i];
    if (SECTIONS.includes(l)) { cur = l; out[cur] = []; } else if (cur) out[cur].push(l);
  }
  for (const k in out) out[k] = out[k].join('\n');
  return out;
}

const STOP=new Set(['the','of','for','and','scheme','yojana','pradhan','mantri','pm','national','programme','program']);
const toks=q=>q.toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w.length>2&&!STOP.has(w));
function score(q,title){const t=(title||'').toLowerCase();const k=toks(q);return k.length?k.filter(w=>t.includes(w)).length/k.length:0;}
async function load(p, slug, q) {
  await p.goto('https://www.myscheme.gov.in/schemes/' + slug, { waitUntil: 'networkidle', timeout: 60000 });
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => ({ t: (document.querySelector('main') || document.body).innerText, h: document.title }));
  if (!(/Eligibility/.test(r.t) && /Documents Required|Benefits/.test(r.t))) return null;
  const sc = score(q, r.h); if (sc < 0.5) { console.log('  title mismatch', slug, '->', r.h); return null; }
  return r;
}
async function viaSearch(p, q) {
  await p.goto('https://www.myscheme.gov.in/search', { waitUntil: 'networkidle', timeout: 60000 });
  const box = p.locator('input[placeholder=Search]').first();
  await box.fill(q); await box.press('Enter'); await p.waitForTimeout(3500);
  const res = await p.evaluate(() => [...document.querySelectorAll('a[href^="/schemes/"]')].map(a => [a.getAttribute('href').replace('/schemes/',''), a.innerText.split(String.fromCharCode(10))[0]]));
  res.sort((a,b)=>score(q,b[1])-score(q,a[1]));
  return res.length && score(q,res[0][1])>=0.5 ? res[0][0] : null;
}

(async () => {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(LIST);
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  const p = await (await b.newContext({ locale: 'en-IN' })).newPage();
  const report = [];
  for (const id of ids) {
    const [slug0, q] = LIST[id]; let slug = slug0, t = null;
    try { t = await load(p, slug, q); } catch (e) {}
    if (!t) { try { const s = await viaSearch(p, q); if (s) { slug = s; t = await load(p, slug, q); } } catch (e) {} }
    if (!t) { console.log('FAIL', id); report.push({ id, ok: false }); continue; }
    const links = await p.evaluate(() => [...document.querySelectorAll('a[href^="http"]')].map(a => a.href).filter(h => !/myscheme\.gov\.in|digilocker|umang|twitter|facebook|instagram|youtube|linkedin/.test(h)));
    const title = t.h; t = t.t;
    const sec = split(t);
    fs.writeFileSync(path.join(OUT, id + '.json'), JSON.stringify({ id, title, source_url: 'https://www.myscheme.gov.in/schemes/' + slug, scraped_on: new Date().toISOString().slice(0, 10), links: [...new Set(links)].slice(0, 8), sections: sec }, null, 1));
    console.log('ok  ', id, slug, '|', title); report.push({ id, ok: true, slug });
    await p.waitForTimeout(1200);
  }
  fs.writeFileSync(path.join(OUT, '_report.json'), JSON.stringify(report, null, 1));
  await b.close();
})();
