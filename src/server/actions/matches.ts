"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentPlayer, isAdmin } from "../auth";
import { check, db, UNIQUE_VIOLATION } from "../db";
import { getEvent, getEventMatches, getMatch, listPlayers, recentPastMatches } from "../queries";
import { afterResultsChanged } from "../results";
import { canConfirm, canRearrange, canReport, matchPlayerIds, type Match } from "@/lib/matches";
import { lastMatchesByPlayer, optionKey, pickPairing, swapPlayers, type PlannedMatch } from "@/lib/pairing";
import { sortSignups } from "@/lib/signups";
import { summarize, validateSets, type SetScore } from "@/lib/score";
import type { ActionResult } from "@/lib/types";

const toPlanned = (ms: Match[]): PlannedMatch[] => ms.map((m) => ({ a: [m.a1, m.a2], b: [m.b1, m.b2] }));

function refreshAll() {
  revalidatePath("/", "layout");
}

async function whoAmI() {
  const [me, admin] = await Promise.all([getCurrentPlayer(), isAdmin()]);
  if (!me && !admin) redirect("/entrar");
  return { me, admin };
}

/**
 * Carga la quedada y comprueba que se pueden hacer partidos y que este usuario puede organizarlos
 * (los que juegan, quien la creó o el admin).
 */
async function loadArrangeable(eventId: string) {
  const { me, admin } = await whoAmI();
  const event = await getEvent(eventId);
  if (!event) return { error: "La quedada no existe" } as const;
  if (event.status !== "confirmed" || !event.slots) return { error: "Primero hay que confirmar la quedada" } as const;

  const roster = sortSignups(event.signups)
    .slice(0, event.slots)
    .map((s) => s.player_id);
  if (roster.length < event.slots) return { error: `Faltan jugadores: hacen falta ${event.slots}` } as const;

  const allowed = admin || (!!me && (event.created_by === me.id || roster.includes(me.id)));
  if (!allowed) return { error: "Solo los que juegan, quien la creó o el admin pueden organizar los partidos" } as const;

  const existing = await getEventMatches(event.id);
  if (!canRearrange(existing)) return { error: "Ya hay resultados apuntados: los partidos no se pueden cambiar" } as const;
  return { event, roster, existing };
}

/** Generar (la combinación más igualada) o regenerar (otra al azar entre las 5 mejores). */
export async function generateMatches(eventId: string, shuffle: boolean): Promise<ActionResult> {
  const loaded = await loadArrangeable(eventId);
  if ("error" in loaded) return { ok: false, error: loaded.error ?? "Error" };
  const { event, roster, existing } = loaded;

  const [players, past] = await Promise.all([listPlayers({ includeInactive: true }), recentPastMatches(event.day)]);
  const rating = new Map(players.map((p) => [p.id, p.rating]));
  const previous = lastMatchesByPlayer(past, roster);
  const pick = pickPairing(
    roster.map((id) => ({ id, rating: rating.get(id) ?? 1000 })),
    previous,
    { shuffle, currentKey: existing.length > 0 ? optionKey(toPlanned(existing)) : undefined },
  );

  if (existing.length > 0) {
    check(await db().from("matches").delete().eq("event_id", event.id).eq("status", "scheduled"));
  }
  const { error } = await db()
    .from("matches")
    .insert(
      pick.matches.map((m, i) => ({
        event_id: event.id,
        court: i + 1,
        a1: m.a[0],
        a2: m.a[1],
        b1: m.b[0],
        b2: m.b[1],
      })),
    );
  if (error) {
    return {
      ok: false,
      error: error.code === UNIQUE_VIOLATION ? "Alguien acaba de generarlos a la vez: recarga la página" : error.message,
    };
  }
  refreshAll();
  return { ok: true };
}

/** Ajuste a mano: intercambiar dos jugadores (en el mismo partido o entre pistas). */
export async function swapMatchPlayers(eventId: string, x: string, y: string): Promise<ActionResult> {
  const loaded = await loadArrangeable(eventId);
  if ("error" in loaded) return { ok: false, error: loaded.error ?? "Error" };
  const { existing } = loaded;

  const ids = existing.flatMap(matchPlayerIds);
  if (x === y || !ids.includes(x) || !ids.includes(y)) return { ok: false, error: "Elige dos jugadores distintos" };

  const swapped = swapPlayers(toPlanned(existing), x, y);
  for (let i = 0; i < existing.length; i++) {
    const before = existing[i];
    const after = swapped[i];
    const changed = [before.a1, before.a2, before.b1, before.b2].join() !== [...after.a, ...after.b].join();
    if (changed) {
      check(
        await db()
          .from("matches")
          .update({ a1: after.a[0], a2: after.a[1], b1: after.b[0], b2: after.b[1] })
          .eq("id", before.id)
          .eq("status", "scheduled"),
      );
    }
  }
  refreshAll();
  return { ok: true };
}

/**
 * Apuntar o corregir el marcador.
 * Jugador del partido → queda pendiente de que lo confirme el equipo rival.
 * Admin → queda confirmado directamente.
 */
export async function reportResult(matchId: string, sets: SetScore[]): Promise<ActionResult> {
  const { me, admin } = await whoAmI();
  const match = await getMatch(matchId);
  if (!match) return { ok: false, error: "El partido no existe" };
  if (match.event.status === "cancelled") return { ok: false, error: "La quedada está cancelada" };
  if (!canReport(match, me?.id ?? null, admin)) {
    return {
      ok: false,
      error: match.status === "confirmed" ? "El resultado ya está confirmado: solo el admin puede cambiarlo" : "Solo los que juegan pueden apuntar el resultado",
    };
  }
  if (!admin && match.event.starts_at && Date.now() < new Date(match.event.starts_at).getTime()) {
    return { ok: false, error: "El partido aún no ha empezado" };
  }

  const invalid = validateSets(sets);
  if (invalid) return { ok: false, error: invalid };
  const clean = sets.map(([a, b]) => [a, b] as SetScore);
  const { result } = summarize(clean);
  const now = new Date().toISOString();

  const update = admin
    ? { sets: clean, result, status: "confirmed", reported_by: me?.id ?? null, reported_at: now, confirmed_by: me?.id ?? null, confirmed_at: now }
    : { sets: clean, result, status: "pending", reported_by: me!.id, reported_at: now, confirmed_by: null, confirmed_at: null };

  check(await db().from("matches").update(update).eq("id", match.id));
  if (match.status === "confirmed" || update.status === "confirmed") await afterResultsChanged();
  refreshAll();
  return { ok: true };
}

/** Confirmar el resultado pendiente (alguien del equipo rival, o el admin). */
export async function confirmResult(matchId: string): Promise<ActionResult> {
  const { me, admin } = await whoAmI();
  const match = await getMatch(matchId);
  if (!match) return { ok: false, error: "El partido no existe" };
  if (!canConfirm(match, me?.id ?? null, admin)) {
    return { ok: false, error: "Lo tiene que confirmar alguien del equipo contrario a quien lo apuntó" };
  }

  check(
    await db()
      .from("matches")
      .update({ status: "confirmed", confirmed_by: me?.id ?? null, confirmed_at: new Date().toISOString() })
      .eq("id", match.id)
      .eq("status", "pending"),
  );
  await afterResultsChanged();
  refreshAll();
  return { ok: true };
}
