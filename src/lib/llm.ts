import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type {
  BetaMessage,
  BetaMessageParam,
  BetaMessageStreamParams,
  BetaTool,
  BetaToolResultBlockParam,
  BetaToolUseBlock,
} from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { z } from "zod";
import { logActivity, type LogActivity } from "@/lib/activity";
import { createGeminiClient } from "@/lib/llm-gemini";

/*
 * Cliente único del modelo.
 *
 * Acá vive el "ciclo de un agente" del brief (sección 4):
 *   1. Llamamos al modelo con: prompt de sistema + contexto + lista de herramientas.
 *   2. El modelo responde con texto o pidiendo usar una herramienta.
 *   3. Nuestro código ejecuta la herramienta y le devuelve el resultado.
 *   4. Se repite hasta que el modelo usa la herramienta "final" (por ejemplo savePlan).
 *
 * Además: reintentos ante errores de red/límites, reintentos cuando el modelo manda datos
 * que no validan con Zod, y registro de tokens en ActivityLog.
 *
 * Proveedor: Google Gemini (GEMINI_API_KEY) o Claude de Anthropic (ANTHROPIC_API_KEY).
 * Se elige con LLM_PROVIDER; si falta, se usa el que tenga su clave cargada (Gemini primero).
 * El formato interno de mensajes es el de Claude; llm-gemini.ts lo traduce para Gemini.
 */

export const DEFAULT_MODEL = "claude-sonnet-5-5";
export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

export type Effort = "low" | "medium" | "high";
export type LlmProvider = "gemini" | "anthropic";

export function getProvider(): LlmProvider {
  const value = process.env.LLM_PROVIDER?.trim().toLowerCase();
  if (value === "gemini" || value === "anthropic") return value;
  if (process.env.GEMINI_API_KEY?.trim()) return "gemini";
  if (process.env.ANTHROPIC_API_KEY?.trim()) return "anthropic";
  return "gemini";
}

/** true si el proveedor elegido tiene su clave cargada. */
export function hasLlmKey(): boolean {
  return getProvider() === "gemini" ? Boolean(process.env.GEMINI_API_KEY?.trim()) : Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

/** Nombre de la variable que falta, para los mensajes de error. */
export function llmKeyName(): string {
  return getProvider() === "gemini" ? "GEMINI_API_KEY" : "ANTHROPIC_API_KEY";
}

export function getModel(): string {
  if (getProvider() === "gemini") return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  return process.env.ANTHROPIC_MODEL?.trim() || DEFAULT_MODEL;
}

export function getEffort(): Effort {
  const value = (process.env.LLM_EFFORT ?? process.env.ANTHROPIC_EFFORT)?.trim();
  return value === "low" || value === "high" ? value : "medium";
}

/** Modelos que aceptan el "fallback" del servidor cuando un filtro de seguridad rechaza el pedido. */
function supportsServerFallback(model: string): boolean {
  return /^claude-(sonnet-5-5|opus-5-5|opus-5|fable-5)/.test(model);
}

/**
 * Interfaz mínima que necesitamos del modelo. En producción la implementa el cliente de
 * Gemini o el SDK de Anthropic; en los tests la reemplazamos por respuestas simuladas (sin gastar API).
 */
export interface LlmClient {
  /** onText recibe cada fragmento de texto a medida que el modelo lo genera (para chats). */
  createMessage(params: BetaMessageStreamParams, options?: { onText?: (delta: string) => void }): Promise<BetaMessage>;
}

let sdkClient: Anthropic | undefined;

/** Cliente del proveedor configurado. */
export function createLlmClient(): LlmClient {
  if (getProvider() === "anthropic") return createAnthropicClient();
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error("Falta GEMINI_API_KEY en las variables de entorno");
  return createGeminiClient({ apiKey, getEffort });
}

export function createAnthropicClient(): LlmClient {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("Falta ANTHROPIC_API_KEY en las variables de entorno");
  }
  // maxRetries: el SDK reintenta solo los errores transitorios (429, 5xx, conexión).
  sdkClient ??= new Anthropic({ maxRetries: 3 });
  const client = sdkClient;
  return {
    async createMessage(params, options) {
      // Usamos streaming siempre: evita timeouts cuando la respuesta es larga (un plan de
      // 30 días lo es) y permite mostrar el texto del chat a medida que se escribe.
      const stream = client.beta.messages.stream(params);
      if (options?.onText) stream.on("text", options.onText);
      return stream.finalMessage();
    },
  };
}

/** Lo que devuelve una herramienta al ejecutarse. */
export interface ToolOutcome<R = unknown> {
  /** Texto que se le devuelve al modelo como resultado de la herramienta. */
  content: string;
  /** true si falló: el modelo lo ve y puede corregir y volver a intentar. */
  isError?: boolean;
  /** true si con esto el agente terminó su trabajo (por ejemplo, el plan quedó guardado). */
  done?: boolean;
  /** Resultado final del agente cuando done es true. */
  result?: R;
}

export interface AgentTool<R = unknown> {
  name: string;
  description: string;
  inputSchema: z.ZodType;
  run(input: unknown): Promise<ToolOutcome<R>>;
}

/** Ayuda a definir una herramienta con tipos: el input llega ya validado por Zod. */
export function defineTool<S extends z.ZodType, R = unknown>(tool: {
  name: string;
  description: string;
  inputSchema: S;
  run(input: z.output<S>): Promise<ToolOutcome<R>>;
}): AgentTool<R> {
  return {
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
    run: (input) => tool.run(input as z.output<S>),
  };
}

/** Convierte el esquema Zod en el JSON Schema que entiende la API. */
export function toApiTool(tool: AgentTool): BetaTool {
  const { $schema: _ignored, ...schema } = z.toJSONSchema(tool.inputSchema, {
    io: "input",
    unrepresentable: "any",
  }) as Record<string, unknown>;
  return {
    name: tool.name,
    description: tool.description,
    input_schema: { type: "object", ...schema },
    // Los argumentos llegan a medida que se generan; igual los validamos con Zod antes de usarlos.
    eager_input_streaming: true,
  };
}

export type AgentEvent =
  | { type: "llm_call"; iteration: number }
  | { type: "llm_response"; iteration: number; tokensIn: number; tokensOut: number }
  | { type: "tool_call"; name: string }
  | { type: "tool_result"; name: string; isError: boolean; summary: string }
  | { type: "text"; text: string };

export interface RunAgentOptions {
  agentName: string;
  businessId: string;
  system: string;
  userMessage: string;
  tools: AgentTool[];
  /** Nombre de la herramienta que cierra el trabajo (el agente no termina hasta usarla). */
  finalTool: string;
  maxIterations?: number;
  maxTokens?: number;
  client?: LlmClient;
  log?: LogActivity;
  model?: string;
  onEvent?: (event: AgentEvent) => void;
}

export interface RunAgentResult<R> {
  result: R;
  iterations: number;
  tokensIn: number;
  tokensOut: number;
}

export class AgentError extends Error {
  constructor(
    message: string,
    readonly code: "refusal" | "max_tokens" | "max_iterations" | "no_result",
  ) {
    super(message);
    this.name = "AgentError";
  }
}

function formatZodError(error: z.ZodError): string {
  return error.issues
    .slice(0, 20)
    .map((issue) => `- ${issue.path.join(".") || "(raíz)"}: ${issue.message}`)
    .join("\n");
}

/** Ejecuta las herramientas pedidas por el modelo, validando cada input con Zod. */
async function executeTools(
  toolUses: BetaToolUseBlock[],
  toolsByName: Map<string, AgentTool>,
  onEvent?: (event: AgentEvent) => void,
): Promise<{ results: BetaToolResultBlockParam[]; finished?: ToolOutcome }> {
  const results: BetaToolResultBlockParam[] = [];
  let finished: ToolOutcome | undefined;

  for (const toolUse of toolUses) {
    onEvent?.({ type: "tool_call", name: toolUse.name });
    const tool = toolsByName.get(toolUse.name);
    let outcome: ToolOutcome;

    if (!tool) {
      outcome = { content: `La herramienta ${toolUse.name} no existe.`, isError: true };
    } else {
      const parsed = tool.inputSchema.safeParse(toolUse.input);
      if (!parsed.success) {
        outcome = {
          content: `Los datos no cumplen el formato. Corregí estos puntos y volvé a llamar a ${tool.name}:\n${formatZodError(parsed.error)}`,
          isError: true,
        };
      } else {
        try {
          outcome = await tool.run(parsed.data);
        } catch (error) {
          console.error(`Error en la herramienta ${tool.name}`, error);
          outcome = { content: "Error interno al ejecutar la herramienta.", isError: true };
        }
      }
    }

    onEvent?.({
      type: "tool_result",
      name: toolUse.name,
      isError: Boolean(outcome.isError),
      summary: outcome.content.slice(0, 200),
    });
    results.push({
      type: "tool_result",
      tool_use_id: toolUse.id,
      content: outcome.content,
      is_error: outcome.isError,
    });
    if (outcome.done && !outcome.isError) finished = outcome;
  }
  return { results, finished };
}

function buildParams(options: {
  model: string;
  maxTokens: number;
  system: string;
  extraSystem?: string;
  tools: BetaTool[];
  effort: Effort;
  messages: BetaMessageParam[];
}): BetaMessageStreamParams {
  const system: BetaMessageStreamParams["system"] = [
    // El prompt de sistema no cambia entre vueltas: lo marcamos para caché y así
    // las vueltas siguientes cuestan menos.
    { type: "text", text: options.system, cache_control: { type: "ephemeral" } },
  ];
  // Contexto que cambia en cada turno (va después del bloque cacheado).
  if (options.extraSystem) system.push({ type: "text", text: options.extraSystem });
  const params: BetaMessageStreamParams = {
    model: options.model,
    max_tokens: options.maxTokens,
    system,
    tools: options.tools,
    // "auto": el modelo decide cuándo usar cada herramienta (el prompt le indica cuál usar).
    tool_choice: { type: "auto" },
    output_config: { effort: options.effort },
    messages: options.messages,
  };
  if (supportsServerFallback(options.model)) {
    params.betas = ["server-side-fallback-2026-07-01"];
    params.fallbacks = "default";
  }
  return params;
}

function usageOf(response: BetaMessage): { tokensIn: number; tokensOut: number } {
  const u = response.usage;
  return {
    tokensIn: u.input_tokens + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0),
    tokensOut: u.output_tokens,
  };
}

/** Ejecuta un agente con herramientas hasta que use la herramienta final. */
export async function runAgent<R>(options: RunAgentOptions): Promise<RunAgentResult<R>> {
  const {
    agentName,
    businessId,
    system,
    userMessage,
    tools,
    finalTool,
    maxIterations = 8,
    maxTokens = 64_000,
    onEvent,
  } = options;
  const client = options.client ?? createLlmClient();
  const log = options.log ?? logActivity;
  const model = options.model ?? getModel();

  const toolsByName = new Map(tools.map((tool) => [tool.name, tool]));
  const apiTools = tools.map(toApiTool);
  const messages: BetaMessageParam[] = [{ role: "user", content: userMessage }];
  let tokensIn = 0;
  let tokensOut = 0;
  let nudges = 0;

  for (let iteration = 1; iteration <= maxIterations; iteration++) {
    onEvent?.({ type: "llm_call", iteration });

    const params = buildParams({ model, maxTokens, system, tools: apiTools, effort: getEffort(), messages });
    const response = await client.createMessage(params);

    const { tokensIn: callIn, tokensOut: callOut } = usageOf(response);
    tokensIn += callIn;
    tokensOut += callOut;
    onEvent?.({ type: "llm_response", iteration, tokensIn: callIn, tokensOut: callOut });
    await log({
      businessId,
      actor: "agent",
      actorName: agentName,
      action: "llm_call",
      model: response.model,
      tokensIn: callIn,
      tokensOut: callOut,
      details: `vuelta ${iteration}, stop_reason=${response.stop_reason}`,
    });

    if (response.stop_reason === "refusal") {
      throw new AgentError("El modelo rechazó el pedido.", "refusal");
    }
    if (response.stop_reason === "max_tokens") {
      throw new AgentError(
        "La respuesta del modelo se cortó por largo. Probá con menos redes o menos frecuencia.",
        "max_tokens",
      );
    }

    // Guardamos la respuesta completa (no solo el texto) para mantener el hilo intacto.
    messages.push({ role: "assistant", content: response.content });

    for (const block of response.content) {
      if (block.type === "text" && block.text.trim()) {
        onEvent?.({ type: "text", text: block.text });
      }
    }

    if (response.stop_reason === "pause_turn") continue;

    const toolUses = response.content.filter((b): b is BetaToolUseBlock => b.type === "tool_use");

    if (toolUses.length === 0) {
      // El modelo terminó sin usar la herramienta final: se lo recordamos (máximo 2 veces).
      if (nudges >= 2) break;
      nudges++;
      messages.push({
        role: "user",
        content: `Todavía no usaste la herramienta ${finalTool}. Usala ahora para entregar el resultado.`,
      });
      continue;
    }

    const { results, finished } = await executeTools(toolUses, toolsByName, onEvent);

    if (finished) {
      return { result: finished.result as R, iterations: iteration, tokensIn, tokensOut };
    }

    // Todos los resultados de herramientas van juntos en un solo mensaje.
    messages.push({ role: "user", content: results });
  }

  throw new AgentError(
    `El agente no terminó en ${maxIterations} vueltas sin entregar un resultado válido.`,
    nudges >= 2 ? "no_result" : "max_iterations",
  );
}

// ---------- Chat (recepcionista) ----------

export interface ChatTurnOptions {
  agentName: string;
  businessId: string;
  system: string;
  /** Contexto del turno (por ejemplo, qué datos ya se guardaron). No se cachea. */
  extraSystem?: string;
  /** Historial completo, terminando en el mensaje nuevo del usuario. */
  messages: BetaMessageParam[];
  tools: AgentTool[];
  maxIterations?: number;
  maxTokens?: number;
  effort?: Effort;
  client?: LlmClient;
  log?: LogActivity;
  model?: string;
  /** Recibe el texto a medida que se genera. */
  onText?: (delta: string) => void;
  onEvent?: (event: AgentEvent) => void;
}

export interface ChatTurnResult {
  /** Texto completo que el asistente le mostró a la persona en este turno. */
  text: string;
  toolsUsed: string[];
  refused: boolean;
  tokensIn: number;
  tokensOut: number;
}

/**
 * Un turno de conversación: el modelo puede usar herramientas varias veces antes de
 * responder. Termina cuando responde sin pedir herramientas.
 */
export async function runChatTurn(options: ChatTurnOptions): Promise<ChatTurnResult> {
  const { agentName, businessId, maxIterations = 5, maxTokens = 4_000, onText, onEvent } = options;
  const client = options.client ?? createLlmClient();
  const log = options.log ?? logActivity;
  const model = options.model ?? getModel();
  const toolsByName = new Map(options.tools.map((tool) => [tool.name, tool]));
  const apiTools = options.tools.map(toApiTool);
  const messages = [...options.messages];
  const textParts: string[] = [];
  const toolsUsed: string[] = [];
  let tokensIn = 0;
  let tokensOut = 0;

  for (let iteration = 1; iteration <= maxIterations; iteration++) {
    const params = buildParams({
      model,
      maxTokens,
      system: options.system,
      extraSystem: options.extraSystem,
      tools: apiTools,
      effort: options.effort ?? "low",
      messages,
    });
    // Separamos con un espacio el texto de vueltas distintas del mismo turno.
    let first = true;
    const response = await client.createMessage(params, {
      onText: (delta) => {
        if (first && textParts.length > 0) onText?.(" ");
        first = false;
        onText?.(delta);
      },
    });
    const usage = usageOf(response);
    tokensIn += usage.tokensIn;
    tokensOut += usage.tokensOut;
    await log({
      businessId,
      actor: "agent",
      actorName: agentName,
      action: "llm_call",
      model: response.model,
      tokensIn: usage.tokensIn,
      tokensOut: usage.tokensOut,
      details: `chat, stop_reason=${response.stop_reason}`,
    });

    if (response.stop_reason === "refusal") {
      return { text: textParts.join(" "), toolsUsed, refused: true, tokensIn, tokensOut };
    }

    const text = response.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("")
      .trim();
    if (text) textParts.push(text);

    messages.push({ role: "assistant", content: response.content });
    if (response.stop_reason === "pause_turn") continue;

    const toolUses = response.content.filter((b): b is BetaToolUseBlock => b.type === "tool_use");
    if (toolUses.length === 0 || response.stop_reason === "max_tokens") break;

    toolsUsed.push(...toolUses.map((t) => t.name));
    const { results } = await executeTools(toolUses, toolsByName, onEvent);
    messages.push({ role: "user", content: results });
  }

  return { text: textParts.join(" ").trim(), toolsUsed, refused: false, tokensIn, tokensOut };
}
