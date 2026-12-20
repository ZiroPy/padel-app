// Clases reutilizables (Tailwind). Sin librería de componentes: menos que mantener.

export const card = "rounded-2xl border border-line bg-card p-4";

const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-xl px-4 font-semibold transition active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100";

export const btn = {
  primary: `${btnBase} h-12 bg-accent text-accent-fg`,
  secondary: `${btnBase} h-12 border border-line bg-card text-fg`,
  danger: `${btnBase} h-12 border border-line bg-card text-danger`,
  whatsapp: `${btnBase} h-12 bg-wa text-white`,
  small: `${btnBase} h-9 border border-line bg-card px-3 text-sm text-fg`,
};

export const input =
  "h-12 w-full rounded-xl border border-line bg-card px-3 text-base text-fg outline-none focus:border-accent";

export const label = "mb-1 block text-sm font-medium text-muted";

export const badge = {
  ok: "rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent",
  warn: "rounded-full bg-warn-soft px-2.5 py-0.5 text-xs font-semibold text-warn",
  danger: "rounded-full bg-danger-soft px-2.5 py-0.5 text-xs font-semibold text-danger",
  neutral: "rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold text-muted",
};
