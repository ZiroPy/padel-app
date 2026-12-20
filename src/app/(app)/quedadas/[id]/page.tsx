import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminSignupControls, CancelEventButton } from "@/components/EventAdminControls";
import { SignupPanel } from "@/components/SignupPanel";
import { badge, btn, card } from "@/components/ui";
import { formatEndTime, formatLong } from "@/lib/dates";
import { signupClosedReason } from "@/lib/events";
import { splitSignups } from "@/lib/signups";
import { buildEventMessage, whatsappUrl } from "@/lib/whatsapp";
import { getCurrentPlayer, isAdmin } from "@/server/auth";
import { getEvent, listPlayers } from "@/server/queries";
import { groupLinkTo, requestNow, withNames } from "@/server/view";

export const metadata = { title: "Quedada" };

export default async function EventPage({ params }: PageProps<"/quedadas/[id]">) {
  const now = await requestNow();
  const { id } = await params;
  const [event, players, me, admin] = await Promise.all([
    getEvent(id),
    listPlayers({ includeInactive: true }),
    getCurrentPlayer(),
    isAdmin(),
  ]);
  if (!event) notFound();

  const signups = withNames(event.signups, players);
  const { confirmed, waitlist } = splitSignups(signups, event.slots);
  const cancelled = event.status === "cancelled";
  const canManage = admin || (!!me && event.created_by === me.id);
  const creator = players.find((p) => p.id === event.created_by);

  const message = buildEventMessage({
    startsAt: event.starts_at,
    durationMin: event.duration_min,
    venue: event.venue,
    slots: event.slots,
    cancelled,
    confirmed: confirmed.map((s) => s.name),
    waitlist: waitlist.map((s) => s.name),
    link: await groupLinkTo(`/quedadas/${event.id}`),
  });

  return (
    <div className="space-y-5 pt-2">
      <Link href="/" className="text-sm text-muted">
        ‹ Quedadas
      </Link>

      <header className="space-y-1">
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-2xl font-bold first-letter:uppercase">{formatLong(event.starts_at)}</h1>
          {cancelled && <span className={badge.danger}>Cancelada</span>}
        </div>
        <p className="text-muted">
          📍 {event.venue} · hasta las {formatEndTime(event.starts_at, event.duration_min)}
        </p>
        {event.notes && <p className="text-sm">📝 {event.notes}</p>}
        {creator && <p className="text-xs text-muted">Creada por {creator.name}</p>}
      </header>

      <section className={card}>
        <h2 className="mb-3 font-semibold">Jugadores</h2>
        <SignupPanel
          eventId={event.id}
          slots={event.slots}
          signups={signups}
          me={me && { id: me.id, name: me.name }}
          closedReason={signupClosedReason(event, now)}
          variant="full"
        />
      </section>

      <a href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer" className={`w-full ${btn.whatsapp}`}>
        Compartir en WhatsApp
      </a>

      {!cancelled && confirmed.length === event.slots && (
        <section className={`${card} text-sm text-muted`}>
          ✅ Quedada completa. Las parejas equilibradas llegarán en la fase 3.
        </section>
      )}

      {canManage && (
        <section className="space-y-3">
          <div className="flex gap-3">
            <Link href={`/quedadas/${event.id}/editar`} className={`${btn.secondary} flex-1`}>
              Editar
            </Link>
            <CancelEventButton eventId={event.id} cancelled={cancelled} />
          </div>
          {admin && !cancelled && (
            <div className={card}>
              <h2 className="mb-2 text-sm font-semibold text-muted">Admin · apuntar o borrar a otro</h2>
              <AdminSignupControls
                eventId={event.id}
                players={players.filter((p) => p.active).map((p) => ({ id: p.id, name: p.name }))}
                signedIds={signups.map((s) => s.player_id)}
              />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
