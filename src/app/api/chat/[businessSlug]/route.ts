import { z } from "zod";
import { LANGUAGES } from "@/lib/constants";
import { checkDailyCap, checkRateLimit, clientIp, hashIp } from "@/lib/rate-limit";
import { ChatError, getPublicBusiness, handleChatMessage, type ChatStreamEvent } from "@/lib/receptionist-service";
import { MAX_MESSAGE_LENGTH } from "@/lib/agents/receptionist";

export const maxDuration = 60;

// Límites del chat público (por IP, por hora).
const MAX_MESSAGES_PER_HOUR = 40;
// Demo pública: menos mensajes por persona y un tope diario total para cuidar el gasto.
const DEMO_MESSAGES_PER_HOUR = 10;
const DEMO_DAILY_LIMIT = Number(process.env.DEMO_DAILY_LIMIT) || 200;

const bodySchema = z.object({
  conversationId: z.string().nullable().default(null),
  message: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
  language: z.enum(LANGUAGES).default("es"),
});

/** Chat público del recepcionista: responde en streaming (NDJSON). */
export async function POST(request: Request, { params }: RouteContext<"/api/chat/[businessSlug]">) {
  const { businessSlug } = await params;
  const business = await getPublicBusiness(businessSlug);
  if (!business) return Response.json({ error: "Negocio no encontrado" }, { status: 404 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: `El mensaje tiene que tener entre 1 y ${MAX_MESSAGE_LENGTH} caracteres.` }, { status: 400 });
  }

  const ipHash = hashIp(clientIp(request));
  const perHour = business.isDemo ? DEMO_MESSAGES_PER_HOUR : MAX_MESSAGES_PER_HOUR;
  if (!(await checkRateLimit(`chat:${ipHash}`, perHour))) {
    return Response.json({ error: "Demasiados mensajes. Probá de nuevo en un rato." }, { status: 429 });
  }
  if (business.isDemo && !(await checkDailyCap("demo-chat", DEMO_DAILY_LIMIT))) {
    return Response.json({ error: "La demo llegó a su límite de hoy. Probá mañana." }, { status: 429 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: ChatStreamEvent) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      try {
        await handleChatMessage({ business, ...parsed.data, ipHash, send });
      } catch (error) {
        console.error("Error en el chat", error);
        send({
          type: "error",
          message: error instanceof ChatError ? error.message : "Hubo un problema. Probá de nuevo en un momento.",
        });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
