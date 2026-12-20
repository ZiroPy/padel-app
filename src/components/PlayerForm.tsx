"use client";
import { useActionState, useEffect, useRef } from "react";
import { createPlayer, updatePlayer } from "@/server/actions/players";
import { LEVEL_LABEL } from "@/lib/levels";
import type { Player } from "@/lib/types";
import { btn, input } from "./ui";

/** Alta (sin `player`) o edición de un jugador. Solo admin. */
export function PlayerForm({ player }: { player?: Player }) {
  const [state, action, pending] = useActionState(player ? updatePlayer : createPlayer, null);
  const formRef = useRef<HTMLFormElement>(null);

  // Tras dar de alta, vaciar el formulario para el siguiente.
  useEffect(() => {
    if (!player && state?.ok) formRef.current?.reset();
  }, [state, player]);

  return (
    <form ref={formRef} action={action} className="space-y-2">
      {player && <input type="hidden" name="id" value={player.id} />}
      <input
        name="name"
        required
        maxLength={30}
        defaultValue={player?.name}
        placeholder="Nombre o mote"
        className={input}
        aria-label="Nombre"
      />
      <div className="flex items-center gap-2">
        <select name="level" defaultValue={player?.level ?? 3} className={`${input} min-w-0 flex-1`} aria-label="Nivel">
          {Object.entries(LEVEL_LABEL).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
        {player && (
          <label className="flex shrink-0 items-center gap-1.5 text-sm text-muted">
            <input type="checkbox" name="active" defaultChecked={player.active} className="size-5 accent-[var(--accent)]" />
            Activo
          </label>
        )}
        <button type="submit" disabled={pending} className={`${player ? btn.secondary : btn.primary} shrink-0`}>
          {pending ? "…" : player ? "Guardar" : "Añadir"}
        </button>
      </div>
      {state && !state.ok && <p className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p className="text-sm text-accent">Guardado ✓</p>}
    </form>
  );
}
