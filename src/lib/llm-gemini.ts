import "server-only";
import type {
  BetaContentBlock,
  BetaMessage,
  BetaMessageParam,
  BetaMessageStreamParams,
  BetaStopReason,
} from "@anthropic-ai/sdk/resources/beta/messages/messages";
import type { LlmClient } from "@/lib/llm";

/*
 * Cliente de Google Gemini con la misma interfaz que el de Claude (LlmClient).
 *
 * El ciclo de los agentes (llm.ts) habla un solo "idioma": mensajes con bloques de texto,
 * pedidos de herramienta (tool_use) y resultados (tool_result). Este archivo traduce ese
 * idioma al de la API de Gemini (functionCall / functionResponse) y la respuesta de vuelta.
 * Así los agentes, sus herramientas y sus tests no cambian al cambiar de proveedor.
 */

const API_BASE = "https://generativelanguage.googleapis.com/v1beta";

/** Presupuesto de razonamiento ("thinking") de Gemini según el esfuerzo pedido. */
const THINKING_BUDGET = { low: 512, medium: 4096, high: 16384 } as const;

// ---------- Tipos mínimos de la API de Gemini ----------

interface GeminiPart {
  text?: string;
  thought?: boolean;
  thoughtSignature?: string;
  functionCall?: { id?: string; name: string; args?: Record<string, unknown> };
  functionResponse?: { id?: string; name: string; response: Record<string, unknown> };
}

interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}

interface GeminiChunk {
  candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
  modelVersion?: string;
  responseId?: string;
}

export interface GeminiRequest {
  systemInstruction?: { parts: { text: string }[] };
  contents: GeminiContent[];
  tools?: { functionDeclarations: { name: string; description?: string; parametersJsonSchema: unknown }[] }[];
  toolConfig?: { functionCallingConfig: { mode: "AUTO" } };
  generationConfig: { maxOutputTokens: number; thinkingConfig: { thinkingBudget: number } };
}

// ---------- Firmas de razonamiento ----------

/*
 * Los modelos Gemini con razonamiento devuelven una "firma" junto a cada pedido de
 * herramienta, y exigen que se la reenviemos en la vuelta siguiente. Nuestro formato no
 * tiene dónde guardarla, así que la recordamos acá por id de pedido (solo dura lo que
 * dura una ejecución del agente; se limita el tamaño para no crecer sin fin).
 */
const signatures = new Map<string, string>();
const MAX_SIGNATURES = 500;

function rememberSignature(id: string, signature: string) {
  signatures.set(id, signature);
  if (signatures.size > MAX_SIGNATURES) {
    const oldest = signatures.keys().next().value;
    if (oldest !== undefined) signatures.delete(oldest);
  }
}

// ---------- Traducción: nuestro formato → Gemini ----------

function textOfSystem(system: BetaMessageStreamParams["system"]): string {
  if (!system) return "";
  if (typeof system === "string") return system;
  return system.map((block) => block.text).join("\n\n");
}

function textOfToolResult(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((block) => (block && typeof block === "object" && "text" in block ? String(block.text) : ""))
      .join("\n");
  }
  return "";
}

/** Convierte el historial al formato de Gemini. Exportado para los tests. */
export function toGeminiContents(messages: BetaMessageParam[]): GeminiContent[] {
  const toolNames = new Map<string, string>();
  const contents: GeminiContent[] = [];

  for (const message of messages) {
    const role = message.role === "assistant" ? "model" : "user";
    const parts: GeminiPart[] = [];

    if (typeof message.content === "string") {
      if (message.content) parts.push({ text: message.content });
    } else {
      for (const block of message.content ?? []) {
        if (block.type === "text") {
          if (block.text) parts.push({ text: block.text });
        } else if (block.type === "tool_use") {
          toolNames.set(block.id, block.name);
          const part: GeminiPart = {
            functionCall: { name: block.name, args: (block.input ?? {}) as Record<string, unknown> },
          };
          if (!block.id.startsWith("local_")) part.functionCall!.id = block.id;
          const signature = signatures.get(block.id);
          if (signature) part.thoughtSignature = signature;
          parts.push(part);
        } else if (block.type === "tool_result") {
          const name = toolNames.get(block.tool_use_id) ?? "herramienta";
          const text = textOfToolResult(block.content);
          const part: GeminiPart = {
            functionResponse: {
              name,
              response: block.is_error ? { error: text } : { result: text },
            },
          };
          if (!block.tool_use_id.startsWith("local_")) part.functionResponse!.id = block.tool_use_id;
          parts.push(part);
        }
        // Otros tipos de bloque (razonamiento de Claude, etc.) no tienen equivalente: se omiten.
      }
    }

    if (parts.length === 0) continue;
    // Gemini espera turnos alternados: juntamos mensajes seguidos del mismo rol.
    const last = contents.at(-1);
    if (last && last.role === role) last.parts.push(...parts);
    else contents.push({ role, parts });
  }
  return contents;
}

/** Arma el pedido completo para Gemini. Exportado para los tests. */
export function toGeminiRequest(params: BetaMessageStreamParams, effort: keyof typeof THINKING_BUDGET): GeminiRequest {
  const request: GeminiRequest = {
    contents: toGeminiContents(params.messages),
    generationConfig: {
      maxOutputTokens: params.max_tokens,
      thinkingConfig: { thinkingBudget: THINKING_BUDGET[effort] },
    },
  };
  const system = textOfSystem(params.system);
  if (system) request.systemInstruction = { parts: [{ text: system }] };

  const declarations = (params.tools ?? []).flatMap((tool) =>
    "input_schema" in tool && "name" in tool
      ? [{ name: tool.name, description: tool.description, parametersJsonSchema: tool.input_schema }]
      : [],
  );
  if (declarations.length > 0) {
    request.tools = [{ functionDeclarations: declarations }];
    request.toolConfig = { functionCallingConfig: { mode: "AUTO" } };
  }
  return request;
}

// ---------- Traducción: Gemini → nuestro formato ----------

const REFUSAL_REASONS = new Set(["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION", "IMAGE_SAFETY"]);

let localIds = 0;

/** Junta los fragmentos del streaming en una respuesta con el formato de Claude. Exportado para los tests. */
export function toBetaMessage(chunks: GeminiChunk[], model: string): BetaMessage {
  const content: BetaContentBlock[] = [];
  let finishReason = "";
  let blockReason = "";
  let usage: GeminiChunk["usageMetadata"] = {};
  let modelVersion = model;
  let responseId = "";

  for (const chunk of chunks) {
    if (chunk.usageMetadata) usage = chunk.usageMetadata;
    if (chunk.modelVersion) modelVersion = chunk.modelVersion;
    if (chunk.responseId) responseId = chunk.responseId;
    if (chunk.promptFeedback?.blockReason) blockReason = chunk.promptFeedback.blockReason;
    const candidate = chunk.candidates?.[0];
    if (candidate?.finishReason) finishReason = candidate.finishReason;

    for (const part of candidate?.content?.parts ?? []) {
      if (part.thought) continue; // razonamiento interno: no se muestra
      if (part.functionCall) {
        const id = part.functionCall.id || `local_${Date.now().toString(36)}_${++localIds}`;
        if (part.thoughtSignature) rememberSignature(id, part.thoughtSignature);
        content.push({ type: "tool_use", id, name: part.functionCall.name, input: part.functionCall.args ?? {} } as BetaContentBlock);
      } else if (part.text) {
        const last = content.at(-1);
        if (last?.type === "text") last.text += part.text;
        else content.push({ type: "text", text: part.text, citations: null } as BetaContentBlock);
      }
    }
  }

  let stopReason: BetaStopReason;
  if (blockReason || REFUSAL_REASONS.has(finishReason)) stopReason = "refusal";
  else if (finishReason === "MAX_TOKENS") stopReason = "max_tokens";
  else if (content.some((block) => block.type === "tool_use")) stopReason = "tool_use";
  else stopReason = "end_turn";

  return {
    id: responseId || `gemini_${Date.now().toString(36)}`,
    type: "message",
    role: "assistant",
    model: modelVersion,
    content,
    stop_reason: stopReason,
    stop_sequence: null,
    usage: {
      input_tokens: usage?.promptTokenCount ?? 0,
      // Los tokens de razonamiento también se cobran (o cuentan para la cuota) como salida.
      output_tokens: (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0),
      cache_creation_input_tokens: null,
      cache_read_input_tokens: null,
    },
  } as unknown as BetaMessage;
}

// ---------- Llamada a la API ----------

/** Espera sugerida por Gemini en un 429 ("retryDelay": "37s"), con tope. */
function retryDelayMs(body: string, attempt: number): number {
  const match = body.match(/"retryDelay":\s*"(\d+(?:\.\d+)?)s"/);
  const suggested = match ? Number(match[1]) * 1000 : 0;
  return Math.min(Math.max(suggested, 2000 * 2 ** attempt), 60_000);
}

/** Lee un stream SSE ("data: {...}") y devuelve cada objeto JSON. */
async function* readSse(body: ReadableStream<Uint8Array>): AsyncGenerator<GeminiChunk> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    let newline: number;
    while ((newline = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (line.startsWith("data:")) {
        const data = line.slice(5).trim();
        if (data && data !== "[DONE]") yield JSON.parse(data) as GeminiChunk;
      }
    }
    if (done) break;
  }
  const rest = buffer.trim();
  if (rest.startsWith("data:")) yield JSON.parse(rest.slice(5).trim()) as GeminiChunk;
}

export function createGeminiClient(options: {
  apiKey: string;
  getEffort: () => keyof typeof THINKING_BUDGET;
  fetchImpl?: typeof fetch;
  maxRetries?: number;
}): LlmClient {
  const fetchImpl = options.fetchImpl ?? fetch;
  const maxRetries = options.maxRetries ?? 3;

  return {
    async createMessage(params, callOptions) {
      // El esfuerzo viaja en output_config (formato de Claude); si falta, usamos el configurado.
      const effort = (params as { output_config?: { effort?: string } }).output_config?.effort;
      const request = toGeminiRequest(
        params,
        effort === "low" || effort === "medium" || effort === "high" ? effort : options.getEffort(),
      );
      const url = `${API_BASE}/models/${encodeURIComponent(params.model)}:streamGenerateContent?alt=sse`;

      for (let attempt = 0; ; attempt++) {
        let response: Response;
        try {
          response = await fetchImpl(url, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": options.apiKey },
            body: JSON.stringify(request),
          });
        } catch (error) {
          if (attempt < maxRetries) {
            await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt));
            continue;
          }
          throw error;
        }

        if (!response.ok || !response.body) {
          const body = await response.text().catch(() => "");
          // Reintentamos solo lo transitorio: límite de uso (429) y errores del servidor.
          if ((response.status === 429 || response.status >= 500) && attempt < maxRetries) {
            await new Promise((r) => setTimeout(r, retryDelayMs(body, attempt)));
            continue;
          }
          const message = body.match(/"message":\s*"([^"]+)"/)?.[1] ?? body.slice(0, 300);
          throw new Error(`Gemini respondió ${response.status}: ${message}`);
        }

        const chunks: GeminiChunk[] = [];
        for await (const chunk of readSse(response.body)) {
          chunks.push(chunk);
          if (callOptions?.onText) {
            for (const part of chunk.candidates?.[0]?.content?.parts ?? []) {
              if (part.text && !part.thought) callOptions.onText(part.text);
            }
          }
        }
        return toBetaMessage(chunks, params.model);
      }
    },
  };
}
