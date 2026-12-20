import Link from "next/link";
import { notFound } from "next/navigation";
import { RatingChart, type ChartPoint } from "@/components/RatingChart";
import { badge, btn, card } from "@/components/ui";
import { formatDayOf } from "@/lib/dates";
import { formatSets, setsFromSide } from "@/lib/score";
import {
  bestPartner,
  currentStreak,
  formatDelta,
  formatStreak,
  nemesis,
  outcomeFor,
  playerRecord,
  rankingTable,
  sideOf,
  winPct,
  type Record3,
} from "@/lib/stats";
import { getCurrentPlayer } from "@/server/auth";
import { confirmedStatMatches, getPlayer, listPlayers, ratingHistoryOf } from "@/server/queries";
import { applyAutoConfirm } from "@/server/results";
import { requestNow } from "@/server/view";

export const metadata = { title: "Jugador" };

const OUTCOME = {
  W: { label: "V", className: badge.ok },
  D: { label: "E", className: badge.neutral },
  L: { label: "D", className: badge.danger },
} as const;

const recordText = (r: Record3) => `${r.wins}V · ${r.draws}E · ${r.losses}D`;

export default async function PlayerPage({ params }: PageProps<"/jugadores/[id]">) {
  const now = await requestNow();
  const { id } = await params;
  await applyAutoConfirm(now);
  const [player, players, allMatches, history, me] = await Promise.all([
    getPlayer(id),
    listPlayers({ includeInactive: true }),
    confirmedStatMatches(),
    ratingHistoryOf(id),
    getCurrentPlayer(),
  ]);
  if (!player) notFound();

  const nameOf = (pid: string) => players.find((p) => p.id === pid)?.name ?? "¿?";
  const position = rankingTable(
    players.filter((p) => p.active),
    allMatches,
  ).find((r) => r.id === id)?.position;
  const mine = allMatches.filter((m) => sideOf(m, id));
  const record = playerRecord(mine, id);
  const streak = currentStreak(mine, id);
  const partner = bestPartner(mine, id);
  const rival = nemesis(mine, id);
  const deltaOf = new Map(history.map((h) => [h.match_id, h.delta]));

  const points: ChartPoint[] = [
    { label: "Inicio", rating: player.initial_rating, delta: null },
    ...history.map((h) => ({ label: formatDayOf(h.played_at), rating: h.rating_after, delta: h.delta })),
  ];

  return (
    <div className="space-y-5 pt-2">
      <Link href="/ranking" className="text-sm text-muted">
        ‹ Ranking
      </Link>

      <header>
        <h1 className="text-2xl font-bold">
          {player.name}
          {me?.id === id && <span className="ml-2 text-base font-normal text-muted">(tú)</span>}
        </h1>
        <p className="text-muted">
          {position ? `${position}.º del ranking` : player.active ? "Aún sin posición" : "Jugador inactivo"}
        </p>
      </header>

      <section className="grid grid-cols-3 gap-3 text-center">
        <div className={card}>
          <p className="text-2xl font-bold tabular-nums">{Math.round(player.rating)}</p>
          <p className="text-xs text-muted">puntos</p>
        </div>
        <div className={card}>
          <p className="text-2xl font-bold tabular-nums">{record.played ? `${winPct(record)}%` : "–"}</p>
          <p className="text-xs text-muted">victorias</p>
        </div>
        <div className={card}>
          <p className="text-2xl font-bold tabular-nums">{formatStreak(streak)}</p>
          <p className="text-xs text-muted">racha</p>
        </div>
      </section>
      <p className="-mt-2 text-center text-sm text-muted">
        {record.played} partidos · {recordText(record)}
      </p>

      {history.length > 0 && (
        <section className={card}>
          <h2 className="mb-2 font-semibold">Evolución</h2>
          <RatingChart points={points} start={player.initial_rating} />
        </section>
      )}

      <section className="grid grid-cols-2 gap-3">
        <div className={card}>
          <p className="text-xs text-muted">🤝 Mejor compañero</p>
          {partner ? (
            <Link href={`/cara-a-cara?a=${id}&b=${partner.id}`} className="block">
              <p className="mt-1 font-semibold">{nameOf(partner.id)}</p>
              <p className="text-xs text-muted">
                {winPct(partner.record)}% en {partner.record.played} partidos
              </p>
            </Link>
          ) : (
            <p className="mt-1 text-sm text-muted">Hace falta jugar 3 partidos con alguien</p>
          )}
        </div>
        <div className={card}>
          <p className="text-xs text-muted">😈 Bestia negra</p>
          {rival ? (
            <Link href={`/cara-a-cara?a=${id}&b=${rival.id}`} className="block">
              <p className="mt-1 font-semibold">{nameOf(rival.id)}</p>
              <p className="text-xs text-muted">
                {rival.record.losses} derrotas en {rival.record.played} partidos
              </p>
            </Link>
          ) : (
            <p className="mt-1 text-sm text-muted">Nadie (de momento)</p>
          )}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Partidos</h2>
        {mine.length === 0 && <p className={`${card} text-sm text-muted`}>Todavía no hay partidos confirmados.</p>}
        {[...mine].reverse().map((m) => {
          const side = sideOf(m, id)!;
          const o = OUTCOME[outcomeFor(m, id)!];
          const delta = deltaOf.get(m.id);
          return (
            <Link key={m.id} href={`/partidos/${m.id}`} className={`${card} flex items-center gap-3 py-3`}>
              <span className={`${o.className} w-7 text-center`}>{o.label}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">
                  con <span className="font-medium">{nameOf(side.partner)}</span>
                  <span className="text-muted"> vs </span>
                  {nameOf(side.rivals[0])} y {nameOf(side.rivals[1])}
                </p>
                <p className="text-xs text-muted">
                  {formatDayOf(m.played_at)}
                  {m.sets ? ` · ${formatSets(setsFromSide(m.sets, side.team))}` : ""}
                </p>
              </div>
              {delta !== undefined && (
                <span className="text-sm tabular-nums text-muted">
                  {formatDelta(delta)}
                </span>
              )}
            </Link>
          );
        })}
      </section>

      <Link href={`/cara-a-cara?a=${id}`} className={`w-full ${btn.secondary}`}>
        ⚔️ Comparar con otro jugador
      </Link>
    </div>
  );
}
