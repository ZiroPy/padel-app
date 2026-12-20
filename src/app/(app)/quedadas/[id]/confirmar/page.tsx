import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { EventForm } from "@/components/EventForm";
import { formatEventWhen, suggestedSlots, timeSlotInfo } from "@/lib/events";
import { formatTime } from "@/lib/dates";
import { confirmEvent } from "@/server/actions/events";
import { getCurrentPlayer, isAdmin } from "@/server/auth";
import { getEvent, recentVenues } from "@/server/queries";
import { requestNow } from "@/server/view";

export const metadata = { title: "Confirmar quedada" };

export default async function ConfirmEventPage({ params }: PageProps<"/quedadas/[id]/confirmar">) {
  await requestNow();
  const { id } = await params;
  const [event, me, admin, venues] = await Promise.all([getEvent(id), getCurrentPlayer(), isAdmin(), recentVenues()]);
  if (!event) notFound();
  if ((!admin && event.created_by !== me?.id) || event.status === "cancelled") redirect(`/quedadas/${event.id}`);

  const available = event.signups.length;

  return (
    <div className="space-y-5 pt-2">
      <Link href={`/quedadas/${event.id}`} className="text-sm text-muted">
        ‹ Volver
      </Link>
      <div>
        <h1 className="text-2xl font-bold">Confirmar quedada</h1>
        <p className="text-muted first-letter:uppercase">{formatEventWhen(event, "long")}</p>
      </div>
      <EventForm
        action={confirmEvent}
        submitLabel="Confirmar"
        id={event.id}
        venues={venues}
        available={available}
        details={{
          time: event.starts_at ? formatTime(event.starts_at) : timeSlotInfo(event.time_slot).defaultTime,
          venue: event.venue ?? venues[0] ?? "",
          slots: event.slots ?? suggestedSlots(available),
          duration: event.duration_min,
        }}
      />
    </div>
  );
}
