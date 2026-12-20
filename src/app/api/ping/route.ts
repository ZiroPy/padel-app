// Ping diario (cron de Vercel, ver vercel.json) para que Supabase no pause la base de datos
// tras 7 días sin uso (p. ej. en vacaciones). Vercel manda "Authorization: Bearer CRON_SECRET".
import { check, db } from "@/server/db";
import { safeEqual } from "@/server/session";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) {
    return new Response("No autorizado", { status: 401 });
  }
  check(await db().from("players").select("id").limit(1));
  return Response.json({ ok: true });
}
