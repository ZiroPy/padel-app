import Link from "next/link";
import { btn, card } from "@/components/ui";
import { formatStreak, rankingTable } from "@/lib/stats";
import { getCurrentPlayer } from "@/server/auth";
import { confirmedStatMatches, listPlayers } from "@/server/queries";
import { applyAutoConfirm } from "@/server/results";
import { requestNow } from "@/server/view";

export const metadata = { title: "Ranking" };

export default async function RankingPage() {
  const now = await requestNow();
  await applyAutoConfirm(now);
  const [players, matches, me] = await Promise.all([listPlayers(), confirmedStatMatches(), getCurrentPlayer()]);
  const rows = rankingTable(players, matches);
  const nameOf = new Map(players.map((p) => [p.id, p.name]));

  return (
    <div className="space-y-5 pt-2">
      <h1 className="text-2xl font-bold">Ranking</h1>

      <section className={`${card} p-0`}>
        <table className="w-full text-sm">
          <thead className="text-xs text-muted">
            <tr className="border-b border-line">
              <th className="w-9 py-2 pl-3 text-left font-medium">#</th>
              <th className="py-2 text-left font-medium">Jugador</th>
              <th className="py-2 text-right font-medium">Pts</th>
              <th className="py-2 text-right font-medium" title="Partidos jugados">PJ</th>
              <th className="py-2 text-right font-medium" title="% de victorias">%V</th>
              <th className="py-2 pr-3 text-right font-medium">Racha</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const mine = r.id === me?.id;
              return (
                <tr key={r.id} className={`border-b border-line last:border-0 ${mine ? "bg-accent-soft" : ""}`}>
                  <td className="py-2.5 pl-3 tabular-nums text-muted">{r.position ?? "–"}</td>
                  <td className="py-2.5 font-medium">
                    <Link href={`/jugadores/${r.id}`} className="block">
                      {nameOf.get(r.id)}
                    </Link>
                  </td>
                  <td className="py-2.5 text-right font-semibold tabular-nums">{Math.round(r.rating)}</td>
                  <td className="py-2.5 text-right tabular-nums">{r.record.played}</td>
                  <td className="py-2.5 text-right tabular-nums">{r.record.played ? `${r.winPct}%` : "–"}</td>
                  <td
                    className={`py-2.5 pr-3 text-right tabular-nums ${r.streak?.type === "W" ? "text-accent" : r.streak?.type === "L" ? "text-danger" : ""}`}
                  >
                    {formatStreak(r.streak)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <p className="text-xs text-muted">
        Racha: V = victorias, D = derrotas, E = empates seguidos. Toca un nombre para ver su perfil. Quien aún no ha jugado
        sale al final, sin posición.
      </p>

      <Link href="/cara-a-cara" className={`w-full ${btn.secondary}`}>
        ⚔️ Cara a cara
      </Link>
    </div>
  );
}
