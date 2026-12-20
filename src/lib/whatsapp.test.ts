import { describe, expect, it } from "vitest";
import { buildEventMessage, whatsappUrl, type EventSummary } from "./whatsapp.ts";

const p = (name: string, note: string | null = null) => ({ name, note });

const open: EventSummary = {
  status: "open",
  day: "2027-01-09",
  timeSlot: "tarde",
  startsAt: null,
  durationMin: 90,
  venue: null,
  slots: null,
  players: [p("Ana"), p("Luis", "desde las 19"), p("Pepe")],
  link: "https://padel.example/q/1",
};

const confirmed: EventSummary = {
  ...open,
  status: "confirmed",
  startsAt: "2027-01-09T17:30:00.000Z", // 18:30 Madrid
  venue: "Club Norte",
  slots: 4,
};

describe("buildEventMessage · buscando gente", () => {
  it("pregunta por el día y la franja, con disponibles y comentarios", () => {
    expect(buildEventMessage(open)).toBe(
      [
        "🎾 *¿Pádel el sáb 09/01 por la tarde?*",
        "🙋 Disponibles (3): Ana, Luis (desde las 19), Pepe",
        "🕒 Hora y club, cuando sepamos cuántos somos",
        "👉 Apúntate si puedes: https://padel.example/q/1",
      ].join("\n"),
    );
  });

  it("sin apuntados", () => {
    expect(buildEventMessage({ ...open, players: [] })).toContain("Aún no se ha apuntado nadie");
  });
});

describe("buildEventMessage · confirmada", () => {
  it("hora, club, quién juega y cuántos faltan", () => {
    expect(buildEventMessage(confirmed)).toBe(
      [
        "✅ *Pádel confirmado · sáb 09/01 · 18:30-20:00*",
        "📍 Club Norte · 4 plazas",
        "👥 Juegan (3): Ana, Luis (desde las 19), Pepe",
        "🙋 Falta 1",
        "👉 https://padel.example/q/1",
      ].join("\n"),
    );
  });

  it("completa: los que sobran van a reserva por orden de apuntado", () => {
    const msg = buildEventMessage({ ...confirmed, players: [p("A"), p("B"), p("C"), p("D"), p("E"), p("F")] });
    expect(msg).toContain("👥 Juegan (4): A, B, C, D");
    expect(msg).toContain("🔒 Completo");
    expect(msg).toContain("⏳ Reserva: E, F");
  });
});

describe("buildEventMessage · cancelada", () => {
  it("con y sin hora", () => {
    expect(buildEventMessage({ ...open, status: "cancelled" })).toContain("CANCELADO · sáb 09/01 por la tarde");
    expect(buildEventMessage({ ...confirmed, status: "cancelled" })).toContain("CANCELADO · sáb 09/01 · 18:30-20:00");
  });
});

describe("whatsappUrl", () => {
  it("codifica el texto para wa.me", () => {
    expect(whatsappUrl("Hola & adiós\n🎾")).toBe("https://wa.me/?text=Hola%20%26%20adi%C3%B3s%0A%F0%9F%8E%BE");
  });
});
