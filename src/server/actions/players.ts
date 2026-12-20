"use server";
import { revalidatePath } from "next/cache";
import { isAdmin } from "../auth";
import { db, UNIQUE_VIOLATION } from "../db";
import { getPlayer } from "../queries";
import { afterResultsChanged } from "../results";
import { ratingForLevel } from "@/lib/levels";
import type { ActionResult } from "@/lib/types";

function parseName(formData: FormData): string | { error: string } {
  const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ");
  if (!name) return { error: "Pon un nombre o mote" };
  if (name.length > 30) return { error: "Máximo 30 caracteres" };
  return name;
}

function parseLevel(formData: FormData): number | null {
  const level = Number(formData.get("level"));
  return Number.isInteger(level) && level >= 1 && level <= 5 ? level : null;
}

async function guard(): Promise<ActionResult | null> {
  return (await isAdmin()) ? null : { ok: false, error: "Solo el admin puede gestionar jugadores" };
}

export async function createPlayer(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;

  const name = parseName(formData);
  if (typeof name !== "string") return { ok: false, ...name };
  const level = parseLevel(formData);
  if (!level) return { ok: false, error: "Elige un nivel del 1 al 5" };

  const rating = ratingForLevel(level);
  const { error } = await db().from("players").insert({ name, level, initial_rating: rating, rating });
  if (error) {
    return { ok: false, error: error.code === UNIQUE_VIOLATION ? "Ya hay un jugador con ese nombre" : error.message };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updatePlayer(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;

  const id = String(formData.get("id") ?? "");
  const name = parseName(formData);
  if (typeof name !== "string") return { ok: false, ...name };
  const level = parseLevel(formData);
  if (!level) return { ok: false, error: "Elige un nivel del 1 al 5" };
  const active = formData.get("active") === "on";

  const before = await getPlayer(id);
  if (!before) return { ok: false, error: "El jugador no existe" };
  const { error } = await db()
    .from("players")
    .update({ name, level, initial_rating: ratingForLevel(level), active })
    .eq("id", id);
  if (error) {
    return { ok: false, error: error.code === UNIQUE_VIOLATION ? "Ya hay un jugador con ese nombre" : error.message };
  }
  // El nivel fija los puntos de partida: si cambia, se recalcula todo el ranking.
  if (before.level !== level) await afterResultsChanged();
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Botón de emergencia del admin: recalcula todo el ranking desde cero. */
export async function recalculateRanking(): Promise<void> {
  if (!(await isAdmin())) return;
  await afterResultsChanged();
  revalidatePath("/", "layout");
}
