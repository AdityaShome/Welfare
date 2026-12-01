// Accounts: register / login / sessions / saved profile / history. Stored in data/private/store.json (git-ignored).
// Passwords: scrypt + per-user salt. Sessions: random 256-bit token in an HttpOnly cookie; only its SHA-256 is stored.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { loadData } = require("./rag");

const FILE = process.env.SAHAYAK_STORE || path.join(__dirname, "data", "private", "store.json");
const SESSION_MS = 7 * 24 * 3600 * 1000, MAX_HISTORY = 20;
const { STATES, OCC, CATS } = loadData();
const STATE_CODES = new Set(STATES.map(s => s[0]));

let store = { users: {}, sessions: {} };
try { store = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch (e) { /* first run */ }
store.users = store.users || {}; store.sessions = store.sessions || {};

function save() {
  const now = Date.now();
  for (const k of Object.keys(store.sessions)) if (store.sessions[k].exp < now) delete store.sessions[k];
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const tmp = FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(store));
  fs.renameSync(tmp, FILE);
}

const sha = s => crypto.createHash("sha256").update(s).digest("hex");
const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString("hex");
const safeEq = (a, b) => { const x = Buffer.from(a, "hex"), y = Buffer.from(b, "hex"); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const cleanEmail = e => (typeof e === "string" ? e.trim().toLowerCase() : "");
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

// ---- validation of the saved eligibility profile ----
function cleanProfile(p, partial) {
  if (!p || typeof p !== "object") return null;
  const out = {}, bad = k => { throw new Error("invalid_" + k); };
  if (p.age !== undefined && p.age !== "") { const n = Number(p.age); if (!Number.isInteger(n) || n < 0 || n > 120) bad("age"); out.age = n; }
  if (p.gender !== undefined && p.gender !== "") { if (!["female", "male", "other"].includes(p.gender)) bad("gender"); out.gender = p.gender; }
  if (p.state !== undefined && p.state !== "") { if (!STATE_CODES.has(p.state)) bad("state"); out.state = p.state; }
  if (p.occ !== undefined && p.occ !== "") { if (!Object.prototype.hasOwnProperty.call(OCC, p.occ)) bad("occ"); out.occ = p.occ; }
  if (p.income !== undefined && p.income !== "") { const n = Number(p.income); if (!Number.isFinite(n) || n < 0 || n > 1e9) bad("income"); out.income = Math.round(n); }
  if (p.cat !== undefined && p.cat !== "") { if (!Object.prototype.hasOwnProperty.call(CATS, p.cat)) bad("cat"); out.cat = p.cat; }
  if (p.dis !== undefined && p.dis !== "") { if (typeof p.dis !== "boolean") bad("dis"); out.dis = p.dis; }
  if (!partial && ["age", "gender", "state", "occ", "income", "cat", "dis"].some(k => out[k] === undefined)) throw new Error("incomplete");
  return out;
}

const publicUser = u => ({ name: u.name, email: u.email, profile: u.profile || null, history: u.history || [], createdAt: u.createdAt });

function startSession(email) {
  const token = crypto.randomBytes(32).toString("hex");
  store.sessions[sha(token)] = { email, exp: Date.now() + SESSION_MS };
  return token;
}

// ---- login throttling: 5 failures / 15 min per (ip + email) ----
const fails = new Map();
function throttled(key) { const now = Date.now(), a = (fails.get(key) || []).filter(t => now - t < 15 * 60 * 1000); fails.set(key, a); return a.length >= 5; }
const noteFail = key => fails.set(key, [...(fails.get(key) || []), Date.now()]);

function register({ name, email, password }) {
  email = cleanEmail(email); name = typeof name === "string" ? name.trim().slice(0, 60) : "";
  if (!name) return { error: "invalid_name" };
  if (!EMAIL.test(email) || email.length > 120) return { error: "invalid_email" };
  if (typeof password !== "string" || password.length < 8 || password.length > 128) return { error: "weak_password" };
  if (store.users[email]) return { error: "email_taken" };
  const salt = crypto.randomBytes(16).toString("hex");
  store.users[email] = { name, email, salt, hash: hashPw(password, salt), createdAt: Date.now(), profile: null, history: [] };
  const token = startSession(email); save();
  return { user: publicUser(store.users[email]), token };
}

function login({ email, password, ip }) {
  email = cleanEmail(email); const key = (ip || "") + "|" + email;
  if (throttled(key)) return { error: "rate_limited" };
  const u = store.users[email];
  const salt = u ? u.salt : "00".repeat(16);
  const h = hashPw(typeof password === "string" ? password.slice(0, 128) : "", salt);   // always hash: no timing difference for unknown emails
  if (!u || !safeEq(h, u.hash)) { noteFail(key); return { error: "invalid_credentials" }; }
  const token = startSession(email); save();
  return { user: publicUser(u), token };
}

function userFromToken(token) {
  if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) return null;
  const s = store.sessions[sha(token)];
  if (!s || s.exp < Date.now()) return null;
  return store.users[s.email] || null;
}
function logout(token) { if (typeof token === "string") { delete store.sessions[sha(token)]; save(); } }

function updateProfile(u, { name, profile }) {
  if (name !== undefined) { const n = typeof name === "string" ? name.trim().slice(0, 60) : ""; if (!n) throw new Error("invalid_name"); u.name = n; }
  if (profile !== undefined) u.profile = profile === null ? null : { ...(u.profile || {}), ...cleanProfile(profile, true) };
  save(); return publicUser(u);
}

function addHistory(u, entry) {
  if (!entry || typeof entry !== "object" || !Array.isArray(entry.ids) || entry.ids.length > 80 || !entry.ids.every(i => typeof i === "string" && /^[a-z0-9]{2,30}$/.test(i))) throw new Error("invalid_entry");
  const p = cleanProfile(entry.p, true);
  u.history = [{ t: Date.now(), p, ids: entry.ids }, ...(u.history || [])].slice(0, MAX_HISTORY);
  save(); return publicUser(u);
}
function clearHistory(u) { u.history = []; save(); return publicUser(u); }

function deleteAccount(u, password) {
  const h = hashPw(typeof password === "string" ? password.slice(0, 128) : "", u.salt);
  if (!safeEq(h, u.hash)) return { error: "invalid_credentials" };
  delete store.users[u.email];
  for (const k of Object.keys(store.sessions)) if (store.sessions[k].email === u.email) delete store.sessions[k];
  save(); return { ok: true };
}

// ---- Scheme Watch (daily agent) state lives on the user; a shared cache avoids re-scraping the same query ----
const freshWatch = () => ({ enabled: false, status: "idle", lastRun: 0, error: "", summary: null, items: [], seen: [], profileKey: "" });
const getWatch = u => ({ ...freshWatch(), ...(u.watch || {}) });
function setWatch(u, w) { u.watch = w; save(); }
const allUsers = () => Object.values(store.users);
function cacheGet(key, maxAgeMs) { const c = (store.cache || {})[key]; return c && Date.now() - c.t < maxAgeMs ? c.value : null; }
function cacheSet(key, value) {
  store.cache = store.cache || {};
  const keys = Object.keys(store.cache); if (keys.length > 200) delete store.cache[keys[0]];
  store.cache[key] = { t: Date.now(), value }; save();
}

module.exports = { getWatch, setWatch, allUsers, cacheGet, cacheSet, register, login, userFromToken, logout, updateProfile, addHistory, clearHistory, deleteAccount, publicUser, cleanProfile };
