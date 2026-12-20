"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "Quedadas", icon: "🎾", match: (p: string) => p === "/" || p.startsWith("/quedadas") },
  { href: "/ranking", label: "Ranking", icon: "🏆", match: (p: string) => ["/ranking", "/jugadores", "/cara-a-cara"].some((r) => p.startsWith(r)) },
  { href: "/yo", label: "Yo", icon: "👤", match: (p: string) => p.startsWith("/yo") || p.startsWith("/admin") },
];

export function BottomNav() {
  return <NavBar pathname={usePathname()} />;
}

/** Barra sin depender de la URL: sirve también de "fallback" mientras carga. */
export function NavBar({ pathname }: { pathname: string }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto grid max-w-md grid-cols-3">
        {ITEMS.map((item) => {
          const active = item.match(pathname);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`flex flex-col items-center gap-0.5 py-2 text-xs font-medium ${active ? "text-accent" : "text-muted"}`}
              >
                <span className="text-xl leading-none" aria-hidden>
                  {item.icon}
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
