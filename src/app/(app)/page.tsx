import Link from "next/link";
import { SignupPanel } from "@/components/SignupPanel";
import { badge, btn, card } from "@/components/ui";
import { formatEventWhen, isUpcoming, signupClosedReason } from "@/lib/events";
import { getCurrentPlayer } from "@/server/auth";
import { listPlayers, listUpcomingEvents } from "@/server/queries";
import { requestNow, withNames } from "@/server/view";

export default async function HomePage() {
  const now = await requestNow();
  const [me, events, players] = await Promise.all([
    getCurrentPlayer(),
    listUpcomingEvents(new Date(now)),
    listPlayers({ includeInactive: true }),
  ]);
  const upcoming = events.filter((e) => isUpcoming(e, now));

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
