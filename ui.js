/* Dashboard behaviour: 3D CSS scenes that change on scroll, scheme browser, history, stats.
 * No canvas/WebGL; the only per-scroll work is writing a couple of transform strings via rAF. */
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const lang = () => document.documentElement.lang === "hi" ? "hi" : "en";
  const L = (en, hi) => (lang() === "hi" ? hi : en);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------- static labels (data-en / data-hi) ---------- */
  function applyLabels() {
    const hi = lang() === "hi";
    $$("[data-en]").forEach(e => { e.textContent = hi ? e.dataset.hi : e.dataset.en; });
    $$("[data-ph-en]").forEach(e => { e.placeholder = hi ? e.dataset.phHi : e.dataset.phEn; });
    $("#langEn").classList.toggle("on", !hi); $("#langHi").classList.toggle("on", hi);
    renderFilters(); renderSchemes(); renderPopular(); renderHistory();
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

  /* ---------- scroll-driven changes (rAF-throttled) ---------- */
  const hero = $("#hero"), bg = $("#bg"), f1 = $(".f1"), f2 = $(".f2");
  let ticking = false;
  function onScroll() {
    ticking = false;
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight), y = scrollY, p = Math.min(1, y / max);
    const ang = -38 + p * 260;                                   // scene turns as you scroll
    heroStage.style.transform = `rotateX(${58 - p * 14}deg) rotateZ(${ang}deg) scale(${(0.58 - p * 0.08).toFixed(3)})`;
    sideStage.style.transform = `rotateX(60deg) rotateZ(${20 + p * 540}deg) scale(.36)`;
    hero.style.setProperty("--hh", Math.round(226 + p * 70));    // banner hue shifts
    bg.style.setProperty("--h", Math.round(228 + p * 40));       // page tint shifts
    f1.style.transform = `translateY(${(-y * 0.18).toFixed(1)}px)`;
    f2.style.transform = `translateY(${(y * 0.12).toFixed(1)}px)`;
    // active nav item
    let cur = "home";
    for (const s of $$(".main > section")) if (s.getBoundingClientRect().top < innerHeight * 0.4) cur = s.id;
    if (max - y < 80) cur = "about";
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
  const flip = want => { if (lang() !== want) $("#lang").click(); };
  $("#langEn").onclick = () => flip("en"); $("#langHi").onclick = () => flip("hi");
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
    $("#filters").innerHTML = FILTERS.map(([k, en, hi]) => `<button type="button" data-f="${k}" class="${filter === k ? "on" : ""}">${lang() === "hi" ? hi : en}</button>`).join("");
    $$("#filters button").forEach(b => b.onclick = () => { filter = b.dataset.f; renderFilters(); renderSchemes(); });
  }
  function schemeCard(s, hl) {
    const v = VERIFIED[s.id], lg = lang();
    const st = s.crit.state ? STATES.find(x => x[0] === s.crit.state) : null;
    return `<div class="card ${hl ? "hl" : ""}" id="sc-${s.id}">
      <div class="ctitle">${esc(s.name[lg])} <span class="tag">${s.level === "state" ? esc(st ? st[lg === "hi" ? 2 : 1] : "State") : L("Central", "केंद्र")}</span></div>
      <div class="benefit">🎁 ${esc(s.benefit[lg])}</div>
      <div class="sec">📄 ${L("Documents", "दस्तावेज़")}: <span style="font-weight:400">${s.docs.map(d => esc(DOCS[d][lg === "hi" ? 1 : 0])).join(", ")}</span></div>
      <a class="apply" href="${s.link}" target="_blank" rel="noopener">${L("Official link", "आधिकारिक लिंक")} ↗</a>
      ${v ? `<div class="src ver">✔ ${L("Rules checked on myScheme", "नियम myScheme पर जाँचे गए")} (${v.date}) · <a href="${v.src}" target="_blank" rel="noopener">${L("source", "स्रोत")} ↗</a></div>`
          : `<div class="src unv">⚠ ${L("Not yet checked against an official page.", "अभी आधिकारिक पृष्ठ से जाँचा नहीं गया।")}</div>`}
    </div>`;
  }
  function renderSchemes(highlight) {
    const t = query.toLowerCase();
    const list = SCHEMES.filter(s =>
      (filter === "all" || (filter === "verified" ? VERIFIED[s.id] : s.level === filter)) &&
      (!t || (s.name.en + " " + s.name.hi + " " + s.benefit.en + " " + s.benefit.hi + " " + s.id).toLowerCase().includes(t)));
    $("#schemeGrid").innerHTML = list.length ? list.map(s => schemeCard(s, s.id === highlight)).join("") : `<p class="empty">${L("No schemes match your search.", "कोई योजना नहीं मिली।")}</p>`;
    if (highlight) setTimeout(() => { const e = $("#sc-" + highlight); if (e) e.scrollIntoView({ block: "center" }); }, 60);
  }
  q.addEventListener("input", () => { query = q.value.trim(); renderSchemes(); if (query && scrollY < $("#schemes").offsetTop - 200) location.hash = "#schemes"; });

  /* ---------- history ---------- */
  const KEY = "sahayak_hist";
  const hist = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  addEventListener("sahayak:results", e => {
    const h = hist(); h.unshift({ t: Date.now(), p: e.detail.profile, ids: e.detail.ids }); localStorage.setItem(KEY, JSON.stringify(h.slice(0, 20))); renderHistory();
  });
  function renderHistory() {
    const h = hist(), lg = lang();
    $("#histList").innerHTML = h.length ? h.map(x => {
      const st = STATES.find(s => s[0] === x.p.state), oc = OCC[x.p.occ];
      const names = x.ids.map(id => SCHEMES.find(s => s.id === id)).filter(Boolean).map(s => `<li>${esc(s.name[lg])}</li>`).join("");
      return `<div class="panel hist"><h4>${esc(new Date(x.t).toLocaleString())} — ${x.ids.length} ${L("scheme(s)", "योजना(एँ)")}</h4>
        <small>${L("Age", "आयु")} ${x.p.age} · ${st ? esc(st[lg === "hi" ? 2 : 1]) : ""} · ${oc ? esc(oc[lg]) : ""} · ₹${Number(x.p.income).toLocaleString("en-IN")}</small><ul>${names}</ul></div>`;
    }).join("") : `<p class="empty">${L("No searches yet. Chat with the assistant to see results here.", "अभी कोई खोज नहीं। सहायक से बात करें, परिणाम यहाँ दिखेंगे।")}</p>`;
    $("#histClear").style.display = h.length ? "" : "none";
  }
  $("#histClear").onclick = () => { localStorage.removeItem(KEY); renderHistory(); };

  applyLabels(); onScroll();
})();
