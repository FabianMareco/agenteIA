import { getAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import { generateContentPlan } from "@/lib/content-service";
import { contentRequestSchema } from "@/lib/agents/content";
import type { AgentEvent } from "@/lib/llm";

// Un plan de 30 días puede tardar un par de minutos: le damos margen a la función en Vercel.
export const maxDuration = 300;

export type ContentStreamEvent =
  | AgentEvent
  | { type: "done"; planId: string; postCount: number; tokensIn: number; tokensOut: number }
  | { type: "error"; message: string };

/**
 * Lanza el agente de contenido y devuelve el progreso como NDJSON
 * (una línea JSON por evento) para mostrarlo en pantalla mientras trabaja.
 */
export async function POST(request: Request) {
  if (!(await getAdmin())) return Response.json({ error: "No autorizado" }, { status: 401 });

  const business = await getCurrentBusiness();
  if (!business) return Response.json({ error: "No hay negocio seleccionado" }, { status: 400 });

  const parsed = contentRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues.map((i) => i.message).join(". ") }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: ContentStreamEvent) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        const run = await generateContentPlan(business.id, parsed.data, send);
        send({
          type: "done",
          planId: run.result.planId,
          postCount: run.result.postCount,
          tokensIn: run.tokensIn,
          tokensOut: run.tokensOut,
        });
      } catch (error) {
        console.error("Error generando el plan", error);
        send({ type: "error", message: error instanceof Error ? error.message : "Error desconocido" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
