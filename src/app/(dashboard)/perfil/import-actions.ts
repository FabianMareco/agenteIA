"use server";

import { z } from "zod";
import { requireAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import { connectDb } from "@/lib/db/connect";
import { logActivity } from "@/lib/activity";
import { safeFetchText, FetchBlockedError } from "@/lib/web/safe-fetch";
import { htmlToSummary, type PageSummary } from "@/lib/web/html-to-text";
import { runProfileImport, type ProfileDraft } from "@/lib/agents/profile-import";
import { hasLlmKey, llmKeyName } from "@/lib/llm";

export type ImportResult =
  | { ok: true; draft: ProfileDraft; pages: string[]; failed: string[] }
  | { ok: false; error: string };

const urlsSchema = z.array(z.string().trim().min(1).max(500)).min(1).max(3);

/** Lee hasta 3 páginas públicas y devuelve un borrador. No guarda nada en el perfil. */
export async function importProfileAction(rawUrls: string[]): Promise<ImportResult> {
  await requireAdmin();
  const parsed = urlsSchema.safeParse(rawUrls.filter((u) => u.trim()));
  if (!parsed.success) return { ok: false, error: "Ingresá entre 1 y 3 direcciones." };
  if (!hasLlmKey()) return { ok: false, error: `Falta ${llmKeyName()} en el servidor.` };

  const business = await getCurrentBusiness();
  if (!business) return { ok: false, error: "Primero creá el negocio." };
  await connectDb();
  const pages: PageSummary[] = [];
  const failed: string[] = [];
  for (const raw of parsed.data) {
    const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    try {
      const { url, html } = await safeFetchText(withScheme);
      pages.push(htmlToSummary(url, html, Math.floor(30_000 / parsed.data.length)));
    } catch (err) {
      failed.push(`${raw}: ${err instanceof FetchBlockedError ? err.message : "no se pudo leer"}`);
    }
  }
  if (pages.length === 0) return { ok: false, error: `No se pudo leer ninguna página. ${failed.join(" · ")}` };

  const businessId = business.id;
  try {
    const { result } = await runProfileImport(businessId, pages);
    await logActivity({
      businessId,
      actor: "agent",
      actorName: "profile_import",
      action: "profile_draft_created",
      details: pages.map((p) => p.url).join(", "),
    });
    return { ok: true, draft: result, pages: pages.map((p) => p.url), failed };
  } catch (err) {
    console.error(err);
    return { ok: false, error: "El agente no pudo armar el borrador. Probá de nuevo." };
  }
}
