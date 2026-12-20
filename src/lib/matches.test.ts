import { describe, expect, it } from "vitest";
import { canConfirm, canRearrange, canReport, isAutoConfirmDue, sameRoster, teamOf } from "./matches.ts";

const m = { a1: "ana", a2: "luis", b1: "pepe", b2: "sara" };

describe("teamOf", () => {
  it("equipo de cada jugador", () => {
    expect(teamOf(m, "luis")).toBe("A");
    expect(teamOf(m, "sara")).toBe("B");
    expect(teamOf(m, "otro")).toBeNull();
    expect(teamOf(m, null)).toBeNull();
  });
});

describe("canReport", () => {
  it("cualquiera de los 4 mientras no esté confirmado", () => {
    expect(canReport({ ...m, status: "scheduled" }, "pepe", false)).toBe(true);
    expect(canReport({ ...m, status: "pending" }, "ana", false)).toBe(true);
    expect(canReport({ ...m, status: "confirmed" }, "ana", false)).toBe(false);
  });
  it("quien no juega no puede; el admin siempre", () => {
    expect(canReport({ ...m, status: "scheduled" }, "otro", false)).toBe(false);
    expect(canReport({ ...m, status: "confirmed" }, null, true)).toBe(true);
  });
});

describe("canConfirm", () => {
  const pending = { ...m, status: "pending" as const, reported_by: "ana" };
  it("solo el equipo rival de quien lo apuntó", () => {
    expect(canConfirm(pending, "pepe", false)).toBe(true);
    expect(canConfirm(pending, "sara", false)).toBe(true);
    expect(canConfirm(pending, "luis", false)).toBe(false); // compañero de quien lo apuntó
    expect(canConfirm(pending, "ana", false)).toBe(false);
    expect(canConfirm(pending, "otro", false)).toBe(false);
  });
  it("el admin puede confirmar cualquiera pendiente", () => {
    expect(canConfirm(pending, null, true)).toBe(true);
  });
  it("nada que confirmar si no está pendiente", () => {
    expect(canConfirm({ ...pending, status: "confirmed" }, "pepe", false)).toBe(false);
    expect(canConfirm({ ...pending, status: "scheduled" }, "pepe", false)).toBe(false);
  });
});

describe("isAutoConfirmDue", () => {
  const reported = "2027-01-09T12:00:00.000Z";
  const t = (iso: string) => new Date(iso).getTime();
  it("a las 48 h se confirma solo", () => {
    expect(isAutoConfirmDue({ status: "pending", reported_at: reported }, t("2027-01-11T11:59:00.000Z"))).toBe(false);
    expect(isAutoConfirmDue({ status: "pending", reported_at: reported }, t("2027-01-11T12:00:00.000Z"))).toBe(true);
  });
  it("solo afecta a pendientes", () => {
    expect(isAutoConfirmDue({ status: "scheduled", reported_at: null }, t("2030-01-01T00:00:00.000Z"))).toBe(false);
  });
});

describe("sameRoster / canRearrange", () => {
  it("detecta si cambió la lista de jugadores", () => {
    expect(sameRoster([m], ["sara", "pepe", "luis", "ana"])).toBe(true);
    expect(sameRoster([m], ["sara", "pepe", "luis", "otro"])).toBe(false);
  });
  it("solo se reorganiza si no hay resultados", () => {
    expect(canRearrange([{ status: "scheduled" }, { status: "scheduled" }])).toBe(true);
    expect(canRearrange([{ status: "scheduled" }, { status: "pending" }])).toBe(false);
  });
});
