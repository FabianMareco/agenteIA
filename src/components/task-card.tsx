"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { setTaskStatusAction, type ActionResult } from "@/app/(dashboard)/proyectos/actions";

export interface TaskCardData {
  id: string;
  title: string;
  description: string;
  dueAt: string;
  draftMessage: string;
  context: string;
  href?: string;
}

/** Tarea propuesta por un agente: se aprueba (pasa a "Por hacer") o se rechaza. */
/** sentButton: en los seguimientos, "Ya lo envié" marca la tarea como hecha. */
export function TaskCard({ task, sentButton = false }: { task: TaskCardData; sentButton?: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  function run(fn: () => Promise<ActionResult>) {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <article className="card space-y-2 text-sm">
      <header className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <span className="rounded bg-brand-50 px-2 py-0.5 font-semibold text-brand-700">{task.context}</span>
        {task.dueAt && <span>Para el {task.dueAt}</span>}
        {task.href && (
          <Link href={task.href} className="ml-auto text-brand-600 hover:underline">
            Ver
          </Link>
        )}
      </header>
      <p className="font-medium">{task.title}</p>
      {task.description && <p className="whitespace-pre-line text-slate-600">{task.description}</p>}
      {task.draftMessage && (
        <div className="rounded-lg bg-slate-50 p-2">
          <p className="text-xs font-medium text-slate-500">Borrador de mensaje (no se envía solo)</p>
          <p className="whitespace-pre-line">{task.draftMessage}</p>
          <button
            className="btn mt-1 py-0.5 text-xs"
            onClick={async () => {
              await navigator.clipboard.writeText(task.draftMessage);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? "¡Copiado!" : "Copiar mensaje"}
          </button>
        </div>
      )}
      {error && <p className="text-red-600">{error}</p>}
      <footer className="flex gap-2">
        <button className="btn-primary py-1.5" disabled={pending} onClick={() => run(() => setTaskStatusAction(task.id, "todo"))}>
          Aprobar
        </button>
        {sentButton && (
          <button className="btn py-1.5" disabled={pending} onClick={() => run(() => setTaskStatusAction(task.id, "done"))}>
            Ya lo envié
          </button>
        )}
        <button className="btn-danger" disabled={pending} onClick={() => run(() => setTaskStatusAction(task.id, "rejected"))}>
          Rechazar
        </button>
      </footer>
    </article>
  );
}
