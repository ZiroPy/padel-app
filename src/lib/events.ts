// Reglas sobre quedadas, sin base de datos.
// Fases: "open" (buscando gente: día + franja) → "confirmed" (hora, club, plazas) · o "cancelled".
import { formatDay, formatDayLong, formatEndTime, formatTime, madridToUtc } from "./dates.ts";
import type { PadelEvent, TimeSlot } from "./types.ts";

export const TIME_SLOTS: { value: TimeSlot; label: string; phrase: string; defaultTime: string }[] = [
  { value: "manana", label: "Mañana", phrase: "por la mañana", defaultTime: "10:00" },
  { value: "tarde", label: "Tarde", phrase: "por la tarde", defaultTime: "18:30" },
  { value: "noche", label: "Noche", phrase: "por la noche", defaultTime: "20:30" },
];

export function isTimeSlot(value: unknown): value is TimeSlot {
  return TIME_SLOTS.some((s) => s.value === value);
}

export function timeSlotInfo(slot: TimeSlot) {
  return TIME_SLOTS.find((s) => s.value === slot)!;
}

type Timing = Pick<PadelEvent, "day" | "starts_at" | "duration_min">;

/** Fin de la quedada: hora de inicio + duración si está confirmada; si no, el final de ese día. */
export function eventEndMs(event: Timing): number {
  if (event.starts_at) return new Date(event.starts_at).getTime() + event.duration_min * 60_000;
  return madridToUtc(event.day, "23:59").getTime();
}

/** Motivo por el que ya no se puede apuntar/borrar, o null si se puede. */
export function signupClosedReason(event: Timing & Pick<PadelEvent, "status">, now: number): string | null {
  if (event.status === "cancelled") return "La quedada está cancelada";
  if (eventEndMs(event) < now) return "La quedada ya ha terminado";
  return null;
}

/** Se muestra en "Próximas" hasta 12 h después de terminar (para ver/apuntar resultados el mismo día). */
export function isUpcoming(event: Timing, now: number): boolean {
  return eventEndMs(event) + 12 * 3600_000 >= now;
}

/** Plazas que sugerimos al confirmar según la gente disponible. */
export function suggestedSlots(available: number): 4 | 8 {
  return available >= 8 ? 8 : 4;
}

const SLOT_ORDER: Record<TimeSlot, number> = { manana: 0, tarde: 1, noche: 2 };

/** Orden cronológico: por día; dentro del día, por hora si la hay o si no por franja. */
export function compareEvents(a: Pick<PadelEvent, "day" | "time_slot" | "starts_at">, b: typeof a): number {
  if (a.day !== b.day) return a.day.localeCompare(b.day);
  if (a.starts_at && b.starts_at) return a.starts_at.localeCompare(b.starts_at);
  return SLOT_ORDER[a.time_slot] - SLOT_ORDER[b.time_slot];
}

/** Cuándo, para mostrar: "sáb 09/01 · por la tarde" o, si está confirmada, "sáb 09/01 · 18:30–20:00". */
export function formatEventWhen(
  event: Pick<PadelEvent, "day" | "time_slot" | "starts_at" | "duration_min">,
  style: "short" | "long" = "short",
): string {
  const day = style === "long" ? formatDayLong(event.day) : formatDay(event.day);
  if (!event.starts_at) return `${day} · ${timeSlotInfo(event.time_slot).phrase}`;
  return `${day} · ${formatTime(event.starts_at)}–${formatEndTime(event.starts_at, event.duration_min)}`;
}
