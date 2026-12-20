import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AdminSignupControls,
  CancelEventButton,
  ReopenEventButton,
} from "@/components/EventAdminControls";
import { MatchesSection } from "@/components/MatchesSection";
import { SignupPanel } from "@/components/SignupPanel";
import { badge, btn, card } from "@/components/ui";
import { formatEventWhen, signupClosedReason } from "@/lib/events";
import { canRearrange, sameRoster } from "@/lib/matches";
import { sortSignups } from "@/lib/signups";
import { buildEventMessage, whatsappUrl } from "@/lib/whatsapp";
import { getCurrentPlayer, isAdmin } from "@/server/auth";
import { getEvent, getEventMatches, listPlayers } from "@/server/queries";
import { applyAutoConfirm } from "@/server/results";
import { groupLinkTo, requestNow, toMatchView, withNames } from "@/server/view";

export const metadata = { title: "Quedada" };

export default async function EventPage({ params }: PageProps<"/quedadas/[id]">) {
  const now = await requestNow();
  const { id } = await params;
  await applyAutoConfirm(now);
  const [event, players, me, admin, matches] = await Promise.all([
    getEvent(id),
    listPlayers({ includeInactive: true }),
    getCurrentPlayer(),
    isAdmin(),
    getEventMatches(id),
  ]);
  if (!event) notFound();

  const signups = sortSignups(withNames(event.signups, players));
  const cancelled = event.status === "cancelled";
  const confirmed = event.status === "confirmed";
  const closedReason = signupClosedReason(event, now);
  const canManage = admin || (!!me && event.created_by === me.id);
  const creator = players.find((p) => p.id === event.created_by);

  // Partidos: cuando está confirmada y con todos los que juegan
  const roster = confirmed && event.slots ? signups.slice(0, event.slots).map((s) => s.player_id) : [];
  const full = confirmed && event.slots !== null && roster.length === event.slots;
  const canArrange =
    full &&
    canRearrange(matches) &&
    (admin || (!!me && (event.created_by === me.id || roster.includes(me.id))));

  const message = buildEventMessage({
    status: event.status,
    day: event.day,
    timeSlot: event.time_slot,
    startsAt: event.starts_at,
    durationMin: event.duration_min,
    venue: event.venue,
    slots: event.slots,
    players: signups.map((s) => ({ name: s.name, note: s.note })),
    link: await groupLinkTo(`/quedadas/${event.id}`),
  });

  return (
    <div className="space-y-5 pt-2">
      <Link href="/" className="text-sm text-muted">
        ‹ Quedadas
      </Link>

      <header className="space-y-1">
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-2xl font-bold first-letter:uppercase">{formatEventWhen(event, "long")}</h1>
          {cancelled ? (
            <span className={badge.danger}>Cancelada</span>
          ) : confirmed ? (
            <span className={badge.ok}>Confirmada</span>
          ) : (
            <span className={badge.warn}>Buscando gente</span>
          )}
        </div>
        {confirmed ? (
          <p className="text-muted">📍 {event.venue}</p>
        ) : (
          !cancelled && (
            <p className="text-muted">
              Hora y club por decidir.{" "}
              {creator ? `${creator.name} confirmará` : "Se confirmarán"} cuando se sepa cuántos sois.
            </p>
          )
        )}
        {event.notes && <p className="text-sm">📝 {event.notes}</p>}
        {creator && <p className="text-xs text-muted">Propuesta por {creator.name}</p>}
      </header>

      <section className={card}>
        <h2 className="mb-3 font-semibold">{confirmed ? "Jugadores" : "¿Quién puede?"}</h2>
        <SignupPanel
          eventId={event.id}
          slots={confirmed ? event.slots : null}
          signups={signups}
          me={me && { id: me.id, name: me.name }}
          closedReason={closedReason}
          variant="full"
        />
      </section>

      {canManage && !cancelled && !confirmed && !closedReason && (
        <Link href={`/quedadas/${event.id}/confirmar`} className={`w-full ${btn.primary}`}>
          ✅ Confirmar hora, club y plazas
        </Link>
      )}

      <a href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer" className={`w-full ${btn.whatsapp}`}>
        Compartir en WhatsApp
      </a>

      {(full || matches.length > 0) && !cancelled && (
        <section className="space-y-3">
          <h2 className="font-semibold">Partidos</h2>
          <MatchesSection
            eventId={event.id}
            matches={matches.map((m) => toMatchView(m, players))}
            canArrange={canArrange}
            stale={matches.length > 0 && !sameRoster(matches, roster)}
            meId={me?.id ?? null}
          />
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
          {confirmed && !closedReason && <ReopenEventButton eventId={event.id} />}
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
