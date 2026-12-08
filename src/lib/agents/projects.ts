import { z } from "zod";
import type { BusinessProfile } from "@/lib/schemas/business";
import { defineTool, runAgent, type LlmClient, type RunAgentResult } from "@/lib/llm";
import type { LogActivity } from "@/lib/activity";
import { addDays, diffDays, isIsoDate, weekStart } from "@/lib/dates";

/*
 * Agente de proyectos (docs/brief-proyectos.md, sección 7.4).
 * Convierte una idea de una línea en un plan con hitos y tareas chicas, y cuando un
 * proyecto se frena propone el próximo paso. Todo lo que entrega queda "pending".
 */

export const AGENT_NAME = "projects";

// ---------- Plan del proyecto ----------

const isoDate = z.string().refine(isIsoDate, "Fecha AAAA-MM-DD inválida");

export const projectRequestSchema = z.object({
  idea: z.string().trim().min(3).max(2000),
  hoursPerWeek: z.number().min(1).max(60),
  targetDate: z.union([isoDate, z.literal("")]).default(""),
  /** Hoy, en la zona del negocio. Se inyecta para poder testear. */
  today: isoDate,
  /** Corrección pedida por quien revisa, si se regenera el plan. */
  correction: z.string().max(1000).default(""),
});
export type ProjectRequest = z.output<typeof projectRequestSchema>;

export const projectPlanSchema = z.object({
  title: z.string().min(3).max(120).describe("Nombre corto del proyecto"),
  problem: z.string().min(1).max(1000).describe("Qué problema resuelve"),
  audience: z.string().min(1).max(500).describe("Para quién es"),
  goal: z.string().min(1).max(500).describe("Objetivo medible"),
  successCriteria: z.array(z.string().min(1).max(300)).min(1).max(6),
  firstDeliverable: z.string().min(1).max(500).describe("Primer entregable chico, mostrable en 2 semanas o menos"),
  assumptions: z
    .array(z.string().min(1).max(300))
    .max(10)
    .describe("Supuestos a validar: todo lo que no se sabe con certeza"),
  risks: z.array(z.string().min(1).max(300)).max(8),
  milestones: z
    .array(
      z.object({
        name: z.string().min(1).max(120),
        goal: z.string().min(1).max(300),
        startsAt: isoDate,
        endsAt: isoDate,
        deliverables: z.array(z.string().min(1).max(200)).min(1).max(6),
      }),
    )
    .min(1)
    .max(5),
  tasks: z
    .array(
      z.object({
        title: z.string().min(3).max(140).describe("Empieza con un verbo"),
        description: z.string().max(600).default(""),
        milestoneIndex: z.number().int().min(0),
        estimateHours: z.number().min(0.5).max(8).describe("Una tarea no supera un día de trabajo"),
        dueAt: isoDate,
      }),
    )
    .min(3)
    .max(40),
});
export type ProjectPlan = z.output<typeof projectPlanSchema>;

/** Reglas que Zod no puede chequear solo. Devuelve los problemas (vacío si está bien). */
export function validateProjectPlan(plan: ProjectPlan, request: ProjectRequest): string[] {
  const problems: string[] = [];
  const { today } = request;

  const first = plan.milestones[0];
  if (diffDays(today, first.endsAt) > 14) {
    problems.push(`El primer hito termina el ${first.endsAt}: tiene que ser un entregable de 2 semanas o menos (hasta ${addDays(today, 14)}).`);
  }
  plan.milestones.forEach((m, i) => {
    if (m.startsAt < today) problems.push(`milestones[${i}]: empieza antes de hoy (${today}).`);
    if (m.endsAt < m.startsAt) problems.push(`milestones[${i}]: termina antes de empezar.`);
    if (i > 0 && m.startsAt < plan.milestones[i - 1].startsAt) {
      problems.push(`milestones[${i}]: los hitos tienen que estar en orden.`);
    }
  });
  if (request.targetDate) {
    const last = plan.milestones[plan.milestones.length - 1];
    if (last.endsAt > request.targetDate) {
      problems.push(`El último hito termina el ${last.endsAt}, después de la fecha objetivo ${request.targetDate}.`);
    }
  }

  const hoursByWeek = new Map<string, number>();
  plan.tasks.forEach((t, i) => {
    if (t.milestoneIndex >= plan.milestones.length) {
      problems.push(`tasks[${i}]: milestoneIndex ${t.milestoneIndex} no existe.`);
    } else if (t.dueAt > addDays(plan.milestones[t.milestoneIndex].endsAt, 3)) {
      problems.push(`tasks[${i}]: vence después de que termina su hito.`);
    }
    if (t.dueAt < today) problems.push(`tasks[${i}]: vence antes de hoy.`);
    const week = weekStart(t.dueAt);
    hoursByWeek.set(week, (hoursByWeek.get(week) ?? 0) + t.estimateHours);
  });
  // Margen del 25%: las estimaciones son aproximadas.
  for (const [week, hours] of hoursByWeek) {
    if (hours > request.hoursPerWeek * 1.25) {
      problems.push(
        `La semana del ${week} suma ${hours} h de tareas y hay ${request.hoursPerWeek} h por semana disponibles. Repartí mejor las fechas.`,
      );
    }
  }
  const firstMilestoneTasks = plan.tasks.filter((t) => t.milestoneIndex === 0).length;
  if (firstMilestoneTasks === 0) problems.push("El primer hito no tiene tareas.");
  return problems;
}

export interface ExistingProject {
  title: string;
  status: string;
  hoursPerWeek: number;
}

export function buildPlannerPrompt(business: BusinessProfile, request: ProjectRequest): string {
  return `Sos el jefe de proyectos de ${business.name}. Tu trabajo es que las ideas no queden en ideas.
Contexto del negocio: ${business.description || "no especificado"}. Público: ${business.audience || "no especificado"}.
Hoy es ${request.today}. Disponibilidad para este proyecto: ${request.hoursPerWeek} horas por semana.
${request.targetDate ? `Fecha objetivo: ${request.targetDate}.` : "Sin fecha objetivo: proponé una realista."}

Con la idea que te pasen:
1. Definí el problema, para quién es y un objetivo medible.
2. Proponé el primer entregable más chico que se pueda mostrar o validar en 2 semanas o menos: ese es el primer hito.
3. Armá hitos (máximo 5) y tareas de un día o menos (estimateHours entre 0.5 y 8), cuyo título empiece con un verbo.
4. Repartí las fechas según la disponibilidad: las horas de las tareas de cada semana no pueden superar las horas disponibles.
5. Listá los supuestos a validar y los riesgos. Cada supuesto importante tiene una tarea para validarlo.

Reglas:
- Nunca inventes datos de mercado, demanda, precios, ingresos, cifras, clientes ni resultados. Si algo no lo sabés, es un supuesto a validar.
- Consultá getBusinessProfile para usar servicios reales y listProjects para conocer la carga actual.
- Escribí en el idioma de la idea.

Entregá el plan llamando a saveProjectPlan una sola vez. Si devuelve errores, corregí exactamente esos puntos y volvé a llamarla.`;
}

export interface ProjectPlannerDeps {
  getBusinessProfile(): Promise<BusinessProfile>;
  listProjects(): Promise<ExistingProject[]>;
  saveProjectPlan(plan: ProjectPlan): Promise<{ projectId: string; taskCount: number }>;
  client?: LlmClient;
  log?: LogActivity;
}

export async function runProjectPlanner(
  businessId: string,
  rawRequest: z.input<typeof projectRequestSchema>,
  deps: ProjectPlannerDeps,
): Promise<RunAgentResult<{ projectId: string; taskCount: number }>> {
  const request = projectRequestSchema.parse(rawRequest);
  const business = await deps.getBusinessProfile();

  const getBusinessProfile = defineTool({
    name: "getBusinessProfile",
    description: "Devuelve el perfil del negocio: servicios, casos reales y reglas. Es la única fuente de datos válida.",
    inputSchema: z.object({}),
    run: async () => {
      const p = await deps.getBusinessProfile();
      return { content: JSON.stringify({ name: p.name, industry: p.industry, services: p.services, cases: p.cases, rules: p.rules }) };
    },
  });

  const listProjects = defineTool({
    name: "listProjects",
    description: "Lista los otros proyectos del negocio con su estado y horas semanales, para no duplicar ni sobrecargar.",
    inputSchema: z.object({}),
    run: async () => {
      const projects = await deps.listProjects();
      return { content: projects.length ? JSON.stringify(projects) : "No hay otros proyectos." };
    },
  });

  const saveProjectPlan = defineTool<typeof projectPlanSchema, { projectId: string; taskCount: number }>({
    name: "saveProjectPlan",
    description: "Guarda el plan del proyecto con hitos y tareas. Queda pendiente de aprobación humana.",
    inputSchema: projectPlanSchema,
    run: async (plan) => {
      const problems = validateProjectPlan(plan, request);
      if (problems.length) {
        return {
          isError: true,
          content: `El plan no se guardó. Corregí estos puntos y volvé a llamar a saveProjectPlan:\n${problems.map((p) => `- ${p}`).join("\n")}`,
        };
      }
      const saved = await deps.saveProjectPlan(plan);
      return { done: true, result: saved, content: `Plan guardado con ${saved.taskCount} tareas, pendiente de aprobación.` };
    },
  });

  const userMessage = `Idea:
"""${request.idea}"""${request.correction ? `\n\nCorrección de quien revisa el plan anterior:\n"""${request.correction}"""` : ""}`;

  return runAgent({
    agentName: AGENT_NAME,
    businessId,
    system: buildPlannerPrompt(business, request),
    userMessage,
    tools: [getBusinessProfile, listProjects, saveProjectPlan],
    finalTool: "saveProjectPlan",
    maxIterations: 8,
    maxTokens: 32_000,
    client: deps.client,
    log: deps.log,
  });
}

// ---------- Destrabar: próximo paso ----------

export const nextStepSchema = z.object({
  kind: z.enum(["task", "decision"]).describe("task: una acción concreta. decision: una pregunta que el dueño tiene que responder"),
  title: z.string().min(3).max(140).describe("Empieza con un verbo (o con '¿' si es una decisión)"),
  description: z.string().min(1).max(800).describe("Por qué este paso y cómo hacerlo"),
  estimateHours: z.number().min(0.5).max(1.5).describe("Entre 30 y 90 minutos"),
});
export type NextStep = z.output<typeof nextStepSchema>;

export interface ProjectSnapshot {
  title: string;
  goal: string;
  firstDeliverable: string;
  milestones: { name: string; endsAt: string }[];
  assumptions: { text: string; validated: boolean }[];
  doneTasks: string[];
  openTasks: { title: string; dueAt: string; status: string }[];
  daysWithoutProgress: number;
}

export interface NextStepDeps {
  getBusinessProfile(): Promise<BusinessProfile>;
  client?: LlmClient;
  log?: LogActivity;
}

export async function proposeNextStep(
  businessId: string,
  project: ProjectSnapshot,
  deps: NextStepDeps,
): Promise<RunAgentResult<NextStep>> {
  const business = await deps.getBusinessProfile();

  const saveNextStep = defineTool<typeof nextStepSchema, NextStep>({
    name: "saveNextStep",
    description: "Entrega el próximo paso propuesto. Queda pendiente de aprobación humana.",
    inputSchema: nextStepSchema,
    run: async (step) => ({ done: true, result: step, content: "Paso guardado." }),
  });

  const system = `Sos el jefe de proyectos de ${business.name}. Un proyecto está frenado y tu trabajo es destrabarlo.
Proponé UNA sola próxima acción de 30 a 90 minutos, la más chica que genere avance real.
Si el proyecto está trabado por una decisión que solo el dueño puede tomar, usá kind "decision" y planteala como pregunta con las opciones que ves; no la decidas vos.
No inventes datos, cifras ni resultados. Entregá la propuesta con saveNextStep.`;

  return runAgent({
    agentName: AGENT_NAME,
    businessId,
    system,
    userMessage: `Estado del proyecto (JSON):\n${JSON.stringify(project)}`,
    tools: [saveNextStep],
    finalTool: "saveNextStep",
    maxIterations: 4,
    maxTokens: 8_000,
    client: deps.client,
    log: deps.log,
  });
}
