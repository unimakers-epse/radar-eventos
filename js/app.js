/* Radar de eventos tech — lógica de la página
   Datos en data/events.js (EVENTS, COUNTRIES) y contornos en data/world.js. */
(function () {
  "use strict";

  const CATS = {
    robotica: { n: "Robótica", short: "Rob" },
    hackathon: { n: "Hackatón", short: "Hack" },
    tech: { n: "Tecnología", short: "Tec" },
    espacio: { n: "Espacio", short: "Esp" },
    vehiculos: { n: "Vehículos", short: "Veh" },
    ciencia: { n: "Congreso", short: "Con" }
  };
  const AUD = { universidad: "Universidad", escolar: "Escolar", profesional: "Profesional", abierto: "Abierto a todos" };
  const COST = { gratis: "Gratis", pago: "De pago", variable: "Varía" };
  const FORMAT = { presencial: "Presencial", online: "En línea", hibrido: "Híbrido" };
  const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const MES3 = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const DIAS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];
  const CONT_ORDER = ["Europa", "América", "Asia", "África", "Oceanía", "Global"];
  const CONT_VIEW = { Europa: [[34, -12], [66, 32]], "América": [[-40, -125], [55, -60]], Asia: [[0, 40], [48, 145]], "África": [[-35, -18], [37, 52]], "Oceanía": [[-48, 110], [0, 180]] };

  const $ = (id) => document.getElementById(id);
  const h = (tag, attrs, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === "text") el.textContent = v;
      else if (k === "html") el.innerHTML = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "style") el.style.cssText = v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
    return el;
  };
  const store = {
    get(k) { try { return localStorage.getItem("radar:" + k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem("radar:" + k, v); } catch (e) { /* sin almacenamiento */ } }
  };

  /* ---------- datos ---------- */
  const TODAY = new Date(); TODAY.setHours(0, 0, 0, 0);
  const parseDay = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const lastDayOf = (ym) => { const [y, m] = ym.split("-").map(Number); return new Date(y, m, 0); };
  const countries = window.COUNTRIES || {};
  const EVENTS = (window.EVENTS || []).map((e) => {
    const tbd = e.status !== "confirmada" || !e.start;
    const yearOnly = tbd && !e.month && !!e.year;
    const from = yearOnly ? new Date(+e.year, 0, 1) : tbd ? parseDay((e.month || "2027-01") + "-01") : parseDay(e.start);
    const to = yearOnly ? new Date(+e.year, 11, 31) : tbd ? lastDayOf(e.monthEnd || e.month || "2027-12") : parseDay(e.end || e.start);
    const c = countries[e.country] || { n: e.country, cont: "Global" };
    const text = [e.name, e.city, e.venue, c.n, c.cont, CATS[e.cat] ? CATS[e.cat].n : "", e.desc, (e.tags || []).join(" ")].join(" ");
    return Object.assign({}, e, { tbd, yearOnly, from, to, countryName: c.n, cont: c.cont, hasPos: typeof e.lat === "number" && typeof e.lon === "number", hay: norm(text) });
  });
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  const byId = Object.fromEntries(EVENTS.map((e) => [e.id, e]));

  /* ---------- estado ---------- */
  const S = {
    cont: "", country: "", text: "", cats: new Set(), aud: new Set(), from: "", to: "", status: "", cost: "", format: "",
    hidePast: true, sort: "date", view: store.get("view") || "map", sel: null,
    calMonth: null
  };

  /* ---------- formatos de fecha ---------- */
  function dateLabel(e, long) {
    if (e.yearOnly) return long ? `${e.year} · fechas por anunciar` : `${e.year}, sin mes`;
    if (e.tbd) {
      const a = e.from, b = e.to;
      const m1 = MES[a.getMonth()], m2 = MES[b.getMonth()];
      const txt = a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear() ? `${m1} ${a.getFullYear()}` : `${m1} – ${m2} ${b.getFullYear()}`;
      return long ? `${cap(txt)} · día por confirmar` : txt;
    }
    const a = e.from, b = e.to;
    if (+a === +b) return `${a.getDate()} de ${MES[a.getMonth()]} de ${a.getFullYear()}`;
    if (a.getMonth() === b.getMonth()) return `${a.getDate()}–${b.getDate()} de ${MES[a.getMonth()]} de ${a.getFullYear()}`;
    return `${a.getDate()} de ${MES[a.getMonth()]} – ${b.getDate()} de ${MES[b.getMonth()]} de ${b.getFullYear()}`;
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const ym = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

  /* ---------- filtrado ---------- */
  function matches(e, skip) {
    if (S.hidePast && e.to < TODAY) return false;
    if (skip !== "cont" && S.cont && e.cont !== S.cont) return false;
    if (skip !== "country" && S.country && e.country !== S.country) return false;
    if (skip !== "cats" && S.cats.size && !S.cats.has(e.cat)) return false;
    if (S.aud.size && !(e.audience || []).some((a) => S.aud.has(a))) return false;
    if (S.status && (S.status === "estimada") !== e.tbd) return false;
    if (S.cost && e.cost !== S.cost) return false;
    if (S.format && e.format !== S.format) return false;
    if (S.from && e.to < parseDay(S.from + "-01")) return false;
    if (S.to && e.from > lastDayOf(S.to)) return false;
    if (S.text) { const words = norm(S.text).split(/\s+/).filter(Boolean); if (!words.every((w) => e.hay.includes(w))) return false; }
    return true;
  }
  const filtered = () => sortList(EVENTS.filter((e) => matches(e)));
  function sortList(list) {
    const l = list.slice();
    if (S.sort === "name") l.sort((a, b) => a.name.localeCompare(b.name, "es"));
    else if (S.sort === "country") l.sort((a, b) => a.countryName.localeCompare(b.countryName, "es") || a.from - b.from);
    else l.sort((a, b) => a.from - b.from || a.tbd - b.tbd || a.name.localeCompare(b.name, "es"));
    return l;
  }

  /* ---------- controles ---------- */
  function buildControls() {
    const contSel = $("fCont");
    contSel.replaceChildren(h("option", { value: "", text: "Todo el mundo" }),
      ...CONT_ORDER.filter((c) => EVENTS.some((e) => e.cont === c)).map((c) => h("option", { value: c, text: c === "Global" ? "Global / en línea" : c })));
    contSel.onchange = () => { S.cont = contSel.value; S.country = ""; fillCountries(); update(true); };
    fillCountries();
    $("fCountry").onchange = (ev) => { S.country = ev.target.value; if (S.country) S.cont = (countries[S.country] || {}).cont || S.cont; contSel.value = S.cont; update(true); };

    let t; $("fText").oninput = (ev) => { clearTimeout(t); t = setTimeout(() => { S.text = ev.target.value.trim(); update(); }, 150); };

    // meses disponibles (desde el mes actual hasta el último evento)
    const months = [];
    const last = EVENTS.reduce((m, e) => (e.to > m ? e.to : m), TODAY);
    for (let d = new Date(TODAY.getFullYear(), TODAY.getMonth(), 1); d <= last; d.setMonth(d.getMonth() + 1)) months.push(ym(d));
    const opt = (v) => h("option", { value: v, text: cap(MES[+v.slice(5) - 1]) + " " + v.slice(0, 4) });
    $("fFrom").replaceChildren(h("option", { value: "", text: "Cualquier mes" }), ...months.map(opt));
    $("fTo").replaceChildren(h("option", { value: "", text: "Cualquier mes" }), ...months.map(opt));
    $("fFrom").onchange = (ev) => { S.from = ev.target.value; update(); };
    $("fTo").onchange = (ev) => { S.to = ev.target.value; update(); };
    $("fStatus").onchange = (ev) => { S.status = ev.target.value; update(); };
    $("fCost").onchange = (ev) => { S.cost = ev.target.value; update(); };
    $("fFormat").onchange = (ev) => { S.format = ev.target.value; update(); };
    $("fPast").onchange = (ev) => { S.hidePast = ev.target.checked; update(); };
    $("fSort").onchange = (ev) => { S.sort = ev.target.value; renderList(); };

    $("fAud").replaceChildren(...Object.entries(AUD).map(([k, n]) => h("button", { type: "button", class: "chip", "aria-pressed": "false", "data-k": k, text: n, onclick: (ev) => toggleSet(S.aud, k, ev.currentTarget) })));

    $("moreBtn").onclick = () => { const p = $("morePanel"); p.hidden = !p.hidden; $("moreBtn").setAttribute("aria-expanded", String(!p.hidden)); };
    $("clearBtn").onclick = clearAll;

    document.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));
    $("themeBtn").onclick = () => {
      const dark = document.documentElement.getAttribute("data-theme") ? document.documentElement.getAttribute("data-theme") === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
      document.documentElement.setAttribute("data-theme", dark ? "light" : "dark");
      store.set("theme", dark ? "light" : "dark");
      refreshMapTheme();
    };
    $("dClose").onclick = closeDetail; $("scrim").onclick = closeDetail;
    document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !$("detail").hidden) closeDetail(); });

    document.querySelectorAll(".export-btn").forEach((b) => b.addEventListener("click", openExport));
    $("calPrev").onclick = () => moveMonth(-1); $("calNext").onclick = () => moveMonth(1);
    $("calToday").onclick = () => { S.calMonth = new Date(TODAY.getFullYear(), TODAY.getMonth(), 1); renderCal(); };
    window.addEventListener("hashchange", fromHash);
  }
  function fillCountries() {
    const list = Object.entries(countries).filter(([code, c]) => (!S.cont || c.cont === S.cont) && EVENTS.some((e) => e.country === code))
      .sort((a, b) => a[1].n.localeCompare(b[1].n, "es"));
    $("fCountry").replaceChildren(h("option", { value: "", text: S.cont ? `Todos los países (${S.cont})` : "Todos los países" }), ...list.map(([code, c]) => h("option", { value: code, text: c.n })));
    $("fCountry").value = S.country;
  }
  function toggleSet(set, k, btn) { set.has(k) ? set.delete(k) : set.add(k); btn.setAttribute("aria-pressed", String(set.has(k))); update(); }
  function clearAll() {
    Object.assign(S, { cont: "", country: "", text: "", from: "", to: "", status: "", cost: "", format: "", hidePast: true });
    S.cats.clear(); S.aud.clear();
    ["fCont", "fFrom", "fTo", "fStatus", "fCost", "fFormat"].forEach((id) => { $(id).value = ""; });
    $("fText").value = ""; $("fPast").checked = true;
    document.querySelectorAll("#fAud .chip").forEach((c) => c.setAttribute("aria-pressed", "false"));
    fillCountries(); update(true);
  }
  function renderCatChips() {
    $("fCats").replaceChildren(...Object.entries(CATS).map(([k, c]) => {
      const n = EVENTS.filter((e) => e.cat === k && matches(e, "cats")).length;
      return h("button", { type: "button", class: "chip", "aria-pressed": String(S.cats.has(k)), style: `--c: var(--c-${k})`, onclick: (ev) => toggleSet(S.cats, k, ev.currentTarget) },
        h("span", { class: "dot" }), c.n, h("span", { class: "n", text: String(n) }));
    }));
  }
  function moreCount() { return [S.from, S.to, S.status, S.cost, S.format].filter(Boolean).length + S.aud.size + (S.hidePast ? 0 : 1); }

  /* ---------- lista ---------- */
  function cardFor(e) {
    const c = `--c: var(--c-${e.cat})`;
    const dateBox = e.yearOnly
      ? h("div", { class: "edate tbd", style: c }, h("b", { text: String(e.year) }), h("small", { text: "sin mes" }))
      : e.tbd
      ? h("div", { class: "edate tbd", style: c }, h("b", { text: cap(MES3[e.from.getMonth()]) }), h("small", { text: "sin día" }))
      : h("div", { class: "edate", style: c }, h("b", { text: String(e.from.getDate()) }), h("small", { text: MES3[e.from.getMonth()] }));
    return h("li", {}, h("button", { type: "button", class: "ecard", "aria-current": String(S.sel === e.id), "data-id": e.id, onclick: () => openDetail(e.id, true) },
      dateBox,
      h("div", { class: "ename", text: e.name }),
      h("div", { class: "emeta" }, h("span", { text: `${e.city}, ${e.countryName}` }), h("span", { text: e.tbd ? cap(dateLabel(e)) : dateLabel(e) })),
      h("div", { class: "etags" },
        h("span", { class: "tag cat", style: c, text: CATS[e.cat].n }),
        e.tbd ? h("span", { class: "tag tbd", text: "Fecha por confirmar" }) : null,
        e.cost === "gratis" ? h("span", { class: "tag free", text: "Gratis" }) : null,
        e.format !== "presencial" ? h("span", { class: "tag", text: FORMAT[e.format] }) : null)));
  }
  function renderList() {
    const list = filtered();
    const n = list.length, nt = list.filter((e) => e.tbd).length;
    $("resultCount").textContent = n ? `${n} evento${n === 1 ? "" : "s"}${nt ? ` · ${nt} por confirmar` : ""}` : "Sin resultados";
    const ol = $("eventList");
    if (!n) { ol.replaceChildren(h("li", { class: "empty", text: "Ningún evento cumple estos filtros. Prueba a ampliar el ámbito o quitar filtros." })); return; }
    const out = []; let lastKey = "";
    for (const e of list) {
      const key = S.sort === "date" ? (e.yearOnly ? "y" + e.year : ym(e.from)) : S.sort === "country" ? e.countryName : "";
      if (key && key !== lastKey) { out.push(h("li", { class: "mhead", text: S.sort === "date" ? (e.yearOnly ? `${e.year} · mes por anunciar` : `${cap(MES[e.from.getMonth()])} ${e.from.getFullYear()}`) : key })); lastKey = key; }
      out.push(cardFor(e));
    }
    ol.replaceChildren(...out);
  }

  /* ---------- mapa ---------- */
  let map = null, tiles = null, tileFails = 0, tilesOff = false, worldLayer = null, markerLayer = null;
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const isDark = () => (document.documentElement.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark";
  function initMap() {
    if (!window.L) { $("viewMap").replaceChildren(h("p", { class: "empty", text: "No se ha podido cargar el mapa. La lista y el calendario siguen funcionando." })); return; }
    map = L.map("map", { worldCopyJump: true, minZoom: 2, maxZoom: 16, zoomSnap: 0.5, attributionControl: true }).setView([30, 0], 2);
    map.attributionControl.setPrefix(false);
    worldLayer = L.geoJSON(window.WORLD_GEO || null, { style: worldStyle, interactive: false }).addTo(map);
    addTiles();
    markerLayer = L.layerGroup().addTo(map);
    map.on("zoomend", () => renderMarkers());
    $("mapLegend").replaceChildren(...Object.entries(CATS).map(([k, c]) => h("div", { class: "row" }, h("i", { style: `--c: var(--c-${k})` }), c.n)),
      h("div", { class: "row" }, h("i", { class: "tbd" }), "Fecha por confirmar"));
  }
  function worldStyle(f) {
    const sel = S.country && countries[S.country] && String(f.properties.id) === countries[S.country].num;
    return { color: css("--land-line"), weight: 0.8, fillColor: sel ? css("--land-sel") : css("--land"), fillOpacity: tilesOn() ? (sel ? 0.45 : 0) : 1 };
  }
  const tilesOn = () => tiles && !tilesOff && map && map.hasLayer(tiles);
  function addTiles() {
    if (tilesOff) return;
    if (tiles) map.removeLayer(tiles);
    tileFails = 0;
    // Teselas de Esri (gris claro/oscuro): no piden clave. CARTO dejó de servir sin clave.
    const esri = name => `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/${name}/MapServer/tile/{z}/{y}/{x}`;
    const base = isDark() ? "World_Dark_Gray_Base" : "World_Light_Gray_Base";
    const ref = isDark() ? "World_Dark_Gray_Reference" : "World_Light_Gray_Reference";
    tiles = L.layerGroup([
      L.tileLayer(esri(base), { maxZoom: 16, attribution: 'Teselas &copy; <a href="https://www.esri.com/">Esri</a> &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap' }),
      L.tileLayer(esri(ref), { maxZoom: 16, pane: "shadowPane" })
    ]);
    tiles.eachLayer(l => {
      l.on("tileerror", () => { if (++tileFails >= 3 && !tilesOff) { tilesOff = true; map.removeLayer(tiles); worldLayer.setStyle(worldStyle); } });
      l.on("tileload", () => worldLayer && worldLayer.setStyle(worldStyle));
    });
    tiles.addTo(map);
  }
  function refreshMapTheme() { if (!map) return; addTiles(); worldLayer.setStyle(worldStyle); renderMarkers(); }
  function renderMarkers(fit) {
    if (!map) return;
    worldLayer.setStyle(worldStyle);
    markerLayer.clearLayers();
    const list = filtered();
    const groups = new Map();
    const placed = list.filter((e) => e.hasPos);
    // agrupa los puntos que quedan a menos de 38 px a este nivel de zoom
    const clusters = [];
    for (const e of placed) {
      const p = map.latLngToLayerPoint([e.lat, e.lon]);
      const c = clusters.find((k) => k.p.distanceTo(p) < 38);
      if (c) { c.evs.push(e); const n = c.evs.length; c.p = L.point((c.p.x * (n - 1) + p.x) / n, (c.p.y * (n - 1) + p.y) / n); } else clusters.push({ p, evs: [e] });
    }
    clusters.forEach((k, i) => groups.set(i, k.evs));
    const pts = [];
    for (const evs of groups.values()) {
      const e0 = evs[0]; evs.forEach((e) => pts.push([e.lat, e.lon]));
      const sameCity = evs.every((e) => e.city === e0.city);
      const cLat = evs.reduce((s, e) => s + e.lat, 0) / evs.length, cLon = evs.reduce((s, e) => s + e.lon, 0) / evs.length;
      const multi = evs.length > 1, size = multi ? 30 : 22;
      const sel = evs.some((e) => e.id === S.sel);
      const cls = "pin" + (multi ? " multi" : e0.tbd ? " tbd" : "") + (sel ? " sel" : "");
      const icon = L.divIcon({ className: "", iconSize: [size, size], iconAnchor: [size / 2, size / 2],
        html: `<div class="${cls}" style="--c: var(--c-${e0.cat})">${multi ? evs.length : ""}</div>` });
      const where = sameCity ? e0.city : "esta zona";
      const title = multi ? `${evs.length} eventos en ${where}` : `${e0.name} · ${dateLabel(e0)}`;
      const m = L.marker([cLat, cLon], { icon, title, keyboard: true, riseOnHover: true, zIndexOffset: sel ? 1000 : 0 });
      if (multi) {
        const box = h("div", { class: "pop" }, h("h4", { text: sameCity ? e0.city : `${evs.length} eventos · acerca el mapa para separarlos` }),
          ...evs.sort((a, b) => a.from - b.from).map((e) => h("button", { type: "button", onclick: () => { map.closePopup(); openDetail(e.id, false); } }, e.name, h("span", { text: `${CATS[e.cat].n} · ${sameCity ? "" : e.city + " · "}${dateLabel(e)}` }))));
        if (sameCity) m.bindPopup(box);
        else m.on("click", () => map.fitBounds(L.latLngBounds(evs.map((e) => [e.lat, e.lon])).pad(0.4), { maxZoom: 9 }));
      } else m.on("click", () => openDetail(e0.id, false));
      markerLayer.addLayer(m);
    }
    const noPos = list.filter((e) => !e.hasPos);
    const note = $("mapNote");
    note.hidden = !noPos.length;
    if (noPos.length) {
      note.textContent = `${noPos.length} evento${noPos.length > 1 ? "s" : ""} sin sede fija (en línea o por anunciar) · ver`;
      note.onclick = () => setView(innerWidth <= 900 ? "list" : "map", noPos[0].id);
    }
    if (fit) fitScope(pts);
  }
  function fitScope(pts) {
    if (!map) return;
    if (S.country) {
      const c = countries[S.country];
      const f = c && (window.WORLD_GEO.features || []).find((x) => String(x.properties.id) === c.num);
      if (f) { const b = L.geoJSON(f).getBounds(); if (S.country === "US") map.fitBounds([[24, -125], [50, -66]]); else if (S.country === "FR") map.fitBounds([[41.3, -5.2], [51.1, 9.6]]); else if (S.country === "ES") map.fitBounds([[35.8, -9.5], [43.9, 3.4]]); else map.fitBounds(b, { padding: [30, 30], maxZoom: 7 }); return; }
    }
    if (S.cont && CONT_VIEW[S.cont]) { map.fitBounds(CONT_VIEW[S.cont]); return; }
    if (pts.length && (S.cont || S.text)) { map.fitBounds(L.latLngBounds(pts).pad(0.3), { maxZoom: 7 }); return; }
    map.setView([30, 0], innerWidth < 700 ? 1.5 : 2);
  }

  /* ---------- calendario ---------- */
  function moveMonth(d) { S.calMonth = new Date(S.calMonth.getFullYear(), S.calMonth.getMonth() + d, 1); renderCal(); }
  function renderCal() {
    if (!S.calMonth) {
      const first = filtered().find((e) => e.to >= TODAY);
      const base = first ? (first.from > TODAY ? first.from : TODAY) : TODAY;
      S.calMonth = new Date(base.getFullYear(), base.getMonth(), 1);
    }
    const m0 = S.calMonth, y = m0.getFullYear(), mo = m0.getMonth();
    $("calTitle").textContent = `${MES[mo]} ${y}`;
    const list = filtered();
    // tira de 12 meses del año mostrado
    const counts = Array.from({ length: 12 }, (_, i) => list.filter((e) => !e.yearOnly && e.from <= new Date(y, i + 1, 0) && e.to >= new Date(y, i, 1)).length);
    const max = Math.max(1, ...counts);
    $("calMonths").replaceChildren(...counts.map((n, i) => h("button", { type: "button", "aria-current": String(i === mo), "aria-label": `${MES[i]} ${y}: ${n} eventos`, onclick: () => { S.calMonth = new Date(y, i, 1); renderCal(); } },
      cap(MES3[i]), h("span", { class: "bar" }, h("i", { style: `width:${Math.round((n / max) * 100)}%` })), h("b", { text: String(n) }))));
    // eventos sin día confirmado este mes
    const mStart = new Date(y, mo, 1), mEnd = new Date(y, mo + 1, 0);
    const chip = (e) => h("button", { type: "button", class: "evchip", style: `--c: var(--c-${e.cat})`, onclick: () => openDetail(e.id, false), text: e.name });
    const tbd = list.filter((e) => e.tbd && !e.yearOnly && e.from <= mEnd && e.to >= mStart);
    const yrs = list.filter((e) => e.yearOnly && +e.year === y);
    $("calTbd").replaceChildren(
      ...(tbd.length ? [h("p", { text: `Este mes, sin día confirmado (${tbd.length}):` }), ...tbd.map(chip)] : []),
      ...(yrs.length ? [h("p", { text: `En ${y}, sin mes confirmado (${yrs.length}):` }), ...yrs.map(chip)] : []));
    // rejilla
    const conf = list.filter((e) => !e.tbd);
    const startOffset = (mStart.getDay() + 6) % 7;
    const cells = [...DIAS.map((d) => h("div", { class: "dh", text: d }))];
    const gridStart = new Date(y, mo, 1 - startOffset);
    const totalCells = Math.ceil((startOffset + mEnd.getDate()) / 7) * 7;
    for (let i = 0; i < totalCells; i++) {
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const evs = conf.filter((e) => e.from <= d && e.to >= d);
      const cell = h("div", { class: "d" + (d.getMonth() !== mo ? " out" : "") + (+d === +TODAY ? " today" : "") }, h("span", { class: "num", text: String(d.getDate()) }));
      for (const e of evs) {
        const first = +e.from === +d || d.getDay() === 1;
        cell.append(h("button", { type: "button", class: "cal-ev" + (first ? "" : " cont"), style: `--c: var(--c-${e.cat})`, title: `${e.name} · ${dateLabel(e)}`, onclick: () => openDetail(e.id, false), text: first ? e.name : "↳ " + e.name }));
      }
      cells.push(cell);
    }
    $("calGrid").replaceChildren(...cells);
  }

  /* ---------- ficha ---------- */
  function gcalLink(e) {
    const f = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
    const end = new Date(e.to); end.setDate(end.getDate() + 1);
    const p = new URLSearchParams({ action: "TEMPLATE", text: e.name, dates: `${f(e.from)}/${f(end)}`, details: `${e.desc}\n\n${e.url}`, location: `${e.venue}, ${e.city}, ${e.countryName}` });
    return "https://calendar.google.com/calendar/render?" + p.toString();
  }
  function icsText(list) {
    const f = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
    const esc = (s) => String(s).replace(/[\\,;]/g, (m) => "\\" + m).replace(/\n/g, "\\n");
    const out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Uni-Makers EPSE//Radar de eventos tech//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Radar de eventos tech"];
    for (const e of list) {
      const end = new Date(e.to); end.setDate(end.getDate() + 1);
      out.push("BEGIN:VEVENT", `UID:${e.id}@radar-eventos-unimakers`, `DTSTAMP:${f(new Date())}T000000Z`,
        `DTSTART;VALUE=DATE:${f(e.from)}`, `DTEND;VALUE=DATE:${f(end)}`, `SUMMARY:${esc(`${e.name} [${CATS[e.cat].n}]`)}`,
        `LOCATION:${esc(`${e.venue}, ${e.city}, ${e.countryName}`)}`, `DESCRIPTION:${esc(`${e.desc}\n\nWeb oficial: ${e.url}`)}`, `URL:${e.url}`, "TRANSP:TRANSPARENT", "END:VEVENT");
    }
    out.push("END:VCALENDAR");
    return out.join("\r\n");
  }
  function downloadIcs(list, name, btn) {
    try {
      const a = h("a", { href: URL.createObjectURL(new Blob([icsText(list)], { type: "text/calendar" })), download: name });
      document.body.append(a); a.click(); a.remove();
    } catch (err) { if (btn) btn.textContent = "No se pudo descargar aquí"; }
  }

  /* ---------- exportar a Google Calendar ---------- */
  const ICS_URL = new URL("calendario.ics", location.href);
  let feedOk = null;
  function checkFeed() {
    if (feedOk !== null || !/^https?:$/.test(location.protocol)) return Promise.resolve(feedOk = feedOk || false);
    return fetch(ICS_URL, { method: "HEAD", cache: "no-store" }).then((r) => (feedOk = r.ok && location.protocol === "https:")).catch(() => (feedOk = false));
  }
  async function openExport() {
    const list = filtered();
    const conf = list.filter((e) => !e.tbd), tbd = list.length - conf.length;
    const webcal = ICS_URL.href.replace(/^https?:/, "webcal:");
    const gcal = "https://calendar.google.com/calendar/r?cid=" + encodeURIComponent(webcal);
    const subBox = h("div", { class: "x-sec" }, h("p", { class: "x-wait", text: "Comprobando…" }));
    const active = S.cont || S.country || S.text || S.cats.size || S.aud.size || S.from || S.to || S.status || S.cost || S.format;
    const filt = active ? " con tus filtros" : "";
    $("dBody").replaceChildren(...[
      h("h2", { id: "dName", text: "Exportar a Google Calendar" }),
      h("p", { class: "d-desc", text: "Solo se exportan los eventos con fecha confirmada. Los que están «por confirmar» no tienen día oficial, así que no se añaden para no poner fechas inventadas." }),
      h("h3", { class: "x-h", text: "1 · Suscribirte (se actualiza sola)" }),
      subBox,
      h("h3", { class: "x-h", text: "2 · Descargar e importar" }),
      h("div", { class: "x-sec" },
        h("p", { text: `Descarga los ${conf.length} eventos con fecha confirmada que estás viendo${filt}${tbd ? `; quedan fuera ${tbd} por confirmar` : ""}. Es una copia: si cambia una fecha, no se actualiza.` }),
        h("button", { class: "btn pri", type: "button", disabled: !conf.length, text: `Descargar ${conf.length} evento${conf.length === 1 ? "" : "s"} (.ics)`, onclick: (ev) => downloadIcs(conf, "radar-eventos.ics", ev.currentTarget) }),
        h("ol", { class: "x-steps" },
          h("li", { text: "Abre Google Calendar en el ordenador (calendar.google.com)." }),
          h("li", { text: "Pulsa la rueda de Ajustes → «Importar y exportar»." }),
          h("li", { text: "Elige el archivo radar-eventos.ics y el calendario donde guardarlo, y pulsa «Importar»." })))
    ].filter(Boolean));
    $("detail").hidden = false; $("scrim").hidden = innerWidth > 900;
    S.sel = null; $("dClose").focus({ preventScroll: true });
    const ok = await checkFeed();
    if (ok) {
      subBox.replaceChildren(
        h("p", { text: "Se añade el calendario «Radar de eventos tech» a tu Google Calendar con todos los eventos confirmados, y se actualiza solo cuando añadimos o cambiamos uno (Google tarda unas horas en refrescarlo)." }),
        h("a", { class: "btn pri", href: gcal, target: "_blank", rel: "noopener", text: "Suscribirme en Google Calendar ↗" }),
        h("p", { class: "x-small", text: "Si no se abre bien: en Google Calendar, junto a «Otros calendarios» pulsa + → «Desde URL» y pega esta dirección:" }),
        h("div", { class: "x-url" }, h("code", { text: ICS_URL.href }), h("button", { class: "btn", type: "button", text: "Copiar", onclick: async (ev) => { try { await navigator.clipboard.writeText(ICS_URL.href); ev.currentTarget.textContent = "Copiado"; } catch (err) { ev.currentTarget.textContent = "Selecciónalo y cópialo"; } } })));
    } else {
      subBox.replaceChildren(h("p", { class: "x-small", text: "La suscripción funciona cuando la web está publicada en GitHub Pages (Google necesita leer el archivo calendario.ics desde internet). En esta vista previa no está disponible; usa la opción 2." }));
    }
  }

  function openDetail(id, fromList) {
    const e = byId[id]; if (!e) return;
    S.sel = id;
    const c = `--c: var(--c-${e.cat})`;
    const days = Math.round((e.from - TODAY) / 864e5);
    const count = e.tbd ? null : e.to < TODAY ? "Ya se celebró" : days <= 0 ? "¡Se está celebrando ahora!" : days === 1 ? "Empieza mañana" : `Faltan ${days} días`;
    const copyBtn = h("button", { class: "btn", type: "button", text: "Copiar enlace", onclick: async (ev) => {
      const url = location.href.split("#")[0] + "#ev-" + e.id;
      try { await navigator.clipboard.writeText(url); ev.currentTarget.textContent = "Enlace copiado"; } catch (err) { ev.currentTarget.textContent = url; }
    } });
    const icsBtn = h("button", { class: "btn", type: "button", text: "Descargar .ics", disabled: e.tbd, onclick: (ev) => downloadIcs([e], `${e.id}.ics`, ev.currentTarget) });
    $("dBody").replaceChildren(...[
      h("div", { class: "d-kicker" },
        h("span", { class: "tag cat", style: c, text: CATS[e.cat].n }),
        e.tbd ? h("span", { class: "tag tbd", text: "Fecha por confirmar" }) : h("span", { class: "tag", text: "Fecha confirmada" })),
      h("h2", { id: "dName", text: e.name }),
      h("p", { class: "d-date" }, cap(dateLabel(e, true)), e.dateNote ? h("small", { text: e.dateNote }) : null),
      count ? h("span", { class: "d-count", text: count }) : null,
      h("p", { class: "d-place" }, h("b", { text: e.venue }), e.venue !== e.city ? ` · ${e.city}` : "", ` · ${e.countryName}`),
      h("p", { class: "d-desc", text: e.desc }),
      h("div", { class: "d-facts" },
        h("div", {}, h("span", { text: "Formato" }), h("b", { text: FORMAT[e.format] || "—" })),
        h("div", {}, h("span", { text: "Precio" }), h("b", { text: COST[e.cost] || "—" })),
        h("div", {}, h("span", { text: "Para" }), h("b", { text: (e.audience || []).map((a) => AUD[a]).join(", ") || "—" }))),
      e.tbd ? h("p", { class: "d-tbdnote", text: "Aún no hay día oficial, así que no se puede añadir al calendario. Vuelve a mirar la web oficial más adelante." }) : null,
      h("div", { class: "d-actions" },
        h("a", { class: "btn pri", href: e.url, target: "_blank", rel: "noopener", text: "Web oficial ↗" }),
        h("div", { class: "btn-row" },
          e.tbd ? h("button", { class: "btn", type: "button", disabled: true, text: "Google Calendar" }) : h("a", { class: "btn", href: gcalLink(e), target: "_blank", rel: "noopener", text: "Google Calendar ↗" }),
          icsBtn),
        h("div", { class: "btn-row" },
          e.hasPos ? h("a", { class: "btn", href: `https://www.google.com/maps/search/?api=1&query=${e.lat},${e.lon}`, target: "_blank", rel: "noopener", text: "Cómo llegar ↗" })
            : h("button", { class: "btn", type: "button", disabled: true, text: "Sin sede fija" }),
          copyBtn),
        e.hasPos ? h("button", { class: "btn", type: "button", text: "Ver en el mapa", onclick: () => { closeDetail(); setView("map"); if (map) { map.setView([e.lat, e.lon], 9); } } }) : null),
      h("p", { class: "d-src" }, "Fecha comprobada en: ", h("a", { href: e.source, target: "_blank", rel: "noopener", text: e.source.replace(/^https?:\/\//, "").slice(0, 70) }))].filter(Boolean));
    $("detail").hidden = false;
    $("scrim").hidden = innerWidth > 900;
    if (location.hash !== "#ev-" + e.id) history.replaceState(null, "", "#ev-" + e.id);
    document.querySelectorAll(".ecard").forEach((b) => b.setAttribute("aria-current", String(b.dataset.id === id)));
    renderMarkers();
    if (!fromList && innerWidth > 900) { const b = document.querySelector(`.ecard[data-id="${id}"]`); if (b) b.scrollIntoView({ block: "nearest" }); }
    if (!e.tbd && S.view === "cal") { S.calMonth = new Date(e.from.getFullYear(), e.from.getMonth(), 1); renderCal(); }
    $("dClose").focus({ preventScroll: true });
  }
  function closeDetail() {
    $("detail").hidden = true; $("scrim").hidden = true; S.sel = null;
    if (location.hash.startsWith("#ev-")) history.replaceState(null, "", location.pathname + location.search);
    document.querySelectorAll(".ecard").forEach((b) => b.setAttribute("aria-current", "false"));
    renderMarkers();
  }
  function fromHash() { const m = location.hash.match(/^#ev-([a-z0-9-]+)$/i); if (m && byId[m[1]]) openDetail(m[1], false); }

  /* ---------- vistas ---------- */
  function setView(v, focusId) {
    if (v === "list" && innerWidth > 900) v = "map";
    S.view = v; store.set("view", v === "list" ? "map" : v);
    document.querySelectorAll(".tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === v)));
    document.querySelector(".app").classList.toggle("show-list", v === "list");
    $("viewMap").hidden = v !== "map"; $("viewCal").hidden = v !== "cal";
    if (v === "map" && map) setTimeout(() => map.invalidateSize(), 30);
    if (v === "cal") renderCal();
    if (focusId) { const b = document.querySelector(`.ecard[data-id="${focusId}"]`); if (b) b.scrollIntoView({ block: "center" }); }
  }

  /* ---------- actualización general ---------- */
  function update(fit) {
    renderCatChips();
    const mc = moreCount(); $("moreCount").hidden = !mc; $("moreCount").textContent = String(mc);
    renderList(); renderMarkers(fit);
    if (S.view === "cal") renderCal();
    const all = EVENTS.filter((e) => e.to >= TODAY).length;
    const nc = new Set(EVENTS.filter((e) => e.to >= TODAY).map((e) => e.country)).size;
    $("headCount").textContent = `${all} eventos próximos en ${nc} países · robótica, hackatones, tecnología y espacio`;
  }

  /* ---------- arranque ---------- */
  const savedTheme = store.get("theme"); if (savedTheme === "dark" || savedTheme === "light") document.documentElement.setAttribute("data-theme", savedTheme);
  buildControls();
  initMap();
  update(true);
  setView(S.view === "cal" ? "cal" : "map");
  fromHash();
  if (map) setTimeout(() => map.invalidateSize(), 100);
})();
