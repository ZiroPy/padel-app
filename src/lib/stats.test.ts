import { describe, expect, it } from "vitest";
import {
  bestPartner,
  currentStreak,
  formatStreak,
  headToHead,
  nemesis,
  opponentRecords,
  playerRecord,
  rankingTable,
  winPct,
  type StatMatch,
} from "./stats.ts";

let n = 0;
/** Partido: [a1,a2] vs [b1,b2], resultado. Cada llamada es un día después de la anterior. */
const m = (a: [string, string], b: [string, string], result: StatMatch["result"]): StatMatch => {
  n++;
  return {
    id: `m${String(n).padStart(3, "0")}`,
    a1: a[0],
    a2: a[1],
    b1: b[0],
    b2: b[1],
    result,
    sets: null,
    played_at: new Date(Date.UTC(2027, 0, n)).toISOString(),
  };
};

describe("playerRecord / winPct", () => {
  it("cuenta victorias, empates y derrotas", () => {
    const ms = [m(["ana", "luis"], ["pepe", "sara"], "A"), m(["ana", "pepe"], ["luis", "sara"], "B"), m(["sara", "ana"], ["pepe", "luis"], "draw")];
    const rec = playerRecord(ms, "ana");
    expect(rec).toEqual({ played: 3, wins: 1, draws: 1, losses: 1 });
    expect(winPct(rec)).toBe(33);
    expect(winPct(playerRecord(ms, "nadie"))).toBe(0);
  });
});

describe("currentStreak", () => {
  it("racha de victorias al final", () => {
    const ms = [m(["ana", "luis"], ["pepe", "sara"], "B"), m(["ana", "luis"], ["pepe", "sara"], "A"), m(["pepe", "ana"], ["luis", "sara"], "A")];
    expect(currentStreak(ms, "ana")).toEqual({ type: "W", count: 2 });
    expect(formatStreak(currentStreak(ms, "ana"))).toBe("2V");
    expect(formatStreak(currentStreak(ms, "sara"))).toBe("2D"); // ganó el 1º, perdió los 2 últimos
  });
  it("sin partidos", () => {
    expect(formatStreak(currentStreak([], "ana"))).toBe("—");
  });
});

describe("bestPartner", () => {
  it("mayor % de victorias juntos con al menos 3 partidos", () => {
    const ms = [
      // con luis: 2 de 3
      m(["ana", "luis"], ["x", "y"], "A"),
      m(["ana", "luis"], ["x", "y"], "A"),
      m(["ana", "luis"], ["x", "y"], "B"),
      // con pepe: 3 de 3
      m(["ana", "pepe"], ["x", "y"], "A"),
      m(["pepe", "ana"], ["x", "y"], "A"),
      m(["x", "y"], ["ana", "pepe"], "B"),
      // con sara: 1 de 1 (no llega al mínimo)
      m(["ana", "sara"], ["x", "y"], "A"),
    ];
    expect(bestPartner(ms, "ana")).toEqual({ id: "pepe", record: { played: 3, wins: 3, draws: 0, losses: 0 } });
  });
  it("null si nadie llega a 3 partidos", () => {
    expect(bestPartner([m(["ana", "luis"], ["x", "y"], "A")], "ana")).toBeNull();
  });
});

describe("nemesis", () => {
  it("contra quien más pierdes (mín. 3), desempata el % de derrotas", () => {
    const ms = [
      m(["ana", "luis"], ["pepe", "sara"], "B"),
      m(["ana", "luis"], ["pepe", "sara"], "B"),
      m(["ana", "luis"], ["pepe", "sara"], "A"),
      m(["ana", "x"], ["pepe", "y"], "B"), // pepe: 3 derrotas en 4; sara: 2 en 3
    ];
    expect(nemesis(ms, "ana")?.id).toBe("pepe");
    expect(opponentRecords(ms, "ana").get("sara")).toEqual({ played: 3, wins: 1, draws: 0, losses: 2 });
  });
  it("si nunca pierdes no hay bestia negra", () => {
    const ms = [m(["ana", "l"], ["p", "s"], "A"), m(["ana", "l"], ["p", "s"], "A"), m(["ana", "l"], ["p", "s"], "A")];
    expect(nemesis(ms, "ana")).toBeNull();
  });
});

describe("headToHead", () => {
  it("separa como rivales y como compañeros", () => {
    const ms = [
      m(["ana", "x"], ["pepe", "y"], "A"),
      m(["ana", "x"], ["pepe", "y"], "B"),
      m(["pepe", "x"], ["ana", "y"], "draw"),
      m(["ana", "pepe"], ["x", "y"], "A"),
      m(["x", "y"], ["z", "w"], "A"), // ninguno de los dos
    ];
    const h = headToHead(ms, "ana", "pepe");
    expect(h.asRivals).toEqual({ played: 3, winsP1: 1, winsP2: 1, draws: 1 });
    expect(h.asPartners).toEqual({ played: 1, wins: 1, draws: 0, losses: 0 });
    expect(h.matches).toHaveLength(4);
    expect(h.matches[0].played_at > h.matches[3].played_at).toBe(true); // más reciente primero
  });
});

describe("rankingTable", () => {
  it("ordena por puntos; sin partidos al final y sin posición; empates comparten puesto", () => {
    const ms = [m(["a", "b"], ["c", "d"], "A")];
    const rows = rankingTable(
      [
        { id: "a", rating: 1016 },
        { id: "b", rating: 1016 },
        { id: "c", rating: 984 },
        { id: "d", rating: 990 },
        { id: "e", rating: 1150 },
      ],
      ms,
    );
    expect(rows.map((r) => [r.id, r.position])).toEqual([
      ["a", 1],
      ["b", 1],
      ["d", 3],
      ["c", 4],
      ["e", null],
    ]);
    expect(rows[0].winPct).toBe(100);
  });
});

describe("formatDelta", () => {
  it("signo y coma decimal", async () => {
    const { formatDelta } = await import("./stats.ts");
    expect(formatDelta(12.34)).toBe("+12,3");
    expect(formatDelta(-8)).toBe("−8,0");
    expect(formatDelta(0)).toBe("±0,0");
  });
});
