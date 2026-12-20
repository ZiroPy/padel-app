"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentPlayer, isAdmin, requirePlayer } from "../auth";
import { check, db, UNIQUE_VIOLATION } from "../db";
import { getEvent, getEventMatches, getPlayer } from "../queries";
import { afterResultsChanged } from "../results";
import { madridToUtc, todayInMadrid } from "@/lib/dates";
import { isTimeSlot, signupClosedReason } from "@/lib/events";
import type { ActionResult, PadelEvent } from "@/lib/types";

// ---------- Lectura y validación de formularios ----------

/** Día + franja + notas (lo único que se sabe al crear). */
function parsePlan(formData: FormData): Pick<PadelEvent, "day" | "time_slot" | "notes"> | string {
  const day = String(formData.get("day") ?? "");
  const timeSlot = formData.get("time_slot");
  const notes = String(formData.get("notes") ?? "").trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return "Elige un día";
  if (day < todayInMadrid()) return "Ese día ya ha pasado";
  if (!isTimeSlot(timeSlot)) return "Elige mañana, tarde o noche";
  if (notes.length > 300) return "Las notas son demasiado largas (máx. 300)";
  return { day, time_slot: timeSlot, notes: notes || null };
}

/** Hora, club, plazas y duración (lo que se fija al confirmar). */
function parseDetails(
  formData: FormData,
  day: string,
): Pick<PadelEvent, "starts_at" | "venue" | "slots" | "duration_min"> | string {
  const time = String(formData.get("time") ?? "");
  const venue = String(formData.get("venue") ?? "").trim();
  const slots = Number(formData.get("slots"));
  const duration = Number(formData.get("duration") ?? 90);

  let startsAt: Date;
  try {
    startsAt = madridToUtc(day, time);
  } catch {
    return "Pon una hora válida";
  }
  if (!venue) return "Indica el club o la pista";
  if (venue.length > 80) return "El nombre del club es demasiado largo";
  if (slots !== 4 && slots !== 8) return "Las plazas deben ser 4 u 8";
  if (![60, 90, 120].includes(duration)) return "Duración no válida";
  return { starts_at: startsAt.toISOString(), venue, slots, duration_min: duration };
}

function refreshAll() {
  revalidatePath("/", "layout");
}

/** Quien creó la quedada o el admin (este, aunque no haya elegido jugador en el dispositivo). */
async function canManage(event: PadelEvent): Promise<boolean> {
  if (await isAdmin()) return true;
  const me = await getCurrentPlayer();
  if (!me) redirect("/entrar");
  return event.created_by === me.id;
}

// ---------- Crear / confirmar / editar / cancelar ----------

/** Crear: solo día y franja. Queda "buscando gente". */
export async function createEvent(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const me = await requirePlayer();
  const plan = parsePlan(formData);
  if (typeof plan === "string") return { ok: false, error: plan };

  const created = check(
    await db()
      .from("events")
      .insert({ ...plan, status: "open", created_by: me.id })
      .select("id")
      .single(),
  ) as { id: string };

  if (formData.get("joinMe") === "on") {
    check(await db().from("signups").insert({ event_id: created.id, player_id: me.id }));
  }
  refreshAll();
  redirect(`/quedadas/${created.id}`);
}

/** Confirmar: fija hora, club y plazas. Los N primeros juegan; el resto, reserva. */
export async function confirmEvent(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const event = await getEvent(String(formData.get("id") ?? ""));
  if (!event) return { ok: false, error: "La quedada no existe" };
  if (!(await canManage(event))) return { ok: false, error: "Solo quien la creó o el admin pueden confirmarla" };
  if (event.status === "cancelled") return { ok: false, error: "La quedada está cancelada" };

  const details = parseDetails(formData, event.day);
  if (typeof details === "string") return { ok: false, error: details };

  check(await db().from("events").update({ ...details, status: "confirmed" }).eq("id", event.id));
  refreshAll();
  redirect(`/quedadas/${event.id}`);
}

/** Editar: día/franja/notas siempre; si ya está confirmada, también hora, club y plazas. */
export async function updateEvent(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const event = await getEvent(String(formData.get("id") ?? ""));
  if (!event) return { ok: false, error: "La quedada no existe" };
  if (!(await canManage(event))) return { ok: false, error: "Solo quien la creó o el admin pueden editarla" };

  const plan = parsePlan(formData);
  if (typeof plan === "string") return { ok: false, error: plan };

  let update: Partial<PadelEvent> = plan;
  if (event.starts_at) {
    const details = parseDetails(formData, plan.day);
    if (typeof details === "string") return { ok: false, error: details };
    update = { ...plan, ...details };
  }

  check(await db().from("events").update(update).eq("id", event.id));
  refreshAll();
  redirect(`/quedadas/${event.id}`);
}

/**
 * Volver a "buscando gente" (por si se confirmó antes de tiempo).
 * Se borra la hora; club y plazas se conservan para proponerlos al confirmar de nuevo.
 */
export async function reopenEvent(eventId: string): Promise<ActionResult> {
  const event = await getEvent(eventId);
  if (!event) return { ok: false, error: "La quedada no existe" };
  if (!(await canManage(event))) return { ok: false, error: "Solo quien la creó o el admin pueden hacerlo" };

  check(await db().from("events").update({ status: "open", starts_at: null }).eq("id", event.id));
  refreshAll();
  return { ok: true };
}

export async function setEventCancelled(eventId: string, cancelled: boolean): Promise<ActionResult> {
  const event = await getEvent(eventId);
  if (!event) return { ok: false, error: "La quedada no existe" };
  if (!(await canManage(event))) return { ok: false, error: "Solo quien la creó o el admin pueden cancelarla" };

  // Al reactivar vuelve a su fase: confirmada si tenía hora, club y plazas; si no, buscando gente.
  const status = cancelled ? "cancelled" : event.starts_at && event.venue && event.slots ? "confirmed" : "open";
  check(await db().from("events").update({ status }).eq("id", event.id));
  // Los resultados de una quedada cancelada no cuentan para el ranking.
  if ((await getEventMatches(event.id)).some((m) => m.status === "confirmed")) await afterResultsChanged();
  refreshAll();
  return { ok: true };
}

// ---------- Apuntarse ----------

/** Apuntarme (join=true) o borrarme (join=false). Idempotente: tocar dos veces no descuadra nada. */
export async function setMySignup(eventId: string, join: boolean): Promise<ActionResult> {
  const me = await requirePlayer();
  const event = await getEvent(eventId);
  if (!event) return { ok: false, error: "La quedada no existe" };
  const closed = signupClosedReason(event, Date.now());
  if (closed) return { ok: false, error: closed };

  if (!join) {
    check(await db().from("signups").delete().eq("event_id", event.id).eq("player_id", me.id));
  } else {
    const { error } = await db().from("signups").insert({ event_id: event.id, player_id: me.id });
    if (error && error.code !== UNIQUE_VIOLATION) return { ok: false, error: error.message };
  }
  refreshAll();
  return { ok: true };
}

/** Comentario corto junto a mi nombre ("desde las 19"). Vacío = quitarlo. */
export async function setMySignupNote(eventId: string, note: string): Promise<ActionResult> {
  const me = await requirePlayer();
  const clean = note.trim().replace(/\s+/g, " ");
  if (clean.length > 60) return { ok: false, error: "Máximo 60 caracteres" };

  const updated = check(
    await db()
      .from("signups")
      .update({ note: clean || null })
      .eq("event_id", eventId)
      .eq("player_id", me.id)
      .select("player_id"),
  ) as unknown[];
  if (updated.length === 0) return { ok: false, error: "Primero apúntate" };
  refreshAll();
  return { ok: true };
}

/** Admin: apuntar o borrar a otro jugador (p. ej. alguien que lo pidió por WhatsApp). */
export async function adminSetSignup(eventId: string, playerId: string, join: boolean): Promise<ActionResult> {
  if (!(await isAdmin())) return { ok: false, error: "Solo el admin puede hacer esto" };
  const event = await getEvent(eventId);
  const player = await getPlayer(playerId);
  if (!event || !player) return { ok: false, error: "Datos no válidos" };

  if (join) {
    const { error } = await db().from("signups").insert({ event_id: event.id, player_id: player.id });
    if (error && error.code !== UNIQUE_VIOLATION) return { ok: false, error: error.message };
  } else {
    check(await db().from("signups").delete().eq("event_id", event.id).eq("player_id", player.id));
  }
  refreshAll();
  return { ok: true };
}
