// Datos de ejemplo para probar en local:  npm run seed -- --force
// ⚠️ BORRA todo lo que haya en la base de datos de .env.local. Úsalo solo en padel-dev.
// Se ejecuta con Node directamente (Node ≥ 22.18 entiende TypeScript; .mts = módulo ES).

import { createClient } from "@supabase/supabase-js";
import { ratingForLevel } from "../src/lib/levels.ts";
import { addDays, madridToUtc, todayInMadrid } from "../src/lib/dates.ts";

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

  const events = ok(
    await db
      .from("events")
      .insert([
        // Confirmada, 8 plazas, faltan 2
        {
          day: dayFromToday(2), time_slot: "tarde", status: "confirmed",
          starts_at: startFromToday(2, "19:30"), venue: "Club Norte, pistas 3 y 4", slots: 8, created_by: id("Javi"),
        },
        // Confirmada, 4 plazas, completa con 1 de reserva
        {
          day: dayFromToday(4), time_slot: "manana", status: "confirmed",
          starts_at: startFromToday(4, "10:00"), venue: "Polideportivo Sur", slots: 4, created_by: id("Lucía"),
        },
        // Buscando gente: solo día y franja
        { day: dayFromToday(6), time_slot: "tarde", status: "open", created_by: id("Javi"), notes: "Mejor a partir de las 18:00" },
        { day: dayFromToday(9), time_slot: "noche", status: "open", created_by: id("Dani") },
      ])
      .select("id"),
    "crear quedadas",
  ) as { id: string }[];

  const signupsFor = (eventIndex: number, names: string[], notes: Record<string, string> = {}) =>
    names.map((n, i) => ({ event_id: events[eventIndex].id, player_id: id(n), created_at: signupAt(i), note: notes[n] ?? null }));

  const signups = [
    ...signupsFor(0, ["Javi", "Lucía", "Dani", "Marta", "Pablo", "Elena"]),
    ...signupsFor(1, ["Lucía", "Rubén", "Nacho", "Carmen", "Sergio"]),
    ...signupsFor(2, ["Javi", "Pablo", "Álex", "Marta", "Rubén"], { Pablo: "desde las 19", Rubén: "si salgo pronto" }),
    ...signupsFor(3, ["Dani"]),
  ];
  ok(await db.from("signups").insert(signups), "crear apuntados");

  // TODO fase 3: partidos pasados con resultados (para ranking y estadísticas).

  console.log(`✔ ${players.length} jugadores, ${events.length} quedadas, ${signups.length} apuntados.`);
}

main();
