"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { generateMatches, swapMatchPlayers } from "@/server/actions/matches";
import type { MatchStatus } from "@/lib/matches";
import type { MatchResult, SetScore } from "@/lib/score";
import { formatSets } from "@/lib/score";
import { badge, btn, card } from "./ui";

export type PlayerView = { id: string; name: string; rating: number };
export type MatchView = {
  id: string;
  court: number;
  a: [PlayerView, PlayerView];
  b: [PlayerView, PlayerView];
  status: MatchStatus;
  result: MatchResult | null;
  sets: SetScore[] | null;
  imbalance: number; // diferencia de media entre parejas (puntos)
};

type Props = {
  eventId: string;
  matches: MatchView[];
  canArrange: boolean; // puede generar/regenerar/ajustar (y no hay resultados todavía)
  stale: boolean; // la lista de jugadores cambió desde que se generaron
  meId: string | null;
};

export function MatchesSection({ eventId, matches, canArrange, stale, meId }: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [adjusting, setAdjusting] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      setError(null);
      const r = await fn();
      if (!r.ok) setError(r.error ?? "Error");
    });

  function onTapPlayer(id: string) {
    if (!adjusting || pending) return;
    if (!selected) return setSelected(id);
    if (selected === id) return setSelected(null);
    const other = selected;
    setSelected(null);
    run(() => swapMatchPlayers(eventId, other, id));
  }

  if (matches.length === 0) {
    return canArrange ? (
      <div className="space-y-2">
        <button type="button" disabled={pending} onClick={() => run(() => generateMatches(eventId, false))} className={`w-full ${btn.primary}`}>
          {pending ? "Generando…" : "🎲 Generar partidos equilibrados"}
        </button>
        {error && <p className="text-sm text-danger">{error}</p>}
      </div>
    ) : (
      <p className="text-sm text-muted">Cuando estéis todos, cualquiera de los que juegan puede generar los partidos.</p>
    );
  }

  const playerChip = (p: PlayerView) => {
    const isSel = selected === p.id;
    const isMe = p.id === meId;
    return adjusting ? (
      <button
        key={p.id}
        type="button"
        onClick={() => onTapPlayer(p.id)}
        className={`block w-full truncate rounded-lg border px-2 py-1.5 text-left text-sm ${
          isSel ? "border-accent bg-accent text-accent-fg" : "border-dashed border-line"
        }`}
      >
        {p.name}
      </button>
    ) : (
      <span key={p.id} className={`block truncate text-sm ${isMe ? "font-bold" : ""}`}>
        {p.name}
      </span>
    );
  };

  const team = (pair: [PlayerView, PlayerView], won: boolean) => (
    <div className={`min-w-0 flex-1 space-y-1 ${won ? "font-semibold text-accent" : ""}`}>{pair.map(playerChip)}</div>
  );

  return (
    <div className="space-y-3">
      {stale && canArrange && (
        <p className="rounded-xl bg-warn-soft p-3 text-sm text-warn">
          La lista de jugadores ha cambiado desde que se hicieron los partidos. Regenéralos.
        </p>
      )}

      {matches.map((m) => (
        <div key={m.id} className={card}>
          <div className="mb-2 flex items-center justify-between text-xs text-muted">
            <span className="font-semibold uppercase tracking-wide">Pista {m.court}</span>
            <span>Diferencia de nivel: {Math.round(m.imbalance)} pts</span>
          </div>
          <div className="flex items-center gap-3">
            {team(m.a, m.result === "A")}
            <span className="shrink-0 text-xs font-bold text-muted">VS</span>
            {team(m.b, m.result === "B")}
          </div>
          {!adjusting && (
            <Link href={`/partidos/${m.id}`} className="mt-3 flex items-center justify-between rounded-xl bg-bg px-3 py-2 text-sm">
              {m.sets ? (
                <>
                  <span className="font-mono font-semibold">{formatSets(m.sets)}</span>
                  <span className={m.status === "confirmed" ? badge.ok : badge.warn}>
                    {m.status === "confirmed" ? (m.result === "draw" ? "Empate" : "Confirmado") : "Por confirmar"}
                  </span>
                </>
              ) : (
                <>
                  <span className="text-muted">Sin resultado</span>
                  <span className="font-semibold text-accent">Apuntar ›</span>
                </>
              )}
            </Link>
          )}
        </div>
      ))}

      {canArrange && (
        <div className="space-y-2">
          {adjusting && (
            <p className="text-center text-sm text-muted">
              {selected ? "Ahora toca con quién intercambiarlo." : "Toca dos jugadores para intercambiarlos."}
            </p>
          )}
          <div className="flex gap-3">
            {!adjusting && (
              <button type="button" disabled={pending} onClick={() => run(() => generateMatches(eventId, true))} className={`${btn.secondary} flex-1`}>
                {pending ? "…" : "🔀 Regenerar"}
              </button>
            )}
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setAdjusting(!adjusting);
                setSelected(null);
              }}
              className={`${adjusting ? btn.primary : btn.secondary} flex-1`}
            >
              {adjusting ? "Listo" : "✋ Ajustar a mano"}
            </button>
          </div>
        </div>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
