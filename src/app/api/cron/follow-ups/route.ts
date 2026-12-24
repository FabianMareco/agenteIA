import { isCronAuthorized } from "@/lib/cron";
import { createFollowUps } from "@/lib/proposal-service";
import { forEachBusiness } from "@/lib/weekly-service";

// Todos los días: propone seguimientos para propuestas enviadas sin respuesta.
export const maxDuration = 300;

export async function GET(request: Request) {
  if (!isCronAuthorized(request)) return Response.json({ error: "No autorizado" }, { status: 401 });
  const results = await forEachBusiness((businessId) => createFollowUps(businessId));
  return Response.json({ results });
}
