import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { EventForm } from "@/components/EventForm";
import { formatTime } from "@/lib/dates";
import { updateEvent } from "@/server/actions/events";
import { getCurrentPlayer, isAdmin } from "@/server/auth";
import { getEvent, recentVenues } from "@/server/queries";
import { requestNow } from "@/server/view";

export const metadata = { title: "Editar quedada" };

export default async function EditEventPage({ params }: PageProps<"/quedadas/[id]/editar">) {
  await requestNow();
  const { id } = await params;
  const [event, me, admin, venues] = await Promise.all([getEvent(id), getCurrentPlayer(), isAdmin(), recentVenues()]);
  if (!event) notFound();
  if (!admin && event.created_by !== me?.id) redirect(`/quedadas/${event.id}`);

  const confirmed = !!(event.starts_at && event.venue && event.slots);

  return (
    <div className="space-y-5 pt-2">
      <Link href={`/quedadas/${event.id}`} className="text-sm text-muted">
        ‹ Volver
      </Link>
      <h1 className="text-2xl font-bold">Editar quedada</h1>
      <EventForm
        action={updateEvent}
        submitLabel="Guardar cambios"
        id={event.id}
        venues={venues}
        plan={{ day: event.day, time_slot: event.time_slot, notes: event.notes ?? "" }}
        details={
          confirmed
            ? { time: formatTime(event.starts_at!), venue: event.venue!, slots: event.slots!, duration: event.duration_min }
            : undefined
        }
      />
      {confirmed && event.slots === 8 && (
        <p className="text-xs text-muted">Si bajas de 8 a 4 plazas, los últimos en apuntarse pasan a reserva.</p>
      )}
    </div>
  );
}
