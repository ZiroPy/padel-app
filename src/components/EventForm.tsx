"use client";
import { useActionState } from "react";
import { TIME_SLOTS } from "@/lib/events";
import type { ActionResult, TimeSlot } from "@/lib/types";
import { btn, input, label } from "./ui";

type Plan = { day: string; time_slot: TimeSlot; notes: string };
type Details = { time: string; venue: string; slots: 4 | 8; duration: number };

type Props = {
  action: (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;
  submitLabel: string;
  id?: string;
  /** Día, franja y notas (crear / editar). */
  plan?: Plan;
  /** Hora, club, plazas y duración (confirmar / editar una confirmada). */
  details?: Details;
  venues?: string[];
  showJoinMe?: boolean;
  /** Gente disponible ahora mismo (para avisar al confirmar si sobra o falta). */
  available?: number;
};

const radioCard =
  "flex h-12 cursor-pointer items-center justify-center rounded-xl border border-line bg-card font-semibold has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-accent";

export function EventForm({ action, submitLabel, id, plan, details, venues = [], showJoinMe, available }: Props) {
  const [state, formAction, pending] = useActionState(action, null);

  return (
    <form action={formAction} className="space-y-4">
      {id && <input type="hidden" name="id" value={id} />}

      {plan && (
        <>
          <div>
            <label htmlFor="day" className={label}>
              Día
            </label>
            <input id="day" name="day" type="date" required defaultValue={plan.day} className={input} />
          </div>

          <fieldset>
            <legend className={label}>Franja</legend>
            <div className="grid grid-cols-3 gap-2">
              {TIME_SLOTS.map((s) => (
                <label key={s.value} className={radioCard}>
                  <input
                    type="radio"
                    name="time_slot"
                    value={s.value}
                    required
                    defaultChecked={plan.time_slot === s.value}
                    className="sr-only"
                  />
                  {s.label}
                </label>
              ))}
            </div>
          </fieldset>
        </>
      )}

      {details && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="time" className={label}>
                Hora
              </label>
              <input id="time" name="time" type="time" step={900} required defaultValue={details.time} className={input} />
            </div>
            <div>
              <label htmlFor="duration" className={label}>
                Duración
              </label>
              <select id="duration" name="duration" defaultValue={details.duration} className={input}>
                <option value={60}>60 min</option>
                <option value={90}>90 min</option>
                <option value={120}>120 min</option>
              </select>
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
              defaultValue={details.venue}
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
                <label key={n} className={radioCard}>
                  <input type="radio" name="slots" value={n} defaultChecked={details.slots === n} className="sr-only" />
                  {n} · {n === 4 ? "1 pista" : "2 pistas"}
                </label>
              ))}
            </div>
            {available !== undefined && (
              <p className="mt-2 text-sm text-muted">
                Hay {available} {available === 1 ? "disponible" : "disponibles"}. Si sobra gente, juegan los primeros en
                apuntarse y el resto queda de reserva.
              </p>
            )}
          </fieldset>
        </>
      )}

      {plan && (
        <div>
          <label htmlFor="notes" className={label}>
            Notas (opcional)
          </label>
          <textarea
            id="notes"
            name="notes"
            maxLength={300}
            rows={2}
            defaultValue={plan.notes}
            placeholder="Ej.: mejor a partir de las 18:00"
            className={`${input} h-auto py-2`}
          />
        </div>
      )}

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
