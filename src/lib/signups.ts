// Titulares y lista de espera: los N primeros por orden de apuntado juegan.

export function sortSignups<T extends { created_at: string }>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export function splitSignups<T extends { created_at: string }>(
  list: readonly T[],
  slots: number,
): { confirmed: T[]; waitlist: T[] } {
  const sorted = sortSignups(list);
  return { confirmed: sorted.slice(0, slots), waitlist: sorted.slice(slots) };
}

/** Posición (1-based) de un jugador entre los apuntados, o null si no está. */
export function signupPosition<T extends { created_at: string; player_id: string }>(
  list: readonly T[],
  playerId: string,
): number | null {
  const i = sortSignups(list).findIndex((s) => s.player_id === playerId);
  return i === -1 ? null : i + 1;
}
