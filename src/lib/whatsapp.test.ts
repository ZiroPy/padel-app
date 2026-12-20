import { describe, expect, it } from "vitest";
import { buildEventMessage, whatsappUrl } from "./whatsapp.ts";

const base = {
  startsAt: "2027-01-09T09:00:00.000Z", // sáb 09/01 10:00 en Madrid
  durationMin: 90,
  venue: "Club Norte",
  slots: 4,
  cancelled: false,
  confirmed: ["Ana", "Luis", "Pepe"],
  waitlist: [] as string[],
  link: "https://padel.example/quedadas/1",
};

describe("buildEventMessage", () => {
  it("resume la quedada con plazas libres", () => {
    expect(buildEventMessage(base)).toBe(
      [
        "🎾 *Pádel sáb 09/01 · 10:00-11:30*",
        "📍 Club Norte · 4 plazas",
        "✅ Van (3): Ana, Luis, Pepe",
        "🙋 Falta 1",
        "👉 Apúntate aquí: https://padel.example/quedadas/1",
      ].join("\n"),
    );
  });

  it("marca completo y muestra la lista de espera", () => {
    const msg = buildEventMessage({ ...base, confirmed: ["Ana", "Luis", "Pepe", "Sara"], waitlist: ["Juan"] });
    expect(msg).toContain("🔒 Completo");
    expect(msg).toContain("⏳ Espera: Juan");
  });

  it("sin apuntados", () => {
    const msg = buildEventMessage({ ...base, confirmed: [], slots: 8 });
    expect(msg).toContain("Aún no se ha apuntado nadie");
    expect(msg).toContain("Faltan 8");
  });

  it("cancelada", () => {
    expect(buildEventMessage({ ...base, cancelled: true })).toContain("CANCELADO");
  });
});

describe("whatsappUrl", () => {
  it("codifica el texto para wa.me", () => {
    expect(whatsappUrl("Hola & adiós\n🎾")).toBe("https://wa.me/?text=Hola%20%26%20adi%C3%B3s%0A%F0%9F%8E%BE");
  });
});
