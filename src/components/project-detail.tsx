"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { PROJECT_STATUS_LABELS, TASK_STATUS_LABELS } from "@/lib/constants";
import type { ProjectTaskView, ProjectView } from "@/lib/project-service";
import {
  approveProjectAction,
  planProjectAction,
  rejectProjectAction,
  setProjectStatusAction,
  setTaskStatusAction,
  toggleAssumptionAction,
  unstickProjectAction,
  type ActionResult,
} from "@/app/(dashboard)/proyectos/actions";

function useAction() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<ActionResult>, onOk?: () => void) => {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (result.ok) onOk?.();
      else setError(result.error);
    });
  };
  return { pending, error, run };
}

function PlanForm({ project }: { project: ProjectView }) {
  const [hours, setHours] = useState(project.hoursPerWeek || 5);
  const [target, setTarget] = useState(project.targetDate);
  const [correction, setCorrection] = useState("");
  const { pending, error, run } = useAction();
  const isRedo = project.status === "pending";
  return (
    <div className="card space-y-3">
      <h2 className="font-semibold">{isRedo ? "Regenerar el plan con una corrección" : "Convertir la idea en plan"}</h2>
      <div className="flex flex-wrap gap-4">
        <label className="block">
          <span className="label">Horas por semana</span>
          <input type="number" min={1} max={60} className="input mt-1 w-28" value={hours} onChange={(e) => setHours(Number(e.target.value))} />
        </label>
        <label className="block">
          <span className="label">Fecha objetivo (opcional)</span>
          <input type="date" className="input mt-1" value={target} onChange={(e) => setTarget(e.target.value)} />
        </label>
      </div>
      {(isRedo || project.feedback) && (
        <label className="block">
          <span className="label">Corrección</span>
          <textarea
            className="input mt-1"
            rows={2}
            placeholder={project.feedback || "Ej.: el primer entregable tiene que ser una landing, no una app"}
            value={correction}
            onChange={(e) => setCorrection(e.target.value)}
          />
        </label>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        className="btn-primary"
        disabled={pending || (isRedo && !correction.trim())}
        onClick={() => run(() => planProjectAction(project.id, { hoursPerWeek: hours, targetDate: target, correction: correction || project.feedback }))}
      >
        {pending ? "El agente está armando el plan… (puede tardar un minuto)" : isRedo ? "Regenerar plan" : "Generar plan"}
      </button>
    </div>
  );
}

function TaskRow({ task, projectId, editable }: { task: ProjectTaskView; projectId: string; editable: boolean }) {
  const { pending, error, run } = useAction();
  const done = task.status === "done";
  return (
    <li className="flex flex-wrap items-start gap-2 py-1.5 text-sm">
      {editable && task.status !== "pending" ? (
        <input
          type="checkbox"
          className="mt-1"
          checked={done}
          disabled={pending}
          onChange={() => run(() => setTaskStatusAction(task.id, done ? "todo" : "done", projectId))}
        />
      ) : (
        <span className="mt-0.5 text-slate-300">•</span>
      )}
      <div className="min-w-0 flex-1">
        <p className={done ? "text-slate-400 line-through" : ""}>{task.title}</p>
        {task.description && <p className="text-xs text-slate-500">{task.description}</p>}
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
      <span className="text-xs text-slate-400">
        {task.dueAt} {task.estimateHours ? `· ${task.estimateHours} h` : ""}
      </span>
      {task.status === "pending" && editable && (
        <span className="flex gap-1">
          <button className="btn py-0.5 text-xs" disabled={pending} onClick={() => run(() => setTaskStatusAction(task.id, "todo", projectId))}>
            Aprobar
          </button>
          <button className="btn-danger py-0.5 text-xs" disabled={pending} onClick={() => run(() => setTaskStatusAction(task.id, "rejected", projectId))}>
            Rechazar
          </button>
        </span>
      )}
      {task.status !== "pending" && task.status !== "todo" && task.status !== "done" && (
        <span className="text-xs text-slate-400">{TASK_STATUS_LABELS[task.status]}</span>
      )}
    </li>
  );
}

export function ProjectDetail({ project, tasks }: { project: ProjectView; tasks: ProjectTaskView[] }) {
  const { pending, error, run } = useAction();
  const [rejecting, setRejecting] = useState(false);
  const [feedback, setFeedback] = useState("");
  const editable = ["active", "paused", "pending"].includes(project.status);
  const visibleTasks = tasks.filter((t) => t.status !== "rejected");
  const doneCount = visibleTasks.filter((t) => t.status === "done").length;
  const extraTasks = visibleTasks.filter((t) => t.milestoneIndex === null);
  const hasPlan = project.milestones.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/proyectos" className="text-sm text-brand-600 hover:underline">
            ← Proyectos
          </Link>
          <h1 className="text-2xl font-bold">{project.title}</h1>
          <p className="text-sm text-slate-500">
            {PROJECT_STATUS_LABELS[project.status]}
            {hasPlan && ` · ${doneCount}/${visibleTasks.length} tareas hechas`}
            {project.stalled && <span className="font-medium text-red-600"> · Frenado hace {project.daysWithoutProgress} días</span>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {project.status === "active" && (
            <>
              <button className="btn-primary" disabled={pending} onClick={() => run(() => unstickProjectAction(project.id))}>
                {pending ? "Pensando…" : "Destrabar"}
              </button>
              <Link className="btn" href={`/plan/nuevo?objetivo=${encodeURIComponent(`Contar el avance del proyecto «${project.title}»: ${project.goal}`)}`}>
                Generar posts del avance
              </Link>
              <button className="btn" disabled={pending} onClick={() => run(() => setProjectStatusAction(project.id, "paused"))}>
                Pausar
              </button>
              <button className="btn" disabled={pending} onClick={() => run(() => setProjectStatusAction(project.id, "done"))}>
                Terminar
              </button>
            </>
          )}
          {(project.status === "paused" || project.status === "done") && (
            <button className="btn" disabled={pending} onClick={() => run(() => setProjectStatusAction(project.id, "active"))}>
              Reactivar
            </button>
          )}
          {project.status === "archived" ? (
            <button className="btn" disabled={pending} onClick={() => run(() => setProjectStatusAction(project.id, "idea"))}>
              Recuperar como idea
            </button>
          ) : (
            project.status !== "planning" && (
              <button className="btn" disabled={pending} onClick={() => run(() => setProjectStatusAction(project.id, "archived"))}>
                Archivar
              </button>
            )
          )}
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {project.error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">El último intento falló: {project.error}</p>}

      <section className="card">
        <h2 className="mb-1 text-sm font-semibold text-slate-500">Idea original</h2>
        <p className="whitespace-pre-line">{project.idea}</p>
      </section>

      {project.status === "planning" && (
        <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">El agente está armando el plan. Recargá en un minuto.</p>
      )}
      {(project.status === "idea" || (project.status === "pending" && !rejecting)) && <PlanForm project={project} />}

      {project.status === "pending" && (
        <div className="card space-y-2 border-amber-300 bg-amber-50">
          <p className="text-sm">Revisá el plan. Si lo aprobás, las tareas pasan a «Por hacer».</p>
          {rejecting && (
            <textarea className="input" rows={2} placeholder="¿Qué no te convence? (opcional)" value={feedback} onChange={(e) => setFeedback(e.target.value)} />
          )}
          <div className="flex gap-2">
            {!rejecting ? (
              <>
                <button className="btn-primary" disabled={pending} onClick={() => run(() => approveProjectAction(project.id))}>
                  Aprobar plan
                </button>
                <button className="btn-danger" disabled={pending} onClick={() => setRejecting(true)}>
                  Rechazar
                </button>
              </>
            ) : (
              <>
                <button className="btn-danger" disabled={pending} onClick={() => run(() => rejectProjectAction(project.id, feedback), () => setRejecting(false))}>
                  Confirmar rechazo
                </button>
                <button className="btn" onClick={() => setRejecting(false)}>
                  Cancelar
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {hasPlan && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="card space-y-2 text-sm">
            <h2 className="font-semibold">Plan</h2>
            <p><span className="font-medium">Problema:</span> {project.problem}</p>
            <p><span className="font-medium">Para quién:</span> {project.audience}</p>
            <p><span className="font-medium">Objetivo:</span> {project.goal}</p>
            <p><span className="font-medium">Primer entregable:</span> {project.firstDeliverable}</p>
            <div>
              <p className="font-medium">Criterios de éxito</p>
              <ul className="list-disc pl-5">{project.successCriteria.map((c) => <li key={c}>{c}</li>)}</ul>
            </div>
            {project.risks.length > 0 && (
              <div>
                <p className="font-medium">Riesgos</p>
                <ul className="list-disc pl-5">{project.risks.map((r) => <li key={r}>{r}</li>)}</ul>
              </div>
            )}
          </section>
          <section className="card space-y-2 text-sm">
            <h2 className="font-semibold">Supuestos a validar</h2>
            <p className="text-xs text-slate-500">Lo que todavía no sabemos. Marcalo cuando lo confirmes con datos reales.</p>
            <ul className="space-y-1">
              {project.assumptions.map((a, i) => (
                <li key={i} className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={a.validated}
                    disabled={pending || !editable}
                    onChange={() => run(() => toggleAssumptionAction(project.id, i))}
                  />
                  <span className={a.validated ? "text-slate-400 line-through" : ""}>{a.text}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {project.milestones.map((m, i) => {
        const items = visibleTasks.filter((t) => t.milestoneIndex === i);
        return (
          <section key={i} className="card">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-semibold">
                {i + 1}. {m.name}
              </h2>
              <span className="text-xs text-slate-500">
                {m.startsAt} → {m.endsAt}
              </span>
            </div>
            <p className="text-sm text-slate-600">{m.goal}</p>
            <p className="mt-1 text-xs text-slate-500">Entregables: {m.deliverables.join(" · ")}</p>
            <ul className="mt-2 divide-y divide-slate-100">
              {items.map((t) => (
                <TaskRow key={t.id} task={t} projectId={project.id} editable={editable} />
              ))}
            </ul>
          </section>
        );
      })}

      {extraTasks.length > 0 && (
        <section className="card">
          <h2 className="font-semibold">Próximos pasos propuestos</h2>
          <ul className="mt-2 divide-y divide-slate-100">
            {extraTasks.map((t) => (
              <TaskRow key={t.id} task={t} projectId={project.id} editable={editable} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
