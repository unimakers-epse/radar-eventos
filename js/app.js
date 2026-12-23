/* Radar de eventos · arranque
   Conecta los controles con las vistas. */
(function () {
  "use strict";
  const R = window.Radar, { $, h, S, TODAY } = R;
  const A = R.app = {};
  const FIELDS = { fCont: "cont", fCountry: "country", fText: "text", fFrom: "from", fTo: "to", fStatus: "status", fCost: "cost", fFormat: "format", fSignup: "signup", fKm: "km", fSort: "sort" };
  const VIEWS = ["map", "cal", "year", "list"];

  /* ---------- controles ---------- */
  function fillCountries() {
    const list = Object.entries(R.countries).filter(([code, c]) => (!S.cont || c.cont === S.cont) && R.EVENTS.some((e) => e.country === code)).sort((a, b) => a[1].n.localeCompare(b[1].n, "es"));
    $("fCountry").replaceChildren(h("option", { value: "", text: "Todos los países" }), ...list.map(([code, c]) => h("option", { value: code, text: c.n })));
    $("fCountry").value = S.country;
  }
  function build() {
    $("fCont").replaceChildren(h("option", { value: "", text: "Todo el mundo" }), ...R.CONT_ORDER.filter((c) => R.EVENTS.some((e) => e.cont === c)).map((c) => h("option", { value: c, text: c === "Global" ? "En línea o global" : c })));
    const months = () => [h("option", { value: "", text: "Cualquier mes" }), ...R.MONTHS.map((m) => h("option", { value: m, text: R.cap(R.monthName(m)) }))];
    $("fFrom").replaceChildren(...months()); $("fTo").replaceChildren(...months());
    $("fAud").replaceChildren(...Object.entries(R.AUD).map(([k, n]) => h("button", { type: "button", class: "chip", "data-k": k, text: n, onclick: () => { S.aud.has(k) ? S.aud.delete(k) : S.aud.add(k); A.syncControls(); A.update(); } })));

    for (const [id, prop] of Object.entries(FIELDS)) {
      if (id === "fText") continue;
      $(id).onchange = (ev) => {
        S[prop] = ev.target.value;
        if (prop === "cont") { S.country = ""; fillCountries(); }
        if (prop === "country" && S.country) { S.cont = R.countries[S.country].cont; fillCountries(); }
        A.syncControls();
        if (prop === "sort") { R.vistas.list(); R.writeUrl(); } else A.update(["cont", "country", "km"].includes(prop));
      };
    }
    let t; $("fText").oninput = (ev) => { clearTimeout(t); t = setTimeout(() => { S.text = ev.target.value.trim(); A.update(); }, 160); };
    $("fText").onkeydown = (ev) => { if (ev.key === "Enter") { ev.target.blur(); R.mapa.fit(); if (R.isMobile() && S.view === "map") A.setView("list"); } };
    $("fPast").onchange = (ev) => { S.hidePast = ev.target.checked; A.update(); };

    $("moreBtn").onclick = () => toggleMore();
    $("moreDone").onclick = () => toggleMore(false);
    $("clearBtn").onclick = A.clearFilters;
    document.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => {
      if (R.isMobile()) R.ficha.close();
      if (b.dataset.view === "list" && S.mode === "saved") A.setMode("all");
      A.setView(b.dataset.view);
    }));
    document.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => { A.setMode(b.dataset.mode); if (b.dataset.goto) { R.ficha.close(); A.setView(b.dataset.goto); } }));
    $("exportBtn").onclick = R.ficha.openExport; $("infoBtn").onclick = R.ficha.openInfo;
    $("panelClose").onclick = R.ficha.close;
    $("themeBtn").onclick = () => {
      const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = next; R.store.set("tema", next);
      document.querySelector('meta[name="theme-color"]').content = next === "light" ? "#f6f4ef" : "#0f1217";
      R.mapa.theme();
    };
    $("calPrev").onclick = () => R.vistas.moveMonth(-1); $("calNext").onclick = () => R.vistas.moveMonth(1);
    $("calToday").onclick = () => { S.calMonth = new Date(TODAY.getFullYear(), TODAY.getMonth(), 1); R.vistas.cal(); };

    $("ringsBtn").onclick = () => { R.mapa.setRings(!R.mapa.ringsOn()); paintOrigin(); };
    $("locBtn").onclick = locate;

    document.addEventListener("keydown", (ev) => {
      const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName);
      if (ev.key === "Escape") { if (!$("panel").hidden) R.ficha.close(); else if (!$("morePanel").hidden) toggleMore(false); }
      else if (ev.key === "/" && !typing && !ev.ctrlKey && !ev.metaKey) { ev.preventDefault(); $("fText").focus(); }
    });
    document.addEventListener("click", (ev) => { const d = $("sinSede"); if (d.open && !d.contains(ev.target)) d.open = false; });
    window.addEventListener("hashchange", fromHash);

    // en el móvil el ámbito pasa al panel de filtros
    const mq = matchMedia("(max-width: 900px)");
    const place = () => { (mq.matches ? $("scopeMobile") : $("scopeDesk")).append($("scope")); (mq.matches ? $("pillsMobile") : $("pillsDesk")).append($("pills")); if (S.mode) renderPills(); if (!mq.matches && S.view === "list") A.setView("map"); R.mapa.resize(); };
    mq.addEventListener("change", place); place();
  }
  function toggleMore(on) {
    const p = $("morePanel"); p.hidden = on == null ? !p.hidden : !on;
    $("moreBtn").setAttribute("aria-expanded", String(!p.hidden)); document.body.classList.toggle("con-filtros", !p.hidden);
    R.mapa.resize();
  }

  /* ---------- origen de las distancias ---------- */
  function paintOrigin() {
    const mine = R.origin.n !== R.HOME.n;
    $("ringsBtn").setAttribute("aria-pressed", String(R.mapa.ringsOn()));
    $("ringsLabel").textContent = mine ? "Distancias desde tu ubicación" : `Distancias desde ${R.HOME.n}`;
    $("locBtn").title = mine ? `Volver a ${R.HOME.n}` : "Usar mi ubicación"; $("locBtn").setAttribute("aria-label", $("locBtn").title); $("locBtn").setAttribute("aria-pressed", String(mine));
    $("kmLabel").textContent = mine ? "Distancia desde ti" : `Distancia desde ${R.HOME.n}`;
    $("sortKm").textContent = mine ? "por cercanía a ti" : `por cercanía a ${R.HOME.n}`;
  }
  function setOrigin(o) {
    R.origin = o; R.store.set("origen", o === R.HOME ? "" : JSON.stringify(o)); R.measure(); paintOrigin(); R.mapa.setRings(true); paintOrigin(); A.update();
  }
  function locate() {
    if (R.origin.n !== R.HOME.n) { setOrigin(R.HOME); return; }
    if (!navigator.geolocation) { toast("Este navegador no da la ubicación."); return; }
    $("locBtn").disabled = true;
    navigator.geolocation.getCurrentPosition(
      (p) => { $("locBtn").disabled = false; setOrigin({ lat: +p.coords.latitude.toFixed(2), lon: +p.coords.longitude.toFixed(2), n: "tu ubicación" }); },
      () => { $("locBtn").disabled = false; toast("No hemos podido leer tu ubicación. Seguimos midiendo desde Elche."); },
      { maximumAge: 6e5, timeout: 1e4 });
  }
  let toastT; function toast(text) { const t = $("toast"); t.textContent = text; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 4500); }

  /* ---------- filtros activos ---------- */
  const optText = (id) => { const o = $(id).selectedOptions[0]; return o ? o.textContent : ""; };
  function pills() {
    const out = [], add = (text, off) => out.push({ text, off });
    if (S.country) add(R.countries[S.country].n, () => { S.country = ""; }); else if (S.cont) add(optText("fCont"), () => { S.cont = ""; });
    if (S.text) add(`«${S.text}»`, () => { S.text = ""; });
    if (S.from || S.to) add(S.from === S.to ? R.cap(R.monthName(S.from)) : `${S.from ? "desde " + R.monthName(S.from) : ""} ${S.to ? "hasta " + R.monthName(S.to) : ""}`.trim(), () => { S.from = S.to = ""; });
    if (S.km) add(optText("fKm"), () => { S.km = ""; });
    if (S.signup) add(R.SIGNUP[S.signup], () => { S.signup = ""; });
    if (S.status) add(optText("fStatus"), () => { S.status = ""; });
    if (S.cost) add(R.COST[S.cost], () => { S.cost = ""; });
    if (S.format) add(R.FORMAT[S.format], () => { S.format = ""; });
    for (const c of S.cats) add(R.CATS[c].n, () => S.cats.delete(c));
    for (const a of S.aud) add(R.AUD[a], () => S.aud.delete(a));
    if (!S.hidePast) add("Con los ya celebrados", () => { S.hidePast = true; });
    return out;
  }
  A.pillCount = () => pills().length;
  function renderPills() {
    const list = pills(), refit = () => { fillCountries(); A.syncControls(); A.update(true); };
    // en el móvil el mapa y la lista no se ven a la vez: aquí se recuerda qué lista está puesta
    const mode = { saved: "Solo guardados", deadline: "Solo con plazo abierto", shared: "Lista compartida" }[S.mode];
    if (R.isMobile() && mode) list.unshift({ text: mode, off: () => { S.mode = "all"; S.shared = null; } });
    $("pills").hidden = !list.length;
    $("pills").replaceChildren(...list.map((p) => h("button", { type: "button", class: "pill", "aria-label": `Quitar filtro: ${p.text}`, onclick: () => { p.off(); refit(); } }, p.text, h("span", { "aria-hidden": "true", text: "×" }))), ...(list.length > 1 ? [h("button", { type: "button", class: "enlace", text: "Quitar todos", onclick: A.clearFilters })] : []));
    const inPanel = [S.from || S.to, S.status, S.cost, S.format, S.signup, S.km].filter(Boolean).length + S.aud.size + (S.hidePast ? 0 : 1) + (R.isMobile() && (S.cont || S.country) ? 1 : 0);
    $("moreCount").hidden = !inPanel; $("moreCount").textContent = inPanel;
  }
  A.clearFilters = () => {
    Object.assign(S, { cont: "", country: "", text: "", from: "", to: "", status: "", cost: "", format: "", signup: "", km: "", hidePast: true });
    S.cats.clear(); S.aud.clear(); fillCountries(); A.syncControls(); A.update(true);
  };
  A.syncControls = () => {
    for (const [id, prop] of Object.entries(FIELDS)) if ($(id).value !== S[prop]) $(id).value = S[prop];
    $("fPast").checked = S.hidePast;
    document.querySelectorAll("#fAud .chip").forEach((c) => c.setAttribute("aria-pressed", String(S.aud.has(c.dataset.k))));
  };
  function renderCats() {
    const had = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.cat;
    $("fCats").replaceChildren(...Object.entries(R.CATS).map(([k, c]) => {
      const n = R.EVENTS.filter((e) => e.cat === k && R.matches(e, "cats")).length;
      return h("button", { type: "button", class: "chip tipo", "data-cat": k, "aria-pressed": String(S.cats.has(k)), style: `--c:var(--c-${k})`, html: `${R.catIcon(k)}<span>${c.n}</span><small>${n}</small>`, onclick: () => { S.cats.has(k) ? S.cats.delete(k) : S.cats.add(k); A.update(); } });
    }));
    if (had) { const b = document.querySelector(`#fCats [data-cat="${had}"]`); if (b) b.focus({ preventScroll: true }); }
  }

  /* ---------- modos de la lista ---------- */
  A.setMode = (m) => {
    S.mode = m; if (m !== "shared") S.shared = null;
    A.update(m !== "all");
  };
  function renderModes() {
    const open = R.EVENTS.filter((e) => e.deadlineDate && e.deadlineDate >= TODAY).length;
    $("fSort").hidden = S.mode === "deadline"; $("nPlazos").textContent = open; $("nGuardados").textContent = R.saved.size; $("nDock").textContent = R.saved.size; $("nDock").hidden = !R.saved.size;
    document.querySelectorAll(".modos [data-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === S.mode)));
    document.querySelectorAll(".dock button").forEach((b) => b.setAttribute("aria-current", String(b.dataset.mode === "saved" ? S.view === "list" && S.mode === "saved" : b.dataset.view === S.view && !(S.view === "list" && S.mode === "saved"))));
  }
  A.savedChanged = () => { R.vistas.paintStars(); if (S.mode === "saved") { const l = $("eventList"), y = l.scrollTop; A.update(); l.scrollTop = y; } else { renderModes(); R.mapa.render(); if (S.view === "year") R.vistas.year(); } };

  /* ---------- vistas ---------- */
  A.setView = (v) => {
    if (!VIEWS.includes(v) || (v === "list" && !R.isMobile())) v = "map";
    S.view = v; document.body.dataset.vista = v;
    if (v === "list" && S.mode === "shared") renderModes();
    document.querySelectorAll(".tabs [data-view]").forEach((b) => b.setAttribute("aria-current", String(b.dataset.view === v)));
    $("viewMap").hidden = v !== "map"; $("viewCal").hidden = v !== "cal"; $("viewYear").hidden = v !== "year";
    if (v === "map") requestAnimationFrame(R.mapa.resize);
    if (v === "cal") R.vistas.cal();
    if (v === "year") R.vistas.year();
    renderModes(); R.writeUrl();
  };
  A.selectionChanged = () => {
    document.querySelectorAll(".ev").forEach((b) => b.setAttribute("aria-current", String(b.dataset.id === S.sel)));
    R.mapa.render();
    if (S.view === "cal") { const e = R.byId[S.sel]; if (e && !e.tbd && !$("calGrid").querySelector(".sel")) S.calMonth = new Date(e.from.getFullYear(), e.from.getMonth(), 1); R.vistas.cal(); }
    if (S.view === "year") document.querySelectorAll(".a-fila").forEach((b) => b.setAttribute("aria-current", "false")), R.vistas.year();
  };
  A.update = (fit) => {
    renderCats(); renderPills(); renderModes();
    R.vistas.list(); $("eventList").scrollTop = 0; R.vistas.strip();
    if (S.view === "cal") R.vistas.cal();
    if (S.view === "year") R.vistas.year();
    if (fit) R.mapa.fit();
    R.mapa.render();
    R.writeUrl();
  };
  function fromHash() { const m = location.hash.match(/^#ev-([a-z0-9-]+)$/i); if (m && R.byId[m[1]] && S.sel !== m[1]) R.ficha.open(m[1]); }

  /* ---------- arranque ---------- */
  const hash = location.hash;
  R.readUrl();
  document.querySelectorAll("[data-ico]").forEach((el) => { if (el.dataset.ico === "star") el.innerHTML = R.icon(R.STAR); });
  build(); fillCountries(); A.syncControls();
  R.mapa.init(); paintOrigin();
  if (R.isMobile() && S.mode === "shared") S.view = "list";
  A.setView(S.view); A.update(); R.mapa.fit(true);
  if (hash) { history.replaceState(null, "", location.pathname + location.search + hash); fromHash(); }
  setTimeout(() => { R.mapa.resize(); if (!S.sel) { R.mapa.fit(true); if (S.view === "map") setTimeout(R.mapa.sweep, 500); } }, 120);

  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
