import { describe, expect, it } from "vitest";
import { signupPosition, splitSignups } from "./signups.ts";

const s = (player_id: string, minute: number) => ({
  player_id,
  created_at: `2027-01-01T10:${String(minute).padStart(2, "0")}:00.000Z`,
});

describe("splitSignups", () => {
  it("los N primeros por orden de llegada son titulares; el resto, espera", () => {
    const list = [s("e", 5), s("a", 1), s("c", 3), s("b", 2), s("d", 4)];
    const { confirmed, waitlist } = splitSignups(list, 4);
    expect(confirmed.map((x) => x.player_id)).toEqual(["a", "b", "c", "d"]);
    expect(waitlist.map((x) => x.player_id)).toEqual(["e"]);
  });

  it("si un titular se borra, sube el primero de la espera", () => {
    const list = [s("a", 1), s("b", 2), s("c", 3), s("d", 4), s("e", 5), s("f", 6)];
    const after = list.filter((x) => x.player_id !== "b");
    const { confirmed, waitlist } = splitSignups(after, 4);
    expect(confirmed.map((x) => x.player_id)).toEqual(["a", "c", "d", "e"]);
    expect(waitlist.map((x) => x.player_id)).toEqual(["f"]);
  });

  it("con menos apuntados que plazas no hay espera", () => {
    const { confirmed, waitlist } = splitSignups([s("a", 1)], 8);
    expect(confirmed).toHaveLength(1);
    expect(waitlist).toHaveLength(0);
  });
});

describe("signupPosition", () => {
  it("devuelve la posición o null", () => {
    const list = [s("b", 2), s("a", 1)];
    expect(signupPosition(list, "a")).toBe(1);
    expect(signupPosition(list, "b")).toBe(2);
    expect(signupPosition(list, "z")).toBeNull();
  });
});
