import "server-only";
import { check, db } from "./db";
import { recomputeRatings } from "./recompute";
import { AUTO_CONFIRM_HOURS } from "@/lib/matches";

/**
 * Confirma los resultados que llevan 48 h pendientes sin que nadie los discuta.
 * Se ejecuta "en diferido" al cargar páginas (no hace falta un cron). Es idempotente.
 * Devuelve cuántos ha confirmado.
 */
export async function applyAutoConfirm(now: number): Promise<number> {
  const limit = new Date(now - AUTO_CONFIRM_HOURS * 3600_000).toISOString();
  const updated = check(
    await db()
      .from("matches")
      .update({ status: "confirmed", confirmed_at: new Date(now).toISOString(), confirmed_by: null })
      .eq("status", "pending")
      .lte("reported_at", limit)
      .select("id"),
  ) as { id: string }[];
  if (updated.length > 0) await afterResultsChanged();
  return updated.length;
}

/**
 * Se llama siempre que cambia un resultado confirmado (o el nivel inicial de un jugador):
 * recalcula el Elo de todos desde cero.
 */
export async function afterResultsChanged(): Promise<void> {
  await recomputeRatings(db());
}
