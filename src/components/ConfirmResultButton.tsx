"use client";
import { useState, useTransition } from "react";
import { confirmResult } from "@/server/actions/matches";
import { btn } from "./ui";

export function ConfirmResultButton({ matchId }: { matchId: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={pending}
        className={`w-full ${btn.primary}`}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const r = await confirmResult(matchId);
            if (!r.ok) setError(r.error);
          })
        }
      >
        {pending ? "Confirmando…" : "✅ Confirmar resultado"}
      </button>
      {error && <p className="text-center text-sm text-danger">{error}</p>}
    </div>
  );
}
