import Link from "next/link";
import { SignupPanel } from "@/components/SignupPanel";
import { badge, btn, card } from "@/components/ui";
import { formatEventWhen, isUpcoming, signupClosedReason } from "@/lib/events";
import { canConfirm } from "@/lib/matches";
import { formatSets } from "@/lib/score";
import { getCurrentPlayer } from "@/server/auth";
import { listPlayers, listUpcomingEvents, matchesOfPlayer } from "@/server/queries";
import { applyAutoConfirm } from "@/server/results";
import { requestNow, teamLabel, toMatchView, withNames } from "@/server/view";

export default async function HomePage() {
  const now = await requestNow();
  await applyAutoConfirm(now);
  const [me, events, players] = await Promise.all([
    getCurrentPlayer(),
    listUpcomingEvents(new Date(now)),
    listPlayers({ includeInactive: true }),
  ]);
  const upcoming = events.filter((e) => isUpcoming(e, now));

  // Tareas pendientes del jugador: confirmar resultados del rival o apuntar los suyos.
  const myOpenMatches = me ? await matchesOfPlayer(me.id, ["scheduled", "pending"]) : [];
  const tasks = myOpenMatches
    .filter((m) => m.event.status !== "cancelled")
    .flatMap((m) => {
      const v = toMatchView(m, players);
      const vs = `${teamLabel(v.a)} vs ${teamLabel(v.b)}`;
      if (m.status === "pending" && canConfirm(m, me!.id, false)) {
        return [{ id: m.id, title: "Confirma el resultado", detail: `${vs} · ${formatSets(m.sets ?? [])}` }];
      }
      const started = m.event.starts_at && new Date(m.event.starts_at).getTime() <= now;
      if (m.status === "scheduled" && started) return [{ id: m.id, title: "Apunta el resultado", detail: vs }];
      return [];
    });

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between pt-2">
        <div>
          <h1 className="text-2xl font-bold">Quedadas</h1>
          {me && <p className="text-sm text-muted">Hola, {me.name} 👋</p>}
        </div>
        <Link href="/quedadas/nueva" className={`${btn.primary} h-10 text-sm`}>
          + Nueva
        </Link>
      </header>

      {tasks.length > 0 && (
        <section className="space-y-2">
          {tasks.map((t) => (
            <Link key={t.id} href={`/partidos/${t.id}`} className="block rounded-2xl border border-warn bg-warn-soft p-3">
              <p className="font-semibold text-warn">⚠️ {t.title} ›</p>
              <p className="truncate text-sm">{t.detail}</p>
            </Link>
          ))}
        </section>
      )}

      {upcoming.length === 0 ? (
        <div className={`${card} text-center text-muted`}>
          <p className="text-4xl">🎾</p>
          <p className="mt-2">No hay quedadas a la vista.</p>
          <p className="text-sm">Propón un día y compártelo en el grupo.</p>
        </div>
      ) : (
        <ul className="space-y-4">
          {upcoming.map((event) => {
            const cancelled = event.status === "cancelled";
            const confirmed = event.status === "confirmed";
            return (
              <li key={event.id} className={`${card} ${cancelled ? "opacity-60" : ""}`}>
                <Link href={`/quedadas/${event.id}`} className="mb-3 block">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-lg font-semibold first-letter:uppercase">{formatEventWhen(event)}</p>
                    {cancelled ? (
                      <span className={badge.danger}>Cancelada</span>
                    ) : confirmed ? (
                      <span className={badge.ok}>Confirmada</span>
                    ) : (
                      <span className={badge.warn}>Buscando gente</span>
                    )}
                  </div>
                  <p className="text-sm text-muted">
                    {confirmed ? `📍 ${event.venue}` : "Hora y club por decidir"} · <span className="underline">Ver</span>
                  </p>
                </Link>
                {!cancelled && (
                  <SignupPanel
                    eventId={event.id}
                    slots={confirmed ? event.slots : null}
                    signups={withNames(event.signups, players)}
                    me={me && { id: me.id, name: me.name }}
                    closedReason={signupClosedReason(event, now)}
                    variant="compact"
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
