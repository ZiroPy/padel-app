import { card } from "@/components/ui";

export const metadata = { title: "Ranking" };

// Fase 4: tabla con posición, puntos, partidos, % victorias y racha.
export default function RankingPage() {
  return (
    <div className="space-y-5 pt-2">
      <h1 className="text-2xl font-bold">Ranking</h1>
      <div className={`${card} text-center text-muted`}>
        <p className="text-4xl">🏆</p>
        <p className="mt-2">Muy pronto: ranking Elo, rachas y estadísticas para picarse.</p>
      </div>
    </div>
  );
}
