"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/session";
import { connectDb } from "@/lib/db/connect";
import { Post } from "@/lib/db/models/Post";
import { getCurrentBusiness } from "@/lib/business";
import { logActivity } from "@/lib/activity";
import { postDraftSchema, regeneratePost } from "@/lib/agents/content";
import { toPostView } from "@/lib/posts";

export type ActionResult = { ok: true } | { ok: false; error: string };

/** Busca el post asegurando que pertenezca al negocio seleccionado (multi-negocio). */
async function loadOwnedPost(postId: string) {
  await requireAdmin();
  const business = await getCurrentBusiness();
  if (!business || !z.string().regex(/^[a-f0-9]{24}$/).safeParse(postId).success) return null;
  await connectDb();
  const post = await Post.findOne({ _id: postId, businessId: business.id });
  return post ? { post, business } : null;
}

function refresh() {
  revalidatePath("/bandeja");
  revalidatePath("/calendario");
}

export async function approvePostAction(postId: string): Promise<ActionResult> {
  const owned = await loadOwnedPost(postId);
  if (!owned) return { ok: false, error: "Post no encontrado" };
  owned.post.status = "approved";
  await owned.post.save();
  await logActivity({ businessId: owned.business.id, actor: "admin", actorName: "admin", action: "post_approved", targetId: postId });
  refresh();
  return { ok: true };
}

export async function rejectPostAction(postId: string, feedback: string): Promise<ActionResult> {
  const owned = await loadOwnedPost(postId);
  if (!owned) return { ok: false, error: "Post no encontrado" };
  owned.post.status = "rejected";
  owned.post.feedback = feedback.slice(0, 1000);
  await owned.post.save();
  await logActivity({
    businessId: owned.business.id,
    actor: "admin",
    actorName: "admin",
    action: "post_rejected",
    targetId: postId,
    details: feedback.slice(0, 300),
  });
  refresh();
  return { ok: true };
}

/** Volver a pendiente un post aprobado o rechazado. */
export async function reopenPostAction(postId: string): Promise<ActionResult> {
  const owned = await loadOwnedPost(postId);
  if (!owned) return { ok: false, error: "Post no encontrado" };
  owned.post.status = "pending";
  await owned.post.save();
  await logActivity({ businessId: owned.business.id, actor: "admin", actorName: "admin", action: "post_reopened", targetId: postId });
  refresh();
  return { ok: true };
}

const editSchema = postDraftSchema.pick({
  hook: true,
  caption: true,
  script: true,
  slides: true,
  hashtags: true,
  cta: true,
  visualBrief: true,
  pillar: true,
});

export async function updatePostAction(postId: string, data: unknown): Promise<ActionResult> {
  const owned = await loadOwnedPost(postId);
  if (!owned) return { ok: false, error: "Post no encontrado" };
  const parsed = editSchema.safeParse(data);
  if (!parsed.success) return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  owned.post.set({ ...parsed.data, editedByAdmin: true, status: "pending" });
  await owned.post.save();
  await logActivity({ businessId: owned.business.id, actor: "admin", actorName: "admin", action: "post_edited", targetId: postId });
  refresh();
  return { ok: true };
}

export async function movePostAction(postId: string, date: string): Promise<ActionResult> {
  const owned = await loadOwnedPost(postId);
  if (!owned) return { ok: false, error: "Post no encontrado" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: "Fecha inválida" };
  const previous = owned.post.date;
  owned.post.date = date;
  await owned.post.save();
  await logActivity({
    businessId: owned.business.id,
    actor: "admin",
    actorName: "admin",
    action: "post_moved",
    targetId: postId,
    details: `${previous} -> ${date}`,
  });
  refresh();
  return { ok: true };
}

/** "Regenerar con esta corrección": el agente reescribe el post y vuelve a quedar pendiente. */
export async function regeneratePostAction(postId: string, correction: string): Promise<ActionResult> {
  const owned = await loadOwnedPost(postId);
  if (!owned) return { ok: false, error: "Post no encontrado" };
  const text = correction.trim().slice(0, 1000);
  if (!text) return { ok: false, error: "Escribí qué querés corregir" };

  const { id: _id, planId: _planId, status: _s, feedback: _f, editedByAdmin: _e, version: _v, ...current } = toPostView(
    owned.post.toObject(),
  );
  const { id: businessId, ...profile } = owned.business;
  try {
    const run = await regeneratePost(businessId, current, text, {
      getBusinessProfile: async () => profile,
    });
    owned.post.set({ ...run.result, status: "pending", feedback: text, editedByAdmin: false });
    await owned.post.save();
    await logActivity({
      businessId,
      actor: "agent",
      actorName: "content",
      action: "post_regenerated",
      targetId: postId,
      details: text.slice(0, 300),
    });
    refresh();
    return { ok: true };
  } catch (error) {
    console.error("Error regenerando post", error);
    return { ok: false, error: error instanceof Error ? error.message : "No se pudo regenerar" };
  }
}
