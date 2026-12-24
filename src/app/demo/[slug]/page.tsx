import Link from "next/link";
import { notFound } from "next/navigation";
import { getDemo } from "@/lib/demo/service";
import { CHANNEL_LABELS, FORMAT_LABELS, PROPOSAL_STATUS_LABELS, PROJECT_STATUS_LABELS, STATUS_LABELS, TASK_STATUS_LABELS } from "@/lib/constants";
import { STAGE_LABELS, URGENCY_LABELS } from "@/lib/leads";

const SECTIONS = [
  { id: "contenido", label: "Contenido" },
  { id: "contactos", label: "Contactos y diagnósticos" },
  { id: "propuestas", label: "Propuestas" },
  { id: "proyectos", label: "Proyectos" },
  { id: "perfil", label: "Perfil del negocio" },
] as const;

export default async function DemoBusinessPage(props: PageProps<"/demo/[slug]">) {
  const { slug } = await props.params;
  const sp = await props.searchParams;
  const demo = await getDemo(slug);
  if (!demo) notFound();
  const section = SECTIONS.find((s) => s.id === sp.seccion)?.id ?? "contenido";
  const { profile } = demo;
  const services = new Map(profile.services.map((s) => [s.id, s.name]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/demo" className="text-sm text-brand-600 hover:underline">← Otros negocios</Link>
          <h1 className="text-2xl font-bold">{profile.name}</h1>
          <p className="text-sm text-slate-500">{profile.description}</p>
        </div>
        <Link href={`/chat/${profile.slug}`} target="_blank" className="btn-primary">
          Probar el recepcionista
        </Link>
      </div>
      <nav className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {SECTIONS.map((s) => (
          <Link key={s.id} href={`/demo/${slug}?seccion=${s.id}`}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${s.id === section ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
            {s.label}
          </Link>
        ))}
      </nav>

      {section === "contenido" && (
        <div className="grid gap-4 lg:grid-cols-2">
          {demo.posts.map((p) => (
            <article key={p.id} className="card space-y-2 text-sm">
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded bg-brand-50 px-2 py-0.5 font-semibold text-brand-700">{CHANNEL_LABELS[p.channel]}</span>
                <span className="rounded bg-slate-100 px-2 py-0.5">{FORMAT_LABELS[p.format]}</span>
                <span className="rounded bg-slate-100 px-2 py-0.5">{p.date}</span>
                <span className="rounded bg-amber-50 px-2 py-0.5">{STATUS_LABELS[p.status]}</span>
              </div>
              <p className="font-semibold">{p.hook}</p>
              <p className="whitespace-pre-line">{p.caption}</p>
              {p.slides.length > 0 && <ol className="list-decimal pl-5">{p.slides.map((s) => <li key={s}>{s}</li>)}</ol>}
              {p.script && <p className="text-slate-600"><span className="font-medium">Guion:</span> {p.script}</p>}
              <p>CTA: {p.cta}</p>
              {p.hashtags.length > 0 && <p className="text-brand-600">{p.hashtags.join(" ")}</p>}
              <p className="text-xs text-slate-500">Imagen: {p.visualBrief}</p>
              {p.status === "pending" && (
                <p className="text-xs text-slate-400">En el producto real: Aprobar · Editar · Regenerar con corrección · Rechazar</p>
              )}
            </article>
          ))}
        </div>
      )}

      {section === "contactos" && (
        <div className="space-y-4">
          {demo.leads.length === 0 && <p className="card text-sm text-slate-500">Este negocio todavía no recibió consultas en la demo.</p>}
          {demo.leads.map((l) => (
            <div key={l.id} className="grid gap-4 lg:grid-cols-2">
              <div className="card space-y-2 text-sm">
                <p className="font-semibold">{l.name} · <span className="font-normal text-slate-500">{l.businessType} · {STAGE_LABELS[l.stage as keyof typeof STAGE_LABELS]}</span></p>
                <div className="max-h-80 space-y-2 overflow-y-auto">
                  {l.messages.map((m, i) => (
                    <p key={i} className={`rounded-lg px-3 py-2 ${m.role === "user" ? "ml-8 bg-brand-50" : "mr-8 bg-slate-100"}`}>{m.content}</p>
                  ))}
                </div>
              </div>
              {l.diagnosis ? (
                <div className="card space-y-2 text-sm">
                  <p className="font-semibold">Diagnóstico del recepcionista <span className="text-xs font-normal text-slate-500">({l.diagnosis.status === "pending" ? "esperando aprobación" : "aprobado"})</span></p>
                  <p>{l.diagnosis.summary}</p>
                  <ul className="list-disc pl-5">{l.diagnosis.painPoints.map((p) => <li key={p}>{p}</li>)}</ul>
                  <p>Urgencia: {URGENCY_LABELS[l.diagnosis.urgency]} · Madurez digital {l.diagnosis.digitalMaturity}/5</p>
                  <p>Recomienda: {l.diagnosis.recommendedServices.map((s) => services.get(s.serviceId) ?? s.serviceId).join(", ")}</p>
                  {l.diagnosis.openQuestions.length > 0 && <p className="text-slate-600">Preguntas abiertas: {l.diagnosis.openQuestions.join(" · ")}</p>}
                </div>
              ) : (
                <div className="card text-sm text-slate-500">Todavía sin diagnóstico: la conversación sigue.</div>
              )}
            </div>
          ))}
        </div>
      )}

      {section === "propuestas" && (
        <div className="space-y-4">
          {demo.proposals.length === 0 && <p className="card text-sm text-slate-500">Sin propuestas en este negocio de ejemplo.</p>}
          {demo.proposals.map((p) => (
            <article key={p.id} className="card space-y-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{p.title}</h2>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs">{PROPOSAL_STATUS_LABELS[p.status]}</span>
              </div>
              <p><span className="font-medium">Problema:</span> {p.problem}</p>
              <p><span className="font-medium">Solución:</span> {p.solution}</p>
              <div className="grid gap-4 md:grid-cols-2">
                <div><p className="font-medium">Incluye</p><ul className="list-disc pl-5">{p.scope.map((s) => <li key={s}>{s}</li>)}</ul></div>
                <div><p className="font-medium">No incluye</p><ul className="list-disc pl-5">{p.outOfScope.map((s) => <li key={s}>{s}</li>)}</ul></div>
              </div>
              <ol className="list-decimal pl-5">{p.phases.map((ph) => <li key={ph.name}>{ph.name} ({ph.durationWeeks} sem.)</li>)}</ol>
              <p className="font-semibold">Total: USD {p.totalUsd.toLocaleString("es-AR")} · {p.paymentTerms}</p>
            </article>
          ))}
        </div>
      )}

      {section === "proyectos" && (
        <div className="grid gap-4 lg:grid-cols-2">
          {demo.projects.map((p) => (
            <article key={p.id} className="card space-y-2 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">{p.title}</h2>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs">{PROJECT_STATUS_LABELS[p.status]}</span>
              </div>
              <p className="text-slate-600">{p.goal}</p>
              {p.stalled && <p className="font-medium text-red-600">Frenado: {p.daysWithoutProgress} días sin avances. El agente propone el próximo paso más chico.</p>}
              {p.milestones.length > 0 && (
                <ul className="space-y-1">{p.milestones.map((m) => <li key={m.name}><span className="font-medium">{m.name}</span> · {m.startsAt} → {m.endsAt}</li>)}</ul>
              )}
              {p.tasks.length > 0 && (
                <ul className="space-y-1 border-t border-slate-100 pt-2">
                  {p.tasks.map((t) => (
                    <li key={t.title} className={t.status === "done" ? "text-slate-400 line-through" : ""}>
                      {t.title} <span className="text-xs text-slate-500">· {t.dueAt} · {TASK_STATUS_LABELS[t.status as keyof typeof TASK_STATUS_LABELS]}</span>
                    </li>
                  ))}
                </ul>
              )}
              {p.status === "idea" && <p className="text-xs text-slate-500">Una idea suelta: el agente de Proyectos la convierte en un plan con hitos y tareas.</p>}
            </article>
          ))}
        </div>
      )}

      {section === "perfil" && (
        <div className="card space-y-2 text-sm">
          <p><span className="font-medium">Rubro:</span> {profile.industry}</p>
          <p><span className="font-medium">Público:</span> {profile.audience}</p>
          <p><span className="font-medium">Tono:</span> {profile.tone}</p>
          <p><span className="font-medium">Redes:</span> {profile.channels.map((c) => CHANNEL_LABELS[c]).join(", ")}</p>
          <div>
            <p className="font-medium">Servicios</p>
            <ul className="list-disc pl-5">
              {profile.services.map((s) => (
                <li key={s.id}>{s.name}{s.description ? `: ${s.description}` : ""}{typeof s.priceFrom === "number" ? ` (desde ${s.currency} ${s.priceFrom.toLocaleString("es-AR")})` : ""}</li>
              ))}
            </ul>
          </div>
          {profile.rules.length > 0 && <p><span className="font-medium">Nunca dice:</span> {profile.rules.join(" · ")}</p>}
          <p className="text-xs text-slate-500">Todo lo que generan los agentes sale de este perfil. Cambiás el perfil y el mismo sistema sirve para otro rubro.</p>
        </div>
      )}
    </div>
  );
}
