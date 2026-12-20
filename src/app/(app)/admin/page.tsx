import Link from "next/link";
import { connection } from "next/server";
import { PlayerForm } from "@/components/PlayerForm";
import { btn, card } from "@/components/ui";
import { formatDay } from "@/lib/dates";
import { formatSets } from "@/lib/score";
import { recalculateRanking } from "@/server/actions/players";
import { requireAdmin } from "@/server/auth";
import { listPlayers, pendingMatches } from "@/server/queries";
import { teamLabel, toMatchView } from "@/server/view";

export const metadata = { title: "Admin" };

export default async function AdminPage() {
  await connection();
  await requireAdmin();
  const [players, pending] = await Promise.all([listPlayers({ includeInactive: true }), pendingMatches()]);

  return (
    <div className="space-y-5 pt-2">
      <Link href="/yo" className="text-sm text-muted">
        ‹ Yo
      </Link>
      <h1 className="text-2xl font-bold">Admin</h1>

      <section className={`${card} space-y-3`}>
        <h2 className="font-semibold">Resultados por confirmar ({pending.length})</h2>
        {pending.length === 0 ? (
          <p className="text-sm text-muted">No hay ninguno pendiente.</p>
        ) : (
          <ul className="divide-y divide-line">
            {pending.map((m) => {
              const v = toMatchView(m, players);
              return (
                <li key={m.id}>
                  <Link href={`/partidos/${m.id}`} className="block py-2 text-sm">
                    <span className="font-medium">
                      {teamLabel(v.a)} vs {teamLabel(v.b)}
                    </span>
                    <span className="block text-xs text-muted">
                      {formatDay(m.event.day)} · {formatSets(m.sets ?? [])}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <p className="text-xs text-muted">
          Desde cada partido puedes confirmarlo o corregirlo. Cualquier resultado confirmado también lo puedes corregir ahí.
        </p>
        <form action={recalculateRanking}>
          <button type="submit" className={`w-full ${btn.secondary}`}>
            🔄 Recalcular ranking
          </button>
        </form>
      </section>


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
