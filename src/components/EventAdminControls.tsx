"use client";
import { useState, useTransition } from "react";
import { adminSetSignup, reopenEvent, setEventCancelled } from "@/server/actions/events";
import type { ActionResult } from "@/lib/types";
import { btn, input } from "./ui";

function useAction() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<ActionResult>) =>
    startTransition(async () => {
      setError(null);
      const r = await fn();
      if (!r.ok) setError(r.error);
    });
  return { pending, error, run };
}

/** Cancelar / reactivar (quien la creó o el admin). */
export function CancelEventButton({ eventId, cancelled }: { eventId: string; cancelled: boolean }) {
  const { pending, error, run } = useAction();
  return (
    <div className="flex-1">
      <button
        type="button"
        disabled={pending}
        className={`w-full ${cancelled ? btn.secondary : btn.danger}`}
        onClick={() => {
          if (!cancelled && !confirm("¿Cancelar esta quedada?")) return;
          run(() => setEventCancelled(eventId, !cancelled));
        }}
      >
        {cancelled ? "Reactivar" : "Cancelar quedada"}
      </button>
      {error && <p className="mt-1 text-sm text-danger">{error}</p>}
    </div>
  );
}

/** Volver a "buscando gente" si se confirmó antes de tiempo. */
export function ReopenEventButton({ eventId }: { eventId: string }) {
  const { pending, error, run } = useAction();
  return (
    <div>
      <button
        type="button"
        disabled={pending}
        className={`w-full ${btn.small}`}
        onClick={() => {
          if (!confirm("¿Volver a «buscando gente»? Se quitará la hora (club y plazas se recuerdan).")) return;
          run(() => reopenEvent(eventId));
        }}
      >
        Desconfirmar (volver a buscar gente)
      </button>
      {error && <p className="mt-1 text-sm text-danger">{error}</p>}
    </div>
  );
}

/** Admin: apuntar o borrar a cualquiera (p. ej. alguien que lo pidió por WhatsApp). */
export function AdminSignupControls({
  eventId,
  players,
  signedIds,
}: {
  eventId: string;
  players: { id: string; name: string }[];
  signedIds: string[];
}) {
  const { pending, error, run } = useAction();
  const [playerId, setPlayerId] = useState("");
  const isSigned = signedIds.includes(playerId);

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <select value={playerId} onChange={(e) => setPlayerId(e.target.value)} className={input}>
          <option value="">Elegir jugador…</option>
          {players.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {signedIds.includes(p.id) ? " ✓" : ""}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!playerId || pending}
          className={`${btn.secondary} shrink-0`}
          onClick={() => run(() => adminSetSignup(eventId, playerId, !isSigned))}
        >
          {isSigned ? "Borrar" : "Apuntar"}
        </button>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
