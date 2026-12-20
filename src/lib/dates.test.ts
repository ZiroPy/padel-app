import { describe, expect, it } from "vitest";
import { formatEndTime, formatLong, formatShort, madridToUtc, todayInMadrid, utcToMadridInputs } from "./dates.ts";

describe("madridToUtc", () => {
  it("invierno: Madrid = UTC+1", () => {
    expect(madridToUtc("2027-01-10", "10:00").toISOString()).toBe("2027-01-10T09:00:00.000Z");
  });

  it("verano: Madrid = UTC+2", () => {
    expect(madridToUtc("2027-07-10", "19:30").toISOString()).toBe("2027-07-10T17:30:00.000Z");
  });

  it("día del cambio a horario de verano (28/03/2027)", () => {
    expect(madridToUtc("2027-03-28", "10:00").toISOString()).toBe("2027-03-28T08:00:00.000Z");
    expect(madridToUtc("2027-03-28", "01:00").toISOString()).toBe("2027-03-28T00:00:00.000Z");
  });

  it("rechaza formatos raros", () => {
    expect(() => madridToUtc("10/01/2027", "10:00")).toThrow();
    expect(() => madridToUtc("2027-01-10", "10h")).toThrow();
  });
});

describe("utcToMadridInputs", () => {
  it("hace el viaje de vuelta", () => {
    expect(utcToMadridInputs("2027-01-10T09:00:00.000Z")).toEqual({ date: "2027-01-10", time: "10:00" });
    expect(utcToMadridInputs("2027-07-10T22:30:00.000Z")).toEqual({ date: "2027-07-11", time: "00:30" });
  });
});

describe("formatos", () => {
  it("formatShort", () => {
    expect(formatShort("2027-01-09T09:00:00.000Z")).toBe("sáb 09/01 · 10:00");
  });
  it("formatLong", () => {
    expect(formatLong("2027-01-09T09:00:00.000Z")).toBe("sábado 9 de enero · 10:00");
  });
  it("formatEndTime suma la duración", () => {
    expect(formatEndTime("2027-01-09T09:00:00.000Z", 90)).toBe("11:30");
  });
  it("todayInMadrid usa la fecha de Madrid, no la UTC", () => {
    expect(todayInMadrid(new Date("2027-01-09T23:30:00.000Z"))).toBe("2027-01-10");
  });
});

describe("días sin hora", () => {
  it("formatDay / formatDayLong", async () => {
    const { formatDay, formatDayLong } = await import("./dates.ts");
    expect(formatDay("2027-01-09")).toBe("sáb 09/01");
    expect(formatDayLong("2027-01-09")).toBe("sábado 9 de enero");
  });
  it("addDays cruza meses y años", async () => {
    const { addDays } = await import("./dates.ts");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });
  it("formatTime", async () => {
    const { formatTime } = await import("./dates.ts");
    expect(formatTime("2027-07-10T17:30:00.000Z")).toBe("19:30");
  });
});
