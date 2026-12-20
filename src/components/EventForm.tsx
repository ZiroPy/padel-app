"use client";
import { useActionState } from "react";
import type { ActionResult } from "@/lib/types";
import { btn, input, label } from "./ui";

type Props = {
  action: (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;
  venues: string[];
  defaults: { id?: string; date: string; time: string; venue: string; slots: 4 | 8; duration: number; notes: string };
  showJoinMe: boolean;
  submitLabel: string;
};

export function EventForm({ action, venues, defaults, showJoinMe, submitLabel }: Props) {
  const [state, formAction, pending] = useActionState(action, null);

  return (
    <form action={formAction} className="space-y-4">
      {defaults.id && <input type="hidden" name="id" value={defaults.id} />}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="date" className={label}>
            Día
          </label>
          <input id="date" name="date" type="date" required defaultValue={defaults.date} className={input} />
        </div>
        <div>
          <label htmlFor="time" className={label}>
            Hora
          </label>
          <input id="time" name="time" type="time" step={900} required defaultValue={defaults.time} className={input} />
        </div>
      </div>

      <div>
        <label htmlFor="venue" className={label}>
          Club / pista
        </label>
        <input
          id="venue"
          name="venue"
          required
          maxLength={80}
          list="venues"
          placeholder="Ej.: Club Norte, pistas 3 y 4"
          defaultValue={defaults.venue}
          className={input}
          autoComplete="off"
        />
        <datalist id="venues">
          {venues.map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
      </div>

      <fieldset>
        <legend className={label}>Plazas</legend>
        <div className="grid grid-cols-2 gap-3">
          {([4, 8] as const).map((n) => (
            <label
              key={n}
              className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-line bg-card font-semibold has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-accent"
            >
              <input type="radio" name="slots" value={n} defaultChecked={defaults.slots === n} className="sr-only" />
              {n} · {n === 4 ? "1 pista" : "2 pistas"}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="duration" className={label}>
          Duración
        </label>
        <select id="duration" name="duration" defaultValue={defaults.duration} className={input}>
          <option value={60}>60 min</option>
          <option value={90}>90 min</option>
          <option value={120}>120 min</option>
        </select>
      </div>

      <div>
        <label htmlFor="notes" className={label}>
          Notas (opcional)
        </label>
        <textarea
          id="notes"
          name="notes"
          maxLength={300}
          rows={2}
          defaultValue={defaults.notes}
          placeholder="Ej.: traigo bolas nuevas"
          className={`${input} h-auto py-2`}
        />
      </div>

      {showJoinMe && (
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" name="joinMe" defaultChecked className="size-5 accent-[var(--accent)]" />
          Apuntarme yo directamente
        </label>
      )}

      {state && !state.ok && (
        <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger">
          {state.error}
        </p>
      )}

      <button type="submit" disabled={pending} className={`w-full ${btn.primary}`}>
        {pending ? "Guardando…" : submitLabel}
      </button>
    </form>
  );
}
