// Tipos compartidos entre servidor y cliente (reflejan supabase/schema.sql).

export type Player = {
  id: string;
  name: string;
  level: number;
  initial_rating: number;
  rating: number;
  active: boolean;
};

export type EventStatus = "open" | "cancelled";

export type PadelEvent = {
  id: string;
  starts_at: string; // ISO UTC
  duration_min: number;
  venue: string;
  slots: 4 | 8;
  created_by: string | null;
  status: EventStatus;
  notes: string | null;
  created_at: string;
};

export type Signup = {
  player_id: string;
  created_at: string;
};

/** Apuntado con nombre ya resuelto, para pintar listas. */
export type SignupWithName = Signup & { name: string };

/** Resultado estándar de una Server Action llamada desde el cliente. */
export type ActionResult = { ok: true } | { ok: false; error: string };
