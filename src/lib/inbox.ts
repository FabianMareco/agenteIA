import "server-only";
import { connectDb } from "@/lib/db/connect";
import { Post } from "@/lib/db/models/Post";
import { Project } from "@/lib/db/models/Project";
import { Task } from "@/lib/db/models/Task";
import { Diagnosis } from "@/lib/db/models/Diagnosis";
import { Proposal } from "@/lib/db/models/Proposal";

/** Secciones de la bandeja: cada tipo de cosa que un agente deja pendiente. */
export const INBOX_KINDS = [
  { id: "posts", label: "Posts" },
  { id: "diagnosticos", label: "Diagnósticos" },
  { id: "propuestas", label: "Propuestas" },
  { id: "seguimientos", label: "Seguimientos" },
  { id: "proyectos", label: "Proyectos" },
] as const;

export type InboxKind = (typeof INBOX_KINDS)[number]["id"];

export async function countPendingByKind(businessId: string): Promise<Record<InboxKind, number>> {
  await connectDb();
  const [posts, plans, steps, diagnoses, proposals, followUps] = await Promise.all([
    Post.countDocuments({ businessId, status: "pending" }),
    Project.countDocuments({ businessId, status: "pending" }),
    Task.countDocuments({ businessId, type: "project_step", status: "pending" }),
    Diagnosis.countDocuments({ businessId, status: "pending" }),
    Proposal.countDocuments({ businessId, status: "pending" }),
    Task.countDocuments({ businessId, type: "follow_up", status: "pending" }),
  ]);
  return {
    posts,
    proyectos: plans + steps,
    diagnosticos: diagnoses,
    propuestas: proposals,
    seguimientos: followUps,
  };
}
