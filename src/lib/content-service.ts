import "server-only";
import { Types } from "mongoose";
import { connectDb } from "@/lib/db/connect";
import { ContentPlan } from "@/lib/db/models/ContentPlan";
import { Post } from "@/lib/db/models/Post";
import { getBusinessById } from "@/lib/business";
import { logActivity } from "@/lib/activity";
import {
  AGENT_NAME,
  contentRequestSchema,
  runContentAgent,
  type ContentRequest,
  type PlanDraft,
  type RecentPost,
} from "@/lib/agents/content";
import type { AgentEvent } from "@/lib/llm";
import type { z } from "zod";

/*
 * Conecta el agente de contenido (que no sabe nada de MongoDB) con la base de datos.
 * Así el agente se puede testear con dependencias simuladas.
 */

async function loadProfile(businessId: string) {
  const business = await getBusinessById(businessId);
  if (!business) throw new Error("Negocio no encontrado");
  return business;
}

export async function listRecentPosts(businessId: string, limit: number): Promise<RecentPost[]> {
  await connectDb();
  const posts = await Post.find(
    { businessId, status: { $ne: "rejected" } },
    { date: 1, channel: 1, pillar: 1, hook: 1 },
  )
    .sort({ date: -1 })
    .limit(limit)
    .lean();
  return posts.map((p) => ({ date: p.date, channel: p.channel, pillar: p.pillar, hook: p.hook }));
}

async function savePlanWithPosts(
  businessId: string,
  planId: string,
  plan: PlanDraft,
): Promise<{ planId: string; postCount: number }> {
  await connectDb();
  await Post.insertMany(
    plan.posts.map((post) => ({ ...post, businessId, planId, status: "pending" })),
  );
  await ContentPlan.updateOne(
    { _id: planId, businessId },
    { strategySummary: plan.strategySummary, pillars: plan.pillars, status: "pending" },
  );
  await logActivity({
    businessId,
    actor: "agent",
    actorName: AGENT_NAME,
    action: "plan_saved",
    targetId: planId,
    details: `${plan.posts.length} posts pendientes`,
  });
  return { planId, postCount: plan.posts.length };
}

/** Crea el plan en estado "generating" y ejecuta el agente. */
export async function generateContentPlan(
  businessId: string,
  rawRequest: z.input<typeof contentRequestSchema>,
  onEvent?: (event: AgentEvent) => void,
) {
  const request: ContentRequest = contentRequestSchema.parse(rawRequest);
  await connectDb();
  const planId = new Types.ObjectId().toString();
  await ContentPlan.create({
    _id: planId,
    businessId,
    month: request.month,
    goals: request.goals,
    channels: request.channels,
    languages: request.languages,
    frequency: request.frequency,
    pillars: request.pillars,
    status: "generating",
  });

  try {
    return await runContentAgent(businessId, request, {
      getBusinessProfile: () => loadProfile(businessId),
      listRecentPosts: (limit) => listRecentPosts(businessId, limit),
      savePlan: (plan) => savePlanWithPosts(businessId, planId, plan),
      onEvent,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido";
    await ContentPlan.updateOne({ _id: planId }, { status: "failed", error: message });
    await logActivity({
      businessId,
      actor: "agent",
      actorName: AGENT_NAME,
      action: "plan_failed",
      targetId: planId,
      details: message,
    });
    throw error;
  }
}
