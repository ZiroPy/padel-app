// Marcador de un partido al mejor de 3 sets y regla para partidos sin terminar.
//
// Regla (decidida con el usuario):
//   1. Gana quien tenga más sets TERMINADOS.
//   2. Si empatan a sets, gana quien vaya por delante en el set en curso (sin terminar).
//   3. Si ese set está igualado, o no hay set en curso → empate.
//
// Un set está terminado con 6 y 2 de diferencia (6-0 … 6-4), 7-5 o 7-6 (tie-break).

export type SetScore = [number, number]; // [juegos equipo A, juegos equipo B]
export type MatchResult = "A" | "B" | "draw";

export type ScoreSummary = {
  result: MatchResult;
  setsA: number; // sets terminados ganados por A
  setsB: number;
  gamesA: number; // juegos totales (para el margen del Elo)
  gamesB: number;
  complete: boolean; // false si se acabó la hora antes de terminar
};

export function isSetFinished([a, b]: SetScore): boolean {
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  return (hi === 6 && lo <= 4) || (hi === 7 && (lo === 5 || lo === 6));
}

/** ¿Es un marcador posible para un set (terminado o en curso)? */
function isValidSet([a, b]: SetScore): boolean {
  if (![a, b].every((g) => Number.isInteger(g) && g >= 0 && g <= 7)) return false;
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  if (hi === 7) return lo === 5 || lo === 6; // 7-5 o 7-6
  return true; // 0..6 a cualquier cosa ≤ 6 (6-5 y 6-6 son sets en curso)
}

const winnerOf = ([a, b]: SetScore): "A" | "B" => (a > b ? "A" : "B");

/** Devuelve un mensaje de error en español, o null si el marcador es válido. */
export function validateSets(sets: SetScore[]): string | null {
  if (!Array.isArray(sets) || sets.length === 0) return "Apunta al menos un set";
  if (sets.length > 3) return "Como mucho 3 sets";

  let winsA = 0;
  let winsB = 0;
  for (let i = 0; i < sets.length; i++) {
    const set = sets[i];
    const n = i + 1;
    if (!Array.isArray(set) || set.length !== 2 || !isValidSet(set)) return `El set ${n} no es un marcador válido`;
    if (winsA === 2 || winsB === 2) return "El partido ya estaba ganado: sobra el último set";
    if (set[0] === 0 && set[1] === 0) return `El set ${n} está a 0-0: quítalo`;
    const last = i === sets.length - 1;
    if (!isSetFinished(set)) {
      if (!last) return `El set ${n} no está terminado: solo el último puede quedar a medias`;
    } else if (winnerOf(set) === "A") winsA++;
    else winsB++;
  }
  return null;
}

/** Aplica la regla de partidos sin terminar. Asume un marcador válido (ver validateSets). */
export function summarize(sets: SetScore[]): ScoreSummary {
  let setsA = 0;
  let setsB = 0;
  let gamesA = 0;
  let gamesB = 0;
  let current: SetScore | null = null;

  for (const set of sets) {
    gamesA += set[0];
    gamesB += set[1];
    if (isSetFinished(set)) {
      if (winnerOf(set) === "A") setsA++;
      else setsB++;
    } else {
      current = set;
    }
  }

  let result: MatchResult;
  if (setsA !== setsB) result = setsA > setsB ? "A" : "B";
  else if (current && current[0] !== current[1]) result = current[0] > current[1] ? "A" : "B";
  else result = "draw";

  return { result, setsA, setsB, gamesA, gamesB, complete: setsA === 2 || setsB === 2 };
}

/** "6-4 3-6 4-2" */
export function formatSets(sets: SetScore[]): string {
  return sets.map(([a, b]) => `${a}-${b}`).join(" ");
}

/** Marcador visto desde un equipo: para el B se dan la vuelta los juegos. */
export function setsFromSide(sets: SetScore[], team: "A" | "B"): SetScore[] {
  return team === "A" ? sets : sets.map(([a, b]) => [b, a] as SetScore);
}
