// Esqueleto que se ve al instante mientras llegan los datos (usado por cada loading.tsx).
export default function PageSkeleton() {
  return (
    <div className="animate-pulse space-y-4 pt-2" aria-label="Cargando">
      <div className="h-8 w-40 rounded-lg bg-line" />
      <div className="h-32 rounded-2xl bg-line/60" />
      <div className="h-32 rounded-2xl bg-line/60" />
    </div>
  );
}
