import "server-only";
import { isValidObjectId } from "mongoose";
import { connectDb } from "@/lib/db/connect";
import { Project } from "@/lib/db/models/Project";
import { Task } from "@/lib/db/models/Task";
import { getBusinessById } from "@/lib/business";
import { logActivity } from "@/lib/activity";
import { diffDays, todayIso } from "@/lib/dates";
import { STALLED_DAYS, type ProjectStatus, type TaskStatus } from "@/lib/constants";
import {
  AGENT_NAME,
  proposeNextStep,
  runProjectPlanner,
  type ProjectPlan,
} from "@/lib/agents/projects";

/*
 * Conecta el agente de proyectos con MongoDB. Todas las funciones reciben el businessId
 * y filtran por él: un negocio nunca ve ni toca proyectos de otro.
 */

export interface MilestoneView {
  name: string;
  goal: string;
  startsAt: string;
  endsAt: string;
  deliverables: string[];
}

export interface ProjectTaskView {
  id: string;
  title: string;
  description: string;
  milestoneIndex: number | null;
  estimateHours: number | null;
  dueAt: string;
  status: TaskStatus;
}

export interface ProjectView {
  id: string;
  title: string;
  idea: string;
  problem: string;
  audience: string;
  goal: string;
  successCriteria: string[];
  firstDeliverable: string;
  assumptions: { text: string; validated: boolean }[];
  risks: string[];
  hoursPerWeek: number;
  targetDate: string;
  milestones: MilestoneView[];
  status: ProjectStatus;
  feedback: string;
  error: string;
  daysWithoutProgress: number;
  stalled: boolean;
}

async function loadProfile(businessId: string) {
  const business = await getBusinessById(businessId);
  if (!business) throw new Error("Negocio no encontrado");
  const { id: _id, ...profile } = business;
  return profile;
}

function daysSince(date: Date | null | undefined): number {
  if (!date) return 0;
  return Math.max(0, diffDays(todayIso(undefined, date), todayIso()));
}

type ProjectLean = Record<string, unknown> & { _id: unknown };

export function toProjectView(doc: ProjectLean): ProjectView {
  const d = JSON.parse(JSON.stringify(doc)) as Record<string, never>;
  const lastProgressAt = doc.lastProgressAt instanceof Date ? doc.lastProgressAt : null;
  const status = d.status as ProjectStatus;
  const days = daysSince(lastProgressAt);
  return {
    id: String(doc._id),
    title: d.title,
    idea: d.idea,
    problem: d.problem ?? "",
    audience: d.audience ?? "",
    goal: d.goal ?? "",
    successCriteria: d.successCriteria ?? [],
    firstDeliverable: d.firstDeliverable ?? "",
    assumptions: d.assumptions ?? [],
    risks: d.risks ?? [],
    hoursPerWeek: d.hoursPerWeek ?? 5,
    targetDate: d.targetDate ?? "",
    milestones: d.milestones ?? [],
    status,
    feedback: d.feedback ?? "",
    error: d.error ?? "",
    daysWithoutProgress: days,
    stalled: status === "active" && days >= STALLED_DAYS,
  };
}

export function toTaskView(doc: ProjectLean): ProjectTaskView {
  const d = doc as unknown as Record<string, never>;
  return {
    id: String(doc._id),
    title: d.title,
    description: d.description ?? "",
    milestoneIndex: typeof d.milestoneIndex === "number" ? d.milestoneIndex : null,
    estimateHours: typeof d.estimateHours === "number" ? d.estimateHours : null,
    dueAt: d.dueAt ?? "",
    status: d.status,
  };
}

export async function listProjectViews(businessId: string): Promise<ProjectView[]> {
  await connectDb();
  const docs = await Project.find({ businessId }).sort({ updatedAt: -1 }).lean();
  return docs.map(toProjectView);
}

export async function getProjectWithTasks(businessId: string, projectId: string) {
  if (!isValidObjectId(projectId)) return null;
  await connectDb();
  const doc = await Project.findOne({ _id: projectId, businessId }).lean();
  if (!doc) return null;
  const tasks = await Task.find({ businessId, relatedId: projectId, type: "project_step" })
    .sort({ dueAt: 1, createdAt: 1 })
    .lean();
  return { project: toProjectView(doc), tasks: tasks.map(toTaskView) };
}

export async function createIdea(businessId: string, idea: string): Promise<string> {
  await connectDb();
  const text = idea.trim();
  const title = text.length > 80 ? `${text.slice(0, 77)}…` : text;
  const project = await Project.create({ businessId, title, idea: text, status: "idea" });
  await logActivity({ businessId, actor: "admin", actorName: "admin", action: "idea_created", targetId: String(project._id) });
  return String(project._id);
}

/** Lanza el agente para armar (o rehacer) el plan de un proyecto. */
export async function planProject(
  businessId: string,
  projectId: string,
  options: { hoursPerWeek: number; targetDate: string; correction?: string },
) {
  await connectDb();
  const project = await Project.findOne({ _id: projectId, businessId });
  if (!project) throw new Error("Proyecto no encontrado");
  if (!["idea", "pending"].includes(project.status)) throw new Error("Este proyecto ya tiene un plan en marcha");

  const previousStatus = project.status;
  project.status = "planning";
  project.hoursPerWeek = options.hoursPerWeek;
  project.targetDate = options.targetDate;
  project.error = "";
  await project.save();

  const saveProjectPlan = async (plan: ProjectPlan) => {
    // Un plan nuevo reemplaza a las tareas propuestas del plan anterior.
    await Task.deleteMany({ businessId, relatedId: projectId, type: "project_step", status: "pending" });
    await Project.updateOne(
      { _id: projectId, businessId },
      {
        title: plan.title,
        problem: plan.problem,
        audience: plan.audience,
        goal: plan.goal,
        successCriteria: plan.successCriteria,
        firstDeliverable: plan.firstDeliverable,
        assumptions: plan.assumptions.map((text) => ({ text, validated: false })),
        risks: plan.risks,
        milestones: plan.milestones,
        status: "pending",
        feedback: options.correction ?? "",
      },
    );
    await Task.insertMany(
      plan.tasks.map((t) => ({ ...t, businessId, relatedId: projectId, type: "project_step", status: "pending" })),
    );
    await logActivity({
      businessId,
      actor: "agent",
      actorName: AGENT_NAME,
      action: "project_plan_saved",
      targetId: projectId,
      details: `${plan.milestones.length} hitos, ${plan.tasks.length} tareas`,
    });
    return { projectId, taskCount: plan.tasks.length };
  };

  try {
    return await runProjectPlanner(
      businessId,
      {
        idea: project.idea,
        hoursPerWeek: options.hoursPerWeek,
        targetDate: options.targetDate,
        today: todayIso(),
        correction: options.correction ?? "",
      },
      {
        getBusinessProfile: () => loadProfile(businessId),
        listProjects: async () => {
          const others = await Project.find(
            { businessId, _id: { $ne: projectId }, status: { $in: ["active", "pending", "paused"] } },
            { title: 1, status: 1, hoursPerWeek: 1 },
          ).lean();
          return others.map((p) => ({ title: p.title, status: p.status, hoursPerWeek: p.hoursPerWeek }));
        },
        saveProjectPlan,
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido";
    await Project.updateOne({ _id: projectId, businessId }, { status: previousStatus, error: message });
    await logActivity({ businessId, actor: "agent", actorName: AGENT_NAME, action: "project_plan_failed", targetId: projectId, details: message });
    throw error;
  }
}

export async function approveProjectPlan(businessId: string, projectId: string): Promise<boolean> {
  await connectDb();
  const result = await Project.updateOne(
    { _id: projectId, businessId, status: "pending" },
    { status: "active", lastProgressAt: new Date(), feedback: "" },
  );
  if (!result.modifiedCount) return false;
  await Task.updateMany({ businessId, relatedId: projectId, type: "project_step", status: "pending" }, { status: "todo" });
  await logActivity({ businessId, actor: "admin", actorName: "admin", action: "project_plan_approved", targetId: projectId });
  return true;
}

export async function rejectProjectPlan(businessId: string, projectId: string, feedback: string): Promise<boolean> {
  await connectDb();
  const result = await Project.updateOne(
    { _id: projectId, businessId, status: "pending" },
    { status: "idea", feedback: feedback.slice(0, 1000) },
  );
  if (!result.modifiedCount) return false;
  await Task.deleteMany({ businessId, relatedId: projectId, type: "project_step", status: "pending" });
  await logActivity({ businessId, actor: "admin", actorName: "admin", action: "project_plan_rejected", targetId: projectId, details: feedback.slice(0, 300) });
  return true;
}

const ALLOWED_PROJECT_TRANSITIONS: Record<string, ProjectStatus[]> = {
  idea: ["archived"],
  pending: ["archived"],
  active: ["paused", "done", "archived"],
  paused: ["active", "archived"],
  done: ["active", "archived"],
  archived: ["idea"],
};

export async function setProjectStatus(businessId: string, projectId: string, status: ProjectStatus): Promise<boolean> {
  await connectDb();
  const project = await Project.findOne({ _id: projectId, businessId });
  if (!project || !ALLOWED_PROJECT_TRANSITIONS[project.status]?.includes(status)) return false;
  project.status = status;
  if (status === "active") project.lastProgressAt = new Date();
  await project.save();
  await logActivity({ businessId, actor: "admin", actorName: "admin", action: `project_${status}`, targetId: projectId });
  return true;
}

export async function toggleAssumption(businessId: string, projectId: string, index: number): Promise<boolean> {
  await connectDb();
  const project = await Project.findOne({ _id: projectId, businessId });
  const assumption = project?.assumptions[index];
  if (!project || !assumption) return false;
  assumption.validated = !assumption.validated;
  project.lastProgressAt = new Date();
  await project.save();
  await logActivity({ businessId, actor: "admin", actorName: "admin", action: "assumption_toggled", targetId: projectId, details: assumption.text.slice(0, 200) });
  return true;
}

/** Cambia el estado de una tarea (de cualquier tipo) del negocio. */
export async function setTaskStatus(businessId: string, taskId: string, status: TaskStatus): Promise<boolean> {
  if (!isValidObjectId(taskId)) return false;
  await connectDb();
  const task = await Task.findOne({ _id: taskId, businessId });
  if (!task) return false;
  task.status = status;
  task.completedAt = status === "done" ? new Date() : undefined;
  await task.save();
  if (status === "done" && task.type === "project_step" && task.relatedId) {
    await Project.updateOne({ _id: task.relatedId, businessId }, { lastProgressAt: new Date() });
  }
  const action = status === "todo" ? "task_approved" : status === "rejected" ? "task_rejected" : `task_${status}`;
  await logActivity({ businessId, actor: "admin", actorName: "admin", action, targetId: taskId });
  return true;
}

/** "Destrabar": el agente propone un próximo paso, que queda como tarea pendiente. */
export async function unstickProject(businessId: string, projectId: string) {
  const data = await getProjectWithTasks(businessId, projectId);
  if (!data) throw new Error("Proyecto no encontrado");
  const { project, tasks } = data;
  const run = await proposeNextStep(
    businessId,
    {
      title: project.title,
      goal: project.goal,
      firstDeliverable: project.firstDeliverable,
      milestones: project.milestones.map((m) => ({ name: m.name, endsAt: m.endsAt })),
      assumptions: project.assumptions,
      doneTasks: tasks.filter((t) => t.status === "done").map((t) => t.title),
      openTasks: tasks
        .filter((t) => ["todo", "doing"].includes(t.status))
        .map((t) => ({ title: t.title, dueAt: t.dueAt, status: t.status })),
      daysWithoutProgress: project.daysWithoutProgress,
    },
    { getBusinessProfile: () => loadProfile(businessId) },
  );
  const step = run.result;
  const task = await Task.create({
    businessId,
    type: "project_step",
    relatedId: projectId,
    title: step.kind === "decision" ? `Decidir: ${step.title}` : step.title,
    description: step.description,
    estimateHours: step.estimateHours,
    dueAt: todayIso(),
    status: "pending",
  });
  await logActivity({ businessId, actor: "agent", actorName: AGENT_NAME, action: "next_step_proposed", targetId: String(task._id), details: step.title });
  return step;
}
