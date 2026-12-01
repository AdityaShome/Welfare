// Static server + Q&A API (localhost only).   node serve.js   ->  http://localhost:5173
// Q&A needs a Claude key in the environment (ANTHROPIC_API_KEY). Without one the app still works, just without Q&A.
require("./env");   // load .env (git-ignored) before reading credentials
const http = require("http"), fs = require("fs"), path = require("path");
const PORT = process.env.PORT || 5173, ROOT = __dirname;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const PUBLIC = new Set(["index.html", "style.css", "app.js", "ui.js", "schemes.js", "verified.js", "closed.js", "help.js", "i18n.js"]);   // only these (plus lang/xx.js packs) are served
const I18N = require("./i18n"); require("./lang");                 // language registry: which languages exist
const isPack = n => /^lang\/[a-z]{2,3}\.js$/.test(n) && n !== "lang/index.js" && fs.existsSync(path.join(ROOT, n));

const hasKey = () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.OPENROUTER_API_KEY || process.env.SAHAYAK_AI === "1");

// very small rate limit: at most 20 questions per minute in total
let stamps = [];
const limited = () => { const now = Date.now(); stamps = stamps.filter(t => now - t < 60000); if (stamps.length >= 20) return true; stamps.push(now); return false; };

const json = (res, code, obj, headers = {}) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers }); res.end(JSON.stringify(obj)); };

function readBody(req, max = 20000) {
  return new Promise((resolve, reject) => {
    let n = 0; const parts = [];
    let big = false;
    req.on("data", c => { n += c.length; if (n > 1e6) req.destroy(); else if (n > max) { big = true; parts.length = 0; } else if (!big) parts.push(c); });
    req.on("end", () => (big ? reject(new Error("too_large")) : resolve(Buffer.concat(parts).toString("utf8"))));
    req.on("error", reject);
  });
}

async function handleAsk(req, res) {
  if (!hasKey()) return json(res, 503, { error: "ai_not_configured" });
  if (limited()) return json(res, 429, { error: "rate_limited" });
  let body;
  try { body = JSON.parse(await readBody(req)); } catch (e) { return json(res, e.message === "too_large" ? 413 : 400, { error: e.message === "too_large" ? "too_large" : "bad_request" }); }
  const question = typeof body.question === "string" ? body.question.trim().slice(0, 500) : "";
  if (!question) return json(res, 400, { error: "empty_question" });
  const lang = I18N.has(body.lang) ? body.lang : "en";
  let context = body.context && typeof body.context === "object" ? body.context : {};
  if (JSON.stringify(context).length > 12000) context = {};
  try {
    const { ask } = require("./ai");
    json(res, 200, await ask({ question, lang, context }));
  } catch (e) {
    const name = e && (e.constructor && e.constructor.name), status = e && e.status;
    console.error("ask failed:", name, status, e && e.message);
    if (status === 401 || status === 403) return json(res, 503, { error: "ai_not_configured" });
    if (status === 429) return json(res, 429, { error: "rate_limited" });
    json(res, 502, { error: "ai_failed" });
  }
}

/* ---------- accounts (see auth.js) ---------- */
const auth = require("./auth");
const watch = require("./watch");
const MAXAGE = 7 * 24 * 3600;
const setCookie = t => ({ "Set-Cookie": `sid=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${MAXAGE}` });
const clearCookie = { "Set-Cookie": "sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0" };
const cookieOf = req => { const m = (req.headers.cookie || "").match(/(?:^|;\s*)sid=([0-9a-f]{64})/); return m ? m[1] : ""; };
// state-changing calls must carry our custom header (a cross-site form can't) and, if present, a same-host Origin
function csrfOk(req) {
  if (req.headers["x-requested-with"] !== "sahayak") return false;
  const o = req.headers.origin;
  if (o) { try { if (new URL(o).host !== req.headers.host) return false; } catch (e) { return false; } }
  return true;
}
let regStamps = [];
const STATUS = { email_taken: 409, invalid_credentials: 401, rate_limited: 429 };

async function handleAccount(req, res, url) {
  const m = req.method;
  if (m !== "GET" && !csrfOk(req)) return json(res, 403, { error: "forbidden" });
  const token = cookieOf(req), user = auth.userFromToken(token);
  if (url === "/api/me" && m === "GET") return json(res, 200, { user: user ? auth.publicUser(user) : null });

  let body = {};
  try { const raw = await readBody(req); body = raw ? JSON.parse(raw) : {}; if (!body || typeof body !== "object") throw new Error("bad"); }
  catch (e) { return json(res, e.message === "too_large" ? 413 : 400, { error: e.message === "too_large" ? "too_large" : "bad_request" }); }

  if (url === "/api/register" && m === "POST") {
    const now = Date.now(); regStamps = regStamps.filter(t => now - t < 3600000);
    if (regStamps.length >= 20) return json(res, 429, { error: "rate_limited" });
    regStamps.push(now);
    const r = auth.register(body);
    return r.error ? json(res, STATUS[r.error] || 400, { error: r.error }) : json(res, 201, { user: r.user }, setCookie(r.token));
  }
  if (url === "/api/login" && m === "POST") {
    const r = auth.login({ email: body.email, password: body.password, ip: req.socket.remoteAddress });
    return r.error ? json(res, STATUS[r.error] || 400, { error: r.error }) : json(res, 200, { user: r.user }, setCookie(r.token));
  }
  if (url === "/api/logout" && m === "POST") { auth.logout(token); return json(res, 200, { ok: true }, clearCookie); }

  if (!user) return json(res, 401, { error: "not_logged_in" });
  try {
    if (url === "/api/profile" && m === "PUT") return json(res, 200, { user: auth.updateProfile(user, { name: body.name, profile: body.profile }) });
    if (url === "/api/history" && m === "POST") return json(res, 200, { user: auth.addHistory(user, body.entry) });
    if (url === "/api/history" && m === "DELETE") return json(res, 200, { user: auth.clearHistory(user) });
    // daily Scheme Watch agent
    if (url === "/api/watch" && m === "GET") return json(res, 200, { watch: watch.status(user) });
    if (url === "/api/watch" && m === "PUT") return json(res, 200, { watch: watch.setEnabled(user, body.enabled === true) });
    if (url === "/api/watch/run" && m === "POST") {
      const r = watch.start(user);
      if (r.error) return json(res, r.error === "too_soon" || r.error === "busy" ? 429 : 400, { error: r.error, watch: watch.status(user) });
      return json(res, 202, { watch: watch.status(user) });
    }
    if (url === "/api/account" && m === "DELETE") {
      const r = auth.deleteAccount(user, body.password);
      return r.error ? json(res, STATUS[r.error] || 400, { error: r.error }) : json(res, 200, { ok: true }, clearCookie);
    }
  } catch (e) { return json(res, 400, { error: String(e.message || "bad_request").slice(0, 40) }); }
  json(res, 404, { error: "not_found" });
}

const server = http.createServer(async (req, res) => {
  const url = req.url.split("?")[0];
  if (url === "/api/health" && req.method === "GET") return json(res, 200, { ai: hasKey() });
  if (url === "/api/ask" && req.method === "POST") return handleAsk(req, res);
  if (url.startsWith("/api/")) return handleAccount(req, res, url).catch(e => { console.error("account error:", e.message); json(res, 500, { error: "server_error" }); });

  if (req.method !== "GET") { res.writeHead(405); return res.end(); }
  let name; try { name = decodeURIComponent(url).replace(/^\/+/, "") || "index.html"; } catch (e) { res.writeHead(400); return res.end(); }
  if (!PUBLIC.has(name) && !isPack(name)) { res.writeHead(404); return res.end("Not found"); }
  fs.readFile(path.join(ROOT, name), (err, buf) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(name)] || "application/octet-stream", "Cache-Control": "no-cache" });
    res.end(buf);
  });
});

if (require.main === module) {
  server.listen(PORT, "127.0.0.1", () => {
    console.log("Sarkari Sahayak running at http://localhost:" + PORT);
    watch.recover();                                                              // a crash can't leave a run 'running'
    setTimeout(() => watch.tick().catch(e => console.error("watch tick:", e.message)), 20000).unref();
    setInterval(() => watch.tick().catch(e => console.error("watch tick:", e.message)), 30 * 60 * 1000).unref();   // daily agent for opted-in users
    console.log("Scheme Watch scheduler: on (checks every 30 min; each opted-in user runs at most once a day)");
    console.log(hasKey() ? "Q&A assistant: ON (model " + require("./ai").model() + ")" : "Q&A assistant: OFF (set ANTHROPIC_API_KEY or OPENROUTER_API_KEY to enable)");
  });
}
module.exports = server;
