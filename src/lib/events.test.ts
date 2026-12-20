import { describe, expect, it } from "vitest";
import { compareEvents, eventEndMs, isUpcoming, signupClosedReason, suggestedSlots } from "./events.ts";

const t = (iso: string) => new Date(iso).getTime();

// Confirmada: sáb 09/01/2027 10:00-11:30 (Madrid) = 09:00-10:30 UTC
const confirmed = {
  status: "confirmed" as const,
  day: "2027-01-09",
  time_slot: "manana" as const,
  starts_at: "2027-01-09T09:00:00.000Z",
  duration_min: 90,
};
// Buscando gente: sáb 09/01 por la tarde, sin hora
const open = { ...confirmed, status: "open" as const, time_slot: "tarde" as const, starts_at: null };

describe("eventEndMs", () => {
  it("confirmada: inicio + duración", () => {
    expect(eventEndMs(confirmed)).toBe(t("2027-01-09T10:30:00.000Z"));
  });
  it("sin hora: final del día en Madrid", () => {
    expect(eventEndMs(open)).toBe(t("2027-01-09T22:59:00.000Z"));
  });
});

describe("signupClosedReason", () => {
  it("abierta antes de terminar", () => {
    expect(signupClosedReason(confirmed, t("2027-01-09T10:00:00.000Z"))).toBeNull();
  });
  it("cerrada al terminar", () => {
    expect(signupClosedReason(confirmed, t("2027-01-09T10:31:00.000Z"))).toMatch(/terminado/);
  });
  it("sin hora: se puede apuntar todo el día", () => {
    expect(signupClosedReason(open, t("2027-01-09T21:00:00.000Z"))).toBeNull();
    expect(signupClosedReason(open, t("2027-01-09T23:30:00.000Z"))).toMatch(/terminado/);
  });
  it("cerrada si está cancelada", () => {
    expect(signupClosedReason({ ...open, status: "cancelled" }, t("2027-01-01T00:00:00.000Z"))).toMatch(/cancelada/);
  });
});

describe("isUpcoming", () => {
  it("se sigue viendo hasta 12 h después de terminar", () => {
    expect(isUpcoming(confirmed, t("2027-01-09T22:00:00.000Z"))).toBe(true);
    expect(isUpcoming(confirmed, t("2027-01-09T22:31:00.000Z"))).toBe(false);
  });
});

describe("suggestedSlots", () => {
  it("8 plazas solo si hay 8 o más disponibles", () => {
    expect(suggestedSlots(3)).toBe(4);
    expect(suggestedSlots(7)).toBe(4);
    expect(suggestedSlots(8)).toBe(8);
    expect(suggestedSlots(11)).toBe(8);
  });
});

describe("compareEvents", () => {
  it("ordena por día, y dentro del día por hora o franja", () => {
    const a = { day: "2027-01-10", time_slot: "manana" as const, starts_at: null };
    const b = { day: "2027-01-09", time_slot: "noche" as const, starts_at: null };
    const c = { day: "2027-01-09", time_slot: "manana" as const, starts_at: null };
    expect([a, b, c].sort(compareEvents)).toEqual([c, b, a]);
  });
});

describe("formatEventWhen", () => {
  it("sin confirmar: día + franja", async () => {
    const { formatEventWhen } = await import("./events.ts");
    expect(formatEventWhen(open)).toBe("sáb 09/01 · por la tarde");
    expect(formatEventWhen(open, "long")).toBe("sábado 9 de enero · por la tarde");
  });
  it("confirmada: día + horas", async () => {
    const { formatEventWhen } = await import("./events.ts");
    expect(formatEventWhen(confirmed)).toBe("sáb 09/01 · 10:00–11:30");
  });
});
