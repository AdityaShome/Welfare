// Checks that every URL in tools/linkmap.json loads (HTTP 2xx after redirects). Prints status, final host and page title.
const fs = require("fs"), path = require("path");
const map = JSON.parse(fs.readFileSync(path.join(__dirname, "linkmap.json"), "utf8"));
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36";

async function check(url) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await fetch(url, { redirect: "follow", signal: ctl.signal, headers: { "User-Agent": UA, "Accept": "text/html,application/pdf,*/*" } });
    const ct = r.headers.get("content-type") || "";
    let title = "";
    if (/html/.test(ct)) { const html = (await r.text()).slice(0, 60000); title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || ""; title = title.replace(/\s+/g, " ").trim().slice(0, 70); }
    else await r.body?.cancel();
    return { ok: r.status >= 200 && r.status < 300, status: r.status, final: r.url, ct: ct.split(";")[0], title };
  } catch (e) { return { ok: false, status: "ERR", final: "", ct: "", title: (e.cause && e.cause.code) || e.name }; }
  finally { clearTimeout(t); }
}

(async () => {
  const ids = Object.keys(map), out = {};
  for (let i = 0; i < ids.length; i += 6) {                         // 6 at a time
    await Promise.all(ids.slice(i, i + 6).map(async id => { out[id] = await check(map[id]); }));
  }
  let bad = 0;
  for (const id of ids) {
    const r = out[id]; if (!r.ok) bad++;
    console.log((r.ok ? "OK  " : "FAIL"), String(r.status).padEnd(4), id.padEnd(15), (r.ct || "").padEnd(16), (r.title || "").slice(0, 60));
  }
  console.log(`\n${ids.length - bad}/${ids.length} load`);
  fs.writeFileSync(path.join(__dirname, "linkcheck.json"), JSON.stringify(out, null, 1));
})();
