// Polite, minimal scraper for public myScheme pages, used by the daily Scheme Watch agent.
// It drives a real headless browser (Edge or Chrome installed on this computer), like a normal visitor:
// one page at a time, with a pause between requests, public pages only.
const SECTIONS = ["Benefits", "Eligibility", "Exclusions", "Application Process", "Documents Required"];
const BASE = "https://www.myscheme.gov.in";
const PAUSE_MS = 1200;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SLUG = /^[a-z0-9][a-z0-9._-]{0,80}$/i;        // slugs come from the site; never build URLs from anything else

async function launch() {
  const { chromium } = require("playwright-core");
  const channels = process.env.SAHAYAK_BROWSER ? [process.env.SAHAYAK_BROWSER] : ["msedge", "chrome"];
  let last;
  for (const channel of channels) { try { return await chromium.launch({ channel, headless: true }); } catch (e) { last = e; } }
  const err = new Error("browser_unavailable"); err.cause = last; throw err;
}

function splitSections(text) {
  const lines = text.split("\n").map(s => s.trim()).filter(Boolean), out = {}; let cur = null;
  for (const l of lines) {
    if (SECTIONS.includes(l) || l === "Details" || l === "Frequently Asked Questions" || l === "Sources And References") { cur = l; out[cur] = []; } else if (cur) out[cur].push(l);
  }
  for (const k of Object.keys(out)) out[k] = out[k].join("\n");
  return out;
}

/* A session reuses one browser for the whole run. */
async function session() {
  const browser = await launch();
  const page = await (await browser.newContext({ locale: "en-IN" })).newPage();
  let last = 0;
  const polite = async () => { const wait = last + PAUSE_MS - Date.now(); if (wait > 0) await sleep(wait); last = Date.now(); };
  return {
    /** search box -> [{slug, title}] (top `max`) */
    async search(query, max = 8) {
      await polite();
      await page.goto(BASE + "/search", { waitUntil: "networkidle", timeout: 60000 });
      const box = page.locator("input[placeholder=Search]").first();
      await box.fill(String(query).slice(0, 80)); await box.press("Enter"); await page.waitForTimeout(3500);
      const hits = await page.evaluate(() => [...document.querySelectorAll('a[href^="/schemes/"]')]
        .map(a => ({ href: a.getAttribute("href"), title: a.innerText.split("\n")[0].trim() })));
      const seen = new Set(), out = [];
      for (const h of hits) { const slug = h.href.replace("/schemes/", ""); if (SLUG.test(slug) && h.title && !seen.has(slug)) { seen.add(slug); out.push({ slug, title: h.title }); } }
      return out.slice(0, max);
    },
    /** one scheme page -> { slug, title, url, sections } or null */
    async fetch(slug) {
      if (!SLUG.test(slug)) return null;
      await polite();
      await page.goto(`${BASE}/schemes/${slug}`, { waitUntil: "networkidle", timeout: 60000 });
      await page.waitForTimeout(1500);
      // the "This scheme is closed" banner is rendered with the footer, a moment after the rest: wait for the footer
      await page.waitForFunction(() => /News and Updates/.test(document.body.innerText), null, { timeout: 8000 }).catch(() => {});
      const r = await page.evaluate(() => ({ t: (document.querySelector("main") || document.body).innerText, title: document.title }));
      if (!/Eligibility/.test(r.t) || !/Benefits|Documents Required/.test(r.t)) return null;
      return { slug, title: r.title, url: `${BASE}/schemes/${slug}`, sections: splitSections(r.t), closed: /this\s+scheme\s+is\s+closed/i.test(r.t) };   // the site's own closed banner
    },
    close: () => browser.close().catch(() => {})
  };
}

module.exports = { session, splitSections };
