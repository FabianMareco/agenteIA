"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { generateProposalAction } from "@/app/(dashboard)/propuestas/actions";

export function GenerateProposalButton({ diagnosisId }: { diagnosisId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="flex flex-col">
      <button
        className="btn-primary py-1.5"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const r = await generateProposalAction(diagnosisId);
            if (r.ok && r.id) router.push(`/propuestas/${r.id}`);
            else if (!r.ok) setError(r.error);
          })
        }
      >
        {pending ? "Generando propuesta… (1-2 min)" : "Generar propuesta"}
      </button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </span>
  );
}
