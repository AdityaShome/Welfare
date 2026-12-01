/* Dashboard behaviour: 3D CSS scenes that change on scroll, scheme browser, history, stats.
 * No canvas/WebGL; the only per-scroll work is writing a couple of transform strings via rAF. */
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const lang = () => (I18N.has(document.documentElement.lang) ? document.documentElement.lang : "en");
  const L = (en, hi) => I18N.t(lang(), en, hi);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------- static labels (data-en / data-hi) ---------- */
  function applyLabels() {
    const lg = lang();
    $$("[data-en]").forEach(e => { e.textContent = lg === "hi" ? e.dataset.hi : lg === "en" ? e.dataset.en : I18N.t(lg, e.dataset.en, e.dataset.en); });
    $$("[data-ph-en]").forEach(e => { e.placeholder = lg === "hi" ? e.dataset.phHi : lg === "en" ? e.dataset.phEn : I18N.t(lg, e.dataset.phEn, e.dataset.phEn); });
    $("#langEn").classList.toggle("on", lg === "en"); $("#langHi").classList.toggle("on", lg === "hi"); renderLangSel();
    renderFilters(); renderSchemes(); renderPopular(); renderHistory(); if (typeof renderProfile === "function") { renderAuthUI(); renderProfile(); }
  }

  /* ---------- 3D scenes ---------- */
  const cube = (x, y, z, w, d, h, c, cls = "") =>
    `<div class="cube ${cls}" style="--x:${x}px;--y:${y}px;--z:${z}px;--w:${w}px;--d:${d}px;--h:${h}px;--c:${c}"><i class="t"></i><i class="fr"></i><i class="bk"></i><i class="lf"></i><i class="rt"></i></div>`;

  function parliament(ox, oy, sc = 1) {
    const p = [], k = v => Math.round(v * sc);
    p.push(cube(ox, oy, 14, k(150), k(100), k(46), "#e6cfb8"));                       // body
    for (let i = 0; i < 8; i++) p.push(cube(ox + k(10 + i * 18), oy + k(104), 14, k(8), k(8), k(44), "#f6ead9")); // columns
    p.push(cube(ox + k(8), oy + k(96), 60, k(134), k(14), k(6), "#d8bfa5"));          // porch roof
    p.push(cube(ox + k(36), oy + k(18), 60, k(78), k(64), k(14), "#d9c3ad", "glass")); // upper
    p.push(cube(ox + k(52), oy + k(30), 74, k(46), k(40), k(20), "#efdcc9", "glass")); // drum
    p.push(cube(ox + k(58), oy + k(36), 94, k(34), k(28), k(10), "#f4e7d8"));         // dome steps
    p.push(cube(ox + k(64), oy + k(41), 104, k(22), k(18), k(10), "#f7ecdf"));
    p.push(cube(ox + k(71), oy + k(47), 114, k(8), k(6), k(22), "#f9f1e6"));          // spire
    p.push(cube(ox + k(73), oy + k(49), 136, k(1), k(1), k(26), "#8a6b4a"));          // flag pole
    p.push(cube(ox + k(74), oy + k(49), 154, k(14), k(1), k(9), "#ff9933", "flag"));
    return p.join("");
  }

  function heroHTML() {
    const p = [];
    p.push(cube(-250, -170, 0, 500, 330, 10, "#23317a"));                 // base plate
    p.push(cube(-240, -160, 10, 480, 310, 4, "#2f8a63"));                 // lawn
    p.push(parliament(20, -130));
    // clipboard with checklist
    p.push(cube(-150, -70, 14, 90, 10, 116, "#5b6ff0"));
    p.push(cube(-142, -59, 22, 74, 2, 98, "#eef0ff", "check"));
    p.push(cube(-117, -72, 124, 24, 8, 12, "#2c3aa8"));                   // clip
    // graduation block
    p.push(cube(-60, 40, 14, 48, 48, 44, "#3d6df2"));
    p.push(cube(-68, 32, 58, 64, 64, 6, "#1b2a6b"));
    p.push(cube(-42, 58, 64, 12, 12, 8, "#ffcf4a"));
    // home block
    p.push(cube(20, 60, 14, 50, 50, 38, "#3a56d8"));
    p.push(cube(14, 54, 52, 62, 62, 8, "#ffb04a"));
    p.push(cube(24, 64, 60, 42, 42, 8, "#ffb04a"));
    // coin stack
    for (let i = 0; i < 6; i++) p.push(cube(150 + (i % 2) * 3, 40 + (i % 2) * 2, 14 + i * 7, 36, 36, 6, "#f5b72b"));
    // bar chart
    for (let i = 0; i < 4; i++) p.push(cube(-225 + i * 28, -125, 14, 20, 20, 30 + i * 26, "#6d8dff"));
    // trees
    for (const [x, y] of [[-190, 30], [-170, 90], [200, -110], [190, 110]]) { p.push(cube(x, y, 14, 6, 6, 16, "#6b4a2b")); p.push(cube(x - 9, y - 9, 30, 24, 24, 26, "#1f7a4d")); }
    return p.join("");
  }
  function sideHTML() { return cube(-250, -150, 0, 500, 300, 10, "#2a3a8a") + cube(-240, -140, 10, 480, 280, 4, "#2f8a63") + parliament(-70, -80, 1.15); }

  function mount(el, html) { el.innerHTML = `<div class="stage">${html}</div>`; return el.firstChild; }
  const heroStage = mount($("#heroScene"), heroHTML());
  const sideStage = mount($("#sideScene"), sideHTML());
  heroStage.style.transform = "rotateX(58deg) rotateZ(-38deg) scale(.58)";

  /* spokes for the chakra icon */
  (() => { let s = ""; for (let i = 0; i < 24; i++) { const a = i * 15 * Math.PI / 180; s += `<line x1="${32 + 6 * Math.cos(a)}" y1="${32 + 6 * Math.sin(a)}" x2="${32 + 26 * Math.cos(a)}" y2="${32 + 26 * Math.sin(a)}"/>`; } $("#spokes").innerHTML = s; })();

  /* ---------- slim sticky banner (shows once the big hero has scrolled out of view) ---------- */
  const mini = $("#mini");
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => { mini.classList.toggle("show", !e.isIntersecting); }, { rootMargin: "-124px 0px 0px 0px" }).observe($("#hero"));   // takes over once only a sliver of the big banner is left under the header; no per-scroll measuring
  } else addEventListener("scroll", () => mini.classList.toggle("show", scrollY > 215), { passive: true });
  $("#mChat").onclick = () => { const c = $(".chat"); if (c) c.scrollIntoView({ behavior: "smooth", block: "start" }); setTimeout(() => $("#input") && $("#input").focus({ preventScroll: true }), 500); };
  $("#mTop").onclick = () => scrollTo({ top: 0, behavior: "smooth" });
  $("#mMic").onclick = () => $("#mic").click();
  new MutationObserver(() => $("#mMic").classList.toggle("on", $("#mic").classList.contains("on"))).observe($("#mic"), { attributes: true, attributeFilter: ["class"] });
  addEventListener("sahayak:step", e => {
    const n = ["age", "gender", "state", "occ", "income", "cat", "dis"].filter(k => e.detail.profile[k] !== undefined).length;
    const m = $("#mprog"); m.textContent = n + "/7"; m.classList.toggle("full", n === 7);
  });

  /* ---------- floating 3D rail: small objects fixed to the right edge that tumble as you scroll ----------
   * ~35 tiny elements, no continuous animation (they move only when you scroll), no filters, no will-change. */
  const rail = $("#rail");
  const RAIL_OBJS = [
    { top: 5,  s: 50, kind: "coin",   sym: "₹", kx: 0,    ky: .55,  ph: 0,   dir: 1 },
    { top: 23, s: 46, kind: "cube",   syms: ["🎓", "🏠", "❤", "₹", "✔", "📄"], kx: .30, ky: .42, ph: 1.2, dir: -1 },
    { top: 42, s: 54, kind: "globe",  kx: .20, ky: .60, ph: 2.1, dir: 1 },
    { top: 60, s: 38, kind: "cube",   syms: ["🌾", "💼", "👵", "♿", "👩", "🍚"], kx: -.35, ky: .38, ph: 3.3, dir: -1 },
    { top: 77, s: 40, kind: "heart",  kx: 0,    ky: .70,  ph: 4.0, dir: 1 },
    { top: 92, s: 44, kind: "silver", sym: "★", kx: 0,    ky: -.50, ph: 5.2, dir: -1 }
  ];
  const faceI = (tf, cls, inner) => '<i class="' + cls + '" style="transform:' + tf + '">' + (inner || "") + "</i>";
  function railCube(s, syms) {                                   // six glass faces, one welfare symbol each
    const h = s / 2, t = ["translateZ(" + h + "px)", "rotateY(180deg) translateZ(" + h + "px)", "rotateY(90deg) translateZ(" + h + "px)", "rotateY(-90deg) translateZ(" + h + "px)", "rotateX(90deg) translateZ(" + h + "px)", "rotateX(-90deg) translateZ(" + h + "px)"];
    return t.map((tf, i) => faceI(tf, "cf", syms[i])).join("");
  }
  function railCoin(sym) {                                       // front, back and three edge discs give it thickness
    return [3, 1.5, 0, -1.5, -3].map((z, i) => {
      const face = i === 0 || i === 4, tf = "translateZ(" + z + "px)" + (i === 4 ? " rotateY(180deg)" : "");
      return faceI(tf, "disc" + (face ? " face" : ""), face ? "<b>" + sym + "</b>" : "");
    }).join("");
  }
  const railGlobe = () => [0, 60, 120].map(a => faceI("rotateY(" + a + "deg)", "ring")).join("") + faceI("rotateX(90deg)", "ring eq");
  const railHeart = () => [2, 0, -2].map(z => faceI("translateZ(" + z + "px)", "hrt", "❤")).join("");
  rail.innerHTML = RAIL_OBJS.map(o =>
    '<div class="fl" style="top:' + o.top + "%;--s:" + o.s + 'px"><div class="fl-in fl-' + o.kind + '">' +
    (o.kind === "cube" ? railCube(o.s, o.syms) : o.kind === "coin" || o.kind === "silver" ? railCoin(o.sym) : o.kind === "globe" ? railGlobe() : railHeart()) + "</div></div>").join("");
  const railEls = [...rail.querySelectorAll(".fl-in")], reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let railOn = false;
  function railPose(y) {                                         // pure function of scroll position
    for (let i = 0; i < railEls.length; i++) {
      const o = RAIL_OBJS[i], a = y * o.dir;
      railEls[i].style.transform = "translateY(" + (Math.sin(y / 380 + o.ph) * 14).toFixed(1) + "px) rotateX(" + (20 + a * o.kx).toFixed(1) + "deg) rotateY(" + (30 + a * o.ky).toFixed(1) + "deg) rotateZ(" + (Math.sin(y / 900 + o.ph) * 12).toFixed(1) + "deg)";
    }
  }
  function railCheck() { railOn = getComputedStyle(rail).display !== "none" && !reduceMotion.matches; if (!railOn) railPose(0); }   // hidden on small screens; still when "reduce motion"
  addEventListener("resize", railCheck); railCheck();
  const updateRail = y => { if (railOn) railPose(y); };

  /* ---------- scroll-driven changes (rAF-throttled) ---------- */
  const hero = $("#hero"), bg = $("#bg"), f1 = $(".f1"), f2 = $(".f2");
  let ticking = false, navLock = null;
  $$("nav a").forEach(a => a.addEventListener("click", () => { navLock = { id: a.dataset.nav, until: Date.now() + 1500 }; setTimeout(onScroll, 1600); }));
  function onScroll() {
    ticking = false;
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight), y = scrollY, p = Math.min(1, y / max);
    const ang = -38 + p * 260;                                   // scene turns as you scroll
    heroStage.style.transform = `rotateX(${58 - p * 14}deg) rotateZ(${ang}deg) scale(${(0.58 - p * 0.08).toFixed(3)})`;
    sideStage.style.transform = `rotateX(60deg) rotateZ(${20 + p * 540}deg) scale(.36)`;
    updateRail(y);
    hero.style.setProperty("--hh", Math.round(226 + p * 70));    // banner hue shifts
    bg.style.setProperty("--h", Math.round(228 + p * 40));       // page tint shifts
    f1.style.transform = `translateY(${(-y * 0.18).toFixed(1)}px)`;
    f2.style.transform = `translateY(${(y * 0.12).toFixed(1)}px)`;
    // active nav item
    let cur = "home";
    for (const s of $$(".main > section")) if (s.getBoundingClientRect().top < innerHeight * 0.4) cur = s.id;
    if (max - y < 80) cur = "about";
    if (navLock && Date.now() < navLock.until) cur = navLock.id;          // a just-clicked menu item wins while the page scrolls there
    $$("nav a").forEach(a => a.classList.toggle("on", a.dataset.nav === cur));
  }
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener("resize", onScroll);

  /* reveal tilt-in */
  const io = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0, rootMargin: "0px 0px -6% 0px" }) : null;
  $$(".reveal").forEach(e => io ? io.observe(e) : e.classList.add("in"));

  /* ---------- stats ---------- */
  $("#nstates").textContent = STATES.length;
  $("#nver").textContent = Object.keys(VERIFIED).length;

  /* ---------- progress chips ---------- */
  addEventListener("sahayak:step", e => $$("#prog span").forEach(s => s.classList.toggle("done", e.detail.profile[s.dataset.k] !== undefined)));

  /* ---------- language buttons ---------- */
  $("#langEn").onclick = () => window.sahayak.setLang("en"); $("#langHi").onclick = () => window.sahayak.setLang("hi");
  function renderLangSel() {                                   // extra languages (packs) live in a drop-down
    const sel = $("#langSel"), extra = I18N.codes().filter(c => c !== "en" && c !== "hi");
    sel.hidden = !extra.length;
    sel.innerHTML = '<option value="">🌐 ' + L("More…", "और भाषाएँ…") + "</option>" + extra.map(c => '<option value="' + c + '">' + esc(I18N.meta(c).label) + "</option>").join("");
    sel.value = extra.includes(lang()) ? lang() : ""; sel.classList.toggle("on", extra.includes(lang()));
  }
  $("#langSel").onchange = e => { if (e.target.value) window.sahayak.setLang(e.target.value); };
  addEventListener("sahayak:lang", applyLabels);
  $("#helpMic").onclick = () => { $("#mic").click(); };

  /* ---------- popular ---------- */
  const POP = [["pmay", "🏠", "#ff9f43"], ["pmjay", "➕", "#27ae60"], ["pmkisan", "🌾", "#6c5ce7"]];
  function renderPopular() {
    $("#popular").innerHTML = POP.map(([id, ic, c]) => {
      const s = SCHEMES.find(x => x.id === id); if (!s) return "";
      return `<button type="button" class="pop" data-id="${id}"><span class="ic" style="background:${c}">${ic}</span><span><b>${esc(s.name[lang()].replace(/ \(.*\)$/, ""))}</b><small>${esc(s.benefit[lang()].slice(0, 34))}…</small></span><span class="ar">→</span></button>`;
    }).join("");
    $$(".pop").forEach(b => b.onclick = () => { filter = "all"; q.value = ""; query = ""; renderFilters(); renderSchemes(b.dataset.id); location.hash = "#schemes"; });
  }

  /* ---------- schemes browser ---------- */
  const q = $("#q"); let filter = "all", query = "";
  const FILTERS = [["all", "All", "सभी"], ["central", "Central", "केंद्र"], ["state", "State", "राज्य"], ["verified", "✔ Verified", "✔ जाँचे गए"]];
  function renderFilters() {
    $("#filters").innerHTML = FILTERS.map(([k, en, hi]) => `<button type="button" data-f="${k}" class="${filter === k ? "on" : ""}">${esc(L(en, hi))}</button>`).join("");
    $$("#filters button").forEach(b => b.onclick = () => { filter = b.dataset.f; renderFilters(); renderSchemes(); });
  }
  function schemeCard(s, hl) {
    const v = VERIFIED[s.id], lg = lang();
    const st = s.crit.state ? STATES.find(x => x[0] === s.crit.state) : null;
    return `<div class="card ${hl ? "hl" : ""}" id="sc-${s.id}">
      <div class="ctitle">${esc(s.name[lg])} <span class="tag">${s.level === "state" ? esc(st ? I18N.state(st[0], lg) : "State") : L("Central", "केंद्र")}</span></div>
      <div class="benefit">🎁 ${esc(s.benefit[lg])}</div>
      <div class="sec">📄 ${L("Documents", "दस्तावेज़")}: <span style="font-weight:400">${s.docs.map(d => esc(I18N.doc(d, lg))).join(", ")}</span></div>
      <a class="apply" href="${s.link}" target="_blank" rel="noopener">${L("Official link", "आधिकारिक लिंक")} ↗</a>
      ${v ? `<div class="src ver">✔ ${L("Rules checked on myScheme", "नियम myScheme पर जाँचे गए")} (${v.date}) · <a href="${v.src}" target="_blank" rel="noopener">${L("source", "स्रोत")} ↗</a></div>`
          : ""}
    </div>`;
  }
  function renderSchemes(highlight) {
    const t = query.toLowerCase();
    const list = SCHEMES.filter(s =>
      (filter === "all" || (filter === "verified" ? VERIFIED[s.id] : s.level === filter)) &&
      (!t || (Object.values(s.name).join(" ") + " " + Object.values(s.benefit).join(" ") + " " + s.id).toLowerCase().includes(t)));
    $("#schemeGrid").innerHTML = list.length ? list.map(s => schemeCard(s, s.id === highlight)).join("") : `<p class="empty">${L("No schemes match your search.", "कोई योजना नहीं मिली।")}</p>`;
    if (highlight) setTimeout(() => { const e = $("#sc-" + highlight); if (e) e.scrollIntoView({ block: "center" }); }, 60);
  }
  q.addEventListener("input", () => { query = q.value.trim(); renderSchemes(); if (query && scrollY < $("#schemes").offsetTop - 200) location.hash = "#schemes"; });

  /* ---------- accounts: login, saved profile, history ---------- */
  let user = null, authOK = true;                       // authOK=false when the page is opened as a plain file (no server)
  const api = (url, method = "GET", body) => fetch(url, {
    method, credentials: "same-origin", headers: { "Content-Type": "application/json", "X-Requested-With": "sahayak" },
    body: body === undefined ? undefined : JSON.stringify(body)
  }).then(async r => ({ ok: r.ok, status: r.status, data: await r.json().catch(() => ({})) })).catch(() => ({ ok: false, status: 0, data: {} }));

  const ERR = {
    invalid_credentials: ["Wrong email or password.", "ईमेल या पासवर्ड गलत है।"],
    email_taken: ["An account with this email already exists. Try logging in.", "इस ईमेल से खाता पहले से है। लॉगिन करें।"],
    weak_password: ["Password must be 8–128 characters.", "पासवर्ड 8–128 अक्षरों का होना चाहिए।"],
    invalid_email: ["Please enter a valid email.", "कृपया सही ईमेल लिखें।"],
    invalid_name: ["Please enter your name.", "कृपया अपना नाम लिखें।"],
    rate_limited: ["Too many attempts. Please wait 15 minutes and try again.", "बहुत अधिक प्रयास। 15 मिनट बाद फिर कोशिश करें।"],
    forbidden: ["Request blocked. Reload the page and try again.", "अनुरोध रोका गया। पेज रीलोड करके फिर कोशिश करें।"]
  };
  const errText = c => { const e = ERR[c] || (/^invalid_/.test(c || "") ? ["Please check the values you entered.", "कृपया दर्ज मान जाँचें।"] : ["Something went wrong. Please try again.", "कुछ गड़बड़ हुई। कृपया फिर कोशिश करें।"]); return L(e[0], e[1]); };
  const NOSERVER = () => L("Can't reach the server. Run  node serve.js  and open http://localhost:5173.", "सर्वर तक नहीं पहुँच पाया। node serve.js चलाकर http://localhost:5173 खोलें।");
  const STALE = () => L("The app server is out of date. Stop it (Ctrl+C in its window), run  node serve.js  again, then reload this page.", "ऐप सर्वर पुराना है। उसे बंद करें (उसकी विंडो में Ctrl+C), फिर  node serve.js  दोबारा चलाएँ और यह पेज रीलोड करें।");
  // one place that turns a failed API reply into a helpful sentence
  const failText = r => (r.status === 0 ? NOSERVER() : (r.status === 404 || r.status === 405) ? STALE() : errText(r.data.error));
  function toastRaw(text) { const t = $("#toast"); t.textContent = text; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 3500); }
  function toast(en, hi) { toastRaw(L(en, hi)); }

  /* login / register modal */
  let mode = "login";
  function setMode(m) {
    mode = m;
    $("#tabLogin").classList.toggle("on", m === "login"); $("#tabReg").classList.toggle("on", m === "register");
    $("#nameRow").hidden = m !== "register"; $("#authName").required = m === "register";
    const go = $("#authGo"); go.dataset.en = m === "login" ? "Login" : "Create account"; go.dataset.hi = m === "login" ? "लॉगिन" : "खाता बनाएँ"; go.textContent = L(go.dataset.en, go.dataset.hi);
    $("#authPass").autocomplete = m === "login" ? "current-password" : "new-password"; $("#authErr").textContent = "";
  }
  function openAuth(m = "login") { setMode(m); $("#authModal").hidden = false; setTimeout(() => $("#authEmail").focus(), 30); }
  function closeAuth() { $("#authModal").hidden = true; $("#authForm").reset(); $("#authErr").textContent = ""; }
  $("#loginBtn").onclick = () => openAuth("login");
  $("#tabLogin").onclick = () => setMode("login"); $("#tabReg").onclick = () => setMode("register");
  $("#authClose").onclick = closeAuth;
  $("#authModal").addEventListener("click", e => { if (e.target.id === "authModal") closeAuth(); });
  addEventListener("keydown", e => { if (e.key === "Escape" && !$("#authModal").hidden) closeAuth(); });

  $("#authForm").addEventListener("submit", async e => {
    e.preventDefault();
    const btn = $("#authGo"); btn.disabled = true;
    const body = { email: $("#authEmail").value, password: $("#authPass").value };
    if (mode === "register") body.name = $("#authName").value;
    const r = await api(mode === "login" ? "/api/login" : "/api/register", "POST", body);
    btn.disabled = false;
    if (!r.ok) { $("#authErr").textContent = failText(r); return; }
    setUser(r.data.user); closeAuth();
    toastRaw(I18N.msg(lang(), "welcome", { name: r.data.user.name }));
    // carry a guest's local history over to the new account (once)
    const local = localHist();
    if (local.length && !(user.history || []).length) {
      for (const h of local.slice().reverse()) { const x = await api("/api/history", "POST", { entry: { p: h.p, ids: h.ids } }); if (x.ok) setUser(x.data.user); }
      localStorage.removeItem(KEY); renderHistory();
    }
  });

  /* top-bar account menu */
  function renderAuthUI() {
    $("#loginBtn").hidden = !!user || !authOK;
    $("#userMenu").hidden = !user;
    if (user) { $("#avatarBtn").textContent = (user.name || "?").trim().charAt(0).toUpperCase(); $("#ddName").textContent = user.name; $("#ddEmail").textContent = user.email; }
    const ok = user && user.profile && window.sahayak && window.sahayak.isComplete(user.profile);
    $("#useProfile").hidden = !ok;
  }
  $("#avatarBtn").onclick = e => { e.stopPropagation(); const d = $("#dropdown"); d.hidden = !d.hidden; $("#avatarBtn").setAttribute("aria-expanded", String(!d.hidden)); };
  addEventListener("click", () => { $("#dropdown").hidden = true; });
  $("#ddProfile").onclick = () => { $("#dropdown").hidden = true; };
  $("#ddLogout").onclick = async () => { await api("/api/logout", "POST", {}); setUser(null); toast("Logged out.", "लॉगआउट हो गया।"); };
  $("#useProfile").onclick = () => { if (user && user.profile) window.sahayak.useProfile(user.profile); };

  function setUser(u) { user = u; renderAuthUI(); renderProfile(); renderHistory(); if (user) refreshWatch(); else { watchState = null; clearTimeout(watchTimer); } }

  /* profile section */
  const opt = (v, label, cur) => `<option value="${esc(v)}"${String(cur) === String(v) ? " selected" : ""}>${esc(label)}</option>`;
  function renderProfile() {
    const lg = lang(), body = $("#profileBody");
    if (!authOK) { body.innerHTML = `<div class="panel"><p>${esc(NOSERVER())}</p></div>`; return; }
    if (!user) {
      body.innerHTML = `<div class="panel"><p>${L("Log in to save your details so you don't have to answer the questions every time, and to keep your search history across visits.", "अपनी जानकारी सेव करने के लिए लॉगिन करें, ताकि हर बार सवालों के जवाब न देने पड़ें और आपका इतिहास बना रहे।")}</p><button type="button" class="primary" id="pLogin">${L("Login / Create account", "लॉगिन / खाता बनाएँ")}</button></div>`;
      $("#pLogin").onclick = () => openAuth("login"); return;
    }
    const p = user.profile || {};
    body.innerHTML = `
      <form class="panel pform" id="pForm" autocomplete="off">
        <h3>👤 ${esc(user.name)} <small>${esc(user.email)}</small></h3>
        <div class="fgrid">
          <label>${L("Name", "नाम")}<input id="pName" type="text" maxlength="60" required value="${esc(user.name)}"></label>
          <label>${L("Age", "आयु")}<input id="pAge" type="number" min="0" max="120" value="${p.age ?? ""}"></label>
          <label>${L("Gender", "लिंग")}<select id="pGender">${opt("", "—", p.gender ?? "")}${opt("female", L("Female", "महिला"), p.gender)}${opt("male", L("Male", "पुरुष"), p.gender)}${opt("other", L("Other", "अन्य"), p.gender)}</select></label>
          <label>${L("State / UT", "राज्य / केंद्रशासित प्रदेश")}<select id="pState">${opt("", "—", p.state ?? "")}${STATES.map(s => opt(s[0], I18N.state(s[0], lg), p.state)).join("")}</select></label>
          <label>${L("Occupation", "पेशा")}<select id="pOcc">${opt("", "—", p.occ ?? "")}${Object.entries(OCC).map(([k, o]) => opt(k, o[lg], p.occ)).join("")}</select></label>
          <label>${L("Family income per year (₹)", "पारिवारिक वार्षिक आय (₹)")}<input id="pIncome" type="number" min="0" step="1000" value="${p.income ?? ""}"></label>
          <label>${L("Category", "श्रेणी")}<select id="pCat">${opt("", "—", p.cat ?? "")}${Object.entries(CATS).map(([k, c]) => opt(k, c[lg], p.cat)).join("")}</select></label>
          <label>${L("Disability (40%+, certified)", "दिव्यांगता (40%+, प्रमाणित)")}<select id="pDis">${opt("", "—", p.dis === undefined ? "" : p.dis ? "yes" : "no")}${opt("no", L("No", "नहीं"), p.dis === false ? "no" : "")}${opt("yes", L("Yes", "हाँ"), p.dis === true ? "yes" : "")}</select></label>
        </div>
        <p class="err" id="pErr" role="alert"></p>
        <div class="row">
          <button type="submit" class="primary">${L("Save profile", "प्रोफ़ाइल सेव करें")}</button>
          <button type="button" class="ghost" id="pFind">${L("Find schemes with this profile", "इस प्रोफ़ाइल से योजनाएँ खोजें")}</button>
          <button type="button" class="ghost" id="pClear">${L("Clear saved details", "सेव की गई जानकारी मिटाएँ")}</button>
        </div>
        <p class="fine">${L("Your answers are saved here automatically after each search. Income and category are sensitive: they stay on the server you run.", "हर खोज के बाद आपके जवाब यहाँ अपने आप सेव होते हैं। आय और श्रेणी संवेदनशील जानकारी हैं: ये केवल आपके चलाए सर्वर पर रहती हैं।")}</p>
      </form>
      <div class="panel watch" id="watchPanel"></div>
      <div class="panel danger">
        <h3>${L("Delete account", "खाता हटाएँ")}</h3>
        <p class="fine">${L("Permanently removes your account, saved profile and history. Enter your password to confirm.", "आपका खाता, प्रोफ़ाइल और इतिहास स्थायी रूप से हट जाएगा। पुष्टि के लिए पासवर्ड लिखें।")}</p>
        <div class="row"><input id="pDelPw" type="password" autocomplete="current-password" placeholder="${L("Password", "पासवर्ड")}"><button type="button" class="ghost warn" id="pDelete">${L("Delete my account", "मेरा खाता हटाएँ")}</button></div>
        <p class="err" id="pDelErr" role="alert"></p>
      </div>`;

    drawWatch();                                                                // the form was just rebuilt: refill the watch panel from its saved state
    const read = () => {                                                        // form -> profile (only filled fields)
      const o = {}, v = id => $(id).value;
      if (v("#pAge") !== "") o.age = Number(v("#pAge")); if (v("#pGender")) o.gender = v("#pGender"); if (v("#pState")) o.state = v("#pState");
      if (v("#pOcc")) o.occ = v("#pOcc"); if (v("#pIncome") !== "") o.income = Number(v("#pIncome")); if (v("#pCat")) o.cat = v("#pCat");
      if (v("#pDis")) o.dis = v("#pDis") === "yes"; return o;
    };
    $("#pForm").addEventListener("submit", async e => {
      e.preventDefault(); $("#pErr").textContent = "";
      const r = await api("/api/profile", "PUT", { name: $("#pName").value, profile: read() });
      if (!r.ok) { $("#pErr").textContent = failText(r); return; }
      setUser(r.data.user); toast("Profile saved.", "प्रोफ़ाइल सेव हो गई।");
    });
    $("#pFind").onclick = () => {
      const o = read();
      if (!window.sahayak.isComplete(o)) { $("#pErr").textContent = L("Please fill in every field first (age, gender, state, occupation, income, category, disability).", "कृपया पहले सभी फ़ील्ड भरें (आयु, लिंग, राज्य, पेशा, आय, श्रेणी, दिव्यांगता)।"); return; }
      $("#pErr").textContent = ""; location.hash = "#home"; setTimeout(() => window.sahayak.useProfile(o), 250);
    };
    $("#pClear").onclick = async () => { const r = await api("/api/profile", "PUT", { profile: null }); if (r.ok) { setUser(r.data.user); toast("Saved details cleared.", "सेव की गई जानकारी मिटा दी गई।"); } };
    $("#pDelete").onclick = async () => {
      if (!confirm(L("Delete your account permanently?", "क्या आप अपना खाता स्थायी रूप से हटाना चाहते हैं?"))) return;
      const r = await api("/api/account", "DELETE", { password: $("#pDelPw").value });
      if (!r.ok) { $("#pDelErr").textContent = failText(r); return; }
      setUser(null); toast("Account deleted.", "खाता हटा दिया गया।");
    };
  }

  /* ---------- history (account if logged in, otherwise this browser) ---------- */
  const KEY = "sahayak_hist";
  const localHist = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  const hist = () => (user ? user.history || [] : localHist());
  addEventListener("sahayak:results", async e => {
    const entry = { p: e.detail.profile, ids: e.detail.ids };
    if (user) {                                          // auto-save the answers + the result to the account
      await api("/api/profile", "PUT", { profile: entry.p });
      const r = await api("/api/history", "POST", { entry });
      if (r.ok) { setUser(r.data.user); toast("Saved to your profile and history.", "आपकी प्रोफ़ाइल और इतिहास में सेव हुआ।"); }
    } else {
      const h = localHist(); h.unshift({ t: Date.now(), p: entry.p, ids: entry.ids }); localStorage.setItem(KEY, JSON.stringify(h.slice(0, 20))); renderHistory();
    }
  });
  function renderHistory() {
    const h = hist(), lg = lang();
    $("#histList").innerHTML = h.length ? h.map(x => {
      const st = STATES.find(s => s[0] === x.p.state), oc = OCC[x.p.occ];
      const names = x.ids.map(id => SCHEMES.find(s => s.id === id)).filter(Boolean).map(s => `<li>${esc(s.name[lg])}</li>`).join("");
      return `<div class="panel hist"><h4>${esc(new Date(x.t).toLocaleString())} — ${x.ids.length} ${L("scheme(s)", "योजना(एँ)")}</h4>
        <small>${esc(I18N.msg(lg, "hist_line", { age: x.p.age, state: x.p.state || "", occ: oc ? x.p.occ : "", income: "₹" + Number(x.p.income).toLocaleString("en-IN") }))}</small><ul>${names}</ul></div>`;
    }).join("") : `<p class="empty">${L("No searches yet. Chat with the assistant to see results here.", "अभी कोई खोज नहीं। सहायक से बात करें, परिणाम यहाँ दिखेंगे।")}</p>`;
    $("#histClear").style.display = h.length ? "" : "none";
  }
  $("#histClear").onclick = async () => {
    if (user) { const r = await api("/api/history", "DELETE"); if (r.ok) setUser(r.data.user); } else { localStorage.removeItem(KEY); renderHistory(); }
  };

  /* ---------- Daily Scheme Watch (the opt-in agent) ---------- */
  let watchState = null, watchTimer = null;
  const when = t => (t ? new Date(t).toLocaleString() : "—");
  const safeUrl = u => (/^https:\/\/www\.myscheme\.gov\.in\//.test(u) ? u : "#");
  async function refreshWatch() {
    clearTimeout(watchTimer);
    if (!user) { watchState = null; return; }
    const r = await api("/api/watch");
    if (!r.ok) return;
    watchState = r.data.watch; drawWatch();
    if (watchState.status === "running") watchTimer = setTimeout(refreshWatch, 3000);       // poll while the agent works
  }
  const WERR = {
    browser_unavailable: ["The agent needs Microsoft Edge or Chrome installed on the computer that runs the server.", "एजेंट के लिए सर्वर चलाने वाले कंप्यूटर पर Microsoft Edge या Chrome चाहिए।"],
    scrape_failed: ["Couldn't read the scheme site just now. It will try again later.", "अभी योजना साइट नहीं पढ़ पाया। यह बाद में फिर कोशिश करेगा।"],
    interrupted: ["The last run was interrupted. It will run again.", "पिछला रन बीच में रुक गया। यह फिर चलेगा।"]
  };
  function watchCard(it, lastRun) {
    const lg = lang(), closed = it.status === "closed";
    const badge = closed ? '<span class="pill-closed">' + L("Closed", "बंद") + "</span>" : it.eligibility === "likely" ? '<span class="pill-ok">' + L("Likely eligible", "संभावित पात्र") + "</span>" : '<span class="tag">' + L("Check eligibility", "पात्रता जाँचें") + "</span>";
    return '<div class="card ' + (closed ? "closed" : "ok") + '">' +
      '<div class="ctitle"><a href="' + safeUrl(it.url) + '" target="_blank" rel="noopener">' + esc(it.title) + " ↗</a> " + badge + (it.runAt === lastRun && lastRun ? '<span class="tag newtag">' + L("NEW", "नया") + "</span>" : "") + "</div>" +
      (it.benefit ? '<div class="benefit">🎁 ' + esc(it.benefit) + "</div>" : "") +
      (it.why && (it.why[lg] || it.why.en) ? '<div class="help">💡 <b>' + L("How it helps you", "आपको कैसे मदद करेगी") + ":</b> " + esc(it.why[lg] || it.why.en) + "</div>" : "") +
      (closed && it.closedNote ? '<div class="when">🔒 ' + esc(it.closedNote) + "</div>" : "") +
      (it.reasons && it.reasons.length ? "<ul>" + it.reasons.map(x => "<li>" + esc(x) + "</li>").join("") + "</ul>" : "") +
      (it.deadline && !closed ? '<div class="sec">⏰ ' + L("Deadline", "अंतिम तिथि") + ": " + esc(it.deadline) + "</div>" : "") +
      '<div class="src ver">' + L("Source", "स्रोत") + ': <a href="' + safeUrl(it.url) + '" target="_blank" rel="noopener">myScheme ↗</a> · ' + L("AI summary of the page — confirm on the official site.", "पेज का AI सारांश — आधिकारिक साइट पर पुष्टि करें।") + "</div></div>";
  }
  function drawWatch() {
    const el = $("#watchPanel"); if (!el || !watchState) return;
    const w = watchState, open = (w.items || []).filter(i => i.status !== "closed"), closed = (w.items || []).filter(i => i.status === "closed");
    const sum = w.summary;
    let line;
    if (w.running || w.status === "running") line = "⏳ " + L("Searching and reading schemes… this takes about a minute.", "योजनाएँ खोजी और पढ़ी जा रही हैं… लगभग एक मिनट लगेगा।");
    else if (w.status === "error") line = "⚠ " + (WERR[w.error] ? L(WERR[w.error][0], WERR[w.error][1]) : L("The last run failed.", "पिछला रन विफल रहा।"));
    else if (w.lastRun) line = L("Last run: ", "पिछला रन: ") + when(w.lastRun) + (sum ? " · " + I18N.msg(lang(), "watch_summary", { q: sum.queries, a: sum.analysed, k: sum.added }) : "") + (w.enabled ? " · " + L("next run after ", "अगला रन ") + when(w.nextRunAt) : "");
    else line = L("It has not run yet.", "यह अभी तक नहीं चला।");
    const why = !w.profileComplete ? L("Save a complete profile above first.", "पहले ऊपर पूरी प्रोफ़ाइल सेव करें।") : !w.canRunNow && !w.running ? L("Once a day: next run after ", "दिन में एक बार: अगला रन ") + when(w.nextRunAt) : "";
    el.innerHTML = '<h3>🤖 ' + L("Daily Scheme Watch", "रोज़ की योजना निगरानी") + "</h3>" +
      "<p class='fine' style='margin-top:0'>" + L("An AI agent that, at most once a day, looks for new government schemes matching your saved criteria, tells you why each could help you, and flags ones that are already closed. It runs only if you turn it on.", "एक AI एजेंट जो दिन में अधिकतम एक बार आपके सेव किए मानदंड से मेल खाती नई सरकारी योजनाएँ खोजता है, बताता है कि हर एक आपको कैसे मदद करेगी, और पहले से बंद योजनाओं को चिह्नित करता है। यह तभी चलता है जब आप इसे चालू करें।") + "</p>" +
      '<div class="row"><label class="switch"><input type="checkbox" id="wOn"' + (w.enabled ? " checked" : "") + "> " + L("Run it once a day for me", "मेरे लिए रोज़ एक बार चलाएँ") + "</label>" +
      '<button type="button" class="primary" id="wRun"' + (w.canRunNow ? "" : " disabled") + ">" + L("Run now", "अभी चलाएँ") + "</button></div>" +
      (why ? '<p class="fine">' + esc(why) + "</p>" : "") +
      '<p class="wstat" role="status">' + line + "</p><p class=\"err\" id=\"wErr\" role=\"alert\"></p>" +
      (open.length ? '<h4 class="whead">✨ ' + L("New for you", "आपके लिए नई") + "</h4><div class=\"cards\">" + open.map(i => watchCard(i, w.lastRun)).join("") + "</div>" : "") +
      (closed.length ? '<h4 class="whead">🔒 ' + L("Closed — they were open before", "बंद — पहले खुली थीं") + "</h4><div class=\"cards\">" + closed.map(i => watchCard(i, w.lastRun)).join("") + "</div>" : "") +
      (!open.length && !closed.length && w.lastRun && w.status !== "running" ? '<p class="empty">' + L("Nothing new matched your criteria this time. It keeps looking each day.", "इस बार आपके मानदंड से कुछ नया नहीं मिला। यह हर दिन देखता रहेगा।") + "</p>" : "") +
      '<p class="fine">' + L("Privacy: it searches the public myScheme site using keywords from your criteria. When an AI key is set, the scheme text and your criteria are sent to the AI service to judge it.", "गोपनीयता: यह आपके मानदंड के कीवर्ड से सार्वजनिक myScheme साइट खोजता है। AI कुंजी सेट होने पर योजना का पाठ और आपके मानदंड इसे परखने के लिए AI सेवा को भेजे जाते हैं।") + "</p>";
    $("#wOn").onchange = async e => { const r = await api("/api/watch", "PUT", { enabled: e.target.checked }); if (r.ok) { watchState = r.data.watch; drawWatch(); toast(e.target.checked ? "Daily watch is on." : "Daily watch is off.", e.target.checked ? "रोज़ की निगरानी चालू।" : "रोज़ की निगरानी बंद।"); } };
    $("#wRun").onclick = async () => {
      $("#wErr").textContent = "";
      const r = await api("/api/watch/run", "POST", {});
      if (r.data.watch) watchState = r.data.watch;
      if (r.status === 429) $("#wErr").textContent = r.data.error === "busy" ? L("Another run is in progress. Try again in a minute.", "एक और रन जारी है। एक मिनट बाद फिर कोशिश करें।") : L("It runs once a day. Next run after ", "यह दिन में एक बार चलता है। अगला रन ") + when(watchState && watchState.nextRunAt);
      else if (!r.ok) $("#wErr").textContent = r.status === 0 ? NOSERVER() : r.data.error === "profile_incomplete" ? L("Save a complete profile first.", "पहले पूरी प्रोफ़ाइल सेव करें।") : failText(r);
      drawWatch(); if (r.ok) { clearTimeout(watchTimer); watchTimer = setTimeout(refreshWatch, 1500); }
    };
  }
  // the chat's "Daily scheme watch" chip
  addEventListener("sahayak:watch", () => {
    if (!authOK) { toast("Accounts need the app server (node serve.js).", "खातों के लिए ऐप सर्वर (node serve.js) चाहिए।"); return; }
    if (!user) { toast("Log in to use the daily scheme watch.", "रोज़ की योजना निगरानी के लिए लॉगिन करें।"); openAuth("login"); return; }
    location.hash = "#profile"; setTimeout(() => { const p = $("#watchPanel"); if (p) p.scrollIntoView({ behavior: "smooth", block: "start" }); }, 350);
  });

  // who am I? (also tells us whether the app server is there at all)
  api("/api/me").then(r => { if (r.status === 0) { authOK = false; renderAuthUI(); renderProfile(); } else setUser(r.data.user || null); });

  applyLabels(); onScroll();
})();
