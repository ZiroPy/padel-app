// Elo individual adaptado a dobles.
//
//   Rating de una pareja = media de sus dos jugadores.
//   Esperado  E = 1 / (1 + 10^((R_rival − R_propia) / 400))
//   Resultado S = 1 (gana) · 0,5 (empate) · 0 (pierde)
//   Delta de CADA jugador = K · M · (S − E), con K = 32. Los dos compañeros reciben lo mismo.
//   Margen M = 1 + min(|diferencia de juegos|, 8) / 40  → entre 1 y 1,2 (influye poco). Empate: M = 1.
//
// El ranking se recalcula SIEMPRE desde cero en orden cronológico (ver computeRatings),
// así una corrección del admin no deja nada descuadrado.

import { summarize, type MatchResult, type SetScore } from "./score.ts";

export const K = 32;
export const MARGIN_CAP = 8;
export const MARGIN_DIVISOR = 40;

export function expectedScore(own: number, rival: number): number {
  return 1 / (1 + 10 ** ((rival - own) / 400));
}

export function marginMultiplier(gameDiff: number, result: MatchResult): number {
  if (result === "draw") return 1;
  return 1 + Math.min(Math.abs(gameDiff), MARGIN_CAP) / MARGIN_DIVISOR;
}

export type RatedMatch = {
  id: string;
  a1: string;
  a2: string;
  b1: string;
  b2: string;
  result: MatchResult;
  sets: SetScore[] | null;
  played_at: string; // ISO: para ordenar y para el historial
};

/** Puntos que gana (o pierde, si es negativo) cada jugador del equipo A. El equipo B recibe lo contrario. */
export function deltaForTeamA(ratings: Map<string, number>, m: RatedMatch, initialOf: (id: string) => number): number {
  const r = (id: string) => ratings.get(id) ?? initialOf(id);
  const teamA = (r(m.a1) + r(m.a2)) / 2;
  const teamB = (r(m.b1) + r(m.b2)) / 2;
  const expected = expectedScore(teamA, teamB);
  const score = m.result === "A" ? 1 : m.result === "B" ? 0 : 0.5;
  const games = m.sets ? summarize(m.sets) : null;
  const margin = marginMultiplier(games ? games.gamesA - games.gamesB : 0, m.result);
  return K * margin * (score - expected);
}

export type HistoryRow = {
  match_id: string;
  player_id: string;
  rating_before: number;
  rating_after: number;
  delta: number;
  played_at: string;
};

const round2 = (x: number) => Math.round(x * 100) / 100;

/**
 * Recalcula el Elo de todos desde sus puntos iniciales, aplicando los partidos en orden.
 * `matches` puede venir desordenado: se ordena por fecha (y por id, para que sea estable).
 */
export function computeRatings(
  initial: Map<string, number>,
  matches: RatedMatch[],
): { ratings: Map<string, number>; history: HistoryRow[] } {
  const initialOf = (id: string) => initial.get(id) ?? 1000;
  const ratings = new Map(initial);
  const history: HistoryRow[] = [];
  const ordered = [...matches].sort((x, y) => x.played_at.localeCompare(y.played_at) || x.id.localeCompare(y.id));

  for (const m of ordered) {
    const dA = deltaForTeamA(ratings, m, initialOf);
    for (const [id, d] of [
      [m.a1, dA],
      [m.a2, dA],
      [m.b1, -dA],
      [m.b2, -dA],
    ] as const) {
      const before = ratings.get(id) ?? initialOf(id);
      const after = before + d;
      ratings.set(id, after);
      history.push({
        match_id: m.id,
        player_id: id,
        rating_before: round2(before),
        rating_after: round2(after),
        delta: round2(d),
        played_at: m.played_at,
      });
    }
  }

  return { ratings: new Map([...ratings].map(([id, r]) => [id, round2(r)])), history };
}
