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
import { publishPost, schedulePost, setPostMedia, unschedulePost } from "@/lib/publish-service";
import { dateToZoned, zonedToDate } from "@/lib/dates";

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
  if (owned.post.status !== "approved" && owned.post.status !== "rejected") {
    return { ok: false, error: "Solo se reabren posts aprobados o rechazados" };
  }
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
  if (owned.post.status === "published") return { ok: false, error: "El post ya está publicado" };
  const previous = owned.post.date;
  owned.post.date = date;
  // Si estaba programado, mantiene la hora y cambia el día.
  if (owned.post.status === "scheduled" && owned.post.scheduledAt) {
    owned.post.scheduledAt = zonedToDate(`${date}T${dateToZoned(owned.post.scheduledAt).slice(11)}`);
  }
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

// ---------- Publicación (Fase 4) ----------

async function ownedBusinessId(postId: string): Promise<string | null> {
  const owned = await loadOwnedPost(postId);
  return owned ? owned.business.id : null;
}

function result(error: string | null): ActionResult {
  refresh();
  return error ? { ok: false, error } : { ok: true };
}

export async function setPostMediaAction(postId: string, urls: string[]): Promise<ActionResult> {
  const businessId = await ownedBusinessId(postId);
  if (!businessId) return { ok: false, error: "Post no encontrado" };
  return result(await setPostMedia(businessId, postId, urls));
}

export async function schedulePostAction(postId: string, localDateTime: string): Promise<ActionResult> {
  const businessId = await ownedBusinessId(postId);
  if (!businessId) return { ok: false, error: "Post no encontrado" };
  return result(await schedulePost(businessId, postId, localDateTime));
}

export async function unschedulePostAction(postId: string): Promise<ActionResult> {
  const businessId = await ownedBusinessId(postId);
  if (!businessId) return { ok: false, error: "Post no encontrado" };
  return result(await unschedulePost(businessId, postId));
}

/** "Publicar ahora": lo programa para este momento y lo publica en el acto. */
export async function publishNowAction(postId: string): Promise<ActionResult> {
  const businessId = await ownedBusinessId(postId);
  if (!businessId) return { ok: false, error: "Post no encontrado" };
  const now = new Date();
  const error = await schedulePost(businessId, postId, dateToZoned(now), now);
  if (error) return result(error);
  return result(await publishPost(postId, now));
}
