"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/session";
import { connectDb } from "@/lib/db/connect";
import { seedDemoBusinesses, seedStarterProfiles } from "@/lib/seed";

export type SeedResult = { ok: true; lines: string[] } | { ok: false; error: string };

async function run(kind: "starter" | "demo"): Promise<SeedResult> {
  await requireAdmin();
  try {
    await connectDb();
    const lines = kind === "starter" ? await seedStarterProfiles() : await seedDemoBusinesses();
    revalidatePath("/", "layout");
    return { ok: true, lines };
  } catch (error) {
    console.error("Error al cargar datos iniciales", error);
    return { ok: false, error: "No se pudieron cargar los datos. Revisá la conexión con la base." };
  }
}

/** Crea Soluciones Digitales y Thalía si no existen. No modifica negocios existentes. */
export async function seedStarterProfilesAction(): Promise<SeedResult> {
  return run("starter");
}

/** Reinicia los negocios ficticios de la demo pública. Nunca toca negocios reales. */
export async function seedDemoAction(): Promise<SeedResult> {
  return run("demo");
}
