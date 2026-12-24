import { isCronAuthorized } from "@/lib/cron";
import { maintainTokens, publishDue } from "@/lib/publish-service";

// Cada 15 minutos (GitHub Actions) y una vez por día (Vercel): publica lo programado y cuida los tokens.
export const maxDuration = 300;

export async function GET(request: Request) {
  if (!isCronAuthorized(request)) return Response.json({ error: "No autorizado" }, { status: 401 });
  const published = await publishDue();
  const tokens = await maintainTokens();
  return Response.json({ published, tokens });
}
