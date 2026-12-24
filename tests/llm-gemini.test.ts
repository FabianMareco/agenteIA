import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { defineTool, getModel, getProvider, hasLlmKey, runAgent, runChatTurn } from "@/lib/llm";
import { createGeminiClient, toBetaMessage, toGeminiContents } from "@/lib/llm-gemini";

/** Arma una respuesta SSE como la que manda Gemini. */
function sse(chunks: unknown[], status = 200): Response {
  const body = chunks.map((c) => `data: ${JSON.stringify(c)}\r\n\r\n`).join("");
  return new Response(body, { status, headers: { "Content-Type": "text/event-stream" } });
}

function fakeFetch(responses: Response[]) {
  const requests: { url: string; body: Record<string, unknown>; headers: Record<string, string> }[] = [];
  const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    requests.push({
      url: String(url),
      body: JSON.parse(String(init?.body)),
      headers: init?.headers as Record<string, string>,
    });
    const next = responses.shift();
    if (!next) throw new Error("No hay más respuestas simuladas");
    return next;
  }) as unknown as typeof fetch;
  return { fetchImpl, requests };
}

const usage = { promptTokenCount: 120, candidatesTokenCount: 30, thoughtsTokenCount: 10 };

const lookup = defineTool({
  name: "lookup",
  description: "Busca un dato",
  inputSchema: z.object({ key: z.string() }),
  run: async ({ key }) => ({ content: `valor de ${key}` }),
});

const finish = defineTool({
  name: "finish",
  description: "Entrega el resultado",
  inputSchema: z.object({ answer: z.string().min(1) }),
  run: async ({ answer }) => ({ done: true, result: answer, content: "ok" }),
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("cliente de Gemini", () => {
  it("corre el ciclo de herramientas y reenvía la firma de razonamiento", async () => {
    const { fetchImpl, requests } = fakeFetch([
      sse([
        {
          candidates: [
            {
              content: {
                role: "model",
                parts: [{ functionCall: { name: "lookup", args: { key: "horario" } }, thoughtSignature: "firma-1" }],
              },
              finishReason: "STOP",
            },
          ],
          usageMetadata: usage,
          modelVersion: "gemini-2.5-flash",
        },
      ]),
      sse([
        {
          candidates: [
            {
              content: { role: "model", parts: [{ functionCall: { name: "finish", args: { answer: "listo" } } }] },
              finishReason: "STOP",
            },
          ],
          usageMetadata: usage,
        },
      ]),
    ]);
    const client = createGeminiClient({ apiKey: "clave-de-prueba", getEffort: () => "medium", fetchImpl });
    const log = vi.fn().mockResolvedValue(undefined);

    const run = await runAgent<string>({
      agentName: "test",
      businessId: "b1",
      system: "Sistema de prueba",
      userMessage: "Hola",
      tools: [lookup, finish],
      finalTool: "finish",
      model: "gemini-2.5-flash",
      client,
      log,
    });

    expect(run.result).toBe("listo");
    expect(run.iterations).toBe(2);
    expect(run.tokensIn).toBe(240);
    expect(run.tokensOut).toBe(80); // salida + razonamiento
    expect(requests[0].url).toContain("/models/gemini-2.5-flash:streamGenerateContent?alt=sse");
    // La clave va en un encabezado, nunca en la URL.
    expect(requests[0].url).not.toContain("clave-de-prueba");
    expect(requests[0].headers["x-goog-api-key"]).toBe("clave-de-prueba");

    const first = requests[0].body as {
      systemInstruction: { parts: { text: string }[] };
      tools: { functionDeclarations: { name: string; parametersJsonSchema: { type: string } }[] }[];
      generationConfig: { thinkingConfig: { thinkingBudget: number } };
    };
    expect(first.systemInstruction.parts[0].text).toBe("Sistema de prueba");
    expect(first.tools[0].functionDeclarations.map((d) => d.name)).toEqual(["lookup", "finish"]);
    expect(first.tools[0].functionDeclarations[0].parametersJsonSchema.type).toBe("object");
    expect(first.generationConfig.thinkingConfig.thinkingBudget).toBe(4096);

    const second = requests[1].body as { contents: { role: string; parts: Record<string, unknown>[] }[] };
    expect(second.contents.map((c) => c.role)).toEqual(["user", "model", "user"]);
    expect(second.contents[1].parts[0]).toMatchObject({
      functionCall: { name: "lookup", args: { key: "horario" } },
      thoughtSignature: "firma-1",
    });
    expect(second.contents[2].parts[0]).toEqual({
      functionResponse: { name: "lookup", response: { result: "valor de horario" } },
    });
    expect(log).toHaveBeenCalledWith(expect.objectContaining({ model: "gemini-2.5-flash", tokensIn: 120 }));
  });

  it("transmite el texto del chat a medida que llega", async () => {
    const { fetchImpl } = fakeFetch([
      sse([
        { candidates: [{ content: { parts: [{ text: "pensando", thought: true }, { text: "Hola, " }] } }] },
        { candidates: [{ content: { parts: [{ text: "¿en qué te ayudo?" }] }, finishReason: "STOP" }], usageMetadata: usage },
      ]),
    ]);
    const client = createGeminiClient({ apiKey: "k", getEffort: () => "medium", fetchImpl });
    const deltas: string[] = [];

    const turn = await runChatTurn({
      agentName: "chat",
      businessId: "b1",
      system: "s",
      messages: [{ role: "user", content: "hola" }],
      tools: [],
      model: "gemini-2.5-flash",
      client,
      log: vi.fn().mockResolvedValue(undefined),
      onText: (d) => deltas.push(d),
    });

    expect(turn.text).toBe("Hola, ¿en qué te ayudo?");
    expect(deltas.join("")).toBe("Hola, ¿en qué te ayudo?"); // el razonamiento no se muestra
    expect(turn.refused).toBe(false);
  });

  it("marca como rechazo un bloqueo de seguridad", async () => {
    const { fetchImpl } = fakeFetch([sse([{ promptFeedback: { blockReason: "SAFETY" }, usageMetadata: usage }])]);
    const client = createGeminiClient({ apiKey: "k", getEffort: () => "low", fetchImpl });
    const turn = await runChatTurn({
      agentName: "chat",
      businessId: "b1",
      system: "s",
      messages: [{ role: "user", content: "x" }],
      tools: [],
      model: "gemini-2.5-flash",
      client,
      log: vi.fn().mockResolvedValue(undefined),
    });
    expect(turn.refused).toBe(true);
  });

  it("reintenta cuando Gemini responde 429 y luego funciona", async () => {
    vi.useFakeTimers();
    try {
      const { fetchImpl, requests } = fakeFetch([
        new Response('{"error":{"code":429,"details":[{"retryDelay":"1s"}]}}', { status: 429 }),
        sse([{ candidates: [{ content: { parts: [{ text: "ok" }] }, finishReason: "STOP" }], usageMetadata: usage }]),
      ]);
      const client = createGeminiClient({ apiKey: "k", getEffort: () => "low", fetchImpl });
      const pending = client.createMessage({ model: "gemini-2.5-flash", max_tokens: 100, messages: [{ role: "user", content: "x" }] });
      await vi.runAllTimersAsync();
      const message = await pending;
      expect(requests).toHaveLength(2);
      expect(message.content[0]).toMatchObject({ type: "text", text: "ok" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("muestra el mensaje de error de Gemini cuando no es transitorio", async () => {
    const { fetchImpl } = fakeFetch([
      new Response('{"error":{"code":400,"message":"API key not valid."}}', { status: 400 }),
    ]);
    const client = createGeminiClient({ apiKey: "k", getEffort: () => "low", fetchImpl });
    await expect(
      client.createMessage({ model: "gemini-2.5-flash", max_tokens: 100, messages: [{ role: "user", content: "x" }] }),
    ).rejects.toThrow("Gemini respondió 400: API key not valid.");
  });

  it("traduce MAX_TOKENS y junta mensajes seguidos del mismo rol", () => {
    const message = toBetaMessage([{ candidates: [{ content: { parts: [{ text: "a" }] }, finishReason: "MAX_TOKENS" }] }], "m");
    expect(message.stop_reason).toBe("max_tokens");
    const contents = toGeminiContents([
      { role: "user", content: "uno" },
      { role: "user", content: "dos" },
      { role: "assistant", content: [{ type: "text", text: "tres" }] },
    ]);
    expect(contents).toEqual([
      { role: "user", parts: [{ text: "uno" }, { text: "dos" }] },
      { role: "model", parts: [{ text: "tres" }] },
    ]);
  });
});

describe("elección de proveedor", () => {
  it("usa Gemini cuando está su clave y su modelo por defecto", () => {
    vi.stubEnv("LLM_PROVIDER", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "g");
    vi.stubEnv("GEMINI_MODEL", "");
    expect(getProvider()).toBe("gemini");
    expect(getModel()).toBe("gemini-2.5-flash");
    expect(hasLlmKey()).toBe(true);
  });

  it("usa Claude si solo está su clave, o si LLM_PROVIDER lo pide", () => {
    vi.stubEnv("LLM_PROVIDER", "");
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "a");
    expect(getProvider()).toBe("anthropic");
    vi.stubEnv("GEMINI_API_KEY", "g");
    vi.stubEnv("LLM_PROVIDER", "anthropic");
    expect(getProvider()).toBe("anthropic");
  });

  it("sin ninguna clave avisa que falta la de Gemini", () => {
    vi.stubEnv("LLM_PROVIDER", "");
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(getProvider()).toBe("gemini");
    expect(hasLlmKey()).toBe(false);
  });
});
