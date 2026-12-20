"use client"; // Los límites de error tienen que ser componentes de cliente
import { useEffect } from "react";
import { btn, card } from "@/components/ui";

// Si algo falla (p. ej. Supabase pausado por inactividad), mensaje claro + reintentar.
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className={`${card} mt-4 space-y-3 text-center`}>
      <p className="text-4xl">😵</p>
      <p className="font-semibold">Algo ha fallado al cargar.</p>
      <p className="text-sm text-muted">
        Prueba otra vez en unos segundos. Si sigue igual, avisa al admin (puede que la base de datos esté en pausa).
      </p>
      <button type="button" onClick={() => retry()} className={`w-full ${btn.primary}`}>
        Reintentar
      </button>
    </div>
  );
}
