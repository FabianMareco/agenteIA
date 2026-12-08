export interface DiagnosisView {
  id: string;
  leadId: string;
  conversationId: string | null;
  summary: string;
  painPoints: string[];
  currentTools: string[];
  digitalMaturity: number | null;
  recommendedServices: { serviceId: string; reason: string }[];
  openQuestions: string[];
  urgency: "low" | "medium" | "high";
  budgetRange: string;
  proposalDraft: string;
  status: "pending" | "approved" | "rejected";
  feedback: string;
}

export function toDiagnosisView(doc: Record<string, unknown> & { _id: unknown }): DiagnosisView {
  const d = JSON.parse(JSON.stringify(doc)) as Record<string, never>;
  return {
    id: String(doc._id),
    leadId: String(d.leadId),
    conversationId: d.conversationId ? String(d.conversationId) : null,
    summary: d.summary,
    painPoints: d.painPoints ?? [],
    currentTools: d.currentTools ?? [],
    digitalMaturity: d.digitalMaturity ?? null,
    recommendedServices: d.recommendedServices ?? [],
    openQuestions: d.openQuestions ?? [],
    urgency: d.urgency ?? "medium",
    budgetRange: d.budgetRange ?? "",
    proposalDraft: d.proposalDraft ?? "",
    status: d.status,
    feedback: d.feedback ?? "",
  };
}

export const URGENCY_LABELS = { low: "Baja", medium: "Media", high: "Alta" } as const;
export const STAGE_LABELS = {
  new: "Nuevo",
  diagnosed: "Diagnosticado",
  proposal: "Propuesta",
  won: "Ganado",
  lost: "Perdido",
} as const;
