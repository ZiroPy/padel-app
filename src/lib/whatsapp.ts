// Mensaje para compartir una quedada en WhatsApp mediante enlace wa.me (sin API ni bots).

import { formatDay, formatEndTime, formatShort } from "./dates.ts";
import { timeSlotInfo } from "./events.ts";
import type { EventStatus, TimeSlot } from "./types.ts";

export type EventSummary = {
  status: EventStatus;
  day: string;
  timeSlot: TimeSlot;
  startsAt: string | null;
  durationMin: number;
  venue: string | null;
  slots: number | null;
  players: { name: string; note: string | null }[]; // en orden de apuntado
  link: string; // enlace directo a la quedada
};

const withNote = (p: { name: string; note: string | null }) => (p.note ? `${p.name} (${p.note})` : p.name);

export function buildEventMessage(e: EventSummary): string {
  const slotPhrase = timeSlotInfo(e.timeSlot).phrase;
  const when =
    e.startsAt !== null
      ? `${formatShort(e.startsAt)}-${formatEndTime(e.startsAt, e.durationMin)}`
      : `${formatDay(e.day)} ${slotPhrase}`;

  if (e.status === "cancelled") {
    return [`❌ *Pádel CANCELADO · ${when}*`, `👉 ${e.link}`].join("\n");
  }

  if (e.status === "open" || e.startsAt === null || e.slots === null || e.venue === null) {
    return [
      `🎾 *¿Pádel el ${formatDay(e.day)} ${slotPhrase}?*`,
      e.players.length > 0
        ? `🙋 Disponibles (${e.players.length}): ${e.players.map(withNote).join(", ")}`
        : "🙋 Aún no se ha apuntado nadie",
      "🕒 Hora y club, cuando sepamos cuántos somos",
      `👉 Apúntate si puedes: ${e.link}`,
    ].join("\n");
  }

  const playing = e.players.slice(0, e.slots);
  const reserve = e.players.slice(e.slots);
  const free = e.slots - playing.length;
  const lines = [
    `✅ *Pádel confirmado · ${when}*`,
    `📍 ${e.venue} · ${e.slots} plazas`,
    playing.length > 0 ? `👥 Juegan (${playing.length}): ${playing.map(withNote).join(", ")}` : "👥 Aún no hay nadie",
    free > 0 ? `🙋 ${free === 1 ? "Falta 1" : `Faltan ${free}`}` : "🔒 Completo",
  ];
  if (reserve.length > 0) lines.push(`⏳ Reserva: ${reserve.map((p) => p.name).join(", ")}`);
  lines.push(`👉 ${e.link}`);
  return lines.join("\n");
}

export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
