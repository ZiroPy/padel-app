import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { requireEnv } from "./session";

// Cliente con la clave secreta: SOLO en el servidor. Nunca importar desde un componente "use client".
let client: SupabaseClient | null = null;

export function db(): SupabaseClient {
  // .origin: tolera que se pegue la URL con /rest/v1/ al final.
  client ??= createClient(new URL(requireEnv("SUPABASE_URL")).origin, requireEnv("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client;
}

/** Lanza un error legible si Supabase devuelve error. */
export function check<T>(result: { data: T; error: { message: string; code?: string } | null }): T {
  if (result.error) throw new DbError(result.error.message, result.error.code);
  return result.data;
}

export class DbError extends Error {
  constructor(
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

export const UNIQUE_VIOLATION = "23505";
