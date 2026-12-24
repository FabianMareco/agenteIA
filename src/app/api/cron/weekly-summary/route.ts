import { isCronAuthorized } from "@/lib/cron";
import { forEachBusiness, runWeeklySummary } from "@/lib/weekly-service";

// Los lunes: resumen de la semana para cada negocio, por email al dueño.
export const maxDuration = 300;

export async function GET(request: Request) {
  if (!isCronAuthorized(request)) return Response.json({ error: "No autorizado" }, { status: 401 });
  const results = await forEachBusiness((businessId) => runWeeklySummary(businessId));
  return Response.json({ results });
}
