/* Radar de eventos · panel lateral
   Ficha de cada evento, exportar, compartir e información de la web. */
(function () {
  "use strict";
  const R = window.Radar, { $, h, S, TODAY } = R;
  const F = R.ficha = {};
  const link = (href, text, cls) => h("a", { class: cls || "btn", href, target: "_blank", rel: "noopener", text });
  let back = null; // a dónde devolver el foco al cerrar

  function show(kind, ...kids) {
    if ($("panel").hidden) back = document.activeElement;
    $("panelBody").replaceChildren(...kids.flat().filter(Boolean));
    $("panel").dataset.tipo = kind; $("panel").hidden = false; $("panel").scrollTop = 0;
    document.body.classList.add("con-panel");
    $("panelClose").focus({ preventScroll: true });
  }
  F.close = () => {
    if ($("panel").hidden) return;
    $("panel").hidden = true; document.body.classList.remove("con-panel");
    const id = S.sel; S.sel = null; R.writeUrl(); R.app.selectionChanged();
    const again = id && document.querySelector(`.ev[data-id="${id}"] .abrir`);
    const t = again && again.offsetParent ? again : back; if (t && t.isConnected) t.focus({ preventScroll: true });
  };

  /* ---------- compartir ---------- */
  F.share = async (title, url, btn) => {
    if (navigator.share && R.isMobile()) { try { await navigator.share({ title, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
    R.copy(url, btn, "Enlace copiado");
  };

  /* ---------- calendario (.ics y Google) ---------- */
  const flat = (d) => R.ymd(d).replace(/-/g, "");
  function gcal(e) {
    const p = new URLSearchParams({ action: "TEMPLATE", text: e.name, dates: `${flat(e.from)}/${flat(R.addDays(e.to, 1))}`, details: `${e.desc}\n\n${e.url}`, location: [e.venue, e.place].join(", ") });
    return "https://calendar.google.com/calendar/render?" + p;
  }
  function gcalDeadline(e) {
    const p = new URLSearchParams({ action: "TEMPLATE", text: `Plazo: ${e.name}`, dates: `${flat(e.deadlineDate)}/${flat(R.addDays(e.deadlineDate, 1))}`, details: `${e.deadlineWhat}\n\n${e.url}` });
    return "https://calendar.google.com/calendar/render?" + p;
  }
  function icsText(list) {
    const esc = (s) => String(s).replace(/[\\,;]/g, (m) => "\\" + m).replace(/\n/g, "\\n");
    // el estándar pide líneas de 75 octetos como mucho
    const fold = (l) => { const out = []; let cur = "", n = 0; for (const ch of l) { const k = new TextEncoder().encode(ch).length; if (n + k > 74) { out.push(cur); cur = " "; n = 1; } cur += ch; n += k; } out.push(cur); return out.join("\r\n"); };
    const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    const out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Uni-Makers EPSE//Radar de eventos//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Radar de eventos"];
    const add = (uid, a, b, sum, loc, desc, url) => out.push("BEGIN:VEVENT", `UID:${uid}@radar-eventos-unimakers`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${flat(a)}`, `DTEND;VALUE=DATE:${flat(R.addDays(b, 1))}`, `SUMMARY:${esc(sum)}`, ...(loc ? [`LOCATION:${esc(loc)}`] : []), `DESCRIPTION:${esc(desc)}`, `URL:${url}`, "TRANSP:TRANSPARENT", "END:VEVENT");
    for (const e of list) {
      if (!e.tbd) add(e.id, e.from, e.to, `${e.name} [${R.CATS[e.cat].n}]`, `${e.venue}, ${e.place}`, `${e.desc}\n\nWeb oficial: ${e.url}`, e.url);
      if (e.deadlineDate && e.deadlineDate >= TODAY) add(e.id + "-plazo", e.deadlineDate, e.deadlineDate, `Plazo: ${e.name}`, "", `${e.deadlineWhat}\n\nWeb oficial: ${e.url}`, e.url);
    }
    out.push("END:VCALENDAR");
    return out.map(fold).join("\r\n") + "\r\n";
  }
  function download(text, type, name) {
    const url = URL.createObjectURL(new Blob([text], { type })), a = h("a", { href: url, download: name });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function csvText(list) {
    const q = (s) => `"${String(s == null ? "" : s).replace(/"/g, '""')}"`;
    const head = ["Evento", "Tipo", "Fecha", "Inicio", "Fin", "Plazo", "Qué cierra", "Ciudad", "País", "Sede", `Km desde ${R.origin.n}`, "Precio", "Formato", "Para", "Web", "Fuente de la fecha"];
    const rows = list.map((e) => [e.name, R.CATS[e.cat].n, R.dateLabel(e), e.tbd ? "" : R.ymd(e.from), e.tbd ? "" : R.ymd(e.to), e.deadline, e.deadlineWhat, e.city, e.countryName, e.venue, e.km == null ? "" : Math.round(e.km), R.COST[e.cost], R.FORMAT[e.format], (e.audience || []).map((a) => R.AUD[a]).join(", "), e.url, e.source]);
    return "\ufeff" + [head, ...rows].map((r) => r.map(q).join(";")).join("\r\n");
  }

  /* ---------- ficha de un evento ---------- */
  function near(e) {
    if (!e.hasPos || e.yearOnly) return [];
    return R.EVENTS.filter((o) => o !== e && o.hasPos && !o.yearOnly && o.to >= TODAY && R.km(e, o) < 700 && o.from - e.to < 12 * 864e5 && e.from - o.to < 12 * 864e5)
      .sort((a, b) => R.km(e, a) - R.km(e, b)).slice(0, 4);
  }
  F.open = (id) => {
    const e = R.byId[id]; if (!e) return;
    S.sel = id;
    const cd = R.countdown(e), dlOpen = e.deadlineDate && e.deadlineDate >= TODAY;
    const star = h("button", { type: "button", class: "btn star", "data-star": e.id, html: R.icon(R.STAR) + '<span data-label></span>', onclick: () => { R.toggleSaved(e.id); R.app.savedChanged(); } });
    const list = R.filtered(), i = list.findIndex((o) => o.id === id);
    const step = (o, text) => h("button", { type: "button", class: "enlace", disabled: !o, text, onclick: () => F.open(o.id) });
    const others = near(e);
    show("evento",
      h("header", { class: "f-cab", style: `--c:var(--c-${e.cat})` },
        h("span", { class: "f-dibujo", html: R.catIcon(e.cat) }),
        h("span", { class: "f-cat", html: R.catIcon(e.cat) + `<span>${R.CATS[e.cat].n}</span>` }),
        h("h2", { id: "panelTitle", text: e.name }),
        h("p", { class: "f-fecha", text: R.cap(R.dateLabel(e, true)) }),
        cd ? h("p", { class: "f-cuenta", text: cd }) : null),
      h("div", { class: "f-cuerpo" },
        e.dateNote ? h("p", { class: "nota", text: e.dateNote }) : null,
        dlOpen || e.signupState ? h("div", { class: "f-plazo" + (dlOpen ? " vivo" : "") },
          dlOpen ? h("p", { class: "g" }, h("b", { text: `${e.deadlineWhat}: hasta el ${e.deadlineDate.getDate()} de ${R.MES[e.deadlineDate.getMonth()]}` }), h("span", { text: R.cap(R.deadlineLeft(e)) })) : h("p", { class: "g" }, h("b", { text: R.SIGNUP[e.signupState] })),
          e.signupNote ? h("p", { text: e.signupNote }) : null,
          h("p", { class: "f-links" }, dlOpen ? link(gcalDeadline(e), "Añadir el plazo a Google Calendar", "enlace") : null, e.signupSource ? link(e.signupSource, "Dónde lo hemos visto", "enlace") : null)) : null,
        h("p", { class: "f-desc", text: e.desc }),
        h("dl", { class: "f-datos" },
          ...[["Sede", [e.venue, e.venue !== e.city ? e.place : e.country === "XX" ? "" : e.countryName].filter(Boolean).join(", ")], e.km != null ? ["Distancia", R.cap(R.kmLabel(e.km)) + " en línea recta " + R.fromWhere()] : null, ["Precio", R.COST[e.cost]], ["Formato", R.FORMAT[e.format]], ["Para", (e.audience || []).map((a) => R.AUD[a]).join(", ")]].filter((x) => x && x[1]).flatMap(([k, v]) => [h("dt", { text: k }), h("dd", { text: v })])),
        h("div", { class: "f-acc" },
          link(e.url, "Abrir la web oficial", "btn pri ancho"), star,
          h("button", { type: "button", class: "btn", text: "Compartir", onclick: (ev) => F.share(e.name, R.absolute(location.pathname + "#ev-" + e.id), ev.currentTarget) }),
          e.tbd ? null : link(gcal(e), "Google Calendar"),
          e.tbd ? null : h("button", { type: "button", class: "btn", text: "Archivo .ics", onclick: () => download(icsText([e]), "text/calendar", e.id + ".ics") }),
          e.hasPos ? h("button", { type: "button", class: "btn", text: "Ver en el mapa", onclick: () => { if (R.isMobile()) F.close(); R.app.setView("map"); setTimeout(() => R.mapa.show(e, 12), 60); } }) : null,
          e.hasPos ? link(`https://www.google.com/maps/dir/?api=1&destination=${e.lat},${e.lon}`, "Cómo llegar") : null),
        e.tbd ? h("p", { class: "nota", text: "Mientras no haya día oficial no se puede añadir al calendario. Guárdalo para tenerlo a mano." }) : null,
        others.length ? h("section", { class: "f-otros" }, h("h3", { text: "Cerca y por las mismas fechas" }), h("ol", { class: "elist" }, ...others.map(R.vistas.card))) : null,
        h("p", { class: "f-fuente" }, "Fecha comprobada en ", link(e.source, e.source.replace(/^https?:\/\/(www\.)?/, "").split("/")[0], "enlace"), ". ", link(`${R.REPO}/issues/new?title=${encodeURIComponent("Corregir: " + e.name)}`, "Avisar de un error", "enlace")),
        i >= 0 ? h("nav", { class: "f-nav", "aria-label": "Otros eventos de la lista" }, step(list[i - 1], "Anterior"), h("span", { text: `${i + 1} de ${list.length}` }), step(list[i + 1], "Siguiente")) : null));
    R.vistas.paintStars();
    R.writeUrl(); R.app.selectionChanged();
    if (S.view === "map") R.mapa.show(e);
  };

  /* ---------- exportar ---------- */
  const web = /^https?:$/.test(location.protocol);
  F.openExport = () => {
    const saved = S.mode === "saved", list = R.filtered(), ok = list.filter((e) => !e.tbd || (e.deadlineDate && e.deadlineDate >= TODAY)), tbd = list.filter((e) => e.tbd).length;
    const what = saved ? "tus guardados" : R.app.pillCount() || S.mode !== "all" ? "lo que ves ahora con los filtros" : "todos los eventos";
    const feeds = [["calendario.ics", "Todo"], ["calendarios/espana.ics", "Solo España"], ["calendarios/plazos.ics", "Solo plazos de inscripción"], ...Object.entries(R.CATS).map(([k, c]) => [`calendarios/${k}.ics`, c.n])];
    const sel = h("select", { id: "feedSel" }, ...feeds.map(([v, n]) => h("option", { value: v, text: n })));
    const a = link("", "Suscribirme en Google Calendar", "btn pri ancho"), code = h("code");
    const paint = () => { const u = new URL(sel.value, location.href.split(/[?#]/)[0]).href; code.textContent = u; a.href = "https://calendar.google.com/calendar/r?cid=" + encodeURIComponent(u.replace(/^https?:/, "webcal:")); };
    sel.onchange = paint; paint();
    show("exportar",
      h("div", { class: "f-cuerpo" },
        h("h2", { id: "panelTitle", text: "Exportar" }),
        h("p", { text: "Al calendario solo van los eventos con día confirmado y los plazos oficiales. Los que están por confirmar no tienen día, así que no se inventa ninguno." }),
        h("section", {}, h("h3", { text: "Suscribirte y olvidarte" }),
          h("p", { text: "Se añade a tu Google Calendar y se actualiza cuando cambia un evento. Google tarda unas horas en refrescarlo." }),
          web ? [h("label", { class: "campo" }, h("span", { text: "Qué calendario" }), sel), a,
            h("details", {}, h("summary", { text: "Si usas otro calendario o no se abre bien" }), h("p", { text: "En Google Calendar, junto a «Otros calendarios», pulsa + y «Desde URL». En iPhone y Outlook también se puede añadir por dirección:" }), h("div", { class: "copiar" }, code, h("button", { type: "button", class: "btn", text: "Copiar", onclick: (ev) => R.copy(code.textContent, ev.currentTarget) })))]
            : h("p", { class: "nota", text: "Funciona con la web publicada, no con el archivo abierto en tu ordenador." })),
        h("section", {}, h("h3", { text: "Descargar una copia" }),
          h("p", { text: `Incluye ${what}: ${R.plural(ok.length, "evento", "eventos")} para el calendario${tbd ? ` y ${tbd} por confirmar, que solo salen en la tabla` : ""}.` }),
          h("div", { class: "f-acc" },
            h("button", { type: "button", class: "btn", disabled: !ok.length, text: "Calendario (.ics)", onclick: () => download(icsText(ok), "text/calendar", "radar-eventos.ics") }),
            h("button", { type: "button", class: "btn", disabled: !list.length, text: "Tabla (.csv)", onclick: () => download(csvText(list), "text/csv", "radar-eventos.csv") }))),
        h("section", {}, h("h3", { text: "Compartir esta vista" }),
          h("p", { text: saved ? "El enlace abre tu lista de guardados tal como está ahora." : "El enlace guarda los filtros que tienes puestos." }),
          h("button", { type: "button", class: "btn", text: "Copiar enlace", onclick: (ev) => R.copy(saved ? R.savedUrl() : R.absolute(R.urlFor()), ev.currentTarget) }))));
  };

  /* ---------- información ---------- */
  F.openInfo = () => {
    const d = window.DATA_DATE ? R.parseDay(window.DATA_DATE) : null, conf = R.EVENTS.filter((e) => !e.tbd).length;
    show("info",
      h("div", { class: "f-cuerpo" },
        h("div", { class: "club" }, h("img", { class: "logo-l", src: "img/unimakers-claro.png", alt: "Logo de Uni-Makers EPSE", width: 150 }), h("img", { class: "logo-d", src: "img/unimakers-oscuro.png", alt: "Logo de Uni-Makers EPSE", width: 150 })),
        h("h2", { id: "panelTitle" }, "Hecho por ", h("span", { class: "junto", text: "Uni-Makers EPSE" })),
        h("p", { text: "Somos el club de mecatrónica de la Escuela Politécnica Superior de Elche (UMH). Construimos robots, cohetes y satélites para competir dentro y fuera de España, y este radar es la lista que usamos para no perdernos nada." }),
        h("div", { class: "f-acc" }, link("https://unimakers-epse.github.io/", "Web del club"), link("https://www.instagram.com/unimakers_epse/", "Instagram")),
        h("section", {}, h("h3", { text: "¿Falta un evento?" }), h("p", { text: "Propónlo con un formulario corto en GitHub (hace falta una cuenta gratuita) o escríbenos por Instagram." }), link(`${R.REPO}/issues/new?template=evento.yml`, "Proponer un evento", "btn pri ancho")),
        h("section", {}, h("h3", { text: "Ojo con las fechas" }), h("p", { text: `De los ${R.EVENTS.length} eventos, ${conf} tienen el día confirmado. En los demás solo ponemos el mes en que suelen celebrarse. Comprueba la web oficial antes de apuntarte o viajar: cada ficha enlaza la fuente.` }), d ? h("p", { text: `Datos revisados el ${d.getDate()} de ${R.MES[d.getMonth()]} de ${d.getFullYear()}.` }) : null),
        h("section", {}, h("h3", { text: "Tu privacidad" }), h("p", { text: "Los guardados y tu ubicación se quedan en este dispositivo. La web no usa cookies ni estadísticas." })),
        h("section", {}, h("h3", { text: "Créditos" }), h("p", {}, "Mapa con ", link("https://leafletjs.com/", "Leaflet", "enlace"), ", contornos de ", link("https://www.naturalearthdata.com/", "Natural Earth", "enlace"), " y calles de ", link("https://www.esri.com/", "Esri", "enlace"), ". Tipografía Archivo. Código en ", link(R.REPO, "GitHub", "enlace"), "."))));
  };
})();
