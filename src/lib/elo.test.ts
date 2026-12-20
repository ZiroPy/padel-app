import { describe, expect, it } from "vitest";
import { computeRatings, deltaForTeamA, expectedScore, marginMultiplier, type RatedMatch } from "./elo.ts";

const match = (over: Partial<RatedMatch> = {}): RatedMatch => ({
  id: "m1",
  a1: "a",
  a2: "b",
  b1: "c",
  b2: "d",
  result: "A",
  sets: [
    [6, 4],
    [6, 4],
  ],
  played_at: "2027-01-01T10:00:00.000Z",
  ...over,
});
const even = new Map([
  ["a", 1000],
  ["b", 1000],
  ["c", 1000],
  ["d", 1000],
]);
const initialOf = () => 1000;

describe("expectedScore", () => {
  it("parejas iguales → 0,5; 400 puntos más → ~0,91", () => {
    expect(expectedScore(1000, 1000)).toBe(0.5);
    expect(expectedScore(1400, 1000)).toBeCloseTo(0.909, 3);
  });
});

describe("marginMultiplier", () => {
  it("influye poco: entre 1 y 1,2", () => {
    expect(marginMultiplier(0, "A")).toBe(1);
    expect(marginMultiplier(4, "A")).toBe(1.1);
    expect(marginMultiplier(-8, "B")).toBe(1.2);
    expect(marginMultiplier(12, "A")).toBe(1.2); // tope
    expect(marginMultiplier(5, "draw")).toBe(1);
  });
});

describe("deltaForTeamA", () => {
  it("iguales, 6-4 6-4 (dif 4 juegos): +16 × 1,1 = +17,6", () => {
    expect(deltaForTeamA(even, match(), initialOf)).toBeCloseTo(17.6, 5);
  });

  it("empate entre iguales → 0", () => {
    expect(deltaForTeamA(even, match({ result: "draw", sets: [[6, 4], [4, 6]] }), initialOf)).toBe(0);
  });

  it("empate contra una pareja más fuerte → suma puntos", () => {
    const r = new Map([...even, ["c", 1200], ["d", 1200]]);
    expect(deltaForTeamA(r, match({ result: "draw", sets: [[6, 4], [4, 6]] }), initialOf)).toBeGreaterThan(0);
  });

  it("la sorpresa (ganar a una pareja mejor) da más puntos que ganar al revés", () => {
    const strongB = new Map([...even, ["c", 1200], ["d", 1200]]);
    const strongA = new Map([...even, ["a", 1200], ["b", 1200]]);
    expect(deltaForTeamA(strongB, match(), initialOf)).toBeGreaterThan(deltaForTeamA(strongA, match(), initialOf));
  });

  it("usa la MEDIA de la pareja: 1200+800 equivale a 1000+1000", () => {
    const mixed = new Map([...even, ["a", 1200], ["b", 800]]);
    expect(deltaForTeamA(mixed, match(), initialOf)).toBeCloseTo(deltaForTeamA(even, match(), initialOf), 10);
  });
});

describe("computeRatings", () => {
  it("suma cero y los dos compañeros reciben lo mismo", () => {
    const { ratings, history } = computeRatings(even, [match()]);
    expect(ratings.get("a")).toBe(1017.6);
    expect(ratings.get("b")).toBe(1017.6);
    expect(ratings.get("c")).toBe(982.4);
    const total = [...ratings.values()].reduce((s, x) => s + x, 0);
    expect(total).toBeCloseTo(4000, 6);
    expect(history).toHaveLength(4);
    expect(history[0]).toMatchObject({ match_id: "m1", player_id: "a", rating_before: 1000, rating_after: 1017.6, delta: 17.6 });
  });

  it("aplica los partidos en orden cronológico aunque lleguen desordenados", () => {
    const first = match({ id: "x1", played_at: "2027-01-01T10:00:00.000Z" });
    const second = match({ id: "x2", result: "B", sets: [[0, 6], [0, 6]], played_at: "2027-01-08T10:00:00.000Z" });
    const ordered = computeRatings(even, [first, second]);
    const shuffled = computeRatings(even, [second, first]);
    expect([...shuffled.ratings]).toEqual([...ordered.ratings]);
    expect(shuffled.history.map((h) => h.match_id)).toEqual(["x1", "x1", "x1", "x1", "x2", "x2", "x2", "x2"]);
  });

  it("quien no ha jugado se queda con sus puntos iniciales", () => {
    const withE = new Map([...even, ["e", 1150]]);
    expect(computeRatings(withE, [match()]).ratings.get("e")).toBe(1150);
  });

  it("partido sin terminar con empate: nadie gana ni pierde entre iguales", () => {
    const { ratings } = computeRatings(even, [match({ result: "draw", sets: [[6, 4], [3, 6], [3, 3]] })]);
    expect(ratings.get("a")).toBe(1000);
  });
});
