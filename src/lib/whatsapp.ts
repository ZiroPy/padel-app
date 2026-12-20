// Mensaje para compartir una quedada en WhatsApp mediante enlace wa.me (sin API ni bots).

import { formatShort, formatEndTime } from "./dates.ts";

export type EventSummary = {
  startsAt: string;
  durationMin: number;
  venue: string;
  slots: number;
  cancelled: boolean;
  confirmed: string[]; // nombres de titulares, en orden
  waitlist: string[]; // nombres en lista de espera, en orden
  link: string; // enlace directo a la quedada
};

export function buildEventMessage(e: EventSummary): string {
  const when = `${formatShort(e.startsAt)}-${formatEndTime(e.startsAt, e.durationMin)}`;
  if (e.cancelled) {
    return [`❌ *Pádel CANCELADO · ${when}*`, `📍 ${e.venue}`, `👉 ${e.link}`].join("\n");
  }

  const free = Math.max(0, e.slots - e.confirmed.length);
  const lines = [
    `🎾 *Pádel ${when}*`,
    `📍 ${e.venue} · ${e.slots} plazas`,
    e.confirmed.length > 0
      ? `✅ Van (${e.confirmed.length}): ${e.confirmed.join(", ")}`
      : "✅ Aún no se ha apuntado nadie",
    free > 0 ? `🙋 ${free === 1 ? "Falta 1" : `Faltan ${free}`}` : "🔒 Completo",
  ];
  if (e.waitlist.length > 0) {
    lines.push(`⏳ Espera: ${e.waitlist.join(", ")}`);
  }
  lines.push(`👉 Apúntate aquí: ${e.link}`);
  return lines.join("\n");
}

export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
