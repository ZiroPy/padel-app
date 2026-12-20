import { Suspense } from "react";
import { BottomNav, NavBar } from "@/components/BottomNav";

// Layout de la app (todo menos /entrar): contenido centrado tipo móvil + barra inferior.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <main className="mx-auto w-full max-w-md px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-28">{children}</main>
      <Suspense fallback={<NavBar pathname="" />}>
        <BottomNav />
      </Suspense>
    </>
  );
}
