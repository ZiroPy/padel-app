"use client";
import { useState, useTransition } from "react";
import { reportResult } from "@/server/actions/matches";
import { summarize, validateSets, type SetScore } from "@/lib/score";
import { btn } from "./ui";

type Props = {
  matchId: string;
  teamA: string; // "Javi y Lucía"
  teamB: string;
  initial: SetScore[] | null;
  submitLabel: string;
  note?: string; // texto bajo el botón (p. ej. "Lo confirmará el equipo rival")
};

function Stepper({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const btnCls = "size-10 rounded-full border border-line bg-card text-xl font-bold active:scale-95 disabled:opacity-30";
  return (
    <div className="flex items-center justify-center gap-2" aria-label={label}>
      <button type="button" className={btnCls} onClick={() => onChange(value - 1)} disabled={value <= 0} aria-label={`Restar a ${label}`}>
        −
      </button>
      <span className="w-6 text-center text-2xl font-bold tabular-nums">{value}</span>
      <button type="button" className={btnCls} onClick={() => onChange(value + 1)} disabled={value >= 7} aria-label={`Sumar a ${label}`}>
        +
      </button>
    </div>
  );
}

/** Marcador set a set con botones grandes y el ganador calculado en directo. */
export function ScoreForm({ matchId, teamA, teamB, initial, submitLabel, note }: Props) {
  const [sets, setSets] = useState<SetScore[]>(initial?.length ? initial : [[0, 0]]);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const invalid = validateSets(sets);
  const summary = invalid ? null : summarize(sets);
  const winner = summary && (summary.result === "draw" ? "Empate" : `Ganan ${summary.result === "A" ? teamA : teamB}`);

  const update = (i: number, side: 0 | 1, v: number) => {
    setSaved(false);
    setSets((prev) => prev.map((s, j) => (j === i ? (side === 0 ? [v, s[1]] : [s[0], v]) : s)) as SetScore[]);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[3rem_1fr_1fr] items-center gap-y-3 text-center">
        <span />
        <span className="truncate px-1 text-sm font-semibold">{teamA}</span>
        <span className="truncate px-1 text-sm font-semibold">{teamB}</span>
        {sets.map((s, i) => (
          <div key={i} className="contents">
            <span className="text-left text-sm text-muted">Set {i + 1}</span>
            <Stepper value={s[0]} onChange={(v) => update(i, 0, v)} label={`${teamA}, set ${i + 1}`} />
            <Stepper value={s[1]} onChange={(v) => update(i, 1, v)} label={`${teamB}, set ${i + 1}`} />
          </div>
        ))}
      </div>

      <div className="flex gap-3">
        {sets.length < 3 && (
          <button
            type="button"
            className={`${btn.small} flex-1`}
            onClick={() => {
              setSaved(false);
              setSets([...sets, [0, 0]]);
            }}
          >
            + Añadir set
          </button>
        )}
        {sets.length > 1 && (
          <button
            type="button"
            className={`${btn.small} flex-1`}
            onClick={() => {
              setSaved(false);
              setSets(sets.slice(0, -1));
            }}
          >
            Quitar último set
          </button>
        )}
      </div>

      <div className="rounded-xl bg-bg p-3 text-center text-sm">
        {invalid ? (
          <span className="text-muted">{invalid}</span>
        ) : (
          <>
            <span className="font-semibold">{winner}</span>
            {summary && !summary.complete && (
              <span className="block text-xs text-muted">
                Partido sin terminar: {summary.result === "draw" ? "igualados en sets y en el set en curso" : "cuenta quién iba por delante"}
              </span>
            )}
          </>
        )}
      </div>

      <button
        type="button"
        disabled={!!invalid || pending}
        className={`w-full ${btn.primary}`}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const r = await reportResult(matchId, sets);
            if (r.ok) setSaved(true);
            else setError(r.error);
          })
        }
      >
        {pending ? "Guardando…" : submitLabel}
      </button>
      {saved && <p className="text-center text-sm text-accent">Guardado ✓</p>}
      {error && <p className="text-center text-sm text-danger">{error}</p>}
      {note && <p className="text-center text-xs text-muted">{note}</p>}
    </div>
  );
}
