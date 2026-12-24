import "server-only";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { connectDb } from "@/lib/db/connect";
import { Post } from "@/lib/db/models/Post";
import { SocialAccount } from "@/lib/db/models/SocialAccount";
import { Business } from "@/lib/db/models/Business";
import { logActivity } from "@/lib/activity";
import { decrypt, encrypt } from "@/lib/crypto";
import { appUrl, sendAdminEmail } from "@/lib/email";
import { zonedToDate } from "@/lib/dates";
import { safeFetchImage } from "@/lib/web/safe-fetch";
import { instagramPublish, instagramRefresh } from "@/lib/social/instagram";
import { linkedinPublish } from "@/lib/social/linkedin";
import { SocialApiError, type PublishResult, type SocialNetwork, type TokenResult } from "@/lib/social/types";
import { nextStepAfterError } from "@/lib/social/retry";

/*
 * Publicación automática (Fase 4). Reglas:
 *  - Solo se publica un post "scheduled", y a "scheduled" solo se llega desde "approved".
 *  - TikTok queda manual (copiar texto / descargar guion).
 *  - Los tokens se guardan cifrados y nunca salen del servidor.
 */

export const AUTO_CHANNELS = ["instagram", "linkedin"] as const;
const isAutoChannel = (c: string): c is SocialNetwork => (AUTO_CHANNELS as readonly string[]).includes(c);

export function socialConfig(network: SocialNetwork) {
  const clientId = network === "instagram" ? process.env.INSTAGRAM_APP_ID : process.env.LINKEDIN_CLIENT_ID;
  const clientSecret = network === "instagram" ? process.env.INSTAGRAM_APP_SECRET : process.env.LINKEDIN_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret, redirectUri: appUrl(`/api/social/${network}/callback`) };
}

// ---------- Cuentas conectadas ----------

export interface ConnectionView {
  network: SocialNetwork;
  accountName: string;
  status: string;
  expiresAt: string | null;
  lastError: string;
}

export async function listConnections(businessId: string): Promise<ConnectionView[]> {
  await connectDb();
  const docs = await SocialAccount.find({ businessId }).lean();
  return docs.map((d) => ({
    network: d.network as SocialNetwork,
    accountName: d.accountName,
    status: d.expiresAt && d.expiresAt < new Date() ? "expired" : d.status,
    expiresAt: d.expiresAt ? d.expiresAt.toISOString() : null,
    lastError: d.lastError,
  }));
}

export async function saveConnection(businessId: string, network: SocialNetwork, token: TokenResult) {
  await connectDb();
  if (await Business.exists({ _id: businessId, isDemo: true })) throw new Error("Los negocios de la demo no se conectan a redes");
  await SocialAccount.findOneAndUpdate(
    { businessId, network },
    {
      accountId: token.accountId,
      accountName: token.accountName,
      accessTokenEnc: encrypt(token.accessToken),
      expiresAt: token.expiresAt ?? undefined,
      scopes: token.scopes,
      status: "active",
      lastError: "",
      lastRefreshAt: new Date(),
      $unset: { expiryNotifiedAt: 1 },
    },
    { upsert: true },
  );
  await logActivity({ businessId, actor: "admin", actorName: "admin", action: `social_connected_${network}`, details: token.accountName });
}

export async function disconnect(businessId: string, network: SocialNetwork) {
  await connectDb();
  await SocialAccount.deleteOne({ businessId, network });
  await logActivity({ businessId, actor: "admin", actorName: "admin", action: `social_disconnected_${network}` });
}

// ---------- Programar ----------

const mediaSchema = z.array(z.url({ protocol: /^https$/ })).max(10);

export async function setPostMedia(businessId: string, postId: string, urls: string[]): Promise<string | null> {
  const parsed = mediaSchema.safeParse(urls.map((u) => u.trim()).filter(Boolean));
  if (!parsed.success) return "Usá direcciones https públicas (máximo 10).";
  if (!isValidObjectId(postId)) return "Post no encontrado";
  await connectDb();
  const result = await Post.updateOne(
    { _id: postId, businessId, status: { $ne: "published" } },
    { mediaUrls: parsed.data },
  );
  if (!result.matchedCount) return "Post no encontrado o ya publicado";
  await logActivity({ businessId, actor: "admin", actorName: "admin", action: "post_media_updated", targetId: postId });
  return null;
}

export async function schedulePost(businessId: string, postId: string, localDateTime: string, now = new Date()): Promise<string | null> {
  if (!isValidObjectId(postId)) return "Post no encontrado";
  let when: Date;
  try {
    when = zonedToDate(localDateTime);
  } catch {
    return "Fecha y hora inválidas";
  }
  if (when.getTime() < now.getTime() - 60_000) return "La hora ya pasó";
  await connectDb();
  if (await Business.exists({ _id: businessId, isDemo: true })) return "Los negocios de la demo no publican en redes.";
  const post = await Post.findOne({ _id: postId, businessId });
  if (!post) return "Post no encontrado";
  if (post.status !== "approved" && post.status !== "scheduled") return "Solo se programan posts aprobados";
  if (!isAutoChannel(post.channel)) return "TikTok se publica a mano: copiá el texto o descargá el guion.";
  if (post.channel === "instagram" && post.mediaUrls.length === 0) return "Instagram necesita una imagen o video: cargá la URL primero.";
  const account = await SocialAccount.exists({ businessId, network: post.channel });
  if (!account) return `Conectá ${post.channel === "instagram" ? "Instagram" : "LinkedIn"} en Redes conectadas.`;

  post.set({
    status: "scheduled",
    scheduledAt: when,
    date: localDateTime.slice(0, 10),
    publishAttempts: 0,
    publishError: "",
    nextAttemptAt: undefined,
    publishLockedAt: undefined,
  });
  await post.save();
  await logActivity({ businessId, actor: "admin", actorName: "admin", action: "post_scheduled", targetId: postId, details: localDateTime });
  return null;
}

export async function unschedulePost(businessId: string, postId: string): Promise<string | null> {
  if (!isValidObjectId(postId)) return "Post no encontrado";
  await connectDb();
  const result = await Post.updateOne(
    { _id: postId, businessId, status: "scheduled", publishLockedAt: null },
    { status: "approved", $unset: { scheduledAt: 1, nextAttemptAt: 1 } },
  );
  if (!result.matchedCount) return "No se pudo cancelar (¿se está publicando?)";
  await logActivity({ businessId, actor: "admin", actorName: "admin", action: "post_unscheduled", targetId: postId });
  return null;
}

// ---------- Publicar ----------

export interface Publishers {
  instagram: typeof instagramPublish;
  linkedin: typeof linkedinPublish;
}

const defaultPublishers: Publishers = { instagram: instagramPublish, linkedin: linkedinPublish };

/** Publica un post programado. Devuelve null si salió bien o el error. */
export async function publishPost(postId: string, now = new Date(), publishers: Publishers = defaultPublishers): Promise<string | null> {
  await connectDb();
  // Toma el post con un "candado": si otra ejecución lo está publicando, no hace nada.
  const post = await Post.findOneAndUpdate(
    {
      _id: postId,
      status: "scheduled",
      $or: [{ publishLockedAt: null }, { publishLockedAt: { $lt: new Date(now.getTime() - 10 * 60_000) } }],
    },
    { publishLockedAt: now },
    { returnDocument: "after" },
  );
  if (!post) return "El post no está programado o ya se está publicando";
  const businessId = String(post.businessId);
  const network = post.channel;

  try {
    if (!isAutoChannel(network)) throw new SocialApiError("Esta red se publica a mano", false);
    const account = await SocialAccount.findOne({ businessId, network });
    if (!account) throw new SocialApiError(`No hay cuenta de ${network} conectada`, false);
    if (account.expiresAt && account.expiresAt < now) throw new SocialApiError("La conexión venció: reconectá la cuenta", false, true);
    const credentials = { accountId: account.accountId, accessToken: decrypt(account.accessTokenEnc) };
    const data = {
      channel: post.channel,
      format: post.format,
      caption: post.caption,
      hashtags: post.hashtags,
      cta: post.cta,
      mediaUrls: post.mediaUrls,
    };
    const result: PublishResult =
      network === "instagram"
        ? await publishers.instagram(credentials, data)
        : await publishers.linkedin(credentials, data, { download: safeFetchImage });

    post.set({
      status: "published",
      publishedAt: now,
      externalId: result.externalId,
      externalUrl: result.externalUrl,
      publishError: "",
      publishLockedAt: undefined,
      nextAttemptAt: undefined,
      publishAttempts: post.publishAttempts + 1,
    });
    await post.save();
    await logActivity({ businessId, actor: "agent", actorName: "publisher", action: "post_published", targetId: postId, details: result.externalUrl });
    return null;
  } catch (error) {
    const err = error instanceof SocialApiError ? error : new SocialApiError(`No se pudo conectar con ${network} (${error instanceof Error ? error.message : String(error)}). Se reintenta solo.`, true);
    const attempts = post.publishAttempts + 1;
    const step = nextStepAfterError(attempts, err.retryable, now);
    if (err.authExpired) {
      await SocialAccount.updateOne({ businessId, network: network as SocialNetwork }, { status: "expired", lastError: err.message });
    }
    post.set({
      publishAttempts: attempts,
      publishError: err.message.slice(0, 500),
      publishLockedAt: undefined,
      nextAttemptAt: step.nextAttemptAt ?? undefined,
      // Si se rinde, vuelve a "aprobado" con el error a la vista: nada queda en el limbo.
      ...(step.giveUp ? { status: "approved", scheduledAt: undefined } : {}),
    });
    await post.save();
    await logActivity({
      businessId,
      actor: "agent",
      actorName: "publisher",
      action: step.giveUp ? "post_publish_failed" : "post_publish_retry",
      targetId: postId,
      details: err.message.slice(0, 300),
    });
    if (step.giveUp) {
      await sendAdminEmail(
        `No se pudo publicar en ${network}`,
        `El post del ${post.date} no se publicó: ${err.message}\n\nQuedó como aprobado para que lo revises: ${appUrl("/bandeja?tipo=posts&estado=approved")}`,
      );
    }
    return err.message;
  }
}

/** Cron: publica lo programado que ya venció. */
export async function publishDue(now = new Date(), publishers?: Publishers) {
  await connectDb();
  const due = await Post.find(
    {
      status: "scheduled",
      scheduledAt: { $lte: now },
      $or: [{ nextAttemptAt: null }, { nextAttemptAt: { $lte: now } }],
    },
    { _id: 1 },
  )
    .sort({ scheduledAt: 1 })
    .limit(20)
    .lean();
  const results = [];
  for (const p of due) {
    const error = await publishPost(String(p._id), now, publishers);
    results.push({ postId: String(p._id), ok: !error, error });
  }
  return results;
}

/** Cron: renueva tokens de Instagram y avisa cuando LinkedIn está por vencer. */
export async function maintainTokens(now = new Date()) {
  await connectDb();
  const soon = (days: number) => new Date(now.getTime() + days * 86_400_000);
  const accounts = await SocialAccount.find({ status: "active", expiresAt: { $lte: soon(10) } });
  const results: { network: string; action: string }[] = [];
  for (const account of accounts) {
    const businessId = String(account.businessId);
    if (account.expiresAt && account.expiresAt < now) {
      account.status = "expired";
      await account.save();
      results.push({ network: account.network, action: "expired" });
      continue;
    }
    if (account.network === "instagram") {
      try {
        const refreshed = await instagramRefresh(decrypt(account.accessTokenEnc));
        account.set({ accessTokenEnc: encrypt(refreshed.accessToken), expiresAt: refreshed.expiresAt ?? account.expiresAt, lastRefreshAt: now, lastError: "" });
        await account.save();
        await logActivity({ businessId, actor: "agent", actorName: "publisher", action: "social_token_refreshed_instagram" });
        results.push({ network: "instagram", action: "refreshed" });
      } catch (error) {
        account.lastError = error instanceof Error ? error.message : String(error);
        await account.save();
        results.push({ network: "instagram", action: "refresh_failed" });
      }
    } else if (!account.expiryNotifiedAt && account.expiresAt && account.expiresAt <= soon(7)) {
      await sendAdminEmail(
        "LinkedIn: reconectá tu cuenta",
        `La conexión con LinkedIn vence el ${account.expiresAt.toLocaleDateString("es-AR")}. Reconectala en ${appUrl("/conexiones")} para no frenar las publicaciones.`,
      );
      account.expiryNotifiedAt = now;
      await account.save();
      results.push({ network: "linkedin", action: "notified" });
    }
  }
  return results;
}
