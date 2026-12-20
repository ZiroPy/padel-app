import Link from "next/link";
import { btn, card } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10">
      <div className={`${card} space-y-3 text-center`}>
        <p className="text-4xl">🤷</p>
        <p className="font-semibold">No encontramos esto.</p>
        <p className="text-sm text-muted">Puede que la quedada se haya borrado o que el enlace esté mal.</p>
        <Link href="/" className={`w-full ${btn.primary}`}>
          Ir a las quedadas
        </Link>
      </div>
    </main>
  );
}
