"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/session";
import { connectDb } from "@/lib/db/connect";
import { Business } from "@/lib/db/models/Business";
import { BUSINESS_COOKIE } from "@/lib/business";
import { logActivity } from "@/lib/activity";
import { businessProfileSchema } from "@/lib/schemas/business";

export type SaveProfileResult = { ok: true; id: string } | { ok: false; errors: string[] };

/** Crea (sin id) o actualiza (con id) el perfil de un negocio. */
export async function saveProfileAction(
  businessId: string | null,
  data: unknown,
): Promise<SaveProfileResult> {
  await requireAdmin();
  const parsed = businessProfileSchema.safeParse(data);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => `${i.path.join(".") || "perfil"}: ${i.message}`),
    };
  }
  const profile = parsed.data;
  const ids = profile.services.map((s) => s.id);
  if (new Set(ids).size !== ids.length) {
    return { ok: false, errors: ["services: hay dos servicios con el mismo identificador"] };
  }

  await connectDb();
  const slugTaken = await Business.exists({ slug: profile.slug, _id: { $ne: businessId } });
  if (slugTaken) return { ok: false, errors: ["slug: ya existe otro negocio con ese identificador"] };

  let id: string;
  if (businessId) {
    const updated = await Business.findByIdAndUpdate(businessId, profile, { returnDocument: "after" });
    if (!updated) return { ok: false, errors: ["El negocio no existe"] };
    id = String(updated._id);
  } else {
    const created = await Business.create(profile);
    id = String(created._id);
    const cookieStore = await cookies();
    cookieStore.set(BUSINESS_COOKIE, id, { httpOnly: true, sameSite: "lax", path: "/" });
  }

  await logActivity({
    businessId: id,
    actor: "admin",
    actorName: "admin",
    action: businessId ? "profile_updated" : "business_created",
    targetId: id,
  });
  revalidatePath("/", "layout");
  return { ok: true, id };
}
