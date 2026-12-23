/* Radar de eventos · núcleo
   Datos, fechas, distancias, filtros y estado compartido por todas las vistas.
   Lo usan mapa.js, vistas.js, ficha.js y app.js a través de window.Radar. */
(function () {
  "use strict";
  const R = window.Radar = {};

  R.REPO = "https://github.com/unimakers-epse/radar-eventos";

  /* El orden importa: es el de los filtros y el de las barras apiladas, y está
     elegido para que dos colores vecinos se distingan también con daltonismo. */
  R.CATS = {
    robotica: { n: "Robótica", icon: '<rect x="4.5" y="8.5" width="15" height="11" rx="2.5"/><path d="M12 8.5V4.5M2 12.5v3M22 12.5v3"/><circle cx="12" cy="3.6" r="1.1"/><path d="M9 13v1.6M15 13v1.6"/>' },
    hackathon: { n: "Hackatón", icon: '<path d="M7.5 7l-5 5 5 5M16.5 7l5 5-5 5M13.8 4.5l-3.6 15"/>' },
    espacio: { n: "Espacio", icon: '<path d="M12 2.2c3.4 2.6 4.9 6 4.9 9.7l-1.7 4.6H8.8l-1.7-4.6c0-3.7 1.5-7.1 4.9-9.7z"/><circle cx="12" cy="9.4" r="1.7"/><path d="M7.3 12.6L4.4 16v3.2l4-1.6M16.7 12.6l2.9 3.4v3.2l-4-1.6M12 19v3"/>' },
    vehiculos: { n: "Vehículos", icon: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.6"/><path d="M12 9.4V3M14.3 13.3l5.5 3.2M9.7 13.3l-5.5 3.2"/>' },
    tech: { n: "Tecnología", icon: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.8"/><path d="M9.5 6.5V3M14.5 6.5V3M9.5 21v-3.5M14.5 21v-3.5M6.5 9.5H3M6.5 14.5H3M21 9.5h-3.5M21 14.5h-3.5"/>' },
    ciencia: { n: "Congreso", icon: '<rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M5.2 11.5a6.8 6.8 0 0 0 13.6 0M12 18.3v3.2M8.5 21.5h7"/>' }
  };
  R.AUD = { universidad: "Universidad", escolar: "Escolar", profesional: "Profesional", abierto: "Abierto a todos" };
  R.COST = { gratis: "Gratis", pago: "De pago", variable: "Según categoría" };
  R.FORMAT = { presencial: "Presencial", online: "En línea", hibrido: "Híbrido" };
  R.SIGNUP = { abierta: "Inscripción abierta", cerrada: "Inscripción cerrada", pronto: "Inscripción sin abrir" };
  R.MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  R.MES3 = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  R.DIAS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];
  R.CONT_ORDER = ["Europa", "América", "Asia", "África", "Oceanía", "Global"];

  /* ---------- utilidades ---------- */
  R.$ = (id) => document.getElementById(id);
  R.h = (tag, attrs, ...kids) => {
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
  const h = R.h;
  R.icon = (paths, cls) => `<svg class="ico${cls ? " " + cls : ""}" viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
  R.catIcon = (cat, cls) => R.icon(R.CATS[cat].icon, cls);
  R.STAR = '<path d="M12 3.2l2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.8-5.4 2.8 1-6L3.2 9.6l6.1-.9z"/>';
  R.cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  R.plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  R.norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  R.store = {
    get(k) { try { return localStorage.getItem("radar:" + k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem("radar:" + k, v); } catch (e) { /* sin almacenamiento */ } }
  };
  R.reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  R.isMobile = () => matchMedia("(max-width: 900px)").matches;
  R.copy = async (text, btn, ok) => {
    const label = btn.querySelector("[data-label]") || btn, before = label.textContent;
    try { await navigator.clipboard.writeText(text); label.textContent = ok || "Copiado"; setTimeout(() => { label.textContent = before; }, 2200); }
    catch (e) { window.prompt("Copia este enlace:", text); }
  };

  /* ---------- fechas ---------- */
  R.TODAY = new Date(); R.TODAY.setHours(0, 0, 0, 0);
  const TODAY = R.TODAY;
  R.parseDay = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  R.lastDayOf = (ym) => { const [y, m] = ym.split("-").map(Number); return new Date(y, m, 0); };
  R.ym = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  R.ymd = (d) => `${R.ym(d)}-${String(d.getDate()).padStart(2, "0")}`;
  R.addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  R.daysTo = (d) => Math.round((d - TODAY) / 864e5);
  R.shortDay = (d) => `${d.getDate()} ${R.MES3[d.getMonth()]}${d.getFullYear() !== TODAY.getFullYear() ? " " + d.getFullYear() : ""}`;
  R.monthName = (ym) => `${R.MES[+ym.slice(5) - 1]} ${ym.slice(0, 4)}`;

  R.dateLabel = (e, long) => {
    const { MES } = R;
    if (e.yearOnly) return long ? `${e.year}, mes por anunciar` : `${e.year}, sin mes`;
    const a = e.from, b = e.to;
    if (e.tbd) {
      const same = a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
      const txt = same ? `${MES[a.getMonth()]} de ${a.getFullYear()}` : `${MES[a.getMonth()]} o ${MES[b.getMonth()]} de ${b.getFullYear()}`;
      return long ? `${R.cap(txt)}, día por confirmar` : txt;
    }
    if (+a === +b) return `${a.getDate()} de ${MES[a.getMonth()]} de ${a.getFullYear()}`;
    if (a.getMonth() === b.getMonth()) return `${a.getDate()}–${b.getDate()} de ${MES[a.getMonth()]} de ${a.getFullYear()}`;
    return `${a.getDate()} de ${MES[a.getMonth()]} – ${b.getDate()} de ${MES[b.getMonth()]} de ${b.getFullYear()}`;
  };
  /* "faltan 12 días", "se está celebrando", etc. Vacío si no hay día confirmado. */
  R.countdown = (e) => {
    if (e.tbd) return "";
    const d = R.daysTo(e.from);
    if (e.to < TODAY) return "Ya se celebró";
    if (d <= 0) return "Se está celebrando";
    if (d === 1) return "Empieza mañana";
    return `Faltan ${d} días`;
  };
  R.deadlineLeft = (e) => {
    const d = R.daysTo(e.deadlineDate);
    return d < 0 ? "plazo cerrado" : d === 0 ? "termina hoy" : d === 1 ? "termina mañana" : `quedan ${d} días`;
  };

  /* ---------- distancias ---------- */
  R.HOME = { lat: 38.2699, lon: -0.7126, n: "Elche" };
  R.origin = (() => { try { const o = JSON.parse(R.store.get("origen")); return o && typeof o.lat === "number" && typeof o.lon === "number" ? o : R.HOME; } catch (e) { return R.HOME; } })();
  const rad = (x) => x * Math.PI / 180;
  R.km = (a, b) => {
    const s = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(s));
  };
  R.kmLabel = (k) => k < 10 ? "a menos de 10\u00a0km" : `a ${(k < 100 ? Math.round(k / 5) * 5 : Math.round(k / 10) * 10).toLocaleString("es-ES")}\u00a0km`;
  R.fromWhere = () => R.origin.n === R.HOME.n ? "de " + R.HOME.n : "de ti";

  /* ---------- eventos ---------- */
  R.countries = window.COUNTRIES || {};
  R.EVENTS = (window.EVENTS || []).filter((e) => R.CATS[e.cat]).map((e) => {
    const tbd = e.status !== "confirmada" || !e.start;
    const yearOnly = tbd && !e.month && !!e.year;
    const from = yearOnly ? new Date(+e.year, 0, 1) : tbd ? R.parseDay((e.month || "2027-01") + "-01") : R.parseDay(e.start);
    const to = yearOnly ? new Date(+e.year, 11, 31) : tbd ? R.lastDayOf(e.monthEnd || e.month || "2027-12") : R.parseDay(e.end || e.start);
    const c = R.countries[e.country] || { n: e.country, cont: "Global" };
    const text = [e.name, e.city, e.venue, c.n, c.cont, R.CATS[e.cat].n, e.desc, (e.tags || []).join(" ")].join(" ");
    const deadlineDate = e.deadline ? R.parseDay(e.deadline) : null;
    return Object.assign({}, e, {
      tbd, yearOnly, from, to, deadlineDate, countryName: c.n, cont: c.cont, hay: R.norm(text),
      hasPos: typeof e.lat === "number" && typeof e.lon === "number",
      place: e.country === "XX" ? e.city : `${e.city}, ${c.n}`,
      signupState: deadlineDate && deadlineDate < TODAY ? "cerrada" : e.signup || ""
    });
  });
  R.byId = Object.fromEntries(R.EVENTS.map((e) => [e.id, e]));
  R.measure = () => { for (const e of R.EVENTS) e.km = e.hasPos ? R.km(R.origin, e) : null; };
  R.measure();

  /* ---------- guardados ---------- */
  R.saved = (() => { try { return new Set(JSON.parse(R.store.get("guardados") || "[]").filter((id) => R.byId[id])); } catch (e) { return new Set(); } })();
  R.toggleSaved = (id, on) => {
    const add = on == null ? !R.saved.has(id) : on;
    add ? R.saved.add(id) : R.saved.delete(id);
    R.store.set("guardados", JSON.stringify([...R.saved]));
  };
  /* parejas de guardados con día confirmado que se pisan */
  R.clashes = () => {
    const l = [...R.saved].map((id) => R.byId[id]).filter((e) => !e.tbd && e.to >= TODAY).sort((a, b) => a.from - b.from);
    const out = [];
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (l[j].from <= l[i].to) out.push([l[i], l[j]]);
    return out;
  };

  /* ---------- estado y filtros ---------- */
  R.S = {
    cont: "", country: "", text: "", cats: new Set(), aud: new Set(), from: "", to: "", status: "", cost: "", format: "", signup: "", km: "",
    hidePast: true, sort: "date", view: "map", mode: "all", shared: null, sel: null, calMonth: null
  };
  const S = R.S;
  R.matches = (e, skip) => {
    if (S.mode === "saved" && !R.saved.has(e.id)) return false;
    if (S.mode === "shared" && !S.shared.includes(e.id)) return false;
    if (S.mode === "deadline" && !(e.deadlineDate && e.deadlineDate >= TODAY)) return false;
    if (S.hidePast && e.to < TODAY) return false;
    if (S.cont && e.cont !== S.cont) return false;
    if (S.country && e.country !== S.country) return false;
    if (skip !== "cats" && S.cats.size && !S.cats.has(e.cat)) return false;
    if (S.aud.size && !(e.audience || []).some((a) => S.aud.has(a))) return false;
    if (S.status && (S.status === "estimada") !== e.tbd) return false;
    if (S.cost && e.cost !== S.cost) return false;
    if (S.format && e.format !== S.format) return false;
    if (S.signup && e.signupState !== S.signup) return false;
    if (S.km && !(e.km != null && e.km <= +S.km)) return false;
    if (skip !== "months" && (S.from || S.to)) {
      if (e.yearOnly) return false;
      if (S.from && e.to < R.parseDay(S.from + "-01")) return false;
      if (S.to && e.from > R.lastDayOf(S.to)) return false;
    }
    if (S.text && !R.norm(S.text).split(/\s+/).filter(Boolean).every((w) => e.hay.includes(w))) return false;
    return true;
  };
  R.sortList = (list) => {
    const byName = (a, b) => a.name.localeCompare(b.name, "es");
    const byDate = (a, b) => a.yearOnly - b.yearOnly || a.from - b.from || a.tbd - b.tbd || byName(a, b);
    const sorts = {
      date: byDate, name: byName,
      country: (a, b) => a.countryName.localeCompare(b.countryName, "es") || byDate(a, b),
      km: (a, b) => (a.km == null) - (b.km == null) || a.km - b.km || byDate(a, b),
      deadline: (a, b) => a.deadlineDate - b.deadlineDate || byDate(a, b)
    };
    return list.slice().sort(sorts[S.mode === "deadline" ? "deadline" : S.sort] || byDate);
  };
  R.filtered = (skip) => R.sortList(R.EVENTS.filter((e) => R.matches(e, skip)));

  /* meses desde el actual hasta el último evento */
  R.MONTHS = (() => {
    const out = [], last = R.EVENTS.reduce((m, e) => (!e.yearOnly && e.to > m ? e.to : m), TODAY);
    for (let d = new Date(TODAY.getFullYear(), TODAY.getMonth(), 1); d <= last; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) out.push(R.ym(d));
    return out;
  })();

  /* ---------- filtros en la dirección (para compartir una búsqueda) ---------- */
  const KEYS = { continente: "cont", pais: "country", q: "text", desde: "from", hasta: "to", fecha: "status", precio: "cost", formato: "format", inscripcion: "signup", km: "km", orden: "sort", vista: "view" };
  const DEFAULTS = { sort: "date", view: "map" };
  R.readUrl = () => {
    const p = new URLSearchParams(location.search);
    for (const [k, prop] of Object.entries(KEYS)) if (p.has(k)) S[prop] = p.get(k);
    if (!["date", "name", "country", "km"].includes(S.sort)) S.sort = "date";
    if (!["map", "cal", "year", "list"].includes(S.view)) S.view = "map";
    if (S.cont && !R.CONT_ORDER.includes(S.cont)) S.cont = "";
    if (S.country && !R.countries[S.country]) S.country = "";
    for (const k of ["from", "to"]) if (S[k] && !R.MONTHS.includes(S[k])) S[k] = "";
    (p.get("tipo") || "").split(",").forEach((c) => R.CATS[c] && S.cats.add(c));
    (p.get("publico") || "").split(",").forEach((c) => R.AUD[c] && S.aud.add(c));
    if (p.get("pasados") === "1") S.hidePast = false;
    if (p.get("modo") === "plazos") S.mode = "deadline";
    const ids = (p.get("lista") || "").split(",").filter((id) => R.byId[id]);
    if (ids.length) { S.shared = ids; S.mode = "shared"; }
  };
  R.urlFor = (over) => {
    const p = new URLSearchParams();
    for (const [k, prop] of Object.entries(KEYS)) if (S[prop] && S[prop] !== DEFAULTS[prop]) p.set(k, S[prop]);
    if (S.cats.size) p.set("tipo", [...S.cats].join(","));
    if (S.aud.size) p.set("publico", [...S.aud].join(","));
    if (!S.hidePast) p.set("pasados", "1");
    if (S.mode === "deadline") p.set("modo", "plazos");
    if (S.mode === "shared") p.set("lista", S.shared.join(","));
    for (const [k, v] of Object.entries(over || {})) p.set(k, v);
    const q = p.toString().replace(/%2C/g, ",");
    return location.pathname + (q ? "?" + q : "");
  };
  R.writeUrl = () => { try { history.replaceState(null, "", R.urlFor() + (S.sel ? "#ev-" + S.sel : "")); } catch (e) { /* abierto como archivo local */ } };
  R.absolute = (path) => new URL(path, location.href).href;
  R.savedUrl = () => R.absolute(location.pathname + "?lista=" + [...R.saved].join(","));

  /* ---------- globo de ayuda ---------- */
  const tip = h("div", { class: "tip", hidden: true, role: "status" });
  document.body.append(tip);
  R.tip = (el, build) => {
    const show = () => {
      tip.replaceChildren(...[].concat(build())); tip.hidden = false;
      const r = el.getBoundingClientRect(), t = tip.getBoundingClientRect();
      tip.style.left = Math.max(8, Math.min(innerWidth - t.width - 8, r.left + r.width / 2 - t.width / 2)) + "px";
      tip.style.top = (r.top - t.height - 8 > 0 ? r.top - t.height - 8 : r.bottom + 8) + "px";
    };
    el.addEventListener("pointerenter", (ev) => { if (ev.pointerType === "mouse") show(); });
    el.addEventListener("focus", () => { if (el.matches(":focus-visible")) show(); });
    el.addEventListener("pointerleave", R.hideTip); el.addEventListener("blur", R.hideTip);
  };
  R.hideTip = () => { tip.hidden = true; };
})();
