import Link from "next/link";
import { connection } from "next/server";
import { AdminLoginForm } from "@/components/AdminLoginForm";
import { btn, card } from "@/components/ui";
import { adminLogout, forgetPlayer } from "@/server/actions/session";
import { getCurrentPlayer, isAdmin } from "@/server/auth";

export const metadata = { title: "Yo" };

export default async function MePage() {
  await connection();
  const [me, admin] = await Promise.all([getCurrentPlayer(), isAdmin()]);

  return (
    <div className="space-y-5 pt-2">
      <h1 className="text-2xl font-bold">{me ? me.name : "Sin jugador"}</h1>

      <section className={`${card} space-y-3`}>
        <p className="text-sm text-muted">
          {me
            ? "Este dispositivo está asociado a tu jugador. Si alguien te deja su móvil, cámbialo aquí."
            : "Este dispositivo no tiene jugador elegido."}
        </p>
        {me && (
          <Link href={`/jugadores/${me.id}`} className={`w-full ${btn.primary}`}>
            📈 Mi perfil y estadísticas
          </Link>
        )}
        <form action={forgetPlayer}>
          <button type="submit" className={`w-full ${btn.secondary}`}>
            {me ? "Cambiar de jugador" : "Elegir jugador"}
          </button>
        </form>
      </section>

      <section className={`${card} space-y-3`}>
        <h2 className="font-semibold">Admin</h2>
        {admin ? (
          <div className="flex gap-3">
            <Link href="/admin" className={`${btn.primary} flex-1`}>
              Panel de admin
            </Link>
            <form action={adminLogout}>
              <button type="submit" className={btn.secondary}>
                Salir
              </button>
            </form>
          </div>
        ) : (
          <AdminLoginForm />
        )}
      </section>

      <p className="text-center text-xs text-muted">
        Consejo: en el móvil, usa «Añadir a pantalla de inicio» para tenerla como una app.
      </p>
    </div>
  );
}
