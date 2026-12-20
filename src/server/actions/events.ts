"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentPlayer, isAdmin, requirePlayer } from "../auth";
import { check, db, UNIQUE_VIOLATION } from "../db";
import { getEvent, getPlayer } from "../queries";
import { madridToUtc } from "@/lib/dates";
import { signupClosedReason } from "@/lib/events";
import type { ActionResult, PadelEvent } from "@/lib/types";

type EventInput = Pick<PadelEvent, "starts_at" | "duration_min" | "venue" | "slots" | "notes">;

function parseEventForm(formData: FormData): EventInput | string {
  const date = String(formData.get("date") ?? "");
  const time = String(formData.get("time") ?? "");
  const venue = String(formData.get("venue") ?? "").trim();
  const slots = Number(formData.get("slots"));
  const duration = Number(formData.get("duration") ?? 90);
  const notes = String(formData.get("notes") ?? "").trim();

  let startsAt: Date;
  try {
    startsAt = madridToUtc(date, time);
  } catch {
    return "Pon una fecha y una hora válidas";
  }
  if (startsAt.getTime() < Date.now() - 24 * 3600_000) return "La fecha ya ha pasado";
  if (!venue) return "Indica el club o la pista";
  if (venue.length > 80) return "El nombre del club es demasiado largo";
  if (slots !== 4 && slots !== 8) return "Las plazas deben ser 4 u 8";
  if (![60, 90, 120].includes(duration)) return "Duración no válida";
  if (notes.length > 300) return "Las notas son demasiado largas (máx. 300)";

  return { starts_at: startsAt.toISOString(), duration_min: duration, venue, slots, notes: notes || null };
}

function refreshAll() {
  revalidatePath("/", "layout");
}

export async function createEvent(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const me = await requirePlayer();
  const input = parseEventForm(formData);
  if (typeof input === "string") return { ok: false, error: input };

  const created = check(
    await db()
      .from("events")
      .insert({ ...input, created_by: me.id })
      .select("id")
      .single(),
  ) as { id: string };

  if (formData.get("joinMe") === "on") {
    check(await db().from("signups").insert({ event_id: created.id, player_id: me.id }));
  }
  refreshAll();
  redirect(`/quedadas/${created.id}`);
}

/** Quien creó la quedada o el admin (este, aunque no haya elegido jugador en el dispositivo). */
async function canManage(event: PadelEvent): Promise<boolean> {
  if (await isAdmin()) return true;
  const me = await getCurrentPlayer();
  if (!me) redirect("/entrar");
  return event.created_by === me.id;
}

export async function updateEvent(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const event = await getEvent(String(formData.get("id") ?? ""));
  if (!event) return { ok: false, error: "La quedada no existe" };
  if (!(await canManage(event))) return { ok: false, error: "Solo quien la creó o el admin pueden editarla" };

  const input = parseEventForm(formData);
  if (typeof input === "string") return { ok: false, error: input };

  check(await db().from("events").update(input).eq("id", event.id));
  refreshAll();
  redirect(`/quedadas/${event.id}`);
}

export async function setEventCancelled(eventId: string, cancelled: boolean): Promise<ActionResult> {
  const event = await getEvent(eventId);
  if (!event) return { ok: false, error: "La quedada no existe" };
  if (!(await canManage(event))) return { ok: false, error: "Solo quien la creó o el admin pueden cancelarla" };

  check(await db().from("events").update({ status: cancelled ? "cancelled" : "open" }).eq("id", event.id));
  refreshAll();
  return { ok: true };
}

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
