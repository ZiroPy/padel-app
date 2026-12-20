import Link from "next/link";
import { connection } from "next/server";
import { PlayerForm } from "@/components/PlayerForm";
import { card } from "@/components/ui";
import { requireAdmin } from "@/server/auth";
import { listPlayers } from "@/server/queries";

export const metadata = { title: "Admin" };

export default async function AdminPage() {
  await connection();
  await requireAdmin();
  const players = await listPlayers({ includeInactive: true });

  return (
    <div className="space-y-5 pt-2">
      <Link href="/yo" className="text-sm text-muted">
        ‹ Yo
      </Link>
      <h1 className="text-2xl font-bold">Admin · Jugadores</h1>

      <section className={card}>
        <h2 className="mb-3 font-semibold">Nuevo jugador</h2>
        <PlayerForm />
        <p className="mt-3 text-xs text-muted">
          El nivel (1-5) solo fija los puntos de partida del ranking: 850 · 925 · 1000 · 1075 · 1150. Luego manda el Elo.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Jugadores ({players.length})</h2>
        {players.map((p) => (
          <div key={p.id} className={`${card} ${p.active ? "" : "opacity-60"}`}>
            <PlayerForm player={p} />
          </div>
        ))}
        <p className="text-xs text-muted">
          Desactivar a alguien lo oculta de «¿Quién eres?» sin borrar sus partidos.
        </p>
      </section>
    </div>
  );
}
