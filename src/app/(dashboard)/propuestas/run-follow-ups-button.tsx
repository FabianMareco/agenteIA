"use client";

import { useState, useTransition } from "react";
import { runFollowUpsNowAction } from "./actions";

export function RunFollowUpsButton() {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div className="text-right text-sm">
      <button
        className="btn"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const r = await runFollowUpsNowAction();
            setMessage(r.ok ? r.message ?? "Listo." : r.error);
          })
        }
      >
        {pending ? "Buscando…" : "Buscar seguimientos ahora"}
      </button>
      {message && <p className="mt-1 text-xs text-slate-600">{message}</p>}
    </div>
  );
}
