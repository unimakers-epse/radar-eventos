// Revisa data/events.js y avisa de los fallos más habituales al editarlo a mano.
// Uso:  node tools/check-events.mjs
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ctx = { window: {} };
try { vm.runInNewContext(fs.readFileSync(path.join(root, "data/events.js"), "utf8"), ctx, { filename: "data/events.js" }); }
catch (err) { console.error(`data/events.js no se puede leer. Suele ser una coma o unas comillas que faltan:\n${err.stack.split("\n").slice(0, 5).join("\n")}`); process.exit(1); }
const { EVENTS = [], COUNTRIES = {}, DATA_DATE } = ctx.window;

const ALLOWED = {
  cat: ["robotica", "hackathon", "tech", "espacio", "vehiculos", "ciencia"], status: ["confirmada", "estimada"],
  format: ["presencial", "online", "hibrido"], cost: ["gratis", "pago", "variable"]
};
const AUDIENCE = ["universidad", "escolar", "profesional", "abierto"], SIGNUP = ["abierta", "cerrada", "pronto"];
const isDay = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s + "T12:00:00Z").toISOString().startsWith(s);
const isMonth = (s) => typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
const isUrl = (s) => typeof s === "string" && /^https?:\/\/\S+$/.test(s);

const errors = [], seen = new Set();
EVENTS.forEach((e, i) => {
  const bad = (msg) => errors.push(`${e.id || `evento n.º ${i + 1}`}: ${msg}`);
  if (!/^[a-z0-9-]+$/i.test(e.id || "")) bad("el id solo puede llevar letras sin tilde, números y guiones");
  if (seen.has(e.id)) bad("ese id ya lo tiene otro evento"); seen.add(e.id);
  for (const k of ["name", "city", "desc"]) if (!e[k]) bad(`falta ${k}`);
  for (const k of ["url", "source"]) if (!isUrl(e[k])) bad(`${k} tiene que ser una dirección completa, con https://`);
  for (const [k, list] of Object.entries(ALLOWED)) if (!list.includes(e[k])) bad(`${k} es «${e[k]}» y solo vale: ${list.join(", ")}`);
  if (!COUNTRIES[e.country]) bad(`el país «${e.country}» no está en COUNTRIES`);
  for (const a of e.audience || []) if (!AUDIENCE.includes(a)) bad(`audience no admite «${a}»`);
  if (e.status === "confirmada") {
    if (!isDay(e.start)) bad("está confirmada, pero start no es una fecha AAAA-MM-DD válida");
    if (e.end && !isDay(e.end)) bad("end no es una fecha AAAA-MM-DD válida");
    if (e.end && e.end < e.start) bad("end es anterior a start");
  } else {
    if (e.start) bad("está por confirmar, así que no puede llevar start: usa month");
    if (!isMonth(e.month) && !/^\d{4}$/.test(String(e.year || ""))) bad("falta month (AAAA-MM) o year (AAAA)");
    if (e.monthEnd && (!isMonth(e.monthEnd) || e.monthEnd < e.month)) bad("monthEnd no es válido");
    if (!e.dateNote) bad("falta dateNote, que explica de dónde sale el mes");
  }
  if (e.signup && !SIGNUP.includes(e.signup)) bad(`signup es «${e.signup}» y solo vale: ${SIGNUP.join(", ")}`);
  if (e.deadline && !isDay(e.deadline)) bad("deadline no es una fecha AAAA-MM-DD válida");
  if (e.deadline && e.start && e.deadline > (e.end || e.start)) bad("deadline es posterior al evento");
  if ((e.signup || e.deadline) && !isUrl(e.signupSource)) bad("falta signupSource, la página donde se comprobó la inscripción");
  const place = [e.lat, e.lon];
  if (!place.every((x) => x == null) && !(Math.abs(e.lat) <= 90 && Math.abs(e.lon) <= 180 && place.every((x) => typeof x === "number"))) bad("lat y lon tienen que ser dos números, o null los dos");
});
if (!isDay(DATA_DATE)) errors.push("DATA_DATE no es una fecha AAAA-MM-DD válida");
if (!EVENTS.length) errors.push("no hay ningún evento");

if (errors.length) { console.error(`Hay ${errors.length} fallos en data/events.js:\n- ${errors.join("\n- ")}`); process.exit(1); }
console.log(`data/events.js está bien: ${EVENTS.length} eventos, ${EVENTS.filter((e) => e.start).length} con día confirmado y ${EVENTS.filter((e) => e.deadline).length} con plazo.`);
