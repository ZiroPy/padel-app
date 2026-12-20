// Estadísticas a partir de los partidos CONFIRMADOS. Lógica pura, sin base de datos.
//
//   Mejor compañero: mayor % de victorias juntos (mínimo 3 partidos); desempata quien más victorias tenga.
//   Bestia negra: el rival contra el que más pierdes (mínimo 3 partidos); desempata el % de derrotas.

import type { MatchResult, SetScore } from "./score.ts";

export const MIN_MATCHES_FOR_STATS = 3;

export type StatMatch = {
  id: string;
  a1: string;
  a2: string;
  b1: string;
  b2: string;
  result: MatchResult;
  sets: SetScore[] | null;
  played_at: string;
};

export type Outcome = "W" | "D" | "L"; // victoria · empate · derrota

export type Record3 = { played: number; wins: number; draws: number; losses: number };
const emptyRecord = (): Record3 => ({ played: 0, wins: 0, draws: 0, losses: 0 });

function add(rec: Record3, o: Outcome) {
  rec.played++;
  if (o === "W") rec.wins++;
  else if (o === "D") rec.draws++;
  else rec.losses++;
}

export function winPct(rec: Record3): number {
  return rec.played === 0 ? 0 : Math.round((rec.wins / rec.played) * 100);
}

/** Lado, compañero y rivales de un jugador en un partido (null si no jugó). */
export function sideOf(m: StatMatch, playerId: string) {
  if (m.a1 === playerId || m.a2 === playerId) {
    return { team: "A" as const, partner: m.a1 === playerId ? m.a2 : m.a1, rivals: [m.b1, m.b2] };
  }
  if (m.b1 === playerId || m.b2 === playerId) {
    return { team: "B" as const, partner: m.b1 === playerId ? m.b2 : m.b1, rivals: [m.a1, m.a2] };
  }
  return null;
}

export function outcomeFor(m: StatMatch, playerId: string): Outcome | null {
  const side = sideOf(m, playerId);
  if (!side) return null;
  if (m.result === "draw") return "D";
  return m.result === side.team ? "W" : "L";
}

const chronological = (ms: StatMatch[]) =>
  [...ms].sort((x, y) => x.played_at.localeCompare(y.played_at) || x.id.localeCompare(y.id));

export type Streak = { type: Outcome; count: number } | null;

/** Racha actual: mismo resultado en los últimos partidos seguidos. */
export function currentStreak(matches: StatMatch[], playerId: string): Streak {
  const outcomes = chronological(matches)
    .map((m) => outcomeFor(m, playerId))
    .filter((o): o is Outcome => o !== null);
  if (outcomes.length === 0) return null;
  const last = outcomes[outcomes.length - 1];
  let count = 0;
  for (let i = outcomes.length - 1; i >= 0 && outcomes[i] === last; i--) count++;
  return { type: last, count };
}

export function formatStreak(s: Streak): string {
  if (!s) return "—";
  return `${s.count}${s.type === "W" ? "V" : s.type === "L" ? "D" : "E"}`; // 3V, 2D, 1E
}

/** Variación de puntos: "+12,3", "−8,0", "±0,0". */
export const formatDelta = (d: number): string => `${d > 0 ? "+" : d < 0 ? "−" : "±"}${Math.abs(d).toFixed(1).replace(".", ",")}`;

export function playerRecord(matches: StatMatch[], playerId: string): Record3 {
  const rec = emptyRecord();
  for (const m of matches) {
    const o = outcomeFor(m, playerId);
    if (o) add(rec, o);
  }
  return rec;
}

/** Balance con cada compañero. */
export function partnerRecords(matches: StatMatch[], playerId: string): Map<string, Record3> {
  const map = new Map<string, Record3>();
  for (const m of matches) {
    const side = sideOf(m, playerId);
    if (!side) continue;
    const rec = map.get(side.partner) ?? emptyRecord();
    add(rec, outcomeFor(m, playerId)!);
    map.set(side.partner, rec);
  }
  return map;
}

/** Balance contra cada rival (cada partido cuenta para los dos rivales). */
export function opponentRecords(matches: StatMatch[], playerId: string): Map<string, Record3> {
  const map = new Map<string, Record3>();
  for (const m of matches) {
    const side = sideOf(m, playerId);
    if (!side) continue;
    const o = outcomeFor(m, playerId)!;
    for (const rival of side.rivals) {
      const rec = map.get(rival) ?? emptyRecord();
      add(rec, o);
      map.set(rival, rec);
    }
  }
  return map;
}

export function bestPartner(matches: StatMatch[], playerId: string): { id: string; record: Record3 } | null {
  let best: { id: string; record: Record3 } | null = null;
  for (const [id, record] of partnerRecords(matches, playerId)) {
    if (record.played < MIN_MATCHES_FOR_STATS) continue;
    const better =
      !best ||
      record.wins / record.played > best.record.wins / best.record.played ||
      (record.wins / record.played === best.record.wins / best.record.played && record.wins > best.record.wins);
    if (better) best = { id, record };
  }
  return best;
}

export function nemesis(matches: StatMatch[], playerId: string): { id: string; record: Record3 } | null {
  let worst: { id: string; record: Record3 } | null = null;
  for (const [id, record] of opponentRecords(matches, playerId)) {
    if (record.played < MIN_MATCHES_FOR_STATS || record.losses === 0) continue;
    const worse =
      !worst ||
      record.losses > worst.record.losses ||
      (record.losses === worst.record.losses && record.losses / record.played > worst.record.losses / worst.record.played);
    if (worse) worst = { id, record };
  }
  return worst;
}

export type HeadToHead = {
  asRivals: { played: number; winsP1: number; winsP2: number; draws: number };
  asPartners: Record3; // desde el punto de vista de p1 (= de p2)
  matches: StatMatch[]; // los partidos en que coincidieron, del más reciente al más antiguo
};

export function headToHead(matches: StatMatch[], p1: string, p2: string): HeadToHead {
  const asRivals = { played: 0, winsP1: 0, winsP2: 0, draws: 0 };
  const asPartners = emptyRecord();
  const together: StatMatch[] = [];
  for (const m of matches) {
    const s1 = sideOf(m, p1);
    const s2 = sideOf(m, p2);
    if (!s1 || !s2) continue;
    together.push(m);
    const o = outcomeFor(m, p1)!;
    if (s1.team === s2.team) add(asPartners, o);
    else {
      asRivals.played++;
      if (o === "W") asRivals.winsP1++;
      else if (o === "L") asRivals.winsP2++;
      else asRivals.draws++;
    }
  }
  return { asRivals, asPartners, matches: chronological(together).reverse() };
}

export type RankingRow = {
  id: string;
  position: number | null; // null = aún sin partidos
  rating: number;
  record: Record3;
  winPct: number;
  streak: Streak;
};

/** Tabla del ranking: por puntos; los que aún no han jugado, al final y sin posición. */
export function rankingTable(players: { id: string; rating: number }[], matches: StatMatch[]): RankingRow[] {
  const rows = players.map((p) => {
    const record = playerRecord(matches, p.id);
    return { id: p.id, position: null as number | null, rating: p.rating, record, winPct: winPct(record), streak: currentStreak(matches, p.id) };
  });
  const played = rows.filter((r) => r.record.played > 0).sort((x, y) => y.rating - x.rating);
  const notYet = rows.filter((r) => r.record.played === 0).sort((x, y) => y.rating - x.rating);
  played.forEach((r, i) => {
    // Empates a puntos comparten posición
    r.position = i > 0 && played[i - 1].rating === r.rating ? played[i - 1].position : i + 1;
  });
  return [...played, ...notYet];
}
