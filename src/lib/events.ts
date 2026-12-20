// Reglas sobre quedadas, sin base de datos.
import type { PadelEvent } from "./types.ts";

export function eventEndMs(event: Pick<PadelEvent, "starts_at" | "duration_min">): number {
  return new Date(event.starts_at).getTime() + event.duration_min * 60_000;
}

/** Motivo por el que ya no se puede apuntar/borrar, o null si se puede. */
export function signupClosedReason(
  event: Pick<PadelEvent, "status" | "starts_at" | "duration_min">,
  now: number,
): string | null {
  if (event.status === "cancelled") return "La quedada está cancelada";
  if (eventEndMs(event) < now) return "La quedada ya ha terminado";
  return null;
}

/** Se muestra en "Próximas" hasta 12 h después de terminar (para ver/apuntar resultados el mismo día). */
export function isUpcoming(event: Pick<PadelEvent, "starts_at" | "duration_min">, now: number): boolean {
  return eventEndMs(event) + 12 * 3600_000 >= now;
}
