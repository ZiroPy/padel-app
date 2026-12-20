import "server-only";
import { check, db } from "./db";
import { addDays, todayInMadrid } from "@/lib/dates";
import { compareEvents } from "@/lib/events";
import type { Match } from "@/lib/matches";
import type { PastMatch } from "@/lib/pairing";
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

// ---------- Partidos ----------

export const MATCH_COLUMNS =
  "id, event_id, court, a1, a2, b1, b2, sets, result, status, reported_by, reported_at, confirmed_by, confirmed_at";

export type MatchEvent = Pick<PadelEvent, "id" | "day" | "time_slot" | "starts_at" | "duration_min" | "venue" | "status">;
export type MatchWithEvent = Match & { event: MatchEvent };
const MATCH_WITH_EVENT = `${MATCH_COLUMNS}, event:events(id, day, time_slot, starts_at, duration_min, venue, status)`;

export async function getEventMatches(eventId: string): Promise<Match[]> {
  return check(await db().from("matches").select(MATCH_COLUMNS).eq("event_id", eventId).order("court")) as Match[];
}

export async function getMatch(id: string): Promise<MatchWithEvent | null> {
  if (!isUuid(id)) return null;
  return check(await db().from("matches").select(MATCH_WITH_EVENT).eq("id", id).maybeSingle()) as unknown as MatchWithEvent | null;
}

/** Partidos (no programados a futuro) en los que juega un jugador, del más reciente al más antiguo. */
export async function matchesOfPlayer(playerId: string, statuses: Match["status"][]): Promise<MatchWithEvent[]> {
  if (!isUuid(playerId)) return [];
  const rows = check(
    await db()
      .from("matches")
      .select(MATCH_WITH_EVENT)
      .or(`a1.eq.${playerId},a2.eq.${playerId},b1.eq.${playerId},b2.eq.${playerId}`)
      .in("status", statuses)
      .limit(50),
  ) as unknown as MatchWithEvent[];
  return rows.sort((x, y) => y.event.day.localeCompare(x.event.day));
}

/** Partidos de quedadas anteriores a `beforeDay` (para no repetir parejas al emparejar). */
export async function recentPastMatches(beforeDay: string): Promise<(PastMatch & { day: string })[]> {
  const events = check(
    await db().from("events").select("id, day").lt("day", beforeDay).neq("status", "cancelled").order("day", { ascending: false }).limit(30),
  ) as { id: string; day: string }[];
  if (events.length === 0) return [];
  const dayOf = new Map(events.map((e) => [e.id, e.day]));
  const rows = check(
    await db().from("matches").select("event_id, a1, a2, b1, b2").in("event_id", [...dayOf.keys()]),
  ) as (PastMatch & { event_id: string })[];
  return rows.map((r) => ({ ...r, day: dayOf.get(r.event_id)! }));
}
