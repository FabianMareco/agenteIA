import "server-only";
import { createHash } from "node:crypto";
import { connectDb } from "@/lib/db/connect";
import { RateLimit } from "@/lib/db/models/RateLimit";

/** Hash de la IP con un secreto: sirve para limitar sin guardar la IP real. */
export function hashIp(ip: string): string {
  return createHash("sha256").update(`${process.env.AUTH_SECRET ?? ""}:${ip}`).digest("hex").slice(0, 32);
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

/**
 * Cuenta pedidos por clave en la última hora. Devuelve false si se pasó del límite.
 * Usa MongoDB para que funcione igual con varias instancias en Vercel.
 */
export async function checkRateLimit(key: string, maxPerHour: number): Promise<boolean> {
  await connectDb();
  const since = new Date(Date.now() - 60 * 60 * 1000);
  const count = await RateLimit.countDocuments({ key, at: { $gte: since } });
  if (count >= maxPerHour) return false;
  await RateLimit.create({ key });
  return true;
}
