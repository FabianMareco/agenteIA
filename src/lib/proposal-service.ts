import "server-only";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { connectDb } from "@/lib/db/connect";
import { Proposal } from "@/lib/db/models/Proposal";
import { Diagnosis } from "@/lib/db/models/Diagnosis";
import { Lead } from "@/lib/db/models/Lead";
import { Task } from "@/lib/db/models/Task";
import { getBusinessById } from "@/lib/business";
import { logActivity } from "@/lib/activity";
import { diffDays, todayIso } from "@/lib/dates";
import { FOLLOW_UP_DAYS, type ProposalStatus } from "@/lib/constants";
import {
  AGENT_NAME,
  draftFollowUp,
  generateProposalDraft,
  proposalDraftSchema,
  proposalLanguage,
} from "@/lib/agents/proposals";
import type { LlmClient } from "@/lib/llm";

/*
 * Conecta el agente de propuestas con MongoDB. Todo filtra por businessId.
 * Ciclo: pending (borrador) → approved (lista) → sent → won | lost. rejected = descartada.
 */

export interface ProposalView {
  id: string;
  leadId: string;
  diagnosisId: string;
  language: string;
  title: string;
  clientName: string;
  problem: string;
  solution: string;
  scope: string[];
  outOfScope: string[];
  phases: { name: string; description: string; durationWeeks: number; deliverables: string[] }[];
  items: { serviceId: string; description: string; priceUsd: number }[];
  totalUsd: number;
  paymentTerms: string;
  validUntil: string;
  pricingNotes: string;
  status: ProposalStatus;
  feedback: string;
  sentAt: string | null;
  createdAt: string;
  version: string;
}

export function toProposalView(doc: Record<string, unknown> & { _id: unknown }): ProposalView {
  const d = JSON.parse(JSON.stringify(doc)) as Record<string, never>;
  return {
    id: String(doc._id),
    leadId: String(d.leadId),
    diagnosisId: String(d.diagnosisId),
    language: d.language ?? "es",
    title: d.title,
    clientName: d.clientName ?? "",
    problem: d.problem ?? "",
    solution: d.solution ?? "",
    scope: d.scope ?? [],
    outOfScope: d.outOfScope ?? [],
    phases: d.phases ?? [],
    items: d.items ?? [],
    totalUsd: d.totalUsd ?? 0,
    paymentTerms: d.paymentTerms ?? "",
    validUntil: d.validUntil ?? "",
    pricingNotes: d.pricingNotes ?? "",
    status: d.status,
    feedback: d.feedback ?? "",
    sentAt: d.sentAt ?? null,
    createdAt: d.createdAt ?? "",
    version: d.updatedAt ?? "",
  };
}

async function loadProfile(businessId: string) {
  const business = await getBusinessById(businessId);
  if (!business) throw new Error("Negocio no encontrado");
  const { id: _id, ...profile } = business;
  return profile;
}

export async function getProposal(businessId: string, id: string) {
  if (!isValidObjectId(id)) return null;
  await connectDb();
  const doc = await Proposal.findOne({ _id: id, businessId }).lean();
  return doc ? toProposalView(doc) : null;
}

export async function listProposals(businessId: string, status?: ProposalStatus) {
  await connectDb();
  const docs = await Proposal.find({ businessId, ...(status ? { status } : {}) }).sort({ updatedAt: -1 }).limit(200).lean();
  return docs.map(toProposalView);
}

/**
 * Genera una propuesta desde un diagnóstico aprobado. Con proposalId, la regenera con la
 * corrección del dueño (vuelve a "pending").
 */
export async function generateProposal(
  businessId: string,
  diagnosisId: string,
  options: { proposalId?: string; correction?: string; client?: LlmClient } = {},
): Promise<string> {
  if (!isValidObjectId(diagnosisId)) throw new Error("Diagnóstico inválido");
  await connectDb();
  const diagnosis = await Diagnosis.findOne({ _id: diagnosisId, businessId }).lean();
  if (!diagnosis) throw new Error("Diagnóstico no encontrado");
  if (diagnosis.status !== "approved") throw new Error("Primero aprobá el diagnóstico");
  const lead = await Lead.findOne({ _id: diagnosis.leadId, businessId }).lean();
  if (!lead) throw new Error("Contacto no encontrado");

  const language = proposalLanguage(lead.language);
  const { result } = await generateProposalDraft(
    businessId,
    {
      today: todayIso(),
      language,
      lead: { name: lead.name, businessType: lead.businessType },
      diagnosis: {
        summary: diagnosis.summary,
        painPoints: diagnosis.painPoints,
        currentTools: diagnosis.currentTools,
        recommendedServices: diagnosis.recommendedServices.map((s) => ({ serviceId: s.serviceId ?? "", reason: s.reason ?? "" })),
        openQuestions: diagnosis.openQuestions,
        urgency: diagnosis.urgency,
        budgetRange: diagnosis.budgetRange,
        proposalDraft: diagnosis.proposalDraft,
      },
      correction: options.correction,
    },
    { getBusinessProfile: () => loadProfile(businessId), client: options.client },
  );

  const data = { ...result, language, status: "pending" as const, feedback: options.correction ?? "" };
  let id: string;
  if (options.proposalId && isValidObjectId(options.proposalId)) {
    const updated = await Proposal.findOneAndUpdate(
      { _id: options.proposalId, businessId, status: { $in: ["pending", "approved", "rejected"] } },
      data,
      { returnDocument: "after" },
    );
    if (!updated) throw new Error("Propuesta no encontrada o ya enviada");
    id = String(updated._id);
  } else {
    const created = await Proposal.create({ ...data, businessId, leadId: lead._id, diagnosisId: diagnosis._id });
    id = String(created._id);
  }
  await logActivity({
    businessId,
    actor: "agent",
    actorName: AGENT_NAME,
    action: options.proposalId ? "proposal_regenerated" : "proposal_created",
    targetId: id,
  });
  return id;
}

// La edición manual usa el mismo esquema que el agente; el total se recalcula.
export const proposalEditSchema = proposalDraftSchema.omit({ totalUsd: true });

export async function updateProposal(businessId: string, id: string, data: unknown): Promise<string[]> {
  const parsed = proposalEditSchema.safeParse(data);
  if (!parsed.success) return parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
  if (!isValidObjectId(id)) return ["Id inválido"];
  await connectDb();
  const totalUsd = Math.round(parsed.data.items.reduce((acc, i) => acc + i.priceUsd, 0) * 100) / 100;
  const result = await Proposal.updateOne(
    { _id: id, businessId, status: { $in: ["pending", "approved"] } },
    { ...parsed.data, totalUsd },
  );
  if (!result.matchedCount) return ["La propuesta no existe o ya fue enviada"];
  await logActivity({ businessId, actor: "admin", actorName: "admin", action: "proposal_edited", targetId: id });
  return [];
}

const TRANSITIONS: Record<ProposalStatus, ProposalStatus[]> = {
  pending: ["approved", "rejected"],
  approved: ["sent", "pending", "rejected"],
  sent: ["won", "lost"],
  won: [],
  lost: ["sent"],
  rejected: ["pending"],
};

export async function setProposalStatus(
  businessId: string,
  id: string,
  status: ProposalStatus,
  feedback = "",
): Promise<string | null> {
  if (!isValidObjectId(id)) return "Id inválido";
  await connectDb();
  const proposal = await Proposal.findOne({ _id: id, businessId });
  if (!proposal) return "Propuesta no encontrada";
  if (!TRANSITIONS[proposal.status as ProposalStatus].includes(status)) {
    return `No se puede pasar de "${proposal.status}" a "${status}"`;
  }
  proposal.status = status;
  if (feedback) proposal.feedback = feedback.slice(0, 1000);
  const now = new Date();
  if (status === "sent") {
    proposal.sentAt = now;
    await Lead.updateOne({ _id: proposal.leadId, businessId }, { stage: "proposal", lastContactAt: now });
  }
  if (status === "won" || status === "lost") {
    proposal.closedAt = now;
    await Lead.updateOne({ _id: proposal.leadId, businessId }, { stage: status });
    // Los seguimientos que quedaban abiertos ya no hacen falta.
    await Task.updateMany(
      { businessId, type: "follow_up", relatedId: proposal._id, status: { $in: ["pending", "todo"] } },
      { status: "skipped" },
    );
  }
  await proposal.save();
  await logActivity({ businessId, actor: "admin", actorName: "admin", action: `proposal_${status}`, targetId: id, details: feedback.slice(0, 300) });
  return null;
}

/** El cliente respondió: se reinicia la cuenta de días para el seguimiento. */
export async function registerReply(businessId: string, proposalId: string): Promise<boolean> {
  if (!isValidObjectId(proposalId)) return false;
  await connectDb();
  const proposal = await Proposal.findOne({ _id: proposalId, businessId }).lean();
  if (!proposal) return false;
  await Lead.updateOne({ _id: proposal.leadId, businessId }, { lastContactAt: new Date() });
  await Task.updateMany(
    { businessId, type: "follow_up", relatedId: proposal._id, status: "pending" },
    { status: "skipped" },
  );
  await logActivity({ businessId, actor: "admin", actorName: "admin", action: "lead_replied", targetId: proposalId });
  return true;
}

const MAX_FOLLOW_UPS = 3;

/**
 * Para cada propuesta enviada sin respuesta hace FOLLOW_UP_DAYS días, crea una tarea de
 * seguimiento (pending) con un borrador de mensaje. La usa el cron diario.
 */
export async function createFollowUps(businessId: string, options: { today?: string; client?: LlmClient } = {}) {
  await connectDb();
  const today = options.today ?? todayIso();
  const proposals = await Proposal.find({ businessId, status: "sent" }).lean();
  let created = 0;
  for (const proposal of proposals) {
    const lead = await Lead.findOne({ _id: proposal.leadId, businessId }).lean();
    if (!lead) continue;
    const tasks = await Task.find({ businessId, type: "follow_up", relatedId: proposal._id }).sort({ createdAt: -1 }).lean();
    if (tasks.length >= MAX_FOLLOW_UPS) continue;
    if (tasks.some((t) => t.status === "pending" || t.status === "todo")) continue;

    const lastTouch = [proposal.sentAt, lead.lastContactAt, tasks[0]?.completedAt ?? tasks[0]?.createdAt]
      .filter((d): d is Date => Boolean(d))
      .map((d) => todayIso(undefined, new Date(d)))
      .sort()
      .at(-1);
    if (!lastTouch) continue;
    const days = diffDays(lastTouch, today);
    if (days < FOLLOW_UP_DAYS) continue;

    const { result } = await draftFollowUp(
      businessId,
      {
        language: proposalLanguage(lead.language),
        leadName: lead.name,
        proposalTitle: proposal.title,
        totalUsd: proposal.totalUsd,
        validUntil: proposal.validUntil,
        daysWithoutReply: days,
        previousFollowUps: tasks.length,
      },
      { getBusinessProfile: () => loadProfile(businessId), client: options.client },
    );
    const task = await Task.create({
      businessId,
      type: "follow_up",
      relatedId: proposal._id,
      title: result.title,
      description: `Propuesta "${proposal.title}" enviada sin respuesta hace ${days} días.`,
      dueAt: today,
      draftMessage: result.draftMessage,
      status: "pending",
    });
    await logActivity({ businessId, actor: "agent", actorName: AGENT_NAME, action: "follow_up_created", targetId: String(task._id) });
    created++;
  }
  return created;
}

export const proposalStatusSchema = z.enum(["pending", "approved", "sent", "won", "lost", "rejected"]);
