import { describe, expect, it, vi } from "vitest";
import {
  buildPlannerPrompt,
  projectRequestSchema,
  proposeNextStep,
  runProjectPlanner,
  validateProjectPlan,
  type ProjectPlan,
} from "@/lib/agents/projects";
import { createMockClient } from "./helpers/mock-llm";
import { testBusiness } from "./fixtures";

const request = projectRequestSchema.parse({
  idea: "App de turnos para lubricentros",
  hoursPerWeek: 6,
  today: "2027-01-04",
});

function makePlan(overrides: Partial<ProjectPlan> = {}): ProjectPlan {
  return {
    title: "Turnos para lubricentros",
    problem: "Los lubricentros toman turnos por teléfono",
    audience: "Dueños de lubricentros",
    goal: "Tener 3 lubricentros probando la app",
    successCriteria: ["3 lubricentros la prueban"],
    firstDeliverable: "Landing con formulario de interés",
    assumptions: ["Los lubricentros pierden turnos por teléfono"],
    risks: ["Poco tiempo disponible"],
    milestones: [
      { name: "Validar", goal: "Landing", startsAt: "2027-01-04", endsAt: "2027-01-15", deliverables: ["Landing"] },
      { name: "MVP", goal: "Primera versión", startsAt: "2027-01-18", endsAt: "2027-02-12", deliverables: ["App"] },
    ],
    tasks: [
      { title: "Escribir el texto de la landing", description: "", milestoneIndex: 0, estimateHours: 2, dueAt: "2027-01-05" },
      { title: "Llamar a 5 lubricentros", description: "", milestoneIndex: 0, estimateHours: 3, dueAt: "2027-01-12" },
      { title: "Diseñar el modelo de datos", description: "", milestoneIndex: 1, estimateHours: 4, dueAt: "2027-01-20" },
    ],
    ...overrides,
  };
}

describe("validateProjectPlan", () => {
  it("acepta un plan razonable", () => {
    expect(validateProjectPlan(makePlan(), request)).toEqual([]);
  });

  it("exige un primer hito de 2 semanas o menos", () => {
    const plan = makePlan();
    plan.milestones[0].endsAt = "2027-02-01";
    expect(validateProjectPlan(plan, request).join("\n")).toContain("2 semanas o menos");
  });

  it("no deja cargar más horas por semana que las disponibles", () => {
    const plan = makePlan();
    plan.tasks.push({ title: "Programar todo", description: "", milestoneIndex: 0, estimateHours: 8, dueAt: "2027-01-06" });
    expect(validateProjectPlan(plan, request).join("\n")).toContain("h por semana disponibles");
  });

  it("detecta hitos inexistentes, fechas pasadas y fecha objetivo superada", () => {
    const plan = makePlan();
    plan.tasks.push({ title: "Hacer algo", description: "", milestoneIndex: 7, estimateHours: 1, dueAt: "2027-01-01" });
    const problems = validateProjectPlan(plan, { ...request, targetDate: "2027-02-01" }).join("\n");
    expect(problems).toContain("milestoneIndex 7 no existe");
    expect(problems).toContain("antes de hoy");
    expect(problems).toContain("fecha objetivo");
  });
});

describe("runProjectPlanner", () => {
  it("prohíbe inventar datos y pide supuestos a validar", () => {
    const prompt = buildPlannerPrompt(testBusiness, request);
    expect(prompt).toContain("Nunca inventes datos de mercado");
    expect(prompt).toContain("supuesto a validar");
    expect(prompt).toContain("6 horas por semana");
  });

  it("corrige el plan inválido y guarda el válido", async () => {
    const bad = makePlan();
    bad.milestones[0].endsAt = "2027-03-01";
    const { client, calls } = createMockClient([
      { blocks: [{ type: "tool_use", name: "listProjects", input: {} }] },
      { blocks: [{ type: "tool_use", name: "saveProjectPlan", input: bad }] },
      { blocks: [{ type: "tool_use", name: "saveProjectPlan", input: makePlan() }] },
    ]);
    const saveProjectPlan = vi.fn().mockResolvedValue({ projectId: "p1", taskCount: 3 });

    const run = await runProjectPlanner("b1", request, {
      getBusinessProfile: async () => testBusiness,
      listProjects: async () => [{ title: "Otro", status: "active", hoursPerWeek: 4 }],
      saveProjectPlan,
      client,
      log: vi.fn(),
    });

    expect(run.result).toEqual({ projectId: "p1", taskCount: 3 });
    expect(saveProjectPlan).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(calls[2].messages.at(-1))).toContain("2 semanas o menos");
  });

  it("incluye la corrección de quien revisa", async () => {
    const { client, calls } = createMockClient([
      { blocks: [{ type: "tool_use", name: "saveProjectPlan", input: makePlan() }] },
    ]);
    await runProjectPlanner("b1", { ...request, correction: "Empezá por una landing" }, {
      getBusinessProfile: async () => testBusiness,
      listProjects: async () => [],
      saveProjectPlan: async () => ({ projectId: "p1", taskCount: 3 }),
      client,
      log: vi.fn(),
    });
    expect(JSON.stringify(calls[0].messages[0])).toContain("Empezá por una landing");
  });
});

describe("proposeNextStep", () => {
  it("devuelve un único paso chico", async () => {
    const step = { kind: "task", title: "Llamar a un lubricentro", description: "Para validar el problema", estimateHours: 1 };
    const { client } = createMockClient([{ blocks: [{ type: "tool_use", name: "saveNextStep", input: step }] }]);
    const run = await proposeNextStep(
      "b1",
      {
        title: "Turnos",
        goal: "x",
        firstDeliverable: "Landing",
        milestones: [],
        assumptions: [],
        doneTasks: [],
        openTasks: [],
        daysWithoutProgress: 20,
      },
      { getBusinessProfile: async () => testBusiness, client, log: vi.fn() },
    );
    expect(run.result).toEqual(step);
  });

  it("rechaza pasos de más de 90 minutos", async () => {
    const big = { kind: "task", title: "Hacer la app", description: "Todo", estimateHours: 8 };
    const small = { ...big, title: "Bocetar la pantalla principal", estimateHours: 1 };
    const { client } = createMockClient([
      { blocks: [{ type: "tool_use", name: "saveNextStep", input: big }] },
      { blocks: [{ type: "tool_use", name: "saveNextStep", input: small }] },
    ]);
    const run = await proposeNextStep(
      "b1",
      { title: "T", goal: "", firstDeliverable: "", milestones: [], assumptions: [], doneTasks: [], openTasks: [], daysWithoutProgress: 15 },
      { getBusinessProfile: async () => testBusiness, client, log: vi.fn() },
    );
    expect(run.result.estimateHours).toBe(1);
  });
});
