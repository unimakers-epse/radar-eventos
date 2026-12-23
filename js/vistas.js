/* Radar de eventos · vistas
   Lista, barra de meses, calendario y año completo. */
(function () {
  "use strict";
  const R = window.Radar, { $, h, S, TODAY, MES, MES3 } = R;
  const V = R.vistas = {};
  const col = (cat) => `--c:var(--c-${cat})`;

  /* ---------- tarjeta de un evento ---------- */
  V.star = (e, cls) => {
    const b = h("button", { type: "button", class: "star" + (cls ? " " + cls : ""), "data-star": e.id, html: R.icon(R.STAR), onclick: (ev) => { ev.stopPropagation(); R.toggleSaved(e.id); R.app.savedChanged(); } });
    paintStar(b, e); return b;
  };
  function paintStar(b, e) {
    const on = R.saved.has(e.id);
    b.setAttribute("aria-pressed", String(on)); b.setAttribute("aria-label", `${on ? "Quitar de guardados" : "Guardar"}: ${e.name}`); b.title = on ? "Quitar de guardados" : "Guardar";
    const t = b.querySelector("[data-label]"); if (t) t.textContent = on ? "Guardado" : "Guardar";
  }
  V.paintStars = () => document.querySelectorAll("[data-star]").forEach((b) => paintStar(b, R.byId[b.dataset.star]));

  V.dateBox = (e) => {
    const a = e.from, b = e.to, many = !e.tbd && +a !== +b;
    if (e.yearOnly) return h("div", { class: "fecha tbd" }, h("b", { text: e.year }), h("small", { text: "sin mes" }));
    if (e.tbd) return h("div", { class: "fecha tbd" }, h("b", { text: MES3[a.getMonth()] }), h("small", { text: "sin día" }));
    return h("div", { class: "fecha" }, h("b", { text: String(a.getDate()) }), h("small", { text: MES3[a.getMonth()] }), many ? h("small", { class: "al", text: `al ${b.getDate()}${b.getMonth() !== a.getMonth() ? " " + MES3[b.getMonth()] : ""}` }) : null);
  };
  V.deadlineLine = (e) => {
    if (!e.deadlineDate || e.deadlineDate < TODAY) return null;
    const d = R.daysTo(e.deadlineDate);
    return h("p", { class: "plazo" + (d <= 30 ? " urge" : "") }, h("b", { text: `${e.deadlineWhat || "Inscripción"}: hasta el ${R.shortDay(e.deadlineDate)}` }), ` ${R.deadlineLeft(e)}`);
  };
  V.card = (e) => {
    const cd = R.countdown(e);
    return h("li", { class: "ev", style: col(e.cat), "data-id": e.id, "aria-current": String(S.sel === e.id), onpointerenter: () => R.mapa.hover(e.id, true), onpointerleave: () => R.mapa.hover(e.id, false) },
      h("button", { type: "button", class: "abrir", onclick: () => R.ficha.open(e.id) },
        V.dateBox(e),
        h("div", { class: "txt" },
          h("span", { class: "cat", html: R.catIcon(e.cat) + `<span>${R.CATS[e.cat].n}</span>` }),
          h("span", { class: "nom", text: e.name }),
          h("span", { class: "lug", text: e.place + (e.km != null ? `, ${R.kmLabel(e.km)}` : "") }),
          V.deadlineLine(e),
          h("span", { class: "etq" },
            cd ? h("span", { class: "cuenta", text: cd }) : h("span", { class: "tbd", text: "Fecha por confirmar" }),
            e.cost === "gratis" ? h("span", { text: "Gratis" }) : null,
            e.format !== "presencial" ? h("span", { text: R.FORMAT[e.format] }) : null,
            e.signupState === "cerrada" && e.to >= TODAY ? h("span", { text: "Inscripción cerrada" }) : null))),
      V.star(e));
  };

  /* ---------- lista ---------- */
  const EMPTY = {
    saved: "Aún no has guardado ningún evento. Pulsa la estrella de los que te interesen y los tendrás aquí, listos para exportar o compartir.",
    savedFilter: "Ninguno de tus guardados cumple estos filtros.",
    deadline: "No hay plazos abiertos que cumplan estos filtros.",
    all: "Ningún evento cumple estos filtros. Prueba a ampliar el ámbito o quita algún filtro."
  };
  V.list = () => {
    const list = R.filtered(), ol = $("eventList");
    const nt = list.filter((e) => e.tbd).length;
    $("resultCount").replaceChildren(list.length ? R.plural(list.length, "evento", "eventos") : "Sin resultados", ...(nt ? [h("small", { text: `${nt} por confirmar` })] : []));
    const head = $("listExtra"); head.replaceChildren(...extras(list)); head.hidden = !head.childNodes.length;
    if (!list.length) {
      const k = S.mode === "saved" ? (R.saved.size ? "savedFilter" : "saved") : S.mode === "deadline" ? "deadline" : "all";
      ol.replaceChildren(h("li", { class: "empty" }, h("p", { text: EMPTY[k] }), R.app.pillCount() ? h("button", { type: "button", class: "enlace", text: "Quitar los filtros", onclick: R.app.clearFilters }) : null));
      return;
    }
    const key = (e) => {
      if (S.mode === "deadline") return `Plazos de ${MES[e.deadlineDate.getMonth()]}`;
      if (S.sort === "country") return e.countryName;
      if (S.sort === "km") return e.km == null ? "Sin sede fija" : e.km < 250 ? "A menos de 250 km" : e.km < 500 ? "De 250 a 500 km" : e.km < 1000 ? "De 500 a 1000 km" : e.km < 2000 ? "De 1000 a 2000 km" : "A más de 2000 km";
      if (S.sort === "name") return "";
      return e.yearOnly ? `${e.year}, mes por anunciar` : e.from < new Date(TODAY.getFullYear(), TODAY.getMonth(), 1) ? "Ya empezados" : R.cap(R.monthName(R.ym(e.from)));
    };
    const out = []; let last = "";
    for (const e of list) { const k = key(e); if (k && k !== last) { out.push(h("li", { class: "grupo", text: k })); last = k; } out.push(V.card(e)); }
    ol.replaceChildren(...out);
  };
  /* lo que se muestra encima de la lista según el modo */
  function extras(list) {
    if (S.mode === "shared") return [h("div", { class: "aviso" },
      h("p", {}, h("b", { text: "Lista compartida. " }), "Estás viendo solo los eventos que alguien ha elegido para ti."),
      h("div", { class: "fila" },
        h("button", { type: "button", class: "btn pri", text: "Guardarlos todos", onclick: () => { S.shared.forEach((id) => R.toggleSaved(id, true)); R.app.setMode("saved"); R.app.savedChanged(); } }),
        h("button", { type: "button", class: "btn", text: "Ver todos los eventos", onclick: () => R.app.setMode("all") })))];
    if (S.mode === "saved" && R.saved.size) {
      const clash = R.clashes();
      return [
        clash.length ? h("div", { class: "aviso ojo" }, h("p", {}, h("b", { text: "Se pisan en el calendario:" })), h("ul", {}, ...clash.slice(0, 4).map(([a, b]) => h("li", { text: `${a.name} y ${b.name}` })), clash.length > 4 ? h("li", { text: `y ${clash.length - 4} más` }) : null)) : null,
        h("div", { class: "fila" },
          h("button", { type: "button", class: "btn", text: "Compartir mi lista", onclick: (ev) => R.ficha.share("Mi lista de eventos", R.savedUrl(), ev.currentTarget) }))
      ].filter(Boolean);
    }
    if (S.mode === "deadline" && list.length) return [h("p", { class: "nota", text: "Solo salen los plazos publicados por la organización de cada evento." })];
    return [];
  }

  /* ---------- barra de meses ---------- */
  let anchor = null;
  V.strip = () => {
    const list = R.filtered("months").filter((e) => !e.yearOnly), cats = Object.keys(R.CATS);
    const data = R.MONTHS.map((m) => {
      const a = R.parseDay(m + "-01"), b = R.lastDayOf(m), evs = list.filter((e) => e.from <= b && e.to >= a);
      return { m, n: evs.length, by: cats.map((c) => [c, evs.filter((e) => e.cat === c).length]).filter((x) => x[1]) };
    });
    const max = Math.max(4, ...data.map((d) => d.n)); // con pocos eventos, que una barra de 1 no parezca llena
    const inRange = (m) => (S.from || S.to) && (!S.from || m >= S.from) && (!S.to || m <= S.to);
    const any = !!(S.from || S.to);
    $("strip").classList.toggle("con-sel", any);
    $("strip").replaceChildren(...data.map((d, i) => {
      const b = h("button", { type: "button", "aria-pressed": String(!!inRange(d.m)), "aria-label": `${R.monthName(d.m)}: ${R.plural(d.n, "evento", "eventos")}`, onclick: (ev) => pickMonth(d.m, ev.shiftKey) },
        h("span", { class: "hueco" },
          h("span", { class: "tot", text: d.n || "" }),
          h("span", { class: "pila", style: `--h:${(d.n / max).toFixed(3)}` }, ...d.by.slice().reverse().map(([c, n]) => h("i", { style: `${col(c)};flex-grow:${n}` })))),
        h("span", { class: "mes" }, MES3[+d.m.slice(5) - 1], i === 0 || d.m.endsWith("-01") ? h("small", { text: d.m.slice(0, 4) }) : null));
      R.tip(b, () => [h("b", { text: R.cap(R.monthName(d.m)) }), ...d.by.map(([c, n]) => h("p", { style: col(c) }, h("i"), `${R.CATS[c].n}: ${n}`)), d.n ? null : h("p", { text: "Sin eventos" })].filter(Boolean));
      return b;
    }));
  };
  /* un clic elige el mes; con mayúsculas, o pulsando otro mes, se amplía el tramo; otra vez el mismo lo quita */
  function pickMonth(m, extend) {
    if (S.from === m && S.to === m) { S.from = S.to = ""; anchor = null; }
    else if (extend && anchor) { S.from = m < anchor ? m : anchor; S.to = m < anchor ? anchor : m; }
    else { S.from = S.to = anchor = m; }
    R.hideTip();
    if (S.from) S.calMonth = R.parseDay(S.from + "-01");
    R.app.syncControls(); R.app.update();
  }

  /* ---------- calendario ---------- */
  V.moveMonth = (d) => { S.calMonth = new Date(S.calMonth.getFullYear(), S.calMonth.getMonth() + d, 1); V.cal(); };
  V.cal = () => {
    const list = R.filtered();
    if (!S.calMonth) {
      const first = list.find((e) => !e.yearOnly && e.to >= TODAY), base = first && first.from > TODAY ? first.from : TODAY;
      S.calMonth = new Date(base.getFullYear(), base.getMonth(), 1);
    }
    const y = S.calMonth.getFullYear(), mo = S.calMonth.getMonth(), first = new Date(y, mo, 1), last = new Date(y, mo + 1, 0);
    $("calTitle").textContent = `${R.cap(MES[mo])} ${y}`;
    const chip = (e) => h("button", { type: "button", class: "ficha-mini", style: col(e.cat), html: R.catIcon(e.cat), onclick: () => R.ficha.open(e.id) }, h("span", { text: e.name }));
    const tbd = list.filter((e) => e.tbd && !e.yearOnly && e.from <= last && e.to >= first);
    $("calTbd").replaceChildren(...(tbd.length ? [h("p", { text: `Sin día confirmado (${tbd.length})` }), h("div", {}, ...tbd.map(chip))] : []));

    const conf = list.filter((e) => !e.tbd), dl = list.filter((e) => e.deadlineDate);
    const start = R.addDays(first, -((first.getDay() + 6) % 7)), weeks = Math.ceil(((first.getDay() + 6) % 7 + last.getDate()) / 7);
    const out = [h("div", { class: "semana dias" }, ...R.DIAS.map((d) => h("span", { text: d })))];
    for (let w = 0; w < weeks; w++) {
      const a = R.addDays(start, w * 7), b = R.addDays(a, 6), lanes = [];
      const row = h("div", { class: "semana" });
      for (let i = 0; i < 7; i++) {
        const d = R.addDays(a, i);
        row.append(h("div", { class: "dia" + (d.getMonth() !== mo ? " fuera" : "") + (+d === +TODAY ? " hoy" : ""), style: `grid-column:${i + 1}` }, h("span", { text: String(d.getDate()) })));
      }
      const items = [
        ...conf.filter((e) => e.from <= b && e.to >= a).map((e) => ({ e, from: e.from, to: e.to })),
        ...dl.filter((e) => e.deadlineDate >= a && e.deadlineDate <= b).map((e) => ({ e, from: e.deadlineDate, to: e.deadlineDate, dl: true }))
      ].sort((p, q) => p.from - q.from || q.to - p.to);
      for (const it of items) {
        const c0 = Math.max(0, Math.round((it.from - a) / 864e5)), c1 = Math.min(6, Math.round((it.to - a) / 864e5));
        let lane = lanes.findIndex((end) => end < c0); if (lane < 0) { lane = lanes.length; lanes.push(0); } lanes[lane] = c1;
        const name = it.dl ? `Plazo: ${it.e.name}` : it.e.name;
        row.append(h("button", { type: "button", class: "barra" + (it.dl ? " plazo" : "") + (it.from < a ? " viene" : "") + (it.to > b ? " sigue" : "") + (S.sel === it.e.id ? " sel" : ""), style: `${col(it.e.cat)};grid-column:${c0 + 1}/${c1 + 2};grid-row:${lane + 2}`, title: `${name}, ${it.dl ? R.shortDay(it.from) : R.dateLabel(it.e)}`, onclick: () => R.ficha.open(it.e.id) }, h("span", { text: name })));
      }
      row.style.setProperty("--carriles", lanes.length);
      out.push(row);
    }
    $("calGrid").replaceChildren(...out);
    const mine = R.sortList(conf.filter((e) => e.from <= last && e.to >= first));
    $("calAgenda").replaceChildren(...mine.map(V.card));
  };

  /* ---------- año completo ---------- */
  V.year = () => {
    const list = R.filtered().filter((e) => !e.yearOnly), t0 = R.parseDay(R.MONTHS[0] + "-01"), t1 = R.addDays(R.lastDayOf(R.MONTHS[R.MONTHS.length - 1]), 1);
    const x = (d) => Math.max(0, Math.min(100, (d - t0) / (t1 - t0) * 100));
    const box = $("yearGrid");
    if (!list.length) { box.replaceChildren(h("p", { class: "empty", text: "No hay eventos que mostrar con estos filtros." })); return; }
    const lines = R.MONTHS.map((m) => h("i", { style: `left:${x(R.parseDay(m + "-01"))}%` }));
    const out = [h("div", { class: "a-cab" }, h("span"), h("div", { class: "a-pista" }, ...R.MONTHS.map((m, i) => h("span", { style: `left:${x(R.parseDay(m + "-01"))}%`, }, MES3[+m.slice(5) - 1], i === 0 || m.endsWith("-01") ? h("small", { text: m.slice(0, 4) }) : null)))),
      h("div", { class: "a-clave" }, h("span", {}, h("i", { class: "a-ev" }), "Días confirmados"), h("span", {}, h("i", { class: "a-ev tbd" }), "Solo se sabe el mes"), h("span", {}, h("i", { class: "a-plazo" }), "Fin del plazo de inscripción"), h("span", {}, h("i", { class: "a-hoy" }), "Hoy"))];
    for (const [k, c] of Object.entries(R.CATS)) {
      const evs = list.filter((e) => e.cat === k).sort((a, b) => a.from - b.from || a.to - b.to); if (!evs.length) continue;
      out.push(h("h3", { style: col(k), html: R.catIcon(k) + `<span>${c.n}</span><small>${evs.length}</small>` }));
      for (const e of evs) {
        const a = x(e.from), b = x(R.addDays(e.to, 1));
        const row = h("button", { type: "button", class: "a-fila", style: col(k), "aria-current": String(S.sel === e.id), "aria-label": `${e.name}, ${R.dateLabel(e)}`, onclick: () => R.ficha.open(e.id) },
          h("span", { class: "a-nom" }, R.saved.has(e.id) ? h("i", { html: R.icon(R.STAR) }) : null, e.name),
          h("span", { class: "a-pista" }, h("i", { class: "a-ev" + (e.tbd ? " tbd" : ""), style: `left:${a}%;width:${b - a}%` }), e.deadlineDate && e.deadlineDate >= TODAY ? h("i", { class: "a-plazo", style: `left:${x(e.deadlineDate)}%` }) : null));
        R.tip(row, () => [h("b", { text: e.name }), h("p", { text: R.cap(R.dateLabel(e)) }), h("p", { text: e.place }), e.deadlineDate && e.deadlineDate >= TODAY ? h("p", { text: `${e.deadlineWhat}: ${R.shortDay(e.deadlineDate)}` }) : null].filter(Boolean));
        out.push(row);
      }
    }
    box.replaceChildren(h("div", { class: "a-fondo", "aria-hidden": "true" }, h("span"), h("div", { class: "a-pista" }, ...lines, h("b", { style: `left:${x(TODAY)}%` }))), ...out);
  };
})();
