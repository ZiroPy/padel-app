// Cookies de acceso. Sin dependencias de Next para poder usarse en proxy.ts y en el servidor.
// Las fichas son HMAC del código/PIN: si cambias GROUP_CODE o ADMIN_PIN, todas caducan.

export const COOKIE_GROUP = "padel_grupo";
export const COOKIE_PLAYER = "padel_jugador";
export const COOKIE_ADMIN = "padel_admin";
export const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: ONE_YEAR_SECONDS,
};

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta la variable de entorno ${name} (revisa .env.local)`);
  return value;
}

const encoder = new TextEncoder();
let keyPromise: Promise<CryptoKey> | null = null;

function hmacKey(): Promise<CryptoKey> {
  keyPromise ??= crypto.subtle.importKey(
    "raw",
    encoder.encode(requireEnv("SESSION_SECRET")),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return keyPromise;
}

async function sign(value: string): Promise<string> {
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(), encoder.encode(value));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Comparación en tiempo constante (evita adivinar el valor midiendo tiempos). */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function groupToken(): Promise<string> {
  return sign(`grupo:${requireEnv("GROUP_CODE")}`);
}

export function adminToken(): Promise<string> {
  return sign(`admin:${requireEnv("ADMIN_PIN")}`);
}

export async function isValidGroupToken(value: string | undefined): Promise<boolean> {
  return !!value && safeEqual(value, await groupToken());
}

export async function isValidAdminToken(value: string | undefined): Promise<boolean> {
  return !!value && safeEqual(value, await adminToken());
}

/** Solo rutas internas ("/algo"), para que ?next= no pueda mandar a otra web. */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next;
}
