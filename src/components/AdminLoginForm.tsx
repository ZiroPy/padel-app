"use client";
import { useActionState } from "react";
import { adminLogin } from "@/server/actions/session";
import { btn, input } from "./ui";

export function AdminLoginForm() {
  const [state, action, pending] = useActionState(adminLogin, null);
  return (
    <form action={action} className="space-y-2">
      <div className="flex gap-2">
        <input
          name="pin"
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          placeholder="PIN de admin"
          required
          className={input}
        />
        <button type="submit" disabled={pending} className={`${btn.secondary} shrink-0`}>
          {pending ? "…" : "Entrar"}
        </button>
      </div>
      {state && !state.ok && <p className="text-sm text-danger">{state.error}</p>}
    </form>
  );
}
