"use client";

import { useTransition } from "react";
import { selectBusinessAction } from "@/app/(dashboard)/actions";

interface Props {
  businesses: { id: string; name: string }[];
  currentId: string | null;
}

export function BusinessSelector({ businesses, currentId }: Props) {
  const [pending, startTransition] = useTransition();
  if (businesses.length === 0) return null;
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-slate-500">Negocio:</span>
      <select
        className="input w-auto py-1"
        value={currentId ?? ""}
        disabled={pending}
        onChange={(e) => startTransition(() => selectBusinessAction(e.target.value))}
      >
        {businesses.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
    </label>
  );
}
