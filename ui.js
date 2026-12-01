/* Dashboard UI: navigation scroll-spy, step progress, scheme browser, history, stats. */
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const lang = () => document.documentElement.lang === "hi" ? "hi" : "en";
  const L = (en, hi) => (lang() === "hi" ? hi : en);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  let lastStep = { profile: {}, stepIdx: 0, total: 7, done: false };

  /* ---------- static labels (data-en / data-hi) ---------- */
  function applyLabels() {
    const hi = lang() === "hi";
    $$("[data-en]").forEach(e => { e.textContent = hi ? e.dataset.hi : e.dataset.en; });
    $$("[data-ph-en]").forEach(e => { e.placeholder = hi ? e.dataset.phHi : e.dataset.phEn; });
    $("#langEn").classList.toggle("on", !hi);
    $("#langHi").classList.toggle("on", hi);
    renderStepUI(lastStep);
    renderFilters();
    renderSchemes();
    renderPopular();
    renderHistory();
  }

  /* ---------- spokes for the chakra icon ---------- */
  (() => {
    let s = "";
    for (let i = 0; i < 24; i++) {
      const a = i * 15 * Math.PI / 180;
      s += `<line x1="${32 + 6 * Math.cos(a)}" y1="${32 + 6 * Math.sin(a)}" x2="${32 + 26 * Math.cos(a)}" y2="${32 + 26 * Math.sin(a)}"/>`;
    }
    $("#spokes").innerHTML = s;
  })();

  /* ---------- scroll-spy active nav ---------- */
  let ticking = false;
  function onScroll() {
    ticking = false;
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const y = scrollY;
    let cur = "home";
    for (const s of $$(".main > section")) {
      if (s.getBoundingClientRect().top < innerHeight * 0.4) cur = s.id;
    }
    if (max - y < 80) cur = "about";
    $$("nav a").forEach(a => a.classList.toggle("on", a.dataset.nav === cur));
  }
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener("resize", onScroll);

  /* ---------- reveal animation ---------- */
  const io = "IntersectionObserver" in window
    ? new IntersectionObserver(es => es.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      }), { threshold: 0, rootMargin: "0px 0px -4% 0px" })
    : null;
  $$(".reveal").forEach(e => io ? io.observe(e) : e.classList.add("in"));

  /* ---------- stats & quick start ---------- */
  $("#nstates").textContent = STATES.length;
  $("#nver").textContent = Object.keys(VERIFIED).length;
  $("#navSchemeCount").textContent = SCHEMES.length;

  $("#startCheckBtn").onclick = () => {
    $("#chatBox").scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => $("#input").focus(), 250);
  };

  /* ---------- progress chips & step badge ---------- */
  const STEP_KEYS = ["age", "gender", "state", "occ", "income", "cat", "dis"];
  function renderStepUI(detail) {
    lastStep = detail;
    const p = detail.profile || {};
    const curKey = detail.done ? null : STEP_KEYS[detail.stepIdx || 0];
    $$("#prog span").forEach(s => {
      const k = s.dataset.k;
      s.classList.toggle("done", p[k] !== undefined);
      s.classList.toggle("active", !detail.done && k === curKey);
    });
    const badge = $("#stepBadge");
    if (badge) {
      badge.textContent = detail.done
        ? L("Assessment complete", "जाँच पूर्ण")
        : L(`Step ${(detail.stepIdx || 0) + 1} of ${detail.total || 7}`, `चरण ${(detail.stepIdx || 0) + 1} / ${detail.total || 7}`);
    }
  }
  addEventListener("sahayak:step", e => renderStepUI(e.detail));

  /* ---------- language & mic shortcuts ---------- */
  const flip = want => { if (lang() !== want) $("#lang").click(); };
  $("#langEn").onclick = () => flip("en");
  $("#langHi").onclick = () => flip("hi");
  addEventListener("sahayak:lang", applyLabels);
  $("#helpMic").onclick = () => { $("#mic").click(); };

  /* ---------- popular schemes ---------- */
  const POP = [
    ["pmay", "🏠", "#fff7ed", "#ea580c"],
    ["pmjay", "✚", "#ecfdf5", "#059669"],
    ["pmkisan", "🌾", "#eff6ff", "#1d4ed8"]
  ];
  function renderPopular() {
    $("#popular").innerHTML = POP.map(([id, ic, bg, fg]) => {
      const s = SCHEMES.find(x => x.id === id);
      if (!s) return "";
      return `<button type="button" class="pop" data-id="${id}">
        <span class="ic" style="background:${bg};color:${fg}">${ic}</span>
        <span><b>${esc(s.name[lang()].replace(/ \(.*\)$/, ""))}</b><small>${esc(s.benefit[lang()].slice(0, 38))}…</small></span>
        <span class="ar">→</span>
      </button>`;
    }).join("");
    $$(".pop").forEach(b => b.onclick = () => {
      filter = "all"; q.value = ""; query = "";
      renderFilters(); renderSchemes(b.dataset.id);
      location.hash = "#schemes";
    });
  }

  /* ---------- schemes browser ---------- */
  const q = $("#q");
  let filter = "all", query = "";
  const FILTERS = [
    ["all", "All", "सभी"],
    ["central", "Central", "केंद्र"],
    ["state", "State", "राज्य"],
    ["verified", "✓ Verified", "✓ सत्यापित"]
  ];

  function renderFilters() {
    $("#filters").innerHTML = FILTERS.map(([k, en, hi]) =>
      `<button type="button" data-f="${k}" class="${filter === k ? "on" : ""}">${lang() === "hi" ? hi : en}</button>`
    ).join("");
    $$("#filters button").forEach(b => b.onclick = () => {
      filter = b.dataset.f;
      renderFilters();
      renderSchemes();
    });
  }

  function schemeCard(s, hl) {
    const v = VERIFIED[s.id], lg = lang();
    const st = s.crit.state ? STATES.find(x => x[0] === s.crit.state) : null;
    return `<div class="card ${hl ? "hl" : ""}" id="sc-${s.id}">
      <div class="ctitle">${esc(s.name[lg])} <span class="tag">${s.level === "state" ? esc(st ? st[lg === "hi" ? 2 : 1] : "State") : L("Central", "केंद्र")}</span></div>
      <div class="benefit">${esc(s.benefit[lg])}</div>
      <div class="sec">${L("Documents", "दस्तावेज़")}: <span style="font-weight:400">${s.docs.map(d => esc(DOCS[d][lg === "hi" ? 1 : 0])).join(", ")}</span></div>
      ${v
        ? `<div class="src ver">✓ ${L("Rules checked on myScheme", "नियम myScheme पर जाँचे गए")} (${v.date}) · <a href="${v.src}" target="_blank" rel="noopener">${L("source", "स्रोत")} ↗</a></div>`
        : `<div class="src unv">⚠ ${L("Not yet checked against an official page.", "अभी आधिकारिक पृष्ठ से जाँचा नहीं गया।")}</div>`}
      <a class="apply" href="${s.link}" target="_blank" rel="noopener">${L("Official portal", "आधिकारिक पोर्टल")} ↗</a>
    </div>`;
  }

  function renderSchemes(highlight) {
    const t = query.toLowerCase();
    const list = SCHEMES.filter(s =>
      (filter === "all" || (filter === "verified" ? VERIFIED[s.id] : s.level === filter)) &&
      (!t || (s.name.en + " " + s.name.hi + " " + s.benefit.en + " " + s.benefit.hi + " " + s.id).toLowerCase().includes(t))
    );
    $("#schemeCountText").textContent = t
      ? L(`Showing ${list.length} of ${SCHEMES.length} schemes for "${query}"`, `"${query}" के लिए ${SCHEMES.length} में से ${list.length} योजनाएँ`)
      : L(`Showing ${list.length} of ${SCHEMES.length} schemes`, `${SCHEMES.length} में से ${list.length} योजनाएँ दिख रही हैं`);
    $("#schemeGrid").innerHTML = list.length
      ? list.map(s => schemeCard(s, s.id === highlight)).join("")
      : `<p class="empty">${L("No schemes match your search or filter.", "आपकी खोज या फ़िल्टर से कोई योजना नहीं मिली।")}</p>`;
    if (highlight) {
      setTimeout(() => { const e = $("#sc-" + highlight); if (e) e.scrollIntoView({ block: "center" }); }, 60);
    }
  }

  q.addEventListener("input", () => {
    query = q.value.trim();
    renderSchemes();
    if (query && scrollY < $("#schemes").offsetTop - 200) location.hash = "#schemes";
  });

  /* ---------- history ---------- */
  const KEY = "sahayak_hist";
  const hist = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  addEventListener("sahayak:results", e => {
    const h = hist();
    h.unshift({ t: Date.now(), p: e.detail.profile, ids: e.detail.ids });
    localStorage.setItem(KEY, JSON.stringify(h.slice(0, 20)));
    renderHistory();
  });

  function renderHistory() {
    const h = hist(), lg = lang();
    const badge = $("#navHistCount");
    if (badge) { badge.textContent = h.length; badge.hidden = h.length === 0; }
    $("#histList").innerHTML = h.length ? h.map(x => {
      const st = STATES.find(s => s[0] === x.p.state), oc = OCC[x.p.occ];
      const names = x.ids.map(id => SCHEMES.find(s => s.id === id)).filter(Boolean).map(s => `<li>${esc(s.name[lg])}</li>`).join("");
      return `<div class="panel hist">
        <h4>${esc(new Date(x.t).toLocaleString())} — ${x.ids.length} ${L("scheme(s)", "योजना(एँ)")}</h4>
        <small>${L("Age", "आयु")} ${x.p.age} · ${st ? esc(st[lg === "hi" ? 2 : 1]) : ""} · ${oc ? esc(oc[lg]) : ""} · ₹${Number(x.p.income).toLocaleString("en-IN")}</small>
        <ul>${names}</ul>
      </div>`;
    }).join("") : `<p class="empty">${L("No searches yet. Chat with the assistant to see results here.", "अभी कोई खोज नहीं। सहायक से बात करें, परिणाम यहाँ दिखेंगे।")}</p>`;
    $("#histClear").style.display = h.length ? "" : "none";
  }
  $("#histClear").onclick = () => { localStorage.removeItem(KEY); renderHistory(); };

  applyLabels();
  onScroll();
})();
