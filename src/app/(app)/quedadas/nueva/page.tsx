import Link from "next/link";
import { connection } from "next/server";
import { EventForm } from "@/components/EventForm";
import { todayInMadrid } from "@/lib/dates";
import { createEvent } from "@/server/actions/events";
import { getCurrentPlayer } from "@/server/auth";
import { recentVenues } from "@/server/queries";

export const metadata = { title: "Nueva quedada" };

export default async function NewEventPage() {
  await connection();
  const [me, venues] = await Promise.all([getCurrentPlayer(), recentVenues()]);

  return (
    <div className="space-y-5 pt-2">
      <Link href="/" className="text-sm text-muted">
        ‹ Quedadas
      </Link>
      <h1 className="text-2xl font-bold">Nueva quedada</h1>
      <EventForm
        action={createEvent}
        venues={venues}
        showJoinMe={!!me}
        submitLabel="Crear quedada"
        defaults={{ date: todayInMadrid(), time: "19:00", venue: venues[0] ?? "", slots: 4, duration: 90, notes: "" }}
      />
    </div>
  );
}
