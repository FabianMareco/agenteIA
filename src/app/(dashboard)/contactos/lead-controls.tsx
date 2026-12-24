"use client";

import { useTransition } from "react";
import { STAGE_LABELS } from "@/lib/leads";
import { closeConversationAction, setLeadStageAction } from "./actions";

export function LeadStageSelect({ id, stage }: { id: string; stage: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <select
      className="input w-auto py-1 text-xs"
      defaultValue={stage}
      disabled={pending}
      aria-label="Etapa"
      onChange={(e) => {
        const value = e.target.value;
        startTransition(async () => {
          await setLeadStageAction(id, value);
        });
      }}
    >
      {Object.entries(STAGE_LABELS).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}

export function CloseConversationButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      className="btn py-1 text-xs"
      disabled={pending}
      onClick={() => startTransition(async () => void (await closeConversationAction(id)))}
    >
      Marcar como atendida
    </button>
  );
}
