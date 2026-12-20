import Link from "next/link";
import { btn, card, input, label } from "@/components/ui";
import { formatDayOf } from "@/lib/dates";
import { formatSets, setsFromSide } from "@/lib/score";
import { headToHead, outcomeFor, sideOf } from "@/lib/stats";
import { getCurrentPlayer } from "@/server/auth";
import { confirmedStatMatches, listPlayers } from "@/server/queries";
import { requestNow } from "@/server/view";

export const metadata = { title: "Cara a cara" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function HeadToHeadPage({ searchParams }: PageProps<"/cara-a-cara">) {
  await requestNow();
  const sp = await searchParams;
  const [players, matches, me] = await Promise.all([
    listPlayers({ includeInactive: true }),
    confirmedStatMatches(),
    getCurrentPlayer(),
  ]);
  const ids = new Set(players.map((p) => p.id));
  const a = ids.has(one(sp.a)) ? one(sp.a) : (me?.id ?? "");
  const b = ids.has(one(sp.b)) && one(sp.b) !== a ? one(sp.b) : "";
  const nameOf = (pid: string) => players.find((p) => p.id === pid)?.name ?? "¿?";
  const choices = players.filter((p) => p.active || p.id === a || p.id === b);
  const h2h = a && b ? headToHead(matches, a, b) : null;

  return (
    <div className="space-y-5 pt-2">
      <Link href="/ranking" className="text-sm text-muted">
        ‹ Ranking
      </Link>
      <h1 className="text-2xl font-bold">Cara a cara</h1>

      {/* Formulario GET: funciona sin JavaScript y la URL se puede compartir */}
      <form className={`${card} space-y-3`}>
        <div className="grid grid-cols-2 gap-3">
          {(["a", "b"] as const).map((key) => (
            <div key={key}>
              <label htmlFor={key} className={label}>
                {key === "a" ? "Jugador" : "Contra / con"}
              </label>
              <select id={key} name={key} defaultValue={key === "a" ? a : b} className={input} required>
                <option value="">Elige…</option>
                {choices.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
        <button type="submit" className={`w-full ${btn.primary}`}>
          Comparar
        </button>
      </form>

      {h2h && h2h.matches.length === 0 && (
        <p className={`${card} text-center text-sm text-muted`}>
          {nameOf(a)} y {nameOf(b)} aún no han coincidido en ningún partido confirmado.
        </p>
      )}

      {h2h && h2h.matches.length > 0 && (
        <>
          <section className={`${card} space-y-1 text-center`}>
            <p className="text-xs text-muted">Como rivales · {h2h.asRivals.played} partidos</p>
            <div className="flex items-center justify-center gap-4">
              <p className="flex-1 text-right font-semibold">{nameOf(a)}</p>
              <p className="font-mono text-3xl font-bold tabular-nums">
                {h2h.asRivals.winsP1}–{h2h.asRivals.winsP2}
              </p>
              <p className="flex-1 text-left font-semibold">{nameOf(b)}</p>
            </div>
            {h2h.asRivals.draws > 0 && <p className="text-xs text-muted">y {h2h.asRivals.draws} empates</p>}
          </section>

          <section className={`${card} text-center`}>
            <p className="text-xs text-muted">Como pareja · {h2h.asPartners.played} partidos</p>
            <p className="mt-1 font-semibold">
              {h2h.asPartners.played
                ? `${h2h.asPartners.wins}V · ${h2h.asPartners.draws}E · ${h2h.asPartners.losses}D`
                : "Nunca han jugado juntos"}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-semibold">Partidos en que coincidieron</h2>
            {h2h.matches.map((m) => {
              const s1 = sideOf(m, a)!;
              const together = s1.partner === b;
              const o = outcomeFor(m, a)!;
              const result = o === "D" ? "Empate" : together ? (o === "W" ? "Ganaron" : "Perdieron") : `Ganó ${nameOf(o === "W" ? a : b)}`;
              return (
                <Link key={m.id} href={`/partidos/${m.id}`} className={`${card} block py-3`}>
                  <p className="text-sm">
                    <span className="font-medium">{result}</span>
                    <span className="text-muted"> · {together ? "juntos" : "rivales"}</span>
                  </p>
                  <p className="text-xs text-muted">
                    {formatDayOf(m.played_at)} · {nameOf(a)} y {nameOf(s1.partner)} vs {nameOf(s1.rivals[0])} y{" "}
                    {nameOf(s1.rivals[1])}
                    {m.sets ? ` · ${formatSets(setsFromSide(m.sets, s1.team))}` : ""}
                  </p>
                </Link>
              );
            })}
          </section>
        </>
      )}
    </div>
  );
}
