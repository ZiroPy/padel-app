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
      <div className="flex gap-2">
        <input
          name="name"
          required
          maxLength={30}
          defaultValue={player?.name}
          placeholder="Nombre o mote"
          className={input}
          aria-label="Nombre"
        />
        <select name="level" defaultValue={player?.level ?? 3} className={`${input} w-40 shrink-0`} aria-label="Nivel">
          {Object.entries(LEVEL_LABEL).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-center justify-between gap-2">
        {player ? (
          <label className="flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" name="active" defaultChecked={player.active} className="size-5 accent-[var(--accent)]" />
            Activo
          </label>
        ) : (
          <span />
        )}
        <button type="submit" disabled={pending} className={player ? btn.small : `${btn.primary} h-10`}>
          {pending ? "…" : player ? "Guardar" : "+ Añadir jugador"}
        </button>
      </div>
      {state && !state.ok && <p className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p className="text-sm text-accent">Guardado ✓</p>}
    </form>
  );
}
