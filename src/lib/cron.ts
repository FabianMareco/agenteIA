import "server-only";
import { timingSafeEqual } from "node:crypto";

/** Vercel Cron manda "Authorization: Bearer <CRON_SECRET>". Sin secreto configurado, no se ejecuta. */
export function isCronAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(header);
  return expected.length === received.length && timingSafeEqual(expected, received);
}
