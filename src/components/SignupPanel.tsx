"use client";
import { useOptimistic, useState, useTransition, type ReactNode } from "react";
import { setMySignup, setMySignupNote } from "@/server/actions/events";
import { sortSignups } from "@/lib/signups";
import type { SignupWithName } from "@/lib/types";
import { badge, btn, input } from "./ui";

type Props = {
  eventId: string;
  /** null = buscando gente (sin límite); 4 u 8 = confirmada. */
  slots: number | null;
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
      : [...current, { player_id: player.id, name: player.name, note: null, created_at: new Date().toISOString() }],
  );

  const sorted = sortSignups(list);
  const myIndex = me ? sorted.findIndex((s) => s.player_id === me.id) : -1;
  const mine = myIndex === -1 ? null : sorted[myIndex];
  const joined = mine !== null;

  function onToggle() {
    if (!me) return;
    setError(null);
    startTransition(async () => {
      toggleOptimistic(me);
      const result = await setMySignup(eventId, !joined);
      if (!result.ok) setError(result.error);
    });
  }

  // ---- Estado (chapas) ----
  let status: ReactNode;
  let buttonLabel: string;
  if (slots === null) {
    status = (
      <div className="flex flex-wrap items-center gap-2">
        <span className={badge.neutral}>
          {sorted.length} {sorted.length === 1 ? "disponible" : "disponibles"}
        </span>
        {joined && <span className={badge.ok}>✓ Puedes</span>}
      </div>
    );
    buttonLabel = joined ? "Ya no puedo" : "Puedo ir";
  } else {
    const playing = Math.min(sorted.length, slots);
    const reserve = sorted.length - playing;
    const free = slots - playing;
    const inReserve = joined && myIndex >= slots;
    status = (
      <div className="flex flex-wrap items-center gap-2">
        <span className={free > 0 ? badge.neutral : badge.ok}>
          {playing}/{slots} {free > 0 ? `· ${free === 1 ? "falta 1" : `faltan ${free}`}` : "· completo"}
        </span>
        {reserve > 0 && <span className={badge.warn}>{reserve} de reserva</span>}
        {joined && !inReserve && <span className={badge.ok}>✓ Juegas</span>}
        {inReserve && <span className={badge.warn}>Reserva #{myIndex - slots + 1}</span>}
      </div>
    );
    buttonLabel = joined ? "Borrarme" : free > 0 ? "Apuntarme" : "Apuntarme de reserva";
  }

  const button = me && !closedReason && (
    <button
      type="button"
      onClick={onToggle}
      aria-busy={isPending}
      className={`w-full ${joined ? btn.secondary : btn.primary}`}
    >
      {buttonLabel}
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

  const isMe = (s: SignupWithName) => !!me && s.player_id === me.id;
  const row = (s: SignupWithName, n: number) => (
    <li
      key={s.player_id}
      className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-sm ${
        isMe(s) ? "border-accent bg-accent-soft" : "border-line bg-card"
      }`}
    >
      <span className="w-4 shrink-0 text-xs text-muted">{n}</span>
      <span className={`truncate ${isMe(s) ? "font-semibold" : ""}`}>{s.name}</span>
      {s.note && <span className="truncate text-xs text-muted">· {s.note}</span>}
    </li>
  );

  return (
    <div className="space-y-4">
      {status}

      {slots === null ? (
        sorted.length > 0 ? (
          <ol className="space-y-2">{sorted.map((s, i) => row(s, i + 1))}</ol>
        ) : (
          <p className="text-sm text-muted">Aún no se ha apuntado nadie.</p>
        )
      ) : (
        <>
          <ol className="space-y-2">
            {Array.from({ length: slots }, (_, i) =>
              sorted[i] ? (
                row(sorted[i], i + 1)
              ) : (
                <li
                  key={`libre-${i}`}
                  className="flex h-11 items-center gap-2 rounded-xl border border-dashed border-line px-3 text-sm text-muted"
                >
                  <span className="w-4 text-xs">{i + 1}</span>
                  Libre
                </li>
              ),
            )}
          </ol>
          {sorted.length > slots && (
            <div>
              <h3 className="mb-2 text-sm font-semibold text-muted">Reserva</h3>
              <ol className="space-y-2">{sorted.slice(slots).map((s, i) => row(s, i + 1))}</ol>
            </div>
          )}
        </>
      )}

      {button}
      {mine && !closedReason && !isPending && (
        <NoteForm key={mine.note ?? ""} eventId={eventId} initial={mine.note ?? ""} />
      )}
      {closedReason && <p className="text-sm text-muted">{closedReason}</p>}
      {errorMsg}
    </div>
  );
}

/** Comentario corto junto a mi nombre ("desde las 19", "si salgo pronto"...). */
function NoteForm({ eventId, initial }: { eventId: string; initial: string }) {
  const [value, setValue] = useState(initial);
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const changed = value.trim() !== initial;

  return (
    <form
      className="space-y-1"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const r = await setMySignupNote(eventId, value);
          setMsg(r.ok ? "Guardado ✓" : r.error);
        });
      }}
    >
      <div className="flex gap-2">
        <input
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setMsg(null);
          }}
          maxLength={60}
          placeholder="Comentario (opcional): desde las 19…"
          aria-label="Tu comentario"
          className={`${input} h-10 min-w-0 flex-1 text-sm`}
        />
        {changed && (
          <button type="submit" disabled={pending} className={`${btn.small} shrink-0`}>
            {pending ? "…" : "Guardar"}
          </button>
        )}
      </div>
      {msg && <p className="text-xs text-muted">{msg}</p>}
    </form>
  );
}
