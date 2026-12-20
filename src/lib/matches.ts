// Reglas de los partidos y de la confirmación de resultados, sin base de datos.
//
// Flujo del resultado:
//   scheduled → (un jugador apunta el marcador) → pending → (alguien del equipo RIVAL confirma) → confirmed
//   - Si el rival lo corrige en vez de confirmar, queda pending a la espera del otro equipo.
//   - Si nadie lo discute en 48 h, se confirma solo.
//   - El admin puede apuntar/corregir (queda confirmado directamente) y confirmar cualquiera.
import type { MatchResult, SetScore } from "./score.ts";

export type MatchStatus = "scheduled" | "pending" | "confirmed";

export type Match = {
  id: string;
  event_id: string;
  court: 1 | 2;
  a1: string;
  a2: string;
  b1: string;
  b2: string;
  sets: SetScore[] | null;
  result: MatchResult | null;
  status: MatchStatus;
  reported_by: string | null;
  reported_at: string | null;
  confirmed_by: string | null;
  confirmed_at: string | null;
};

export const AUTO_CONFIRM_HOURS = 48;

type Teams = Pick<Match, "a1" | "a2" | "b1" | "b2">;

export function matchPlayerIds(m: Teams): string[] {
  return [m.a1, m.a2, m.b1, m.b2];
}

export function teamOf(m: Teams, playerId: string | null | undefined): "A" | "B" | null {
  if (!playerId) return null;
  if (m.a1 === playerId || m.a2 === playerId) return "A";
  if (m.b1 === playerId || m.b2 === playerId) return "B";
  return null;
}

/** ¿Puede este jugador apuntar o corregir el marcador? (Confirmado: solo el admin.) */
export function canReport(m: Teams & Pick<Match, "status">, playerId: string | null, admin: boolean): boolean {
  if (admin) return true;
  return teamOf(m, playerId) !== null && m.status !== "confirmed";
}

/** ¿Puede este jugador confirmar el resultado pendiente? Solo alguien del equipo contrario a quien lo apuntó. */
export function canConfirm(m: Teams & Pick<Match, "status" | "reported_by">, playerId: string | null, admin: boolean): boolean {
  if (m.status !== "pending") return false;
  if (admin) return true;
  const mine = teamOf(m, playerId);
  const reporter = teamOf(m, m.reported_by);
  return mine !== null && reporter !== null && mine !== reporter;
}

/** Pendiente desde hace 48 h o más → se da por confirmado. */
export function isAutoConfirmDue(m: Pick<Match, "status" | "reported_at">, now: number): boolean {
  if (m.status !== "pending" || !m.reported_at) return false;
  return now - new Date(m.reported_at).getTime() >= AUTO_CONFIRM_HOURS * 3600_000;
}

/** ¿Los partidos siguen correspondiendo a los que juegan ahora? (Si alguien se borró, hay que regenerar.) */
export function sameRoster(matches: Teams[], playerIds: string[]): boolean {
  const inMatches = matches.flatMap(matchPlayerIds).sort();
  const current = [...playerIds].sort();
  return inMatches.length === current.length && inMatches.every((id, i) => id === current[i]);
}

/** ¿Se pueden regenerar/ajustar? Solo si ningún partido tiene resultado todavía. */
export function canRearrange(matches: Pick<Match, "status">[]): boolean {
  return matches.every((m) => m.status === "scheduled");
}
