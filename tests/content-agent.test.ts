import { describe, expect, it, vi } from "vitest";
import {
  buildSystemPrompt,
  contentRequestSchema,
  expectedPostCount,
  regeneratePost,
  runContentAgent,
  validatePlanAgainstRequest,
  type PlanDraft,
} from "@/lib/agents/content";
import { createMockClient } from "./helpers/mock-llm";
import { makePost, makeValidPlan, testBusiness } from "./fixtures";

const request = contentRequestSchema.parse({
  month: "2027-01",
  goals: ["Llenar la agenda de enero"],
  channels: ["instagram", "tiktok"],
  languages: ["es"],
  frequency: { instagram: 1, tiktok: 1 },
});

describe("prompt de sistema", () => {
  it("usa los datos del perfil y prohíbe inventar", () => {
    const prompt = buildSystemPrompt(testBusiness, request);
    expect(prompt).toContain("Estudio Ejemplo");
    expect(prompt).toContain("Cálido y claro");
    expect(prompt).toContain("Llenar la agenda de enero");
    expect(prompt).toMatch(/Nunca inventes clientes, testimonios, cifras/);
    expect(prompt).toContain("savePlan");
  });
});

describe("validatePlanAgainstRequest", () => {
  it("acepta un plan correcto", () => {
    expect(validatePlanAgainstRequest(makeValidPlan(), request)).toEqual([]);
  });

  it("detecta fechas fuera del mes, redes no pedidas y formatos incompletos", () => {
    const plan: PlanDraft = {
      ...makeValidPlan(),
      posts: [
        ...makeValidPlan().posts,
        makePost({ date: "2027-02-01" }),
        makePost({ channel: "linkedin", format: "text", slides: [] }),
        makePost({ format: "carousel", slides: ["una sola"] }),
        makePost({ format: "reel", script: "", slides: [] }),
      ],
    };
    const problems = validatePlanAgainstRequest(plan, request).join("\n");
    expect(problems).toContain("no es del mes");
    expect(problems).toContain("linkedin no fue pedida");
    expect(problems).toContain("al menos 2 láminas");
    expect(problems).toContain("necesita guion");
  });

  it("avisa si faltan posts según la frecuencia", () => {
    const plan = { ...makeValidPlan(), posts: makeValidPlan().posts.slice(0, 5) };
    expect(validatePlanAgainstRequest(plan, request).join("\n")).toContain("se esperaban");
  });

  it("calcula los posts esperados por mes", () => {
    expect(expectedPostCount(request, "instagram")).toBe(4);
    expect(expectedPostCount({ ...request, frequency: { instagram: 3 } }, "instagram")).toBe(13);
  });
});

describe("runContentAgent", () => {
  it("consulta el perfil y los posts recientes, y guarda el plan en pending", async () => {
    const plan = makeValidPlan();
    const { client, calls } = createMockClient([
      {
        blocks: [
          { type: "tool_use", name: "getBusinessProfile", input: {} },
          { type: "tool_use", name: "listRecentPosts", input: { limit: 20 } },
        ],
      },
      { blocks: [{ type: "tool_use", name: "savePlan", input: plan }] },
    ]);
    const savePlan = vi.fn().mockResolvedValue({ planId: "p1", postCount: plan.posts.length });
    const listRecentPosts = vi.fn().mockResolvedValue([]);

    const run = await runContentAgent("b1", request, {
      getBusinessProfile: async () => testBusiness,
      listRecentPosts,
      savePlan,
      client,
      log: vi.fn(),
    });

    expect(run.result).toEqual({ planId: "p1", postCount: 8 });
    expect(listRecentPosts).toHaveBeenCalledWith(20);
    expect(savePlan).toHaveBeenCalledTimes(1);
    // Los dos resultados de herramientas vuelven juntos en un solo mensaje.
    const toolResults = calls[1].messages.at(-1)?.content as unknown[];
    expect(toolResults).toHaveLength(2);
    expect(JSON.stringify(toolResults)).toContain("Limpieza facial");
  });

  it("no guarda un plan inválido y le pide al modelo que lo corrija", async () => {
    const badPlan = { ...makeValidPlan(), posts: [makePost({ date: "2026-12-31" })] };
    const goodPlan = makeValidPlan();
    const { client, calls } = createMockClient([
      { blocks: [{ type: "tool_use", name: "savePlan", input: badPlan }] },
      { blocks: [{ type: "tool_use", name: "savePlan", input: goodPlan }] },
    ]);
    const savePlan = vi.fn().mockResolvedValue({ planId: "p1", postCount: 8 });

    await runContentAgent("b1", request, {
      getBusinessProfile: async () => testBusiness,
      listRecentPosts: async () => [],
      savePlan,
      client,
      log: vi.fn(),
    });

    expect(savePlan).toHaveBeenCalledTimes(1);
    expect(savePlan).toHaveBeenCalledWith(goodPlan);
    expect(JSON.stringify(calls[1].messages.at(-1))).toContain("no es del mes");
  });
});

describe("regeneratePost", () => {
  it("devuelve la versión corregida sin cambiar red ni idioma", async () => {
    const post = makePost();
    const revised = { ...post, hook: "Nuevo gancho" };
    const { date: _d, channel: _c, language: _l, ...revisedInput } = revised;
    const { client, calls } = createMockClient([
      { blocks: [{ type: "tool_use", name: "saveRevisedPost", input: revisedInput }] },
    ]);

    const run = await regeneratePost("b1", post, "Hacelo más corto", {
      getBusinessProfile: async () => testBusiness,
      client,
      log: vi.fn(),
    });

    expect(run.result.hook).toBe("Nuevo gancho");
    expect(run.result).not.toHaveProperty("channel");
    expect(JSON.stringify(calls[0].messages)).toContain("Hacelo más corto");
  });
});
