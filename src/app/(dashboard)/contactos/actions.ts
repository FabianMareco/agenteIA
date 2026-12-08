"use server";

import { revalidatePath } from "next/cache";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { requireAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import { connectDb } from "@/lib/db/connect";
import { Diagnosis } from "@/lib/db/models/Diagnosis";
import { Lead, LEAD_STAGES } from "@/lib/db/models/Lead";
import { Conversation } from "@/lib/db/models/Conversation";
import { logActivity } from "@/lib/activity";

export type ActionResult = { ok: true } | { ok: false; error: string };

async function businessId(): Promise<string> {
  await requireAdmin();
  const business = await getCurrentBusiness();
  if (!business) throw new Error("No hay negocio seleccionado");
  await connectDb();
  return business.id;
}

function refresh() {
  revalidatePath("/contactos");
  revalidatePath("/bandeja");
}

export async function approveDiagnosisAction(id: string): Promise<ActionResult> {
  const bid = await businessId();
  if (!isValidObjectId(id)) return { ok: false, error: "Id inválido" };
  const diagnosis = await Diagnosis.findOneAndUpdate({ _id: id, businessId: bid }, { status: "approved" });
  if (!diagnosis) return { ok: false, error: "Diagnóstico no encontrado" };
  await Lead.updateOne({ _id: diagnosis.leadId, businessId: bid, stage: "new" }, { stage: "diagnosed" });
  await logActivity({ businessId: bid, actor: "admin", actorName: "admin", action: "diagnosis_approved", targetId: id });
  refresh();
  return { ok: true };
}

export async function rejectDiagnosisAction(id: string, feedback: string): Promise<ActionResult> {
  const bid = await businessId();
  if (!isValidObjectId(id)) return { ok: false, error: "Id inválido" };
  const result = await Diagnosis.updateOne({ _id: id, businessId: bid }, { status: "rejected", feedback: feedback.slice(0, 1000) });
  if (!result.matchedCount) return { ok: false, error: "Diagnóstico no encontrado" };
  await logActivity({ businessId: bid, actor: "admin", actorName: "admin", action: "diagnosis_rejected", targetId: id, details: feedback.slice(0, 300) });
  refresh();
  return { ok: true };
}

const editSchema = z.object({
  summary: z.string().trim().min(1).max(1500),
  proposalDraft: z.string().trim().max(3000),
  painPoints: z.array(z.string().trim().min(1).max(300)).max(8),
  openQuestions: z.array(z.string().trim().min(1).max(300)).max(8),
});

export async function updateDiagnosisAction(id: string, data: unknown): Promise<ActionResult> {
  const bid = await businessId();
  const parsed = editSchema.safeParse(data);
  if (!parsed.success || !isValidObjectId(id)) return { ok: false, error: "Datos inválidos" };
  const result = await Diagnosis.updateOne({ _id: id, businessId: bid }, parsed.data);
  if (!result.matchedCount) return { ok: false, error: "Diagnóstico no encontrado" };
  await logActivity({ businessId: bid, actor: "admin", actorName: "admin", action: "diagnosis_edited", targetId: id });
  refresh();
  return { ok: true };
}

export async function setLeadStageAction(id: string, stage: string): Promise<ActionResult> {
  const bid = await businessId();
  const parsed = z.enum(LEAD_STAGES).safeParse(stage);
  if (!parsed.success || !isValidObjectId(id)) return { ok: false, error: "Datos inválidos" };
  const result = await Lead.updateOne({ _id: id, businessId: bid }, { stage: parsed.data });
  if (!result.matchedCount) return { ok: false, error: "Contacto no encontrado" };
  await logActivity({ businessId: bid, actor: "admin", actorName: "admin", action: `lead_${parsed.data}`, targetId: id });
  refresh();
  return { ok: true };
}

export async function closeConversationAction(id: string): Promise<ActionResult> {
  const bid = await businessId();
  if (!isValidObjectId(id)) return { ok: false, error: "Id inválido" };
  await Conversation.updateOne({ _id: id, businessId: bid }, { status: "closed" });
  await logActivity({ businessId: bid, actor: "admin", actorName: "admin", action: "conversation_closed", targetId: id });
  refresh();
  return { ok: true };
}
