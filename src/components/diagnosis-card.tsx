"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import type { DiagnosisView } from "@/lib/leads";
import { URGENCY_LABELS } from "@/lib/leads";
import {
  approveDiagnosisAction,
  rejectDiagnosisAction,
  updateDiagnosisAction,
  type ActionResult,
} from "@/app/(dashboard)/contactos/actions";

interface Props {
  diagnosis: DiagnosisView;
  leadName: string;
  leadContact: string;
  serviceNames: Record<string, string>;
  /** Acción extra (por ejemplo, "Generar propuesta" en la Fase 3). */
  extra?: React.ReactNode;
}

export function DiagnosisCard({ diagnosis, leadName, leadContact, serviceNames, extra }: Props) {
  const [mode, setMode] = useState<"view" | "edit" | "reject">("view");
  const [draft, setDraft] = useState({
    summary: diagnosis.summary,
    proposalDraft: diagnosis.proposalDraft,
    painPoints: diagnosis.painPoints.join("\n"),
    openQuestions: diagnosis.openQuestions.join("\n"),
  });
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(fn: () => Promise<ActionResult>) {
    setError(null);
    startTransition(async () => {
      const r = await fn();
      if (r.ok) setMode("view");
      else setError(r.error);
    });
  }

  const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);

  return (
    <article className="card space-y-3 text-sm">
      <header className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded bg-brand-50 px-2 py-0.5 font-semibold text-brand-700">Diagnóstico</span>
        <span className="font-medium">{leadName}</span>
        <span className="text-slate-500">{leadContact}</span>
        <span className="rounded bg-slate-100 px-2 py-0.5">Urgencia {URGENCY_LABELS[diagnosis.urgency].toLowerCase()}</span>
        {diagnosis.digitalMaturity && <span className="rounded bg-slate-100 px-2 py-0.5">Madurez digital {diagnosis.digitalMaturity}/5</span>}
        <Link href={`/contactos?lead=${diagnosis.leadId}`} className="ml-auto text-brand-600 hover:underline">
          Ver conversación
        </Link>
      </header>

      {mode === "edit" ? (
        <div className="space-y-2">
          {(
            [
              ["summary", "Resumen", 4],
              ["painPoints", "Problemas (uno por línea)", 3],
              ["openQuestions", "Preguntas abiertas (una por línea)", 3],
              ["proposalDraft", "Borrador de propuesta", 6],
            ] as const
          ).map(([key, label, rows]) => (
            <label key={key} className="block">
              <span className="label">{label}</span>
              <textarea className="input mt-1" rows={rows} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
            </label>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          <p className="whitespace-pre-line">{diagnosis.summary}</p>
          <div>
            <p className="font-medium">Problemas</p>
            <ul className="list-disc pl-5 text-slate-700">{diagnosis.painPoints.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
          {diagnosis.currentTools.length > 0 && <p><span className="font-medium">Hoy usa:</span> {diagnosis.currentTools.join(", ")}</p>}
          {diagnosis.recommendedServices.length > 0 && (
            <div>
              <p className="font-medium">Servicios recomendados</p>
              <ul className="list-disc pl-5 text-slate-700">
                {diagnosis.recommendedServices.map((s) => (
                  <li key={s.serviceId}>
                    {serviceNames[s.serviceId] ?? s.serviceId}: {s.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {diagnosis.budgetRange && <p><span className="font-medium">Presupuesto mencionado:</span> {diagnosis.budgetRange}</p>}
          {diagnosis.openQuestions.length > 0 && (
            <div>
              <p className="font-medium">Preguntas abiertas</p>
              <ul className="list-disc pl-5 text-slate-700">{diagnosis.openQuestions.map((q) => <li key={q}>{q}</li>)}</ul>
            </div>
          )}
          <details>
            <summary className="cursor-pointer font-medium">Borrador de propuesta</summary>
            <p className="mt-1 whitespace-pre-line text-slate-700">{diagnosis.proposalDraft}</p>
          </details>
          {diagnosis.feedback && <p className="text-xs text-slate-400">Nota: {diagnosis.feedback}</p>}
        </div>
      )}

      {mode === "reject" && (
        <textarea className="input" rows={2} placeholder="Motivo (opcional)" value={feedback} onChange={(e) => setFeedback(e.target.value)} />
      )}
      {error && <p className="text-red-600">{error}</p>}

      <footer className="flex flex-wrap gap-2">
        {mode === "view" && diagnosis.status === "pending" && (
          <>
            <button className="btn-primary py-1.5" disabled={pending} onClick={() => run(() => approveDiagnosisAction(diagnosis.id))}>
              Aprobar
            </button>
            <button className="btn" disabled={pending} onClick={() => setMode("edit")}>
              Editar
            </button>
            <button className="btn-danger" disabled={pending} onClick={() => setMode("reject")}>
              Rechazar
            </button>
          </>
        )}
        {mode === "edit" && (
          <>
            <button
              className="btn-primary py-1.5"
              disabled={pending}
              onClick={() =>
                run(() =>
                  updateDiagnosisAction(diagnosis.id, {
                    summary: draft.summary,
                    proposalDraft: draft.proposalDraft,
                    painPoints: lines(draft.painPoints),
                    openQuestions: lines(draft.openQuestions),
                  }),
                )
              }
            >
              Guardar
            </button>
            <button className="btn" onClick={() => setMode("view")}>Cancelar</button>
          </>
        )}
        {mode === "reject" && (
          <>
            <button className="btn-danger" disabled={pending} onClick={() => run(() => rejectDiagnosisAction(diagnosis.id, feedback))}>
              Confirmar rechazo
            </button>
            <button className="btn" onClick={() => setMode("view")}>Cancelar</button>
          </>
        )}
        {mode === "view" && extra}
      </footer>
    </article>
  );
}
