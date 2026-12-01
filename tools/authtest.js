// Account API tests (temporary store; no network, no key).
const os = require("os"), fs = require("fs"), path = require("path"), assert = require("assert"), http = require("http");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sahayak-auth-"));
process.env.SAHAYAK_STORE = path.join(tmp, "store.json");
const server = require("../serve.js");

let port, cookie = "";
const call = (method, url, body, opts = {}) => new Promise(res => {
  const headers = { "Content-Type": "application/json" };
  if (!opts.noCsrf) headers["X-Requested-With"] = "sahayak";
  if (cookie && !opts.noCookie) headers.Cookie = cookie;
  if (opts.origin) headers.Origin = opts.origin;
  const rq = http.request({ host: "127.0.0.1", port, path: url, method, headers }, rs => {
    let d = ""; rs.on("data", c => d += c);
    rs.on("end", () => { const sc = rs.headers["set-cookie"]; if (sc && opts.keep !== false) cookie = sc[0].split(";")[0].replace(/^sid=$/, ""); let b = {}; try { b = d ? JSON.parse(d) : {}; } catch (e) { b = { text: d }; } res({ s: rs.statusCode, b, sc }); });
  });
  if (body !== undefined) { const data = typeof body === "string" ? body : JSON.stringify(body); rq.setHeader("Content-Length", Buffer.byteLength(data)); rq.write(data); }
  rq.end();
});
const ok = (name) => console.log("PASS", name);

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); port = server.address().port;

  assert.strictEqual((await call("GET", "/api/me")).b.user, null); ok("logged-out /api/me is null");

  // CSRF protections
  assert.strictEqual((await call("POST", "/api/register", { name: "A", email: "a@b.co", password: "longenough1" }, { noCsrf: true })).s, 403);
  assert.strictEqual((await call("POST", "/api/register", { name: "A", email: "a@b.co", password: "longenough1" }, { origin: "http://evil.example" })).s, 403);
  ok("rejects requests without the custom header or from another origin");

  // validation
  assert.strictEqual((await call("POST", "/api/register", { name: "A", email: "nope", password: "longenough1" })).b.error, "invalid_email");
  assert.strictEqual((await call("POST", "/api/register", { name: "A", email: "a@b.co", password: "short" })).b.error, "weak_password");
  assert.strictEqual((await call("POST", "/api/register", { name: "  ", email: "a@b.co", password: "longenough1" })).b.error, "invalid_name");
  assert.strictEqual((await call("POST", "/api/register", "{not json")).s, 400);
  ok("register validation");

  // register
  const reg = await call("POST", "/api/register", { name: "Asha", email: "Asha@Example.com", password: "correct horse 9" });
  assert.strictEqual(reg.s, 201); assert.strictEqual(reg.b.user.email, "asha@example.com");
  assert(/HttpOnly/.test(reg.sc[0]) && /SameSite=Strict/.test(reg.sc[0]) && /^sid=[0-9a-f]{64};/.test(reg.sc[0]), "cookie flags");
  assert(!("hash" in reg.b.user) && !("salt" in reg.b.user), "no hash/salt leaked");
  const me = await call("GET", "/api/me"); assert.strictEqual(me.b.user.name, "Asha");
  assert.strictEqual((await call("POST", "/api/register", { name: "X", email: "asha@example.com", password: "correct horse 9" }, { noCookie: true, keep: false })).s, 409);
  ok("register + session cookie (HttpOnly, SameSite=Strict), duplicate email -> 409");

  // password never stored in plain text
  const raw = fs.readFileSync(process.env.SAHAYAK_STORE, "utf8");
  assert(!raw.includes("correct horse 9") && /"hash":"[0-9a-f]{128}"/.test(raw)); ok("password stored only as scrypt hash");

  // profile
  const goodP = { age: 25, gender: "female", state: "KA", occ: "student", income: 100000, cat: "obc", dis: false };
  let r = await call("PUT", "/api/profile", { profile: goodP }); assert.strictEqual(r.s, 200); assert.deepStrictEqual(r.b.user.profile, goodP);
  assert.strictEqual((await call("PUT", "/api/profile", { profile: { age: 999 } })).b.error, "invalid_age");
  assert.strictEqual((await call("PUT", "/api/profile", { profile: { state: "ZZ" } })).b.error, "invalid_state");
  assert.strictEqual((await call("PUT", "/api/profile", { profile: { occ: "__proto__" } })).b.error, "invalid_occ");
  assert.strictEqual((await call("PUT", "/api/profile", { profile: { age: 26, evil: "<script>" } })).b.user.profile.evil, undefined, "unknown fields dropped");
  assert.strictEqual((await call("PUT", "/api/profile", { name: "Asha K" })).b.user.name, "Asha K");
  ok("profile save + validation (age/state/occupation/unknown fields)");

  // history
  for (let i = 0; i < 25; i++) await call("POST", "/api/history", { entry: { p: goodP, ids: ["pmkisan", "mudra"] } });
  const hm = await call("GET", "/api/me"); assert.strictEqual(hm.b.user.history.length, 20, "history capped at 20");
  assert.strictEqual((await call("POST", "/api/history", { entry: { ids: ["<x>"] } })).s, 400);
  assert.strictEqual((await call("DELETE", "/api/history")).b.user.history.length, 0);
  ok("history add / cap / validate / clear");

  // logout
  const old = cookie; await call("POST", "/api/logout", {}); cookie = old;
  assert.strictEqual((await call("GET", "/api/me")).b.user, null, "old cookie is dead after logout");
  assert.strictEqual((await call("PUT", "/api/profile", { profile: goodP })).s, 401); ok("logout invalidates the session; profile needs login");

  // login + brute force throttle
  cookie = "";
  assert.strictEqual((await call("POST", "/api/login", { email: "asha@example.com", password: "wrong" })).s, 401);
  assert.strictEqual((await call("POST", "/api/login", { email: "nobody@example.com", password: "whatever12" })).s, 401);
  for (let i = 0; i < 4; i++) await call("POST", "/api/login", { email: "asha@example.com", password: "wrong" + i });
  assert.strictEqual((await call("POST", "/api/login", { email: "asha@example.com", password: "correct horse 9" })).s, 429, "locked after 5 failures");
  ok("wrong password / unknown email -> 401, 5 failures -> 429");
  const li = await call("POST", "/api/login", { email: "bob@example.com", password: "x" }); assert.strictEqual(li.s, 401);

  // second user can log in normally, and cannot see the first user's data
  cookie = ""; const b = await call("POST", "/api/register", { name: "Bob", email: "bob@example.com", password: "bobs password 1" });
  assert.strictEqual(b.s, 201); assert.strictEqual((await call("GET", "/api/me")).b.user.profile, null); ok("users are isolated");
  await call("POST", "/api/logout", {}); cookie = "";
  assert.strictEqual((await call("POST", "/api/login", { email: "bob@example.com", password: "bobs password 1" })).s, 200); ok("login works");

  // delete account
  assert.strictEqual((await call("DELETE", "/api/account", { password: "nope" })).s, 401);
  assert.strictEqual((await call("DELETE", "/api/account", { password: "bobs password 1" })).s, 200);
  assert.strictEqual((await call("GET", "/api/me")).b.user, null);
  cookie = ""; assert.strictEqual((await call("POST", "/api/login", { email: "bob@example.com", password: "bobs password 1" })).s, 401); ok("delete account needs the password and removes the user");

  // the store is not served over HTTP
  assert.strictEqual((await call("GET", "/data/private/store.json", undefined, { noCookie: true })).s, 404); ok("store file is not served");

  server.close(); fs.rmSync(tmp, { recursive: true, force: true }); console.log("ALL PASS");
})().catch(e => { console.error("FAIL:", e.stack.split("\n").slice(0, 3).join("\n")); process.exit(1); });
