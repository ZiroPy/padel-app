import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getPlayer } from "./queries";
import { COOKIE_ADMIN, COOKIE_GROUP, COOKIE_PLAYER, isValidAdminToken, isValidGroupToken } from "./session";
import type { Player } from "@/lib/types";

export async function hasGroupAccess(): Promise<boolean> {
  const store = await cookies();
  return isValidGroupToken(store.get(COOKIE_GROUP)?.value);
}

/** Jugador elegido en este dispositivo (o null si no hay o ya no está activo). */
export async function getCurrentPlayer(): Promise<Player | null> {
  const store = await cookies();
  if (!(await isValidGroupToken(store.get(COOKIE_GROUP)?.value))) return null;
  const id = store.get(COOKIE_PLAYER)?.value;
  if (!id) return null;
  const player = await getPlayer(id);
  return player?.active ? player : null;
}

/** Para páginas y Server Actions: exige enlace del grupo + jugador elegido. */
export async function requirePlayer(): Promise<Player> {
  const player = await getCurrentPlayer();
  if (!player) redirect("/entrar");
  return player;
}

export async function isAdmin(): Promise<boolean> {
  const store = await cookies();
  if (!(await isValidGroupToken(store.get(COOKIE_GROUP)?.value))) return false;
  return isValidAdminToken(store.get(COOKIE_ADMIN)?.value);
}

export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/yo");
}
