"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getPlayer } from "../queries";
import {
  COOKIE_ADMIN,
  COOKIE_PLAYER,
  adminToken,
  cookieOptions,
  isValidGroupToken,
  COOKIE_GROUP,
  requireEnv,
  safeEqual,
  safeNextPath,
} from "../session";
import type { ActionResult } from "@/lib/types";

/** "¿Quién eres?": guarda el jugador en este dispositivo. */
export async function selectPlayer(formData: FormData) {
  const store = await cookies();
  if (!(await isValidGroupToken(store.get(COOKIE_GROUP)?.value))) redirect("/entrar");

  const player = await getPlayer(String(formData.get("playerId") ?? ""));
  if (!player?.active) redirect("/entrar");

  store.set(COOKIE_PLAYER, player.id, cookieOptions);
  redirect(safeNextPath(String(formData.get("next") ?? "/")));
}

/** Cambiar de jugador en este dispositivo. */
export async function forgetPlayer() {
  const store = await cookies();
  store.delete(COOKIE_PLAYER);
  redirect("/entrar");
}

export async function adminLogin(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const store = await cookies();
  if (!(await isValidGroupToken(store.get(COOKIE_GROUP)?.value))) redirect("/entrar");

  const pin = String(formData.get("pin") ?? "");
  if (!safeEqual(pin, requireEnv("ADMIN_PIN"))) {
    await new Promise((r) => setTimeout(r, 1000)); // frena a quien pruebe PINs a lo bruto
    return { ok: false, error: "PIN incorrecto" };
  }
  store.set(COOKIE_ADMIN, await adminToken(), cookieOptions);
  redirect("/admin");
}

export async function adminLogout() {
  const store = await cookies();
  store.delete(COOKIE_ADMIN);
  redirect("/yo");
}
