// Datos de ejemplo para probar en local:  npm run seed -- --force
// ⚠️ BORRA todo lo que haya en la base de datos de .env.local. Úsalo solo en padel-dev.
// Se ejecuta con Node directamente (Node ≥ 22.18 entiende TypeScript; .mts = módulo ES).

import { createClient } from "@supabase/supabase-js";
import { ratingForLevel } from "../src/lib/levels.ts";
import { addDays, madridToUtc, todayInMadrid, utcToMadridInputs } from "../src/lib/dates.ts";
import { pickPairing } from "../src/lib/pairing.ts";
import { summarize, type SetScore } from "../src/lib/score.ts";
import { recomputeRatings } from "../src/server/recompute.ts";

const rawUrl = process.env.SUPABASE_URL;
const url = rawUrl && new URL(rawUrl).origin; // tolera /rest/v1/ al final
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error("Faltan SUPABASE_URL / SUPABASE_SECRET_KEY en .env.local");
  process.exit(1);
}
if (!process.argv.includes("--force")) {
  console.error(`Esto BORRA todos los datos de ${new URL(url).host} y mete datos ficticios.`);
  console.error("Si es tu proyecto de pruebas (padel-dev), ejecuta:  npm run seed -- --force");
  process.exit(1);
}

const db = createClient(url, key, { auth: { persistSession: false } });

function ok<T>(res: { data: T; error: { message: string } | null }, what: string): T {
  if (res.error) {
    console.error(`Error en ${what}: ${res.error.message}`);
    process.exit(1);
  }
  return res.data;
}

const PLAYERS: [string, number][] = [
  ["Javi", 4],
  ["Lucía", 4],
  ["Dani", 3],
  ["Marta", 3],
  ["Pablo", 5],
  ["Sergio", 2],
  ["Elena", 3],
  ["Rubén", 4],
  ["Nacho", 2],
  ["Carmen", 3],
  ["Álex", 5],
  ["Bea", 1],
];

/** Día "YYYY-MM-DD" a N días de hoy (Madrid). */
const dayFromToday = (days: number) => addDays(todayInMadrid(), days);
/** Inicio (ISO UTC) a N días de hoy a una hora de Madrid. */
const startFromToday = (days: number, time: string) => madridToUtc(dayFromToday(days), time).toISOString();

/** Generador pseudoaleatorio con semilla: mismos datos en cada ejecución. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(2027);
const randInt = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
const shuffle = <T,>(xs: T[]) => xs.map((x) => [rand(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

/** Simula un set: gana A con probabilidad pA. */
function simulateSet(pA: number): SetScore {
  const aWins = rand() < pA;
  const r = rand();
  const loser = r < 0.1 ? 6 : r < 0.25 ? 5 : randInt(0, 4); // 7-6, 7-5 o 6-x
  const winner = loser >= 5 ? 7 : 6;
  return aWins ? [winner, loser] : [loser, winner];
}

/** Simula un partido al mejor de 3; a veces se acaba la hora en el tercer set. */
function simulateMatch(pA: number): SetScore[] {
  const sets: SetScore[] = [];
  let a = 0;
  let b = 0;
  while (a < 2 && b < 2) {
    if (sets.length === 2 && rand() < 0.3) {
      // Se acabó la hora a mitad del tercer set
      sets.push([randInt(0, 5), randInt(0, 5)]);
      break;
    }
    const set = simulateSet(pA);
    sets.push(set);
    if (set[0] > set[1]) a++;
    else b++;
  }
  return sets;
}

/** Marca de tiempo de apuntado: i minutos después de "hace 2 días" (para fijar el orden). */
const signupAt = (i: number) => new Date(Date.now() - 2 * 86400_000 + i * 60_000).toISOString();

async function main() {
  console.log(`Sembrando datos en ${new URL(url!).host}…`);

  ok(await db.from("rating_history").delete().gte("played_at", "1900-01-01"), "borrar historial");
  ok(await db.from("matches").delete().gte("created_at", "1900-01-01"), "borrar partidos");
  ok(await db.from("signups").delete().gte("created_at", "1900-01-01"), "borrar apuntados");
  ok(await db.from("events").delete().gte("created_at", "1900-01-01"), "borrar quedadas");
  ok(await db.from("players").delete().gte("created_at", "1900-01-01"), "borrar jugadores");

  const players = ok(
    await db
      .from("players")
      .insert(PLAYERS.map(([name, level]) => ({ name, level, initial_rating: ratingForLevel(level), rating: ratingForLevel(level) })))
      .select("id, name"),
    "crear jugadores",
  ) as { id: string; name: string }[];
  const id = (name: string) => players.find((p) => p.name === name)!.id;

  const rating = new Map(PLAYERS.map(([name, level]) => [id(name), ratingForLevel(level)]));
  const allIds = players.map((p) => p.id);

  // ---------- Quedadas próximas ----------
  const upcoming = ok(
    await db
      .from("events")
      .insert([
        // 0. Confirmada, 8 plazas, faltan 2
        {
          day: dayFromToday(2), time_slot: "tarde", status: "confirmed",
          starts_at: startFromToday(2, "19:30"), venue: "Club Norte, pistas 3 y 4", slots: 8, created_by: id("Javi"),
        },
        // 1. Confirmada, 4 plazas, completa con 1 de reserva → lista para generar partidos
        {
          day: dayFromToday(4), time_slot: "manana", status: "confirmed",
          starts_at: startFromToday(4, "10:00"), venue: "Polideportivo Sur", slots: 4, created_by: id("Lucía"),
        },
        // 2-3. Buscando gente: solo día y franja
        { day: dayFromToday(6), time_slot: "tarde", status: "open", created_by: id("Javi"), notes: "Mejor a partir de las 18:00" },
        { day: dayFromToday(9), time_slot: "noche", status: "open", created_by: id("Dani") },
      ])
      .select("id"),
    "crear quedadas",
  ) as { id: string }[];

  const signupsFor = (eventId: string, names: string[], notes: Record<string, string> = {}) =>
    names.map((n, i) => ({ event_id: eventId, player_id: id(n), created_at: signupAt(i), note: (notes[n] ?? null) as string | null }));

  const signups = [
    ...signupsFor(upcoming[0].id, ["Javi", "Lucía", "Dani", "Marta", "Pablo", "Elena"]),
    ...signupsFor(upcoming[1].id, ["Lucía", "Rubén", "Nacho", "Carmen", "Sergio"]),
    ...signupsFor(upcoming[2].id, ["Javi", "Pablo", "Álex", "Marta", "Rubén"], { Pablo: "desde las 19", Rubén: "si salgo pronto" }),
    ...signupsFor(upcoming[3].id, ["Dani"]),
  ];

  // ---------- Historial: quedadas pasadas con partidos confirmados ----------
  type MatchRow = {
    event_id: string; court: number; a1: string; a2: string; b1: string; b2: string;
    sets?: SetScore[]; result?: string; status: string;
    reported_by?: string; reported_at?: string; confirmed_by?: string; confirmed_at?: string;
  };
  const matchRows: MatchRow[] = [];
  let pastCount = 0;

  async function pastEvent(daysAgo: number, time: string, ids: string[]) {
    const startsAt = startFromToday(-daysAgo, time);
    const hour = Number(time.slice(0, 2));
    const ev = ok(
      await db
        .from("events")
        .insert({
          day: dayFromToday(-daysAgo), time_slot: hour < 14 ? "manana" : hour < 20 ? "tarde" : "noche", status: "confirmed",
          starts_at: startsAt, venue: rand() < 0.6 ? "Club Norte" : "Polideportivo Sur", slots: ids.length, created_by: ids[0],
        })
        .select("id")
        .single(),
      "crear quedada pasada",
    ) as { id: string };
    signups.push(...ids.map((pid, i) => ({ event_id: ev.id, player_id: pid, created_at: new Date(new Date(startsAt).getTime() - 3 * 86400_000 + i * 60_000).toISOString(), note: null })));
    const pairing = pickPairing(ids.map((pid) => ({ id: pid, rating: rating.get(pid)! })));
    pastCount++;
    return { eventId: ev.id, startsAt, matches: pairing.matches };
  }

  // 14 quedadas en las últimas ~10 semanas
  for (let k = 14; k >= 1; k--) {
    const daysAgo = k * 5 + randInt(0, 2);
    const ids = shuffle(allIds).slice(0, rand() < 0.5 ? 8 : 4);
    const { eventId, startsAt, matches } = await pastEvent(daysAgo, rand() < 0.3 ? "10:00" : "19:30", ids);
    matches.forEach((m, i) => {
      // El nivel "real" (puntos iniciales) decide quién tiene más opciones de ganar cada set
      const ra = (rating.get(m.a[0])! + rating.get(m.a[1])!) / 2;
      const rb = (rating.get(m.b[0])! + rating.get(m.b[1])!) / 2;
      const pA = 1 / (1 + 10 ** ((rb - ra) / 400));
      const sets = simulateMatch(pA);
      const done = new Date(new Date(startsAt).getTime() + 2 * 3600_000).toISOString();
      matchRows.push({
        event_id: eventId, court: i + 1, a1: m.a[0], a2: m.a[1], b1: m.b[0], b2: m.b[1],
        sets, result: summarize(sets).result, status: "confirmed",
        reported_by: m.a[0], reported_at: done, confirmed_by: m.b[0], confirmed_at: done,
      });
    });
  }

  // Ayer: Javi en el equipo B; lo apuntó el equipo A → Javi tiene que CONFIRMARLO
  {
    const ids = [id("Pablo"), id("Bea"), id("Javi"), id("Nacho")];
    const { eventId, startsAt } = await pastEvent(1, "19:30", ids);
    const sets: SetScore[] = [[6, 4], [3, 6], [4, 2]];
    matchRows.push({
      event_id: eventId, court: 1, a1: id("Pablo"), a2: id("Bea"), b1: id("Javi"), b2: id("Nacho"),
      sets, result: summarize(sets).result, status: "pending",
      reported_by: id("Pablo"), reported_at: new Date(new Date(startsAt).getTime() + 2 * 3600_000).toISOString(),
    });
  }

  // Hoy: partido ya empezado sin resultado → "Apunta el resultado" para Javi
  {
    const start = new Date(Date.now() - 100 * 60_000);
    const { date, time } = utcToMadridInputs(start.toISOString());
    const hour = Number(time.slice(0, 2));
    const ids = [id("Javi"), id("Elena"), id("Álex"), id("Carmen")];
    const ev = ok(
      await db
        .from("events")
        .insert({
          day: date, time_slot: hour < 14 ? "manana" : hour < 20 ? "tarde" : "noche", status: "confirmed",
          starts_at: start.toISOString(), venue: "Club Norte", slots: 4, created_by: id("Javi"),
        })
        .select("id")
        .single(),
      "crear quedada de hoy",
    ) as { id: string };
    signups.push(...ids.map((pid, i) => ({ event_id: ev.id, player_id: pid, created_at: signupAt(i), note: null })));
    const m = pickPairing(ids.map((pid) => ({ id: pid, rating: rating.get(pid)! }))).matches[0];
    matchRows.push({ event_id: ev.id, court: 1, a1: m.a[0], a2: m.a[1], b1: m.b[0], b2: m.b[1], status: "scheduled" });
  }

  ok(await db.from("signups").insert(signups), "crear apuntados");
  ok(await db.from("matches").insert(matchRows), "crear partidos");

  // Ranking Elo a partir de los partidos confirmados
  const elo = await recomputeRatings(db);
  console.log(`  Elo recalculado con ${elo.matches} partidos confirmados.`);

  const events = { length: upcoming.length + pastCount + 1 };
  console.log(`✔ ${players.length} jugadores, ${events.length} quedadas, ${signups.length} apuntados, ${matchRows.length} partidos.`);
}

main();
