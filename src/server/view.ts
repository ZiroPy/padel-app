import "server-only";
import { headers } from "next/headers";
import { connection } from "next/server";
import { requireEnv } from "./session";
import type { MatchView, PlayerView } from "@/components/MatchesSection";
import type { Match } from "@/lib/matches";
import { matchImbalance } from "@/lib/pairing";
import type { Player, Signup, SignupWithName } from "@/lib/types";

/** Añade el nombre a cada apuntado. */
export function withNames(signups: Signup[], players: Player[]): SignupWithName[] {
  const names = new Map(players.map((p) => [p.id, p.name]));
  return signups.map((s) => ({ ...s, name: names.get(s.player_id) ?? "¿?" }));
}

/** URL base de la app tal y como la ve quien la usa (localhost, IP de la wifi o Vercel). */
export async function appOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto")?.split(",")[0] ?? "http"; // Vercel siempre manda https
  return `${proto}://${host}`;
}

/** Enlace para el grupo: entra con el código y va directo a la quedada. */
export async function groupLinkTo(path: string): Promise<string> {
  const params = new URLSearchParams({ c: requireEnv("GROUP_CODE"), next: path });
  return `${await appOrigin()}/entrar?${params}`;
}

/** Hora de la petición. Marca la página como dinámica (datos siempre frescos). */
export async function requestNow(): Promise<number> {
  await connection();
  return Date.now();
}

/** Partido listo para pintar: nombres, puntos y diferencia de nivel. */
export function toMatchView(m: Match, players: Player[]): MatchView {
  const byId = new Map(players.map((p) => [p.id, p]));
  const pv = (id: string): PlayerView => {
    const p = byId.get(id);
    return { id, name: p?.name ?? "¿?", rating: p?.rating ?? 1000 };
  };
  const ratings = new Map([m.a1, m.a2, m.b1, m.b2].map((id) => [id, pv(id).rating]));
  return {
    id: m.id,
    court: m.court,
    a: [pv(m.a1), pv(m.a2)],
    b: [pv(m.b1), pv(m.b2)],
    status: m.status,
    result: m.result,
    sets: m.sets,
    imbalance: matchImbalance({ a: [m.a1, m.a2], b: [m.b1, m.b2] }, ratings),
  };
}

/** "Javi y Lucía" */
export function teamLabel(pair: [{ name: string }, { name: string }]): string {
  return `${pair[0].name} y ${pair[1].name}`;
}
