import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmResultButton } from "@/components/ConfirmResultButton";
import { ScoreForm } from "@/components/ScoreForm";
import { badge, card } from "@/components/ui";
import { formatEventWhen } from "@/lib/events";
import { AUTO_CONFIRM_HOURS, canConfirm, canReport, teamOf } from "@/lib/matches";
import { formatSets, summarize } from "@/lib/score";
import { getCurrentPlayer, isAdmin } from "@/server/auth";
import { getMatch, listPlayers } from "@/server/queries";
import { applyAutoConfirm } from "@/server/results";
import { requestNow, teamLabel, toMatchView } from "@/server/view";

export const metadata = { title: "Partido" };

export default async function MatchPage({ params }: PageProps<"/partidos/[id]">) {
  const now = await requestNow();
  const { id } = await params;
  await applyAutoConfirm(now);
  const [match, players, me, admin] = await Promise.all([
    getMatch(id),
    listPlayers({ includeInactive: true }),
    getCurrentPlayer(),
    isAdmin(),
  ]);
  if (!match) notFound();

  const view = toMatchView(match, players);
  const teamA = teamLabel(view.a);
  const teamB = teamLabel(view.b);
  const nameOf = (pid: string | null) => players.find((p) => p.id === pid)?.name ?? "el admin";
  const myTeam = teamOf(match, me?.id);
  const started = !match.event.starts_at || new Date(match.event.starts_at).getTime() <= now;
  const mayReport = canReport(match, me?.id ?? null, admin) && match.event.status !== "cancelled" && (started || admin);
  const mayConfirm = canConfirm(match, me?.id ?? null, admin);
  const summary = match.sets ? summarize(match.sets) : null;

  const autoConfirmAt =
    match.status === "pending" && match.reported_at
      ? new Date(match.reported_at).getTime() + AUTO_CONFIRM_HOURS * 3600_000
      : null;
  const hoursLeft = autoConfirmAt ? Math.max(1, Math.ceil((autoConfirmAt - now) / 3600_000)) : null;

  return (
    <div className="space-y-5 pt-2">
      <Link href={`/quedadas/${match.event_id}`} className="text-sm text-muted">
        ‹ Quedada
      </Link>

      <header>
        <h1 className="text-2xl font-bold">Pista {match.court}</h1>
        <p className="text-muted first-letter:uppercase">
          {formatEventWhen(match.event, "long")}
          {match.event.venue ? ` · ${match.event.venue}` : ""}
        </p>
      </header>

      <section className={`${card} space-y-3`}>
        <div className="flex items-center gap-3 text-center">
          <p className={`flex-1 font-semibold ${match.result === "A" ? "text-accent" : ""} ${myTeam === "A" ? "underline" : ""}`}>
            {teamA}
          </p>
          <span className="text-xs font-bold text-muted">VS</span>
          <p className={`flex-1 font-semibold ${match.result === "B" ? "text-accent" : ""} ${myTeam === "B" ? "underline" : ""}`}>
            {teamB}
          </p>
        </div>
        <p className="text-center text-xs text-muted">Diferencia de nivel: {Math.round(view.imbalance)} pts</p>

        {match.sets && summary && (
          <div className="space-y-2 rounded-xl bg-bg p-3 text-center">
            <p className="font-mono text-2xl font-bold">{formatSets(match.sets)}</p>
            <p className="text-sm font-semibold">
              {summary.result === "draw" ? "Empate" : `Ganan ${summary.result === "A" ? teamA : teamB}`}
              {!summary.complete && <span className="font-normal text-muted"> · sin terminar</span>}
            </p>
            {match.status === "pending" ? (
              <p className="text-xs text-muted">
                <span className={badge.warn}>Por confirmar</span> Lo apuntó {nameOf(match.reported_by)}. Lo tiene que
                confirmar alguien del otro equipo (o se confirma solo en {hoursLeft} h).
              </p>
            ) : (
              <p className="text-xs text-muted">
                <span className={badge.ok}>Confirmado</span>{" "}
                {match.confirmed_by ? `por ${nameOf(match.confirmed_by)}` : "automáticamente o por el admin"}
              </p>
            )}
          </div>
        )}
      </section>

      {mayConfirm && (
        <section className="space-y-2">
          <ConfirmResultButton matchId={match.id} />
          <p className="text-center text-xs text-muted">¿No es correcto? Corrígelo abajo y lo confirmará el otro equipo.</p>
        </section>
      )}

      {mayReport && (
        <section className={card}>
          <h2 className="mb-3 font-semibold">
            {match.sets ? (admin && match.status === "confirmed" ? "Corregir (admin)" : "Corregir resultado") : "Apuntar resultado"}
          </h2>
          <ScoreForm
            matchId={match.id}
            teamA={teamA}
            teamB={teamB}
            initial={match.sets}
            submitLabel={match.sets ? "Guardar corrección" : "Guardar resultado"}
            note={
              admin
                ? "Como admin, el resultado queda confirmado directamente."
                : "Lo confirmará alguien del equipo rival. Si se acabó la hora, apunta cómo iba el último set."
            }
          />
        </section>
      )}

      {!mayReport && !match.sets && (
        <p className={`${card} text-center text-sm text-muted`}>
          {!started ? "El partido aún no ha empezado." : "Solo los que juegan pueden apuntar el resultado."}
        </p>
      )}
      {!mayReport && match.status === "confirmed" && !admin && (
        <p className="text-center text-xs text-muted">¿Hay un error? Pídeselo al admin.</p>
      )}
    </div>
  );
}
