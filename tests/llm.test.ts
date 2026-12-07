import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { AgentError, defineTool, runAgent, toApiTool } from "@/lib/llm";
import { createMockClient } from "./helpers/mock-llm";

const finish = defineTool({
  name: "finish",
  description: "Entrega el resultado",
  inputSchema: z.object({ answer: z.string().min(1) }),
  run: async ({ answer }) => ({ done: true, result: answer, content: "ok" }),
});

const baseOptions = {
  agentName: "test",
  businessId: "b1",
  system: "Sistema de prueba",
  userMessage: "Hola",
  tools: [finish],
  finalTool: "finish",
  model: "claude-sonnet-5-5",
};

describe("runAgent", () => {
  it("termina cuando el modelo usa la herramienta final y registra los tokens", async () => {
    const { client, calls } = createMockClient([
      { blocks: [{ type: "tool_use", name: "finish", input: { answer: "listo" } }] },
    ]);
    const log = vi.fn().mockResolvedValue(undefined);

    const run = await runAgent<string>({ ...baseOptions, client, log });

    expect(run.result).toBe("listo");
    expect(run.iterations).toBe(1);
    expect(run.tokensIn).toBe(100);
    expect(run.tokensOut).toBe(50);
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({ actor: "agent", action: "llm_call", tokensIn: 100, tokensOut: 50 }),
    );
    // No se fuerza la herramienta: tool_choice auto, y el prompt de sistema va con caché.
    expect(calls[0].tool_choice).toEqual({ type: "auto" });
    expect(calls[0].system).toEqual([
      { type: "text", text: "Sistema de prueba", cache_control: { type: "ephemeral" } },
    ]);
  });

  it("devuelve el error de validación al modelo y acepta el reintento corregido", async () => {
    const { client, calls } = createMockClient([
      { blocks: [{ type: "tool_use", name: "finish", input: { answer: "" } }] },
      { blocks: [{ type: "tool_use", name: "finish", input: { answer: "corregido" } }] },
    ]);

    const run = await runAgent<string>({ ...baseOptions, client, log: vi.fn() });

    expect(run.result).toBe("corregido");
    const secondCall = calls[1].messages;
    const toolResult = secondCall[secondCall.length - 1];
    expect(toolResult.role).toBe("user");
    expect(JSON.stringify(toolResult.content)).toContain('"is_error":true');
  });

  it("le recuerda usar la herramienta final si responde solo con texto", async () => {
    const { client, calls } = createMockClient([
      { blocks: [{ type: "text", text: "Acá va el plan..." }] },
      { blocks: [{ type: "tool_use", name: "finish", input: { answer: "ok" } }] },
    ]);

    await runAgent({ ...baseOptions, client, log: vi.fn() });

    const lastMessage = calls[1].messages.at(-1);
    expect(lastMessage?.content).toContain("finish");
  });

  it("falla si el modelo rechaza el pedido", async () => {
    const { client } = createMockClient([{ blocks: [], stopReason: "refusal" }]);
    await expect(runAgent({ ...baseOptions, client, log: vi.fn() })).rejects.toBeInstanceOf(AgentError);
  });

  it("no da vueltas infinitas", async () => {
    const turns = Array.from({ length: 3 }, () => ({
      blocks: [{ type: "tool_use" as const, name: "noExiste", input: {} }],
    }));
    const { client } = createMockClient(turns);
    await expect(
      runAgent({ ...baseOptions, client, log: vi.fn(), maxIterations: 3 }),
    ).rejects.toMatchObject({ code: "max_iterations" });
  });
});

describe("toApiTool", () => {
  it("genera el JSON Schema a partir de Zod", () => {
    const tool = toApiTool(finish);
    expect(tool.name).toBe("finish");
    expect(tool.input_schema.type).toBe("object");
    expect(tool.input_schema.properties).toHaveProperty("answer");
    expect(tool.input_schema).not.toHaveProperty("$schema");
  });
});
