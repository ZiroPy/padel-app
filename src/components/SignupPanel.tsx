"use client";
import { useOptimistic, useState, useTransition } from "react";
import { setMySignup } from "@/server/actions/events";
import { splitSignups } from "@/lib/signups";
import type { SignupWithName } from "@/lib/types";
import { badge, btn } from "./ui";

type Props = {
  eventId: string;
  slots: number;
  signups: SignupWithName[];
  me: { id: string; name: string } | null;
  closedReason: string | null; // cancelada / terminada → no se puede apuntar
  variant: "compact" | "full";
};

/**
 * Botón Apuntarme/Borrarme + listas. La UI cambia AL INSTANTE (useOptimistic)
 * y el servidor confirma por detrás; si falla, vuelve sola al estado real.
 */
export function SignupPanel({ eventId, slots, signups, me, closedReason, variant }: Props) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [list, toggleOptimistic] = useOptimistic(signups, (current, player: { id: string; name: string }) =>
    current.some((s) => s.player_id === player.id)
      ? current.filter((s) => s.player_id !== player.id)
      : [...current, { player_id: player.id, name: player.name, created_at: new Date().toISOString() }],
  );

  const { confirmed, waitlist } = splitSignups(list, slots);
  const myIndex = me ? [...confirmed, ...waitlist].findIndex((s) => s.player_id === me.id) : -1;
  const joined = myIndex !== -1;
  const inWaitlist = joined && myIndex >= slots;
  const free = slots - confirmed.length;

  function onToggle() {
    if (!me) return;
    setError(null);
    startTransition(async () => {
      toggleOptimistic(me);
      const result = await setMySignup(eventId, !joined);
      if (!result.ok) setError(result.error);
    });
  }

  const status = (
    <div className="flex flex-wrap items-center gap-2">
      <span className={free > 0 ? badge.neutral : badge.ok}>
        {confirmed.length}/{slots} {free > 0 ? `· ${free === 1 ? "falta 1" : `faltan ${free}`}` : "· completo"}
      </span>
      {waitlist.length > 0 && <span className={badge.warn}>{waitlist.length} en espera</span>}
      {joined && !inWaitlist && <span className={badge.ok}>✓ Vas</span>}
      {inWaitlist && <span className={badge.warn}>En espera #{myIndex - slots + 1}</span>}
    </div>
  );

  const button = me && !closedReason && (
    <button
      type="button"
      onClick={onToggle}
      aria-busy={isPending}
      className={`w-full ${joined ? btn.secondary : btn.primary}`}
    >
      {joined ? "Borrarme" : free > 0 ? "Apuntarme" : "Apuntarme a la lista de espera"}
    </button>
  );

  const errorMsg = error && (
    <p role="alert" className="text-sm text-danger">
      {error}
    </p>
  );

  if (variant === "compact") {
    return (
      <div className="space-y-3">
        {status}
        {button}
        {errorMsg}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {status}
      <ol className="grid grid-cols-2 gap-2">
        {Array.from({ length: slots }, (_, i) => {
          const s = confirmed[i];
          const isMe = s && me && s.player_id === me.id;
          return (
            <li
              key={s?.player_id ?? `libre-${i}`}
              className={`flex h-11 items-center gap-2 rounded-xl border px-3 text-sm ${
                s ? (isMe ? "border-accent bg-accent-soft font-semibold" : "border-line bg-card") : "border-dashed border-line text-muted"
              }`}
            >
              <span className="w-4 text-xs text-muted">{i + 1}</span>
              <span className="truncate">{s ? s.name : "Libre"}</span>
            </li>
          );
        })}
      </ol>
      {waitlist.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-muted">Lista de espera</h3>
          <ol className="space-y-1 text-sm">
            {waitlist.map((s, i) => (
              <li key={s.player_id} className={me && s.player_id === me.id ? "font-semibold" : ""}>
                {i + 1}. {s.name}
              </li>
            ))}
          </ol>
        </div>
      )}
      {button}
      {closedReason && <p className="text-sm text-muted">{closedReason}</p>}
      {errorMsg}
    </div>
  );
}
