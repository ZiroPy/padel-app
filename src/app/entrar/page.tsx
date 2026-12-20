import { Suspense } from "react";
import { AdminLoginForm } from "@/components/AdminLoginForm";
import { card } from "@/components/ui";
import { selectPlayer } from "@/server/actions/session";
import { getCurrentPlayer, hasGroupAccess } from "@/server/auth";
import { listPlayers } from "@/server/queries";
import { safeNextPath } from "@/server/session";

export const metadata = { title: "Entrar" };

export default function EnterPage({ searchParams }: PageProps<"/entrar">) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-[max(2rem,env(safe-area-inset-top))] pb-10">
      <h1 className="mb-1 text-3xl font-bold">🎾 Pádel</h1>
      <Suspense fallback={<p className="text-muted">Cargando…</p>}>
        <EnterContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function EnterContent({ searchParams }: { searchParams: PageProps<"/entrar">["searchParams"] }) {
  const sp = await searchParams;
  const next = safeNextPath(typeof sp.next === "string" ? sp.next : "/");
  const wrongCode = sp.error === "codigo";

  if (!(await hasGroupAccess())) {
    return (
      <div className={`${card} mt-6 space-y-2`}>
        {wrongCode ? (
          <p className="font-semibold text-danger">Ese enlace no es válido (o ha cambiado).</p>
        ) : (
          <p className="font-semibold">Esta app es solo para el grupo.</p>
        )}
        <p className="text-muted">Pide el enlace actualizado en el grupo de WhatsApp y ábrelo desde ahí.</p>
      </div>
    );
  }

  const [players, current] = await Promise.all([listPlayers(), getCurrentPlayer()]);

  return (
    <div className="space-y-6">
      <p className="text-muted">¿Quién eres? Se recordará en este dispositivo.</p>

      {players.length === 0 ? (
        <p className={`${card} text-muted`}>
          Todavía no hay jugadores. El admin tiene que darlos de alta (abajo, con su PIN).
        </p>
      ) : (
        <form action={selectPlayer} className="grid grid-cols-2 gap-3">
          <input type="hidden" name="next" value={next} />
          {players.map((p) => (
            <button
              key={p.id}
              type="submit"
              name="playerId"
              value={p.id}
              className={`h-14 truncate rounded-2xl border px-3 text-base font-semibold active:scale-[0.98] ${
                current?.id === p.id ? "border-accent bg-accent-soft text-accent" : "border-line bg-card"
              }`}
            >
              {p.name}
            </button>
          ))}
        </form>
      )}

      <details className="text-sm">
        <summary className="cursor-pointer text-muted">Soy el admin</summary>
        <div className="mt-3">
          <AdminLoginForm />
        </div>
      </details>
    </div>
  );
}
