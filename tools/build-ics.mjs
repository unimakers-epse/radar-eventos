// Genera calendario.ics a partir de data/events.js.
// Uso:  node tools/build-ics.mjs
// Solo incluye eventos con fecha confirmada (los "por confirmar" no tienen día).
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, "data/events.js"), "utf8"), ctx);
const { EVENTS = [], COUNTRIES = {} } = ctx.window;

const CATS = { robotica: "Robótica", hackathon: "Hackatón", tech: "Tecnología", espacio: "Espacio", ciencia: "Congreso" };
const ymd = (s) => s.replaceAll("-", "");
const nextDay = (s) => { const d = new Date(s + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10).replaceAll("-", ""); };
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

const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
const lines = [
  "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Uni-Makers EPSE//Radar de eventos tech//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
  "X-WR-CALNAME:Radar de eventos tech · Uni-Makers EPSE",
  "X-WR-CALDESC:Competiciones de robótica\\, hackatones\\, tecnología y espacio. Solo eventos con fecha confirmada.",
  "X-WR-TIMEZONE:Europe/Madrid", "REFRESH-INTERVAL;VALUE=DURATION:PT12H", "X-PUBLISHED-TTL:PT12H"
];
let n = 0;
for (const e of EVENTS) {
  if (e.status !== "confirmada" || !e.start) continue;
  const c = COUNTRIES[e.country] || { n: e.country };
  const place = [e.venue, e.city, c.n].filter((x, i, a) => x && a.indexOf(x) === i).join(", ");
  lines.push("BEGIN:VEVENT",
    `UID:${e.id}@radar-eventos-unimakers`, `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${ymd(e.start)}`, `DTEND;VALUE=DATE:${nextDay(e.end || e.start)}`,
    `SUMMARY:${esc(`${e.name} [${CATS[e.cat] || e.cat}]`)}`,
    `LOCATION:${esc(place)}`,
    `DESCRIPTION:${esc(`${e.desc}\n\nWeb oficial: ${e.url}\nFecha comprobada en: ${e.source}`)}`,
    `URL:${e.url}`, `CATEGORIES:${esc(CATS[e.cat] || e.cat)}`, "TRANSP:TRANSPARENT", "END:VEVENT");
  n++;
}
lines.push("END:VCALENDAR");
fs.writeFileSync(path.join(root, "calendario.ics"), lines.map(fold).join("\r\n") + "\r\n");
console.log(`calendario.ics: ${n} eventos con fecha confirmada`);
