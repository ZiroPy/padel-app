import "server-only";
import { check, db } from "./db";
import { addDays, todayInMadrid } from "@/lib/dates";
import { compareEvents } from "@/lib/events";
import type { PadelEvent, Player, Signup } from "@/lib/types";

const PLAYER_COLUMNS = "id, name, level, initial_rating, rating, active";

function toPlayer(row: Player): Player {
  return { ...row, rating: Number(row.rating) };
}

export async function listPlayers({ includeInactive = false } = {}): Promise<Player[]> {
  let query = db().from("players").select(PLAYER_COLUMNS).order("name");
  if (!includeInactive) query = query.eq("active", true);
  return (check(await query) ?? []).map(toPlayer);
}

export async function getPlayer(id: string): Promise<Player | null> {
  if (!isUuid(id)) return null;
  const row = check(await db().from("players").select(PLAYER_COLUMNS).eq("id", id).maybeSingle());
  return row ? toPlayer(row) : null;
}

export type EventWithSignups = PadelEvent & { signups: Signup[] };

const EVENT_COLUMNS =
  "id, day, time_slot, starts_at, duration_min, venue, slots, created_by, status, notes, created_at, signups(player_id, created_at, note)";

/** Quedadas desde ayer en adelante, en orden cronológico (la página filtra las ya terminadas). */
export async function listUpcomingEvents(now: Date): Promise<EventWithSignups[]> {
  const yesterday = addDays(todayInMadrid(now), -1);
  const rows = check(
    await db().from("events").select(EVENT_COLUMNS).gte("day", yesterday).order("day").limit(30),
  ) as EventWithSignups[];
  return rows.sort(compareEvents);
}

export async function getEvent(id: string): Promise<EventWithSignups | null> {
  if (!isUuid(id)) return null;
  return check(
    await db().from("events").select(EVENT_COLUMNS).eq("id", id).maybeSingle(),
  ) as EventWithSignups | null;
}

/** Clubes usados en las últimas quedadas, para sugerirlos al crear una nueva. */
export async function recentVenues(): Promise<string[]> {
  const rows = check(
    await db().from("events").select("venue").not("venue", "is", null).order("day", { ascending: false }).limit(50),
  ) as { venue: string }[];
  return [...new Set(rows.map((r) => r.venue))].slice(0, 8);
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
