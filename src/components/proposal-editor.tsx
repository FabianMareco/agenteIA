"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { ProposalView } from "@/lib/proposal-service";
import {
  regenerateProposalAction,
  registerReplyAction,
  setProposalStatusAction,
  updateProposalAction,
  type ActionResult,
} from "@/app/(dashboard)/propuestas/actions";

const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);
const usd = (n: number) => `USD ${n.toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;

interface Props {
  proposal: ProposalView;
  services: { id: string; name: string; priceFrom?: number; currency: string }[];
}

export function ProposalEditor({ proposal, services }: Props) {
  const router = useRouter();
  const editable = proposal.status === "pending" || proposal.status === "approved";
  const [p, setP] = useState(() => ({
    ...proposal,
    scopeText: proposal.scope.join("\n"),
    outOfScopeText: proposal.outOfScope.join("\n"),
    phases: proposal.phases.map((ph) => ({ ...ph, deliverablesText: ph.deliverables.join("\n") })),
  }));
  const [dirty, setDirty] = useState(false);
  const [correction, setCorrection] = useState("");
  const [feedback, setFeedback] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const total = p.items.reduce((acc, i) => acc + (Number(i.priceUsd) || 0), 0);

  function set<K extends keyof typeof p>(key: K, value: (typeof p)[K]) {
    setP({ ...p, [key]: value });
    setDirty(true);
  }

  function run(fn: () => Promise<ActionResult>, after?: () => void) {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const r = await fn();
      if (!r.ok) return setError(r.error);
      if (r.message) setMessage(r.message);
      after?.();
      router.refresh();
    });
  }

  function save() {
    run(
      () =>
        updateProposalAction(proposal.id, {
          title: p.title,
          clientName: p.clientName,
          problem: p.problem,
          solution: p.solution,
          scope: lines(p.scopeText),
          outOfScope: lines(p.outOfScopeText),
          phases: p.phases.map((ph) => ({
            name: ph.name,
            description: ph.description,
            durationWeeks: Number(ph.durationWeeks),
            deliverables: lines(ph.deliverablesText),
          })),
          items: p.items.map((i) => ({ ...i, priceUsd: Number(i.priceUsd) })),
          paymentTerms: p.paymentTerms,
          validUntil: p.validUntil,
          pricingNotes: p.pricingNotes,
        }),
      () => {
        setDirty(false);
        setMessage("Cambios guardados.");
      },
    );
  }

  const field = (label: string, key: "title" | "clientName" | "paymentTerms" | "validUntil", type = "text") => (
    <label className="block">
      <span className="label">{label}</span>
      <input className="input mt-1" type={type} disabled={!editable} value={p[key]} onChange={(e) => set(key, e.target.value)} />
    </label>
  );
  const area = (label: string, key: "problem" | "solution" | "scopeText" | "outOfScopeText" | "pricingNotes", rows = 4) => (
    <label className="block">
      <span className="label">{label}</span>
      <textarea className="input mt-1" rows={rows} disabled={!editable} value={p[key]} onChange={(e) => set(key, e.target.value)} />
    </label>
  );

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <section className="card space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {field("Título", "title")}
            {field("Cliente", "clientName")}
          </div>
          {area("Problema", "problem")}
          {area("Solución", "solution", 6)}
          <div className="grid gap-3 sm:grid-cols-2">
            {area("Incluye (uno por línea)", "scopeText", 6)}
            {area("No incluye (uno por línea)", "outOfScopeText", 6)}
          </div>
        </section>

        <section className="card space-y-3">
          <h2 className="font-semibold">Etapas</h2>
          {p.phases.map((ph, i) => (
            <div key={i} className="grid gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-[1fr_8rem]">
              <input className="input" disabled={!editable} value={ph.name} aria-label="Nombre de la etapa"
                onChange={(e) => set("phases", p.phases.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
              <label className="flex items-center gap-1 text-xs">
                <input className="input" type="number" min={0.5} step={0.5} disabled={!editable} value={ph.durationWeeks}
                  onChange={(e) => set("phases", p.phases.map((x, j) => (j === i ? { ...x, durationWeeks: Number(e.target.value) } : x)))} />
                sem.
              </label>
              <textarea className="input sm:col-span-2" rows={2} disabled={!editable} value={ph.description} aria-label="Descripción"
                onChange={(e) => set("phases", p.phases.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} />
              <textarea className="input sm:col-span-2" rows={2} disabled={!editable} value={ph.deliverablesText} placeholder="Entregables (uno por línea)"
                onChange={(e) => set("phases", p.phases.map((x, j) => (j === i ? { ...x, deliverablesText: e.target.value } : x)))} />
              {editable && p.phases.length > 1 && (
                <button type="button" className="text-left text-xs text-red-600" onClick={() => set("phases", p.phases.filter((_, j) => j !== i))}>
                  Quitar etapa
                </button>
              )}
            </div>
          ))}
          {editable && p.phases.length < 6 && (
            <button type="button" className="btn text-xs" onClick={() => set("phases", [...p.phases, { name: "", description: "", durationWeeks: 1, deliverables: [], deliverablesText: "" }])}>
              + Etapa
            </button>
          )}
        </section>

        <section className="card space-y-3">
          <h2 className="font-semibold">Inversión</h2>
          {p.items.map((item, i) => {
            const service = services.find((s) => s.id === item.serviceId);
            return (
              <div key={i} className="grid gap-2 sm:grid-cols-[12rem_1fr_9rem_auto]">
                <select className="input" disabled={!editable} value={item.serviceId}
                  onChange={(e) => set("items", p.items.map((x, j) => (j === i ? { ...x, serviceId: e.target.value } : x)))}>
                  {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <input className="input" disabled={!editable} value={item.description} aria-label="Descripción del ítem"
                  onChange={(e) => set("items", p.items.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} />
                <input className="input" type="number" min={0} disabled={!editable} value={item.priceUsd} aria-label="Precio USD"
                  onChange={(e) => set("items", p.items.map((x, j) => (j === i ? { ...x, priceUsd: Number(e.target.value) } : x)))} />
                {editable && p.items.length > 1 ? (
                  <button type="button" className="text-xs text-red-600" onClick={() => set("items", p.items.filter((_, j) => j !== i))}>Quitar</button>
                ) : <span />}
                {service?.currency === "USD" && typeof service.priceFrom === "number" && item.priceUsd < service.priceFrom && (
                  <p className="text-xs text-amber-700 sm:col-span-4">Por debajo de tu precio «desde» ({usd(service.priceFrom)}).</p>
                )}
              </div>
            );
          })}
          {editable && services.length > 0 && (
            <button type="button" className="btn text-xs" onClick={() => set("items", [...p.items, { serviceId: services[0].id, description: "", priceUsd: 0 }])}>
              + Ítem
            </button>
          )}
          <p className="text-right font-semibold">Total: {usd(total)}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {field("Condiciones de pago", "paymentTerms")}
            {field("Válida hasta", "validUntil", "date")}
          </div>
          {area("Notas de precio (solo para vos, no salen en el PDF)", "pricingNotes", 3)}
        </section>
      </div>

      <aside className="space-y-4 text-sm">
        <section className="card space-y-2">
          {error && <p className="text-red-600">{error}</p>}
          {message && <p className="text-green-700">{message}</p>}
          {editable && (
            <button className="btn-primary w-full" disabled={pending || !dirty} onClick={save}>
              {dirty ? "Guardar cambios" : "Sin cambios"}
            </button>
          )}
          {proposal.status === "pending" && (
            <button className="btn w-full" disabled={pending || dirty} onClick={() => run(() => setProposalStatusAction(proposal.id, "approved"))}>
              Aprobar (lista para enviar)
            </button>
          )}
          {proposal.status === "approved" && (
            <>
              <Link className="btn block w-full text-center" href={`/imprimir/propuesta/${proposal.id}`} target="_blank">
                Exportar PDF
              </Link>
              <button className="btn-primary w-full" disabled={pending || dirty} onClick={() => run(() => setProposalStatusAction(proposal.id, "sent"))}>
                Ya la envié
              </button>
              <button className="btn w-full" disabled={pending} onClick={() => run(() => setProposalStatusAction(proposal.id, "pending"))}>
                Volver a borrador
              </button>
            </>
          )}
          {proposal.status === "sent" && (
            <>
              <Link className="btn block w-full text-center" href={`/imprimir/propuesta/${proposal.id}`} target="_blank">
                Ver PDF
              </Link>
              <button className="btn w-full" disabled={pending} onClick={() => run(() => registerReplyAction(proposal.id))}>
                El cliente respondió
              </button>
              <button className="btn-primary w-full" disabled={pending} onClick={() => run(() => setProposalStatusAction(proposal.id, "won"))}>
                Ganada
              </button>
              <button className="btn-danger w-full" disabled={pending} onClick={() => run(() => setProposalStatusAction(proposal.id, "lost", feedback))}>
                Perdida
              </button>
              <input className="input" placeholder="Motivo si se perdió (opcional)" value={feedback} onChange={(e) => setFeedback(e.target.value)} />
            </>
          )}
          {proposal.status === "lost" && (
            <button className="btn w-full" disabled={pending} onClick={() => run(() => setProposalStatusAction(proposal.id, "sent"))}>
              Reabrir
            </button>
          )}
          {(proposal.status === "pending" || proposal.status === "approved") && (
            <button className="btn-danger w-full" disabled={pending} onClick={() => run(() => setProposalStatusAction(proposal.id, "rejected", feedback))}>
              Descartar
            </button>
          )}
          {proposal.status === "rejected" && (
            <button className="btn w-full" disabled={pending} onClick={() => run(() => setProposalStatusAction(proposal.id, "pending"))}>
              Recuperar como borrador
            </button>
          )}
        </section>

        {(proposal.status === "pending" || proposal.status === "approved" || proposal.status === "rejected") && (
          <section className="card space-y-2">
            <p className="font-medium">Regenerar con esta corrección</p>
            <textarea className="input" rows={4} value={correction} placeholder="Ej.: separá el diseño del desarrollo y bajá a 3 etapas"
              onChange={(e) => setCorrection(e.target.value)} />
            <button className="btn w-full" disabled={pending || !correction.trim()}
              onClick={() => run(() => regenerateProposalAction(proposal.id, correction), () => window.location.reload())}>
              {pending ? "Trabajando…" : "Regenerar"}
            </button>
            <p className="text-xs text-slate-500">Reemplaza el contenido actual por una nueva versión del agente.</p>
          </section>
        )}
        {proposal.feedback && <p className="text-xs text-slate-500">Última nota: {proposal.feedback}</p>}
      </aside>
    </div>
  );
}
