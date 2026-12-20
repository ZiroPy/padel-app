// Nivel inicial (1-5) que asigna el admin → puntos Elo de partida.

export const LEVEL_RATING: Record<number, number> = {
  1: 850,
  2: 925,
  3: 1000,
  4: 1075,
  5: 1150,
};

export const LEVEL_LABEL: Record<number, string> = {
  1: "1 · Iniciación",
  2: "2 · Medio-bajo",
  3: "3 · Medio",
  4: "4 · Medio-alto",
  5: "5 · Alto",
};

export function ratingForLevel(level: number): number {
  const rating = LEVEL_RATING[level];
  if (rating === undefined) throw new Error(`Nivel no válido: ${level}`);
  return rating;
}
