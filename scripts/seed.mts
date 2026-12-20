// Datos de ejemplo para probar en local:  npm run seed -- --force
// ⚠️ BORRA todo lo que haya en la base de datos de .env.local. Úsalo solo en padel-dev.
// Se ejecuta con Node directamente (Node ≥ 22.18 entiende TypeScript; .mts = módulo ES).

import { createClient } from "@supabase/supabase-js";
import { ratingForLevel } from "../src/lib/levels.ts";
import { madridToUtc, todayInMadrid } from "../src/lib/dates.ts";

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

/** Fecha en Madrid a N días de hoy, a una hora dada → ISO UTC. */
function daysFromToday(days: number, time: string): string {
  const [y, m, d] = todayInMadrid().split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
  return madridToUtc(date, time).toISOString();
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

  const events = ok(
    await db
      .from("events")
      .insert([
        // 8 plazas, faltan 2
        { starts_at: daysFromToday(2, "19:30"), venue: "Club Norte, pistas 3 y 4", slots: 8, created_by: id("Javi") },
        // 4 plazas, completa con 1 en espera
        { starts_at: daysFromToday(4, "10:00"), venue: "Polideportivo Sur", slots: 4, created_by: id("Lucía") },
        // 4 plazas, recién creada
        { starts_at: daysFromToday(7, "20:00"), venue: "Club Norte", slots: 4, created_by: id("Dani"), notes: "Traigo bolas nuevas" },
      ])
      .select("id, slots"),
    "crear quedadas",
  ) as { id: string; slots: number }[];

  const signups = [
    ...["Javi", "Lucía", "Dani", "Marta", "Pablo", "Elena"].map((n, i) => ({ event_id: events[0].id, player_id: id(n), created_at: signupAt(i) })),
    ...["Lucía", "Rubén", "Nacho", "Carmen", "Sergio"].map((n, i) => ({ event_id: events[1].id, player_id: id(n), created_at: signupAt(i) })),
    ...["Dani"].map((n, i) => ({ event_id: events[2].id, player_id: id(n), created_at: signupAt(i) })),
  ];
  ok(await db.from("signups").insert(signups), "crear apuntados");

  // TODO fase 3: partidos pasados con resultados (para ranking y estadísticas).

  console.log(`✔ ${players.length} jugadores, ${events.length} quedadas, ${signups.length} apuntados.`);
}

main();
