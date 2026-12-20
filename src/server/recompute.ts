// Recalcula el Elo de todos DESDE CERO a partir de los partidos confirmados y lo guarda.
// Sin "server-only" e imports relativos con .ts para poder usarlo también desde scripts/seed.mts.
// Volumen esperado: ~100 partidos/año → cabe de sobra en una sola consulta (límite de Supabase: 1000 filas).

import type { SupabaseClient } from "@supabase/supabase-js";
import { computeRatings, type RatedMatch } from "../lib/elo.ts";
import type { MatchResult, SetScore } from "../lib/score.ts";

type Row = {
  id: string;
  a1: string;
  a2: string;
  b1: string;
  b2: string;
  result: MatchResult;
  sets: SetScore[] | null;
  event: { day: string; starts_at: string | null; status: string } | null;
};

/** Momento en que se jugó: hora de inicio de la quedada (o mediodía de su día). */
const playedAt = (r: Row) => r.event?.starts_at ?? `${r.event?.day ?? "1970-01-01"}T12:00:00.000Z`;

export async function recomputeRatings(db: SupabaseClient): Promise<{ matches: number; players: number }> {
  const players = await db.from("players").select("id, initial_rating");
  if (players.error) throw new Error(players.error.message);

  const rows = await db
    .from("matches")
    .select("id, a1, a2, b1, b2, result, sets, event:events(day, starts_at, status)")
    .eq("status", "confirmed")
    .not("result", "is", null);
  if (rows.error) throw new Error(rows.error.message);

  const matches: RatedMatch[] = (rows.data as unknown as Row[])
    .filter((r) => r.event?.status !== "cancelled")
    .map((r) => ({ id: r.id, a1: r.a1, a2: r.a2, b1: r.b1, b2: r.b2, result: r.result, sets: r.sets, played_at: playedAt(r) }));

  const initial = new Map((players.data as { id: string; initial_rating: number }[]).map((p) => [p.id, p.initial_rating]));
  const { ratings, history } = computeRatings(initial, matches);

  // Reescribir historial completo
  const del = await db.from("rating_history").delete().gte("played_at", "1900-01-01");
  if (del.error) throw new Error(del.error.message);
  for (let i = 0; i < history.length; i += 500) {
    const ins = await db.from("rating_history").upsert(history.slice(i, i + 500));
    if (ins.error) throw new Error(ins.error.message);
  }

  // Puntos actuales de cada jugador
  const updates = await Promise.all(
    [...ratings].map(([id, rating]) => db.from("players").update({ rating }).eq("id", id)),
  );
  const failed = updates.find((u) => u.error);
  if (failed?.error) throw new Error(failed.error.message);

  return { matches: matches.length, players: ratings.size };
}
