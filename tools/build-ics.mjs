// Genera los calendarios a partir de data/events.js:
//   calendario.ics              todos los eventos con día confirmado y todos los plazos
//   calendarios/<tipo>.ics      uno por tipo de evento
//   calendarios/espana.ics      solo España
//   calendarios/plazos.ics      solo plazos de inscripción
// Uso:  node tools/build-ics.mjs
// Los eventos por confirmar no tienen día, así que no se incluyen.
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, "data/events.js"), "utf8"), ctx);
const { EVENTS = [], COUNTRIES = {}, DATA_DATE } = ctx.window;

const CATS = { robotica: "Robótica", hackathon: "Hackatón", espacio: "Espacio", vehiculos: "Vehículos", tech: "Tecnología", ciencia: "Congreso" };
const ymd = (s) => s.replaceAll("-", "");
const nextDay = (s) => { const d = new Date(s + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return ymd(d.toISOString().slice(0, 10)); };
const esc = (s) => String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
// pliega líneas a 75 octetos como pide el estándar iCalendar
const fold = (line) => {
  const bytes = Buffer.from(line, "utf8");
  if (bytes.length <= 75) return line;
  const out = []; let cur = ""; let len = 0;
  for (const ch of line) {
    const n = Buffer.byteLength(ch);
    if (len + n > (out.length ? 74 : 75)) { out.push(cur); cur = ""; len = 0; }
    cur += ch; len += n;
  }
  out.push(cur);
  return out.join("\r\n ");
};

// La marca de tiempo sale de la fecha de revisión de los datos: si no cambia nada, los archivos quedan idénticos.
const stamp = `${ymd(DATA_DATE || new Date().toISOString().slice(0, 10))}T000000Z`;

const vevent = ({ uid, start, end, summary, location, description, url, category }) => [
  "BEGIN:VEVENT", `UID:${uid}@radar-eventos-unimakers`, `DTSTAMP:${stamp}`,
  `DTSTART;VALUE=DATE:${ymd(start)}`, `DTEND;VALUE=DATE:${nextDay(end)}`,
  `SUMMARY:${esc(summary)}`, ...(location ? [`LOCATION:${esc(location)}`] : []),
  `DESCRIPTION:${esc(description)}`, `URL:${url}`, `CATEGORIES:${esc(category)}`, "TRANSP:TRANSPARENT", "END:VEVENT"
];
const eventItem = (e) => {
  const c = COUNTRIES[e.country] || { n: e.country };
  return vevent({
    uid: e.id, start: e.start, end: e.end || e.start, summary: `${e.name} [${CATS[e.cat] || e.cat}]`,
    location: [e.venue, e.city, c.n].filter((x, i, a) => x && a.indexOf(x) === i).join(", "),
    description: `${e.desc}\n\nWeb oficial: ${e.url}\nFecha comprobada en: ${e.source}`, url: e.url, category: CATS[e.cat] || e.cat
  });
};
const deadlineItem = (e) => vevent({
  uid: `${e.id}-plazo`, start: e.deadline, end: e.deadline, summary: `Plazo: ${e.name}`,
  description: `${e.deadlineWhat || "Inscripción"}${e.signupNote ? `. ${e.signupNote}` : ""}\n\nWeb oficial: ${e.url}\nPlazo comprobado en: ${e.signupSource}`, url: e.url, category: "Plazo de inscripción"
});

function write(file, title, about, list, { events = true } = {}) {
  const dated = events ? list.filter((e) => e.status === "confirmada" && e.start) : [], due = list.filter((e) => e.deadline);
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Uni-Makers EPSE//Radar de eventos//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(title)}`, `X-WR-CALDESC:${esc(about)}`,
    "X-WR-TIMEZONE:Europe/Madrid", "REFRESH-INTERVAL;VALUE=DURATION:PT12H", "X-PUBLISHED-TTL:PT12H",
    ...dated.flatMap(eventItem), ...due.flatMap(deadlineItem), "END:VCALENDAR"
  ];
  fs.writeFileSync(path.join(root, file), lines.map(fold).join("\r\n") + "\r\n");
  console.log(`${file}: ${dated.length} eventos y ${due.length} plazos`);
}

const about = "Solo eventos con día confirmado y plazos oficiales. Uni-Makers EPSE.";
fs.mkdirSync(path.join(root, "calendarios"), { recursive: true });
write("calendario.ics", "Radar de eventos · Uni-Makers EPSE", about, EVENTS);
write("calendarios/espana.ics", "Radar de eventos · España", about, EVENTS.filter((e) => e.country === "ES"));
write("calendarios/plazos.ics", "Radar de eventos · Plazos", "Plazos de inscripción oficiales. Uni-Makers EPSE.", EVENTS, { events: false });
for (const [cat, name] of Object.entries(CATS)) write(`calendarios/${cat}.ics`, `Radar de eventos · ${name}`, about, EVENTS.filter((e) => e.cat === cat));
