import Link from "next/link";
import { EventForm } from "@/components/EventForm";
import { todayInMadrid } from "@/lib/dates";
import { createEvent } from "@/server/actions/events";
import { getCurrentPlayer } from "@/server/auth";
import { requestNow } from "@/server/view";

export const metadata = { title: "Nueva quedada" };

export default async function NewEventPage() {
  const now = await requestNow();
  const me = await getCurrentPlayer();

  return (
    <div className="space-y-5 pt-2">
      <Link href="/" className="text-sm text-muted">
        ‹ Quedadas
      </Link>
      <div>
        <h1 className="text-2xl font-bold">Nueva quedada</h1>
        <p className="text-sm text-muted">
          Solo el día y la franja. La hora, el club y las plazas se deciden al confirmar, cuando se sepa cuántos sois.
        </p>
      </div>
      <EventForm
        action={createEvent}
        submitLabel="Crear y buscar gente"
        showJoinMe={!!me}
        plan={{ day: todayInMadrid(new Date(now)), time_slot: "tarde", notes: "" }}
      />
    </div>
  );
}
