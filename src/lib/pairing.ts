// Emparejamiento: reparte 4 u 8 jugadores en 1 o 2 partidos de 2 contra 2 lo más igualados posible.
//
// Fuerza bruta (3 combinaciones con 4 jugadores, 315 con 8). Coste de cada combinación:
//   Σ |media pareja A − media pareja B|            (desequilibrio en puntos Elo)
//   + 60 por cada pareja que ya jugó junta en la última quedada de esos jugadores
//   + 20 por cada enfrentamiento (pareja contra pareja) repetido de esa última quedada
// "Generar" elige la de menor coste; "Regenerar" elige al azar entre las 5 mejores, sin repetir la actual.

export const REPEATED_PAIR_PENALTY = 60;
export const REPEATED_MATCHUP_PENALTY = 20;
export const SHUFFLE_POOL = 5;

export type Rated = { id: string; rating: number };
export type Pair = [string, string];
export type PlannedMatch = { a: Pair; b: Pair };
export type PairingOption = { matches: PlannedMatch[]; cost: number; key: string };
/** Partido ya jugado: solo interesa quién estaba con quién. */
export type PastMatch = { a1: string; a2: string; b1: string; b2: string };

const pairKey = (x: string, y: string) => (x < y ? `${x}+${y}` : `${y}+${x}`);
const matchupKey = (p: Pair, q: Pair) => {
  const [k1, k2] = [pairKey(...p), pairKey(...q)].sort();
  return `${k1}|${k2}`;
};

/** Clave canónica de una combinación, para detectar repetidas sin importar el orden. */
export function optionKey(matches: PlannedMatch[]): string {
  return matches
    .map((m) => matchupKey(m.a, m.b))
    .sort()
    .join(" / ");
}

/** Las 3 formas de dividir 4 jugadores en 2 parejas. */
function splitsOfFour([p, q, r, s]: string[]): PlannedMatch[] {
  return [
    { a: [p, q], b: [r, s] },
    { a: [p, r], b: [q, s] },
    { a: [p, s], b: [q, r] },
  ];
}

/** Todas las combinaciones posibles (sin duplicados). */
export function allOptions(ids: string[]): PlannedMatch[][] {
  if (ids.length === 4) return splitsOfFour(ids).map((m) => [m]);
  if (ids.length !== 8) throw new Error("Hacen falta 4 u 8 jugadores");

  // El primer jugador va siempre en la pista 1: elegimos sus 3 acompañantes (35 grupos) × 3 × 3.
  const [first, ...rest] = ids;
  const options: PlannedMatch[][] = [];
  for (let i = 0; i < rest.length; i++)
    for (let j = i + 1; j < rest.length; j++)
      for (let k = j + 1; k < rest.length; k++) {
        const group1 = [first, rest[i], rest[j], rest[k]];
        const group2 = rest.filter((_, idx) => idx !== i && idx !== j && idx !== k);
        for (const m1 of splitsOfFour(group1)) for (const m2 of splitsOfFour(group2)) options.push([m1, m2]);
      }
  return options;
}

export function teamAverage(pair: Pair, ratings: Map<string, number>): number {
  return ((ratings.get(pair[0]) ?? 0) + (ratings.get(pair[1]) ?? 0)) / 2;
}

/** Diferencia de media entre parejas (en puntos Elo). */
export function matchImbalance(match: PlannedMatch, ratings: Map<string, number>): number {
  return Math.abs(teamAverage(match.a, ratings) - teamAverage(match.b, ratings));
}

export function optionCost(matches: PlannedMatch[], ratings: Map<string, number>, previous: PastMatch[]): number {
  const prevPairs = new Set<string>();
  const prevMatchups = new Set<string>();
  for (const m of previous) {
    prevPairs.add(pairKey(m.a1, m.a2));
    prevPairs.add(pairKey(m.b1, m.b2));
    prevMatchups.add(matchupKey([m.a1, m.a2], [m.b1, m.b2]));
  }

  let cost = 0;
  for (const m of matches) {
    cost += matchImbalance(m, ratings);
    if (prevPairs.has(pairKey(...m.a))) cost += REPEATED_PAIR_PENALTY;
    if (prevPairs.has(pairKey(...m.b))) cost += REPEATED_PAIR_PENALTY;
    if (prevMatchups.has(matchupKey(m.a, m.b))) cost += REPEATED_MATCHUP_PENALTY;
  }
  return cost;
}

/** Todas las combinaciones ordenadas de mejor a peor. */
export function rankOptions(players: Rated[], previous: PastMatch[] = []): PairingOption[] {
  const ratings = new Map(players.map((p) => [p.id, p.rating]));
  return allOptions(players.map((p) => p.id))
    .map((matches) => ({ matches, cost: optionCost(matches, ratings, previous), key: optionKey(matches) }))
    .sort((x, y) => x.cost - y.cost || x.key.localeCompare(y.key));
}

/** Mejor combinación (o, si `shuffle`, una al azar entre las 5 mejores distinta de `currentKey`). */
export function pickPairing(
  players: Rated[],
  previous: PastMatch[] = [],
  opts: { shuffle?: boolean; currentKey?: string; random?: () => number } = {},
): PairingOption {
  const ranked = rankOptions(players, previous);
  if (!opts.shuffle) return ranked[0];
  const pool = ranked.filter((o) => o.key !== opts.currentKey).slice(0, SHUFFLE_POOL);
  const random = opts.random ?? Math.random;
  return pool[Math.floor(random() * pool.length)] ?? ranked[0];
}

/**
 * De todos los partidos anteriores (con su día), se queda con los de la última quedada
 * de cada jugador: son los que no queremos repetir.
 */
export function lastMatchesByPlayer<T extends PastMatch & { day: string }>(matches: T[], playerIds: string[]): T[] {
  const result = new Set<T>();
  for (const id of playerIds) {
    const mine = matches.filter((m) => [m.a1, m.a2, m.b1, m.b2].includes(id));
    if (mine.length === 0) continue;
    const lastDay = mine.reduce((d, m) => (m.day > d ? m.day : d), "");
    for (const m of mine) if (m.day === lastDay) result.add(m);
  }
  return [...result];
}

/** Intercambia dos jugadores de sitio (dentro de un partido o entre pistas). */
export function swapPlayers(matches: PlannedMatch[], x: string, y: string): PlannedMatch[] {
  const sw = (id: string) => (id === x ? y : id === y ? x : id);
  return matches.map((m) => ({ a: [sw(m.a[0]), sw(m.a[1])], b: [sw(m.b[0]), sw(m.b[1])] }));
}
