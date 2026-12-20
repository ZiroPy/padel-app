import { describe, expect, it } from "vitest";
import { formatSets, isSetFinished, summarize, validateSets, type SetScore } from "./score.ts";

describe("isSetFinished", () => {
  it.each([
    [[6, 0], true],
    [[6, 4], true],
    [[4, 6], true],
    [[7, 5], true],
    [[7, 6], true],
    [[6, 7], true],
    [[6, 5], false],
    [[6, 6], false],
    [[5, 4], false],
    [[0, 0], false],
  ] as [SetScore, boolean][])("%j → %s", (set, expected) => {
    expect(isSetFinished(set)).toBe(expected);
  });
});

describe("validateSets", () => {
  it("acepta partidos completos e incompletos", () => {
    expect(validateSets([[6, 4], [6, 3]])).toBeNull();
    expect(validateSets([[6, 4], [3, 6], [7, 6]])).toBeNull();
    expect(validateSets([[6, 4], [3, 6], [4, 2]])).toBeNull(); // se acabó la hora
    expect(validateSets([[4, 2]])).toBeNull();
    expect(validateSets([[6, 4], [5, 5]])).toBeNull();
  });

  it("rechaza marcadores imposibles", () => {
    expect(validateSets([])).toMatch(/al menos un set/);
    expect(validateSets([[8, 6]])).toMatch(/set 1/);
    expect(validateSets([[7, 3]])).toMatch(/set 1/);
    expect(validateSets([[6, 4], [6, 3], [6, 2], [1, 0]])).toMatch(/Como mucho 3/);
    expect(validateSets([[-1, 6]])).toMatch(/set 1/);
    expect(validateSets([[2.5, 6]])).toMatch(/set 1/);
  });

  it("solo el último set puede quedar a medias", () => {
    expect(validateSets([[5, 3], [6, 4]])).toMatch(/set 1 no está terminado/);
  });

  it("no puede haber sets después de ganar 2", () => {
    expect(validateSets([[6, 4], [6, 3], [2, 1]])).toMatch(/ya estaba ganado/);
  });

  it("no admite sets 0-0", () => {
    expect(validateSets([[6, 4], [0, 0]])).toMatch(/0-0/);
  });
});

describe("summarize: regla de partidos sin terminar", () => {
  it("partido completo 2-0", () => {
    expect(summarize([[6, 4], [6, 3]])).toEqual({ result: "A", setsA: 2, setsB: 0, gamesA: 12, gamesB: 7, complete: true });
  });

  it("partido completo 1-2", () => {
    const s = summarize([[6, 4], [3, 6], [5, 7]]);
    expect(s.result).toBe("B");
    expect(s.complete).toBe(true);
  });

  it("ejemplo del enunciado: 6-4, 3-6, 4-2 → gana A (va por delante en el set en curso)", () => {
    const s = summarize([[6, 4], [3, 6], [4, 2]]);
    expect(s).toMatchObject({ result: "A", setsA: 1, setsB: 1, gamesA: 13, gamesB: 12, complete: false });
  });

  it("1-1 y set en curso empatado → empate", () => {
    expect(summarize([[6, 4], [3, 6], [3, 3]]).result).toBe("draw");
  });

  it("1-1 sin set en curso → empate", () => {
    expect(summarize([[6, 4], [3, 6]]).result).toBe("draw");
  });

  it("más sets terminados gana aunque vaya perdiendo el set en curso", () => {
    expect(summarize([[6, 0], [1, 5]]).result).toBe("A");
  });

  it("solo un set a medias: gana quien va por delante", () => {
    expect(summarize([[2, 4]]).result).toBe("B");
  });
});

describe("formatSets", () => {
  it("formatea", () => {
    expect(formatSets([[6, 4], [3, 6], [4, 2]])).toBe("6-4 3-6 4-2");
  });
});
