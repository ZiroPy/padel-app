import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { EventForm } from "@/components/EventForm";
import { utcToMadridInputs } from "@/lib/dates";
import { updateEvent } from "@/server/actions/events";
import { getCurrentPlayer, isAdmin } from "@/server/auth";
import { getEvent, recentVenues } from "@/server/queries";

export const metadata = { title: "Editar quedada" };

export default async function EditEventPage({ params }: PageProps<"/quedadas/[id]/editar">) {
  await connection();
  const { id } = await params;
  const [event, me, admin, venues] = await Promise.all([getEvent(id), getCurrentPlayer(), isAdmin(), recentVenues()]);
  if (!event) notFound();
  if (!admin && event.created_by !== me?.id) redirect(`/quedadas/${event.id}`);

  const { date, time } = utcToMadridInputs(event.starts_at);

  return (
    <div className="space-y-5 pt-2">
      <Link href={`/quedadas/${event.id}`} className="text-sm text-muted">
        ‹ Volver
      </Link>
      <h1 className="text-2xl font-bold">Editar quedada</h1>
      <EventForm
        action={updateEvent}
        venues={venues}
        showJoinMe={false}
        submitLabel="Guardar cambios"
        defaults={{
          id: event.id,
          date,
          time,
          venue: event.venue,
          slots: event.slots,
          duration: event.duration_min,
          notes: event.notes ?? "",
        }}
      />
      {event.slots === 8 && (
        <p className="text-xs text-muted">
          Si bajas de 8 a 4 plazas, los últimos en apuntarse pasan a la lista de espera.
        </p>
      )}
    </div>
  );
}
