import "server-only";
import { cookies } from "next/headers";
import { isValidObjectId } from "mongoose";
import { connectDb } from "@/lib/db/connect";
import { Business } from "@/lib/db/models/Business";
import { businessProfileSchema, type BusinessProfile } from "@/lib/schemas/business";

export const BUSINESS_COOKIE = "copiloto_business";

export interface BusinessSummary {
  id: string;
  name: string;
  slug: string;
}

export interface CurrentBusiness extends BusinessProfile {
  id: string;
}

/** Convierte un documento de Mongo en el perfil validado que usan los agentes. */
export function toProfile(doc: Record<string, unknown>): BusinessProfile {
  const plain = JSON.parse(JSON.stringify(doc)) as Record<string, unknown>;
  return businessProfileSchema.parse(plain);
}

export async function listBusinesses(): Promise<BusinessSummary[]> {
  await connectDb();
  const docs = await Business.find({}, { name: 1, slug: 1 }).sort({ createdAt: 1 }).lean();
  return docs.map((d) => ({ id: String(d._id), name: d.name, slug: d.slug }));
}

export async function getBusinessById(id: string): Promise<CurrentBusiness | null> {
  if (!isValidObjectId(id)) return null;
  await connectDb();
  const doc = await Business.findById(id).lean();
  if (!doc) return null;
  return { id: String(doc._id), ...toProfile(doc) };
}

/** Negocio elegido en el selector (cookie); si no hay ninguno, el primero creado. */
export async function getCurrentBusiness(): Promise<CurrentBusiness | null> {
  const cookieStore = await cookies();
  const selected = cookieStore.get(BUSINESS_COOKIE)?.value;
  if (selected) {
    const business = await getBusinessById(selected);
    if (business) return business;
  }
  const [first] = await listBusinesses();
  return first ? getBusinessById(first.id) : null;
}
