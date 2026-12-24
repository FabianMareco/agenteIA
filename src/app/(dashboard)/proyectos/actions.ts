"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import {
  approveProjectPlan,
  createIdea,
  planProject,
  rejectProjectPlan,
  setProjectStatus,
  setTaskStatus,
  toggleAssumption,
  unstickProject,
} from "@/lib/project-service";
import { PROJECT_STATUSES, TASK_STATUSES } from "@/lib/constants";
import { isIsoDate } from "@/lib/dates";

export type ActionResult = { ok: true } | { ok: false; error: string };

async function currentBusinessId(): Promise<string> {
  await requireAdmin();
  const business = await getCurrentBusiness();
  if (!business) throw new Error("No hay negocio seleccionado");
  return business.id;
}

function refresh(projectId?: string) {
  revalidatePath("/proyectos");
  revalidatePath("/bandeja");
  revalidatePath("/propuestas");
  if (projectId) revalidatePath(`/proyectos/${projectId}`);
}

function fail(error: unknown): ActionResult {
  console.error(error);
  return { ok: false, error: error instanceof Error ? error.message : "Error desconocido" };
}

export async function createIdeaAction(formData: FormData) {
  const businessId = await currentBusinessId();
  const idea = String(formData.get("idea") ?? "").trim();
  if (idea.length < 3) return;
  const id = await createIdea(businessId, idea.slice(0, 2000));
  refresh();
  if (formData.get("open") === "1") redirect(`/proyectos/${id}`);
}

const planSchema = z.object({
  hoursPerWeek: z.number().min(1).max(60),
  targetDate: z.string().refine((v) => v === "" || isIsoDate(v), "Fecha inválida"),
  correction: z.string().max(1000).optional(),
});

export async function planProjectAction(projectId: string, input: z.input<typeof planSchema>): Promise<ActionResult> {
  try {
    const businessId = await currentBusinessId();
    const parsed = planSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
    await planProject(businessId, projectId, parsed.data);
    refresh(projectId);
    return { ok: true };
  } catch (error) {
    refresh(projectId);
    return fail(error);
  }
}

export async function approveProjectAction(projectId: string): Promise<ActionResult> {
  const ok = await approveProjectPlan(await currentBusinessId(), projectId);
  refresh(projectId);
  return ok ? { ok: true } : { ok: false, error: "El plan ya no está pendiente" };
}

export async function rejectProjectAction(projectId: string, feedback: string): Promise<ActionResult> {
  const ok = await rejectProjectPlan(await currentBusinessId(), projectId, feedback);
  refresh(projectId);
  return ok ? { ok: true } : { ok: false, error: "El plan ya no está pendiente" };
}

export async function setProjectStatusAction(projectId: string, status: string): Promise<ActionResult> {
  const parsed = z.enum(PROJECT_STATUSES).safeParse(status);
  if (!parsed.success) return { ok: false, error: "Estado inválido" };
  const ok = await setProjectStatus(await currentBusinessId(), projectId, parsed.data);
  refresh(projectId);
  return ok ? { ok: true } : { ok: false, error: "No se puede pasar a ese estado" };
}

export async function toggleAssumptionAction(projectId: string, index: number): Promise<ActionResult> {
  const ok = await toggleAssumption(await currentBusinessId(), projectId, index);
  refresh(projectId);
  return ok ? { ok: true } : { ok: false, error: "Supuesto no encontrado" };
}

export async function setTaskStatusAction(taskId: string, status: string, projectId?: string): Promise<ActionResult> {
  const parsed = z.enum(TASK_STATUSES).safeParse(status);
  if (!parsed.success) return { ok: false, error: "Estado inválido" };
  const ok = await setTaskStatus(await currentBusinessId(), taskId, parsed.data);
  refresh(projectId);
  return ok ? { ok: true } : { ok: false, error: "Tarea no encontrada" };
}

export async function unstickProjectAction(projectId: string): Promise<ActionResult> {
  try {
    await unstickProject(await currentBusinessId(), projectId);
    refresh(projectId);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}
