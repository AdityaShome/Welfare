/* Dashboard UI: panel switching, togglable sidebar, step progress, scheme browser, history, stats. */
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const lang = () => document.documentElement.lang === "hi" ? "hi" : "en";
  const L = (en, hi) => (lang() === "hi" ? hi : en);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  let lastStep = { profile: {}, stepIdx: 0, total: 7, done: false };
  const PANELS = new Set(["home", "schemes", "history", "about"]);
  let activePanel = "home";

  /* ---------- theme (light / dark) ---------- */
  const THEME_KEY = "sahayak_theme";
  const themeBtn = $("#themeToggle"), moonIc = $("#themeIconMoon"), sunIc = $("#themeIconSun"), themeLbl = $("#themeLabel");
  function applyTheme(t) {
    const dark = t === "dark";
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    if (moonIc) moonIc.hidden = dark;
    if (sunIc) sunIc.hidden = !dark;
    if (themeLbl) themeLbl.textContent = dark ? L("Light", "लाइट") : L("Dark", "डार्क");
    if (themeBtn) {
      const label = dark ? L("Switch to light mode", "लाइट मोड पर जाएँ") : L("Switch to dark mode", "डार्क मोड पर जाएँ");
      themeBtn.title = label;
      themeBtn.setAttribute("aria-label", label);
    }
  }
  themeBtn?.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem(THEME_KEY, next);
    applyTheme(next);
  });
  applyTheme(localStorage.getItem(THEME_KEY) || "light");

  /* ---------- panel switching ---------- */
  function showPanel(id, focusInput = false) {
    if (!PANELS.has(id)) id = "home";
    activePanel = id;
    $$(".panels > section.sec").forEach(s => s.classList.toggle("active", s.id === id));
    $$("nav a[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === id));
    if (location.hash !== "#" + id) history.replaceState(null, "", "#" + id);
    scrollTo({ top: 0, behavior: "instant" });
    closeMobileDrawer();
    if (id === "home" && focusInput) setTimeout(() => $("#input")?.focus(), 80);
  }

  $$("nav a[data-nav]").forEach(a => a.addEventListener("click", e => {
    e.preventDefault();
    showPanel(a.dataset.nav, a.dataset.nav === "home");
  }));

  $$("[data-jump]").forEach(el => el.addEventListener("click", e => {
    e.preventDefault();
    const target = el.dataset.jump;
    showPanel(target, target === "home");
  }));

  addEventListener("hashchange", () => {
    const id = location.hash.replace(/^#/, "");
    if (PANELS.has(id) && id !== activePanel) showPanel(id);
  });

  /* ---------- togglable sidebar ---------- */
  const sideToggle = $("#sideToggle"), sideClose = $("#sideClose"), sideBackdrop = $("#sideBackdrop");
  const isMobile = () => window.innerWidth <= 860;

  function closeMobileDrawer() {
    document.body.classList.remove("side-open");
    if (isMobile()) sideToggle?.setAttribute("aria-expanded", "false");
  }

  function syncToggleAria() {
    if (!sideToggle) return;
    const open = isMobile()
      ? document.body.classList.contains("side-open")
      : !document.body.classList.contains("side-collapsed");
    sideToggle.setAttribute("aria-expanded", String(open));
  }

  sideToggle?.addEventListener("click", () => {
    if (isMobile()) {
      document.body.classList.toggle("side-open");
    } else {
      document.body.classList.toggle("side-collapsed");
    }
    syncToggleAria();
  });
  sideClose?.addEventListener("click", () => { closeMobileDrawer(); syncToggleAria(); });
  sideBackdrop?.addEventListener("click", () => { closeMobileDrawer(); syncToggleAria(); });
  addEventListener("keydown", e => {
    if (e.key === "Escape" && document.body.classList.contains("side-open")) {
      closeMobileDrawer();
      syncToggleAria();
    }
  });
  addEventListener("resize", () => {
    if (!isMobile()) document.body.classList.remove("side-open");
    syncToggleAria();
  });

  /* ---------- static labels (data-en / data-hi) ---------- */
  function applyLabels() {
    const hi = lang() === "hi";
    $$("[data-en]").forEach(e => { e.textContent = hi ? e.dataset.hi : e.dataset.en; });
    $$("[data-ph-en]").forEach(e => { e.placeholder = hi ? e.dataset.phHi : e.dataset.phEn; });
    $("#langEn").classList.toggle("on", !hi);
    $("#langHi").classList.toggle("on", hi);
    applyTheme(document.documentElement.dataset.theme || "light");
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

  /* ---------- stats ---------- */
  $("#nstates").textContent = STATES.length;
  $("#nver").textContent = Object.keys(VERIFIED).length;
  $("#navSchemeCount").textContent = SCHEMES.length;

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
    ["pmay", "ic-amber", '<svg viewBox="0 0 24 24"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>'],
    ["pmjay", "ic-emerald", '<svg viewBox="0 0 24 24"><path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-2 10h-4v4h-2v-4H7v-2h4V7h2v4h4v2z"/></svg>'],
    ["pmkisan", "ic-cobalt", '<svg viewBox="0 0 24 24"><path d="M12 22c4.97 0 9-4.03 9-9-4.97 0-9 4.03-9 9zM5.6 10.25c0 1.38 1.12 2.5 2.5 2.5.53 0 1.01-.16 1.42-.44l-.02.19c0 1.38 1.12 2.5 2.5 2.5s2.5-1.12 2.5-2.5l-.02-.19c.4.28.89.44 1.42.44 1.38 0 2.5-1.12 2.5-2.5 0-1-.59-1.85-1.43-2.25.84-.4 1.43-1.25 1.43-2.25 0-1.38-1.12-2.5-2.5-2.5-.53 0-1.01.16-1.42.44l.02-.19C14.5 2.12 13.38 1 12 1S9.5 2.12 9.5 3.5l.02.19c-.4-.28-.89-.44-1.42-.44-1.38 0-2.5 1.12-2.5 2.5 0 1 .59 1.85 1.43 2.25-.84.4-1.43 1.25-1.43 2.25zM12 5.5c1.38 0 2.5 1.12 2.5 2.5s-1.12 2.5-2.5 2.5S9.5 9.38 9.5 8s1.12-2.5 2.5-2.5zM3 13c0 4.97 4.03 9 9 9 0-4.97-4.03-9-9-9z"/></svg>']
  ];
  function renderPopular() {
    $("#popular").innerHTML = POP.map(([id, cls, svg]) => {
      const s = SCHEMES.find(x => x.id === id);
      if (!s) return "";
      return `<button type="button" class="pop" data-id="${id}">
        <span class="ic ${cls}">${svg}</span>
        <span><b>${esc(s.name[lang()].replace(/ \(.*\)$/, ""))}</b><small>${esc(s.benefit[lang()].slice(0, 38))}…</small></span>
        <span class="ar">→</span>
      </button>`;
    }).join("");
    $$(".pop").forEach(b => b.onclick = () => {
      filter = "all"; q.value = ""; query = "";
      renderFilters();
      showPanel("schemes");
      renderSchemes(b.dataset.id);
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
      <div class="ctitle">${esc(s.name[lg])} <span class="tag ${s.level === "state" ? "tag-state" : "tag-central"}">${s.level === "state" ? esc(st ? st[lg === "hi" ? 2 : 1] : "State") : L("Central", "केंद्र")}</span></div>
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
    if (query && activePanel !== "schemes") showPanel("schemes");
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

  /* ---------- init ---------- */
  applyLabels();
  const initHash = location.hash.replace(/^#/, "");
  showPanel(PANELS.has(initHash) ? initHash : "home");
  syncToggleAria();
})();
