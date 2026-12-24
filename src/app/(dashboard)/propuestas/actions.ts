"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import {
  createFollowUps,
  generateProposal,
  getProposal,
  proposalStatusSchema,
  registerReply,
  setProposalStatus,
  updateProposal,
} from "@/lib/proposal-service";
import { runWeeklySummary } from "@/lib/weekly-service";
import { hasLlmKey, llmKeyName } from "@/lib/llm";

export type ActionResult = { ok: true; id?: string; message?: string } | { ok: false; error: string };

async function currentBusinessId(): Promise<string> {
  await requireAdmin();
  const business = await getCurrentBusiness();
  if (!business) throw new Error("No hay negocio seleccionado");
  return business.id;
}

function refresh(id?: string) {
  revalidatePath("/propuestas");
  revalidatePath("/bandeja");
  revalidatePath("/contactos");
  if (id) revalidatePath(`/propuestas/${id}`);
}

function fail(error: unknown): ActionResult {
  console.error(error);
  return { ok: false, error: error instanceof Error ? error.message : "Error desconocido" };
}

function requireKey(): ActionResult | null {
  return hasLlmKey() ? null : { ok: false, error: `Falta ${llmKeyName()} en el servidor.` };
}

export async function generateProposalAction(diagnosisId: string): Promise<ActionResult> {
  try {
    const businessId = await currentBusinessId();
    const missing = requireKey();
    if (missing) return missing;
    const id = await generateProposal(businessId, diagnosisId);
    refresh(id);
    return { ok: true, id };
  } catch (error) {
    return fail(error);
  }
}

export async function regenerateProposalAction(id: string, correction: string): Promise<ActionResult> {
  try {
    const businessId = await currentBusinessId();
    const missing = requireKey();
    if (missing) return missing;
    if (!correction.trim()) return { ok: false, error: "Escribí qué hay que corregir." };
    const proposal = await getProposal(businessId, id);
    if (!proposal) return { ok: false, error: "Propuesta no encontrada" };
    await generateProposal(businessId, proposal.diagnosisId, { proposalId: id, correction: correction.slice(0, 1000) });
    refresh(id);
    return { ok: true, id };
  } catch (error) {
    return fail(error);
  }
}

export async function updateProposalAction(id: string, data: unknown): Promise<ActionResult> {
  const errors = await updateProposal(await currentBusinessId(), id, data);
  refresh(id);
  return errors.length ? { ok: false, error: errors.join(" · ") } : { ok: true };
}

export async function setProposalStatusAction(id: string, status: string, feedback = ""): Promise<ActionResult> {
  const parsed = proposalStatusSchema.safeParse(status);
  if (!parsed.success) return { ok: false, error: "Estado inválido" };
  const error = await setProposalStatus(await currentBusinessId(), id, parsed.data, feedback);
  refresh(id);
  return error ? { ok: false, error } : { ok: true };
}

export async function registerReplyAction(id: string): Promise<ActionResult> {
  const ok = await registerReply(await currentBusinessId(), id);
  refresh(id);
  return ok ? { ok: true, message: "Anotado: la cuenta para el seguimiento vuelve a cero." } : { ok: false, error: "Propuesta no encontrada" };
}

export async function runFollowUpsNowAction(): Promise<ActionResult> {
  try {
    const businessId = await currentBusinessId();
    const missing = requireKey();
    if (missing) return missing;
    const created = await createFollowUps(businessId);
    refresh();
    return { ok: true, message: created ? `${created} seguimiento(s) nuevo(s) en la bandeja.` : "No hay propuestas que necesiten seguimiento." };
  } catch (error) {
    return fail(error);
  }
}

export async function runWeeklySummaryNowAction(): Promise<ActionResult> {
  try {
    const businessId = await currentBusinessId();
    const id = await runWeeklySummary(businessId, { email: false });
    revalidatePath("/resumen");
    return { ok: true, id };
  } catch (error) {
    return fail(error);
  }
}
