// Tipos compartidos entre servidor y cliente (reflejan supabase/schema.sql).

export type Player = {
  id: string;
  name: string;
  level: number;
  initial_rating: number;
  rating: number;
  active: boolean;
};

/** open = buscando gente · confirmed = hora, club y plazas fijados · cancelled */
export type EventStatus = "open" | "confirmed" | "cancelled";

export type TimeSlot = "manana" | "tarde" | "noche";

export type PadelEvent = {
  id: string;
  day: string; // "YYYY-MM-DD" (día en Madrid)
  time_slot: TimeSlot;
  starts_at: string | null; // ISO UTC; null hasta confirmar
  duration_min: number;
  venue: string | null; // null hasta confirmar
  slots: 4 | 8 | null; // null hasta confirmar
  created_by: string | null;
  status: EventStatus;
  notes: string | null;
  created_at: string;
};

export type Signup = {
  player_id: string;
  created_at: string;
  note: string | null; // comentario corto: "desde las 19"
};

/** Apuntado con nombre ya resuelto, para pintar listas. */
export type SignupWithName = Signup & { name: string };

/** Resultado estándar de una Server Action llamada desde el cliente. */
export type ActionResult = { ok: true } | { ok: false; error: string };
