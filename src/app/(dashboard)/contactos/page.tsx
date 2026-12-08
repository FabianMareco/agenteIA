import Link from "next/link";
import { isValidObjectId } from "mongoose";
import { requireAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import { connectDb } from "@/lib/db/connect";
import { Lead } from "@/lib/db/models/Lead";
import { Conversation } from "@/lib/db/models/Conversation";
import { Diagnosis } from "@/lib/db/models/Diagnosis";
import { EmptyBusiness } from "@/components/empty-business";
import { DiagnosisCard } from "@/components/diagnosis-card";
import { toDiagnosisView, STAGE_LABELS } from "@/lib/leads";
import { LeadStageSelect, CloseConversationButton } from "./lead-controls";
import { GenerateProposalButton } from "@/components/generate-proposal-button";
import { Proposal } from "@/lib/db/models/Proposal";
import { PROPOSAL_STATUS_LABELS, type ProposalStatus } from "@/lib/constants";

// "Generar propuesta" llama al modelo.
export const maxDuration = 300;

const CONVERSATION_STATUS = { open: "Abierta", closed: "Cerrada", handoff: "Pidió hablar con una persona" } as const;

export default async function ContactsPage(props: PageProps<"/contactos">) {
  await requireAdmin();
  const business = await getCurrentBusiness();
  if (!business) return <EmptyBusiness />;
  const sp = await props.searchParams;
  const leadParam = typeof sp.lead === "string" && isValidObjectId(sp.lead) ? sp.lead : null;
  const convParam = typeof sp.conversacion === "string" && isValidObjectId(sp.conversacion) ? sp.conversacion : null;

  await connectDb();
  const [leads, handoffs] = await Promise.all([
    Lead.find({ businessId: business.id }).sort({ lastContactAt: -1 }).limit(200).lean(),
    Conversation.find({ businessId: business.id, status: "handoff" }).sort({ updatedAt: -1 }).limit(20).lean(),
  ]);

  // Detalle: por contacto o por conversación (las de "hablar con una persona" pueden no tener contacto).
  let conversation = convParam
    ? await Conversation.findOne({ _id: convParam, businessId: business.id }).lean()
    : null;
  const selectedLeadId = leadParam ?? (conversation?.leadId ? String(conversation.leadId) : null);
  const selectedLead = selectedLeadId ? leads.find((l) => String(l._id) === selectedLeadId) ?? null : null;
  if (!conversation && selectedLead?.conversationId) {
    conversation = await Conversation.findOne({ _id: selectedLead.conversationId, businessId: business.id }).lean();
  }
  const diagnoses = selectedLead
    ? await Diagnosis.find({ businessId: business.id, leadId: selectedLead._id }).sort({ createdAt: -1 }).lean()
    : [];
  const proposals = selectedLead
    ? await Proposal.find({ businessId: business.id, leadId: selectedLead._id }, { title: 1, status: 1, diagnosisId: 1 }).lean()
    : [];
  const serviceNames = Object.fromEntries(business.services.map((s) => [s.id, s.name]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Contactos</h1>
          <p className="text-sm text-slate-500">
            Personas que dejaron sus datos en el chat (
            <Link href={`/chat/${business.slug}`} className="text-brand-600 hover:underline" target="_blank">
              /chat/{business.slug}
            </Link>
            ).
          </p>
        </div>
      </div>

      {handoffs.length > 0 && (
        <div className="card border-amber-300 bg-amber-50 text-sm">
          <p className="font-medium">Conversaciones que piden hablar con una persona</p>
          <ul className="mt-1 space-y-1">
            {handoffs.map((c) => (
              <li key={String(c._id)}>
                <Link href={`/contactos?conversacion=${String(c._id)}`} className="text-brand-700 hover:underline">
                  {c.handoffReason || "Sin motivo"} · {new Date(c.updatedAt).toLocaleString("es-AR")}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="card overflow-x-auto p-0">
          {leads.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">Todavía no hay contactos.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Nombre</th>
                  <th className="px-3 py-2">Etapa</th>
                  <th className="px-3 py-2">Último contacto</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((l) => {
                  const id = String(l._id);
                  return (
                    <tr key={id} className={`border-b border-slate-100 ${id === selectedLeadId ? "bg-brand-50" : ""}`}>
                      <td className="px-3 py-2">
                        <Link href={`/contactos?lead=${id}`} className="font-medium text-brand-700 hover:underline">
                          {l.name}
                        </Link>
                        <div className="text-xs text-slate-500">{l.businessType}</div>
                      </td>
                      <td className="px-3 py-2">{STAGE_LABELS[l.stage as keyof typeof STAGE_LABELS]}</td>
                      <td className="px-3 py-2 text-xs text-slate-500">
                        {l.lastContactAt ? new Date(l.lastContactAt).toLocaleDateString("es-AR") : ""}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="space-y-4">
          {!selectedLead && !conversation && (
            <div className="card text-sm text-slate-500">Elegí un contacto para ver la conversación y el diagnóstico.</div>
          )}
          {selectedLead && (
            <div className="card space-y-2 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold">{selectedLead.name}</h2>
                <LeadStageSelect id={String(selectedLead._id)} stage={selectedLead.stage} />
              </div>
              <p>
                {[selectedLead.contact?.email, selectedLead.contact?.whatsapp].filter(Boolean).join(" · ")}
              </p>
              <p className="text-xs text-slate-500">
                Idioma {selectedLead.language} · consentimiento{" "}
                {selectedLead.consentAt ? new Date(selectedLead.consentAt).toLocaleString("es-AR") : "sí"}
              </p>
            </div>
          )}
          {diagnoses.map((d) => (
            <DiagnosisCard
              key={String(d._id)}
              diagnosis={toDiagnosisView(d)}
              leadName={selectedLead?.name ?? ""}
              leadContact={d.status === "pending" ? "Pendiente" : d.status === "approved" ? "Aprobado" : "Rechazado"}
              serviceNames={serviceNames}
              extra={
                d.status === "approved" && !proposals.some((p) => String(p.diagnosisId) === String(d._id)) ? (
                  <GenerateProposalButton diagnosisId={String(d._id)} />
                ) : undefined
              }
            />
          ))}
          {proposals.length > 0 && (
            <div className="card text-sm">
              <p className="font-medium">Propuestas</p>
              <ul className="mt-1 space-y-1">
                {proposals.map((p) => (
                  <li key={String(p._id)}>
                    <Link href={`/propuestas/${String(p._id)}`} className="text-brand-700 hover:underline">{p.title}</Link>{" "}
                    <span className="text-xs text-slate-500">· {PROPOSAL_STATUS_LABELS[p.status as ProposalStatus]}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {conversation && (
            <div className="card space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold">
                  Conversación · {CONVERSATION_STATUS[conversation.status as keyof typeof CONVERSATION_STATUS]}
                </h3>
                {conversation.status !== "closed" && <CloseConversationButton id={String(conversation._id)} />}
              </div>
              {conversation.guardFlags > 0 && (
                <p className="text-xs text-amber-700">
                  El filtro reemplazó {conversation.guardFlags} respuesta(s) con precios o plazos.
                </p>
              )}
              <div className="max-h-[32rem] space-y-2 overflow-y-auto">
                {conversation.messages.map((m, i) => (
                  <div
                    key={i}
                    className={`rounded-lg px-3 py-2 ${m.role === "user" ? "ml-8 bg-brand-50" : "mr-8 bg-slate-100"}`}
                  >
                    <p className="whitespace-pre-line">{m.content}</p>
                    <p className="mt-1 text-[10px] text-slate-400">{new Date(m.at).toLocaleString("es-AR")}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
