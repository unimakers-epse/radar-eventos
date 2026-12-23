/* Radar de eventos · mapa
   De lejos dibuja un mapa propio (data/world.js) con los nombres en español.
   De cerca, a partir del zoom TILES_FROM, añade las calles de Esri, que no piden clave. */
(function () {
  "use strict";
  const R = window.Radar, { $, h, S } = R;
  const M = R.mapa = { ready: false };

  const TILES_FROM = 7.5;
  const RINGS = [250, 500, 1000, 2000];
  const CONT_VIEW = { Europa: [[35, -11], [62, 31]], "América": [[-36, -126], [56, -36]], Asia: [[2, 44], [48, 145]], "África": [[-35, -18], [37, 52]], "Oceanía": [[-45, 112], [-9, 156]] };
  const COUNTRY_VIEW = { US: [[24, -125], [50, -66]], FR: [[41.3, -5.2], [51.1, 9.6]], ES: [[35.8, -9.5], [43.9, 4.4]], PT: [[36.8, -9.8], [42.2, -6]], CA: [[42, -128], [62, -60]] };

  let map, world, tiles, ringLayer, markerLayer, labelLayer, cityLayer, canvas;
  let clusters = [], ringBoxes = [], tileFails = 0, tilesDead = false, rings = R.store.get("anillos") !== "no";
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const isDark = () => document.documentElement.dataset.theme !== "light";

  /* ---------- arranque ---------- */
  M.init = () => {
    if (!window.L) {
      $("viewMap").replaceChildren(h("p", { class: "empty", text: "No se ha podido cargar el mapa. La lista y el calendario siguen funcionando." }));
      return;
    }
    map = M.map = L.map("map", { zoomControl: false, minZoom: 1.5, maxZoom: 16, zoomSnap: 0.25, zoomDelta: 1, wheelPxPerZoomLevel: 90, maxBounds: [[-64, -190], [85, 190]], maxBoundsViscosity: 0.7, worldCopyJump: false });
    map.attributionControl.setPrefix(false);
    L.control.zoom({ position: "bottomright", zoomInTitle: "Acercar", zoomOutTitle: "Alejar" }).addTo(map);
    [["mundo", 150], ["etiquetas", 250], ["anillos", 300]].forEach(([n, z]) => { const p = map.createPane(n); p.style.zIndex = z; if (n !== "mundo") p.style.pointerEvents = "none"; });
    map.setView([30, 5], 2);

    canvas = L.canvas({ pane: "mundo", padding: 0.4 });
    const net = [];
    for (let x = -180; x <= 180; x += 30) net.push([[-85, x], [85, x]]);
    for (let y = -60; y <= 60; y += 30) net.push([[y, -180], [y, 180]]);
    M.net = L.polyline(net, { renderer: canvas, interactive: false, weight: 1, color: css("--map-net") }).addTo(map);
    world = L.geoJSON(window.WORLD_GEO || null, { renderer: canvas, pane: "mundo", style: worldStyle, interactive: false, smoothFactor: 1.2 }).addTo(map);
    map.attributionControl.addAttribution('Mapa: <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a>');

    labelLayer = L.layerGroup().addTo(map);
    ringLayer = L.layerGroup().addTo(map);
    cityLayer = L.layerGroup().addTo(map);
    markerLayer = L.layerGroup().addTo(map);
    M.ready = true;

    map.on("zoomend", () => { syncTiles(); M.render(); });
    map.on("moveend", drawLabels);
    map.on("resize", limitZoom);
    limitZoom();
  };
  /* el mundo entero siempre llena el ancho: sin bandas vacías a los lados */
  function limitZoom() {
    const z = Math.max(1, Math.ceil(Math.log2(map.getSize().x / 256) * 4) / 4);
    const min = Math.min(z, 4);
    if (map.getZoom() < min) map.setZoom(min, { animate: false }); // si lo hiciera setMinZoom, la animación pisaría el primer encuadre
    map.setMinZoom(min);
  }
  let queued = false, pending = false; // pending: encuadre pedido mientras el mapa estaba oculto
  const visible = () => $("map").clientWidth > 0;
  M.resize = () => {
    if (!map || !visible()) return;
    map.invalidateSize({ pan: false });
    if (pending) { limitZoom(); M.fit(true); }
  };

  /* ---------- fondo ---------- */
  function worldStyle(f) {
    const c = R.countries[S.country];
    const on = c ? String(f.properties.id) === c.num : false;
    return { color: on ? css("--accent") : css("--map-line"), weight: on ? 1.6 : 0.7, fillColor: on ? css("--map-sel") : css("--map-land"), fillOpacity: 1 };
  }
  M.theme = () => {
    if (!map) return;
    M.net.setStyle({ color: css("--map-net") }); world.setStyle(worldStyle);
    if (tiles) { map.removeLayer(tiles); tiles = null; }
    syncTiles(); M.render();
  };
  function syncTiles() {
    const want = map.getZoom() >= TILES_FROM && !tilesDead;
    $("map").classList.toggle("con-calles", want);
    if (!want) { if (tiles) { map.removeLayer(tiles); tiles = null; } return; }
    if (tiles) return;
    tileFails = 0;
    const url = (n) => `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_${isDark() ? "Dark" : "Light"}_Gray_${n}/MapServer/tile/{z}/{y}/{x}`;
    const opts = { minZoom: 7, maxZoom: 16, attribution: 'Calles: © <a href="https://www.esri.com/" target="_blank" rel="noopener">Esri</a>, HERE, Garmin, © OpenStreetMap' };
    tiles = L.layerGroup([L.tileLayer(url("Base"), opts), L.tileLayer(url("Reference"), opts)]);
    // si el servidor de calles falla, se queda el mapa propio
    tiles.eachLayer((l) => l.on("tileerror", () => { if (++tileFails >= 4 && !tilesDead) { tilesDead = true; if (tiles) map.removeLayer(tiles); tiles = null; $("map").classList.remove("con-calles"); } }));
    tiles.addTo(map);
  }
  /* nombres de los países que caben a este zoom */
  function drawLabels() {
    labelLayer.clearLayers();
    const z = map.getZoom(); if (z >= TILES_FROM && !tilesDead) return;
    const b = map.getBounds().pad(0.05), size = Math.min(13, 9.5 + z * 0.5);
    const boxes = clusters.map((k) => [k.p.x - 18, k.p.y - 18, k.p.x + 18, k.p.y + 18]).concat(ringBoxes);
    const list = (window.WORLD_GEO ? window.WORLD_GEO.features : []).filter((f) => f.properties.a * 4 ** z > 1500 && b.contains([f.properties.c[1], f.properties.c[0]])).sort((p, q) => q.properties.a - p.properties.a);
    for (const f of list) {
      const p = map.project([f.properties.c[1], f.properties.c[0]], z), w = f.properties.n.length * size * 0.62 + 10;
      const box = [p.x - w / 2, p.y - 9, p.x + w / 2, p.y + 9];
      if (boxes.some((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) continue;
      boxes.push(box);
      L.marker([f.properties.c[1], f.properties.c[0]], { pane: "etiquetas", interactive: false, keyboard: false, icon: L.divIcon({ className: "pais", iconSize: [w, 16], html: `<span style="font-size:${size}px">${f.properties.n}</span>` }) }).addTo(labelLayer);
    }
  }

  /* ---------- anillos de distancia ---------- */
  function circle(o, km) {
    const pts = [], d = km / 6371, la = o.lat * Math.PI / 180, lo = o.lon * Math.PI / 180;
    for (let i = 0; i <= 120; i++) {
      const t = i / 60 * Math.PI, y = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(t));
      const x = lo + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(y));
      pts.push([y * 180 / Math.PI, x * 180 / Math.PI]);
    }
    return pts;
  }
  function drawRings() {
    ringLayer.clearLayers(); ringBoxes = [];
    if (!rings) return;
    const o = R.origin, c = map.latLngToLayerPoint([o.lat, o.lon]), color = css("--accent");
    const pins = clusters.map((k) => map.latLngToLayerPoint(k.at));
    const list = S.km ? [...new Set([...RINGS, +S.km])] : RINGS;
    for (const km of list) {
      const pts = circle(o, km), top = pts[0], r = c.distanceTo(map.latLngToLayerPoint(top)), chosen = km === +S.km;
      if (!chosen && (r < 34 || r > 2600)) continue;
      L.polyline(pts, { pane: "anillos", interactive: false, color, weight: chosen ? 2 : 1, opacity: chosen ? 0.95 : 0.45, dashArray: chosen ? null : "2 6" }).addTo(ringLayer);
      // la etiqueta va arriba; si la tapa un marcador, se desliza por el anillo
      const at = [0, 8, 112, 16, 104, 24, 96, 60].map((i) => pts[i]).find((q) => { const p = map.latLngToLayerPoint(q); return !pins.some((m) => Math.abs(m.x - p.x) < 58 && Math.abs(m.y - p.y) < 32); }) || (r > 90 || chosen ? top : null);
      if (!at) continue;
      const q = map.project(at, map.getZoom()); ringBoxes.push([q.x - 32, q.y - 9, q.x + 32, q.y + 9]);
      L.marker(at, { pane: "anillos", interactive: false, keyboard: false, icon: L.divIcon({ className: "anillo-km", iconSize: [70, 16], html: `<span>${km.toLocaleString("es-ES")} km</span>` }) }).addTo(ringLayer);
    }
    L.marker([o.lat, o.lon], { pane: "anillos", interactive: false, keyboard: false, icon: L.divIcon({ className: "origen", iconSize: [18, 18], html: "<i></i>" }) }).addTo(ringLayer);
  }
  M.ringsOn = () => rings;
  M.setRings = (on) => { rings = on; R.store.set("anillos", on ? "si" : "no"); if (!map) return; drawRings(); if (on) M.sweep(); };
  /* barrido de radar: solo cuando responde a algo (al entrar o al cambiar el origen) */
  M.sweep = () => {
    if (!map || !rings || R.reduced()) return;
    const o = R.origin, c = map.latLngToLayerPoint([o.lat, o.lon]);
    const r = Math.round(Math.min(2000, c.distanceTo(map.latLngToLayerPoint(circle(o, 2000)[0]))));
    const m = L.marker([o.lat, o.lon], { pane: "anillos", interactive: false, keyboard: false, icon: L.divIcon({ className: "barrido", iconSize: [r * 2, r * 2], html: "<i></i>" }) }).addTo(map);
    const end = () => { map.off("zoomstart", end); m.remove(); };
    map.on("zoomstart", end); setTimeout(end, 5200);
  };

  /* ---------- marcadores ---------- */
  const seg = (r, a, b) => {
    const p = (t) => [(r * Math.sin(t)).toFixed(2), (-r * Math.cos(t)).toFixed(2)];
    return `M${p(a)}A${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${p(b)}`;
  };
  function clusterSvg(evs, size) {
    const by = Object.keys(R.CATS).map((k) => [k, evs.filter((e) => e.cat === k).length]).filter((x) => x[1]);
    const r = size / 2 - 3.5, gap = by.length > 1 ? 2.4 / r : 0;
    let t = 0;
    const arcs = by.map(([k, n]) => {
      const a = t, b = t + n / evs.length * Math.PI * 2; t = b;
      return by.length === 1 ? `<circle r="${r}" fill="none" stroke="var(--c-${k})" stroke-width="5"/>` : `<path d="${seg(r, a + gap / 2, b - gap / 2)}" fill="none" stroke="var(--c-${k})" stroke-width="5"/>`;
    }).join("");
    return `<svg viewBox="${-size / 2} ${-size / 2} ${size} ${size}" width="${size}" height="${size}"><circle class="fondo" r="${size / 2 - 0.5}"/>${arcs}<text y=".36em">${evs.length}</text></svg>`;
  }
  M.render = () => {
    if (!M.ready) return;
    world.setStyle(worldStyle);
    markerLayer.clearLayers(); cityLayer.clearLayers();
    const list = R.filtered(), z = map.getZoom(), gap = z >= 9 ? 24 : 40;
    clusters = [];
    for (const e of list) {
      if (!e.hasPos) continue;
      const p = map.project([e.lat, e.lon], z), c = clusters.find((k) => k.p.distanceTo(p) < gap);
      if (c) { c.evs.push(e); const n = c.evs.length; c.p = c.p.multiplyBy((n - 1) / n).add(p.divideBy(n)); } else clusters.push({ p, evs: [e] });
    }
    for (const k of clusters) {
      const evs = k.evs, e0 = evs[0], multi = evs.length > 1;
      k.same = evs.every((e) => e.city === e0.city);
      k.at = map.unproject(k.p, z);
      const sel = evs.some((e) => e.id === S.sel), fav = evs.some((e) => R.saved.has(e.id));
      const size = multi ? (evs.length > 19 ? 48 : evs.length > 5 ? 42 : 36) : 30;
      const html = `<div class="pin${multi ? " grupo" : e0.tbd ? " tbd" : ""}${sel ? " sel" : ""}" style="--c:var(--c-${e0.cat})">${multi ? clusterSvg(evs, size) : R.catIcon(e0.cat)}${fav ? '<b class="fav"></b>' : ""}</div>`;
      const where = k.same ? e0.city : "esta zona";
      const m = k.marker = L.marker(k.at, { icon: L.divIcon({ className: "", iconSize: [size, size], html }), keyboard: true, riseOnHover: true, zIndexOffset: sel ? 1000 : 0, alt: multi ? `${evs.length} eventos en ${where}` : `${e0.name}, ${R.dateLabel(e0)}` });
      m.on("mouseover", () => placeTooltip(m, size));
      m.bindTooltip(() => tooltip(k, where), { className: "globo", opacity: 1 });
      placeTooltip(m, size);
      m.on("click", () => { if (!multi) R.ficha.open(e0.id); else openCluster(k); });
      markerLayer.addLayer(m);
    }
    drawRings();
    drawCities(z);
    drawLabels();
    noPlace(list.filter((e) => !e.hasPos));
  };
  /* el globo sale hacia donde cabe entero */
  function placeTooltip(m, size) {
    const y = map.latLngToContainerPoint(m.getLatLng()).y, H = map.getSize().y, off = size / 2 + 2, o = m.getTooltip() && m.getTooltip().options;
    if (!o) return;
    if (y > 330) { o.direction = "top"; o.offset = [0, -off]; } else if (H - y > 290) { o.direction = "bottom"; o.offset = [0, off]; } else { o.direction = "auto"; o.offset = [off, 0]; }
  }
  function tooltip(k, where) {
    const l = k.evs.slice(0, 5).map((e) => h("p", { style: `--c:var(--c-${e.cat})` }, h("i", { html: R.catIcon(e.cat) }), h("span", {}, h("b", { text: e.name }), h("small", { text: R.cap(R.dateLabel(e)) }))));
    return h("div", {}, k.evs.length > 1 ? h("strong", { text: `${k.evs.length} eventos en ${where}` }) : null, ...l, k.evs.length > 5 ? h("em", { text: `y ${k.evs.length - 5} más` }) : null);
  }
  function openCluster(k) {
    if (!k.same && map.getZoom() < 11) { map.fitBounds(L.latLngBounds(k.evs.map((e) => [e.lat, e.lon])).pad(0.35), { maxZoom: 11, padding: [30, 30] }); return; }
    k.marker.closeTooltip();
    const box = h("div", { class: "pop" }, h("h4", { text: k.same ? k.evs[0].city : "En esta zona" }), ...pickList(k.evs));
    L.popup({ offset: [0, -16], maxHeight: 280, minWidth: 230 }).setLatLng(k.at).setContent(box).openOn(map);
  }
  const pickList = (evs) => R.sortList(evs).map((e) => h("button", { type: "button", style: `--c:var(--c-${e.cat})`, onclick: () => { if (map) map.closePopup(); $("sinSede").open = false; R.ficha.open(e.id); } }, h("i", { html: R.catIcon(e.cat) }), h("span", {}, h("b", { text: e.name }), h("small", { text: R.cap(R.dateLabel(e)) }))));
  /* nombre de la ciudad junto al marcador, si no pisa a otro */
  function drawCities(z) {
    if (z < 5 || (z >= TILES_FROM && !tilesDead)) return;
    const busy = clusters.map((k) => [k.p.x - 20, k.p.y - 20, k.p.x + 20, k.p.y + 20]).concat(ringBoxes);
    for (const k of clusters) {
      if (!k.same) continue;
      const n = k.evs[0].city.replace(/ \(.*\)$/, ""), w = n.length * 6.6 + 6, x = k.p.x + 21, box = [x, k.p.y - 8, x + w, k.p.y + 8];
      if (busy.some((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) continue;
      busy.push(box);
      L.marker(k.at, { pane: "etiquetas", interactive: false, keyboard: false, icon: L.divIcon({ className: "ciudad", iconSize: [w, 16], iconAnchor: [-21, 8], html: `<span></span>` }) }).addTo(cityLayer).getElement().firstChild.textContent = n;
    }
  }
  function noPlace(list) {
    const d = $("sinSede"); d.hidden = !list.length; if (!list.length) return;
    d.querySelector("summary").textContent = R.plural(list.length, "evento sin sede fija", "eventos sin sede fija");
    d.querySelector("div").replaceChildren(...pickList(list));
  }

  /* resalta en el mapa el evento sobre el que está el ratón en la lista */
  M.hover = (id, on) => {
    const k = clusters.find((c) => c.evs.some((e) => e.id === id)), el = k && k.marker.getElement();
    if (el) el.firstElementChild.classList.toggle("ping", on);
  };

  /* ---------- encuadres ---------- */
  M.fit = (still) => {
    if (!M.ready) return;
    pending = !visible(); if (pending) return;
    // Leaflet descarta un encuadre pedido a mitad de otro: se espera a que acabe
    if (map._animatingZoom) { if (!queued) { queued = true; map.once("zoomend", () => setTimeout(() => { queued = false; M.fit(); })); } return; }
    const go = (b, z) => map.fitBounds(b, { paddingTopLeft: [28, 58], paddingBottomRight: [28, 28], maxZoom: z || 7, animate: !still && !R.reduced() });
    const pts = R.filtered().filter((e) => e.hasPos).map((e) => [e.lat, e.lon]);
    if (S.country) {
      const c = R.countries[S.country], f = ((window.WORLD_GEO || {}).features || []).find((x) => String(x.properties.id) === c.num);
      if (COUNTRY_VIEW[S.country]) return go(COUNTRY_VIEW[S.country]);
      if (f) return go(L.geoJSON(f).getBounds());
    }
    if (S.cont && CONT_VIEW[S.cont]) return go(CONT_VIEW[S.cont]);
    if (S.km) return go(L.latLngBounds(circle(R.origin, +S.km)), 8);
    if (pts.length && (S.text || S.mode !== "all")) return go(L.latLngBounds(pts).pad(0.15), 6);
    go(R.isMobile() ? [[33, -12], [58, 24]] : [[-40, -128], [66, 152]], 5);
  };
  M.show = (e, zoom) => {
    if (!M.ready || !e.hasPos || !visible()) return;
    pending = false;
    const p = [e.lat, e.lon];
    if (zoom) map.flyTo(p, zoom, { animate: !R.reduced(), duration: 1.1 });
    else if (!map.getBounds().pad(-0.12).contains(p)) map.panTo(p, { animate: !R.reduced() });
  };
})();
