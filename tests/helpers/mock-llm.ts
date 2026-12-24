import type {
  BetaMessage,
  BetaMessageStreamParams,
} from "@anthropic-ai/sdk/resources/beta/messages/messages";
import type { LlmClient } from "@/lib/llm";

type MockBlock =
  | { type: "text"; text: string }
  | { type: "tool_use"; name: string; input: unknown };

interface MockTurn {
  blocks: MockBlock[];
  stopReason?: BetaMessage["stop_reason"];
}

let counter = 0;

/** Arma una respuesta del modelo con la forma real de la API, sin llamarla. */
export function mockMessage(turn: MockTurn): BetaMessage {
  const content = turn.blocks.map((block) =>
    block.type === "text"
      ? { type: "text", text: block.text, citations: null }
      : { type: "tool_use", id: `toolu_${++counter}`, name: block.name, input: block.input },
  );
  const hasTool = turn.blocks.some((b) => b.type === "tool_use");
  return {
    id: `msg_${++counter}`,
    type: "message",
    role: "assistant",
    model: "claude-sonnet-5-5",
    content,
    stop_reason: turn.stopReason ?? (hasTool ? "tool_use" : "end_turn"),
    stop_sequence: null,
    usage: {
      input_tokens: 100,
      output_tokens: 50,
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 0,
    },
  } as unknown as BetaMessage;
}

/** Cliente simulado: devuelve las respuestas en orden y guarda cada pedido para inspeccionarlo. */
export function createMockClient(turns: MockTurn[]) {
  const calls: BetaMessageStreamParams[] = [];
  const client: LlmClient = {
    async createMessage(params, options) {
      // Copia profunda: el agente sigue agregando mensajes al mismo array.
      calls.push(structuredClone(params));
      const turn = turns[calls.length - 1];
      if (!turn) throw new Error(`El mock no tiene respuesta para la llamada ${calls.length}`);
      // Simula el streaming: entrega el texto en dos pedazos.
      for (const block of turn.blocks) {
        if (block.type === "text" && options?.onText) {
          const half = Math.ceil(block.text.length / 2);
          options.onText(block.text.slice(0, half));
          options.onText(block.text.slice(half));
        }
      }
      return mockMessage(turn);
    },
  };
  return { client, calls };
}
