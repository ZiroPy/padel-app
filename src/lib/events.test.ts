import { describe, expect, it } from "vitest";
import { isUpcoming, signupClosedReason } from "./events.ts";

const ev = { status: "open" as const, starts_at: "2027-01-09T09:00:00.000Z", duration_min: 90 };
const t = (iso: string) => new Date(iso).getTime();

describe("signupClosedReason", () => {
  it("abierta antes de terminar", () => {
    expect(signupClosedReason(ev, t("2027-01-09T10:00:00.000Z"))).toBeNull();
  });
  it("cerrada al terminar", () => {
    expect(signupClosedReason(ev, t("2027-01-09T10:31:00.000Z"))).toMatch(/terminado/);
  });
  it("cerrada si está cancelada", () => {
    expect(signupClosedReason({ ...ev, status: "cancelled" }, t("2027-01-01T00:00:00.000Z"))).toMatch(/cancelada/);
  });
});

describe("isUpcoming", () => {
  it("se sigue viendo hasta 12 h después de terminar", () => {
    expect(isUpcoming(ev, t("2027-01-09T22:00:00.000Z"))).toBe(true);
    expect(isUpcoming(ev, t("2027-01-09T22:31:00.000Z"))).toBe(false);
  });
});
