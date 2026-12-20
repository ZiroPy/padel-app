// Se ejecuta antes de cada petición: nadie entra sin el enlace del grupo.
import { NextResponse, type NextRequest } from "next/server";
import {
  COOKIE_ADMIN,
  COOKIE_GROUP,
  COOKIE_PLAYER,
  cookieOptions,
  groupToken,
  isValidAdminToken,
  isValidGroupToken,
  requireEnv,
  safeEqual,
  safeNextPath,
} from "@/server/session";

export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const hasPlayer = !!request.cookies.get(COOKIE_PLAYER)?.value;

  if (pathname === "/entrar") {
    const code = searchParams.get("c");
    if (code === null) return NextResponse.next();

    // Viene del enlace del grupo: validamos el código y lo quitamos de la URL.
    const url = request.nextUrl.clone();
    url.searchParams.delete("c");
    if (!safeEqual(code, requireEnv("GROUP_CODE"))) {
      url.searchParams.set("error", "codigo");
      return NextResponse.redirect(url);
    }
    if (hasPlayer) {
      url.pathname = safeNextPath(searchParams.get("next"));
      url.search = "";
    }
    const response = NextResponse.redirect(url);
    response.cookies.set(COOKIE_GROUP, await groupToken(), cookieOptions);
    return response;
  }

  const hasGroup = await isValidGroupToken(request.cookies.get(COOKIE_GROUP)?.value);
  // El admin puede entrar sin haber elegido jugador (p. ej. para dar de alta a los primeros).
  const adminOk = await isValidAdminToken(request.cookies.get(COOKIE_ADMIN)?.value);
  if (!hasGroup || !(hasPlayer || adminOk)) {
    const url = request.nextUrl.clone();
    url.pathname = "/entrar";
    url.search = "";
    if (pathname !== "/") url.searchParams.set("next", pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // Todo menos archivos estáticos, iconos y el manifest de la PWA.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest|api/ping).*)"],
};
