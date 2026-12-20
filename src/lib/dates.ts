// Fechas: se guardan en UTC y se muestran/introducen en hora de Madrid,
// sin depender de la zona horaria del servidor (Vercel corre en UTC).

export const TZ = "Europe/Madrid";

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function madridParts(date: Date) {
  const parts = partsFormatter.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

/** Minutos que Madrid va por delante de UTC en ese instante (60 en invierno, 120 en verano). */
function offsetMinutes(utcMs: number): number {
  const p = madridParts(new Date(utcMs));
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(utcMs / 1000) * 1000) / 60000);
}

/** "2027-01-10" + "10:00" (hora de Madrid) → Date en UTC. */
export function madridToUtc(date: string, time: string): Date {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t) throw new Error("Fecha u hora no válidas");
  const naive = Date.UTC(+d[1], +d[2] - 1, +d[3], +t[1], +t[2]);
  // Dos pasadas para acertar también en los días de cambio de hora.
  let utc = naive - offsetMinutes(naive) * 60000;
  utc = naive - offsetMinutes(utc) * 60000;
  return new Date(utc);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** ISO UTC → { date: "2027-01-10", time: "10:00" } en hora de Madrid (para formularios). */
export function utcToMadridInputs(iso: string): { date: string; time: string } {
  const p = madridParts(new Date(iso));
  return { date: `${p.year}-${pad(p.month)}-${pad(p.day)}`, time: `${pad(p.hour)}:${pad(p.minute)}` };
}

const WEEKDAYS_SHORT = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const WEEKDAYS_LONG = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

function weekday(p: { year: number; month: number; day: number }): number {
  return new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
}

/** "sáb 10/01 · 10:00" */
export function formatShort(iso: string): string {
  const p = madridParts(new Date(iso));
  return `${WEEKDAYS_SHORT[weekday(p)]} ${pad(p.day)}/${pad(p.month)} · ${pad(p.hour)}:${pad(p.minute)}`;
}

/** "sábado 10 de enero · 10:00" */
export function formatLong(iso: string): string {
  const p = madridParts(new Date(iso));
  return `${WEEKDAYS_LONG[weekday(p)]} ${p.day} de ${MONTHS[p.month - 1]} · ${pad(p.hour)}:${pad(p.minute)}`;
}

/** Hora de fin "11:30" a partir del inicio y la duración. */
export function formatEndTime(iso: string, durationMin: number): string {
  const p = madridParts(new Date(new Date(iso).getTime() + durationMin * 60000));
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/** Fecha de hoy en Madrid, "YYYY-MM-DD" (valor por defecto de formularios). */
export function todayInMadrid(now: Date = new Date()): string {
  return utcToMadridInputs(now.toISOString()).date;
}

function parseDay(day: string): { year: number; month: number; day: number } {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!d) throw new Error(`Día no válido: ${day}`);
  return { year: +d[1], month: +d[2], day: +d[3] };
}

/** "2027-01-09" → "sáb 09/01" */
export function formatDay(day: string): string {
  const p = parseDay(day);
  return `${WEEKDAYS_SHORT[weekday(p)]} ${pad(p.day)}/${pad(p.month)}`;
}

/** "2027-01-09" → "sábado 9 de enero" */
export function formatDayLong(day: string): string {
  const p = parseDay(day);
  return `${WEEKDAYS_LONG[weekday(p)]} ${p.day} de ${MONTHS[p.month - 1]}`;
}

/** Hora "10:00" (Madrid) de un instante ISO. */
export function formatTime(iso: string): string {
  return utcToMadridInputs(iso).time;
}

/** Suma días a "YYYY-MM-DD". */
export function addDays(day: string, days: number): string {
  const p = parseDay(day);
  return new Date(Date.UTC(p.year, p.month - 1, p.day + days)).toISOString().slice(0, 10);
}

/** Día (Madrid) de un instante ISO: "sáb 09/01". */
export function formatDayOf(iso: string): string {
  return formatDay(utcToMadridInputs(iso).date);
}
