"use client";

import { useState, useTransition } from "react";
import { runWeeklySummaryNowAction } from "@/app/(dashboard)/propuestas/actions";

export function RunSummaryButton() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="text-right text-sm">
      <button
        className="btn"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const r = await runWeeklySummaryNowAction();
            if (!r.ok) setError(r.error);
          })
        }
      >
        {pending ? "Armando…" : "Generar el de esta semana"}
      </button>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
