import { describe, expect, it } from "vitest";
import {
  allOptions,
  lastMatchesByPlayer,
  matchImbalance,
  optionKey,
  pickPairing,
  rankOptions,
  swapPlayers,
  type PlannedMatch,
} from "./pairing.ts";

const four = [
  { id: "a", rating: 1150 },
  { id: "b", rating: 1075 },
  { id: "c", rating: 925 },
  { id: "d", rating: 850 },
];
const eight = [
  ...four,
  { id: "e", rating: 1000 },
  { id: "f", rating: 1000 },
  { id: "g", rating: 1100 },
  { id: "h", rating: 900 },
];
const ratings = new Map(eight.map((p) => [p.id, p.rating]));

const playersIn = (ms: PlannedMatch[]) => ms.flatMap((m) => [...m.a, ...m.b]).sort();

describe("allOptions", () => {
  it("4 jugadores → 3 combinaciones", () => {
    expect(allOptions(["a", "b", "c", "d"])).toHaveLength(3);
  });

  it("8 jugadores → 315 combinaciones distintas, todas con los 8", () => {
    const opts = allOptions(eight.map((p) => p.id));
    expect(opts).toHaveLength(315);
    expect(new Set(opts.map(optionKey)).size).toBe(315);
    for (const o of opts) expect(playersIn(o)).toEqual(["a", "b", "c", "d", "e", "f", "g", "h"]);
  });

  it("otro número de jugadores → error", () => {
    expect(() => allOptions(["a", "b", "c"])).toThrow();
  });
});

describe("pickPairing", () => {
  it("4 jugadores: el más fuerte con el más flojo (a+d vs b+c)", () => {
    const best = pickPairing(four);
    expect(best.key).toBe(optionKey([{ a: ["a", "d"], b: ["b", "c"] }]));
    expect(best.cost).toBe(0); // 1000 vs 1000
  });

  it("8 jugadores: los dos partidos quedan igualados", () => {
    const best = pickPairing(eight);
    for (const m of best.matches) expect(matchImbalance(m, ratings)).toBeLessThanOrEqual(25);
    expect(best.cost).toBe(rankOptions(eight)[0].cost);
  });

  it("evita repetir la pareja de la última vez aunque esté algo menos igualado", () => {
    const previous = [{ a1: "a", a2: "d", b1: "b", b2: "c" }];
    const best = pickPairing(four, previous);
    expect(best.key).not.toBe(optionKey([{ a: ["a", "d"], b: ["b", "c"] }]));
  });

  it("regenerar: nunca repite la actual y elige entre las 5 mejores", () => {
    const ranked = rankOptions(eight);
    const current = ranked[0].key;
    const top = new Set(ranked.filter((o) => o.key !== current).slice(0, 5).map((o) => o.key));
    for (const r of [0, 0.2, 0.4, 0.6, 0.99]) {
      const pick = pickPairing(eight, [], { shuffle: true, currentKey: current, random: () => r });
      expect(pick.key).not.toBe(current);
      expect(top.has(pick.key)).toBe(true);
    }
  });

  it("regenerar con 4: alterna entre las otras 2 combinaciones", () => {
    const current = pickPairing(four).key;
    const pick = pickPairing(four, [], { shuffle: true, currentKey: current, random: () => 0.9 });
    expect(pick.key).not.toBe(current);
  });
});

describe("lastMatchesByPlayer", () => {
  it("se queda con los partidos de la última quedada de cada jugador", () => {
    const old = { a1: "a", a2: "b", b1: "c", b2: "d", day: "2027-01-01" };
    const recent = { a1: "a", a2: "c", b1: "e", b2: "f", day: "2027-01-08" };
    const other = { a1: "g", a2: "h", b1: "b", b2: "d", day: "2027-01-05" };
    const result = lastMatchesByPlayer([old, recent, other], ["a", "b", "g"]);
    expect(result).toContain(recent); // última de "a"
    expect(result).toContain(other); // última de "b" y de "g"
    expect(result).not.toContain(old);
  });
});

describe("swapPlayers", () => {
  it("intercambia entre pistas", () => {
    const ms: PlannedMatch[] = [
      { a: ["a", "b"], b: ["c", "d"] },
      { a: ["e", "f"], b: ["g", "h"] },
    ];
    expect(swapPlayers(ms, "a", "h")).toEqual([
      { a: ["h", "b"], b: ["c", "d"] },
      { a: ["e", "f"], b: ["g", "a"] },
    ]);
  });
});
