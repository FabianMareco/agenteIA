import "server-only";
import { connectDb } from "@/lib/db/connect";
import { Post } from "@/lib/db/models/Post";
import { Project } from "@/lib/db/models/Project";
import { Task } from "@/lib/db/models/Task";
import { Diagnosis } from "@/lib/db/models/Diagnosis";

/** Secciones de la bandeja: cada tipo de cosa que un agente deja pendiente. */
export const INBOX_KINDS = [
  { id: "posts", label: "Posts" },
  { id: "diagnosticos", label: "Diagnósticos" },
  { id: "proyectos", label: "Proyectos" },
] as const;

export type InboxKind = (typeof INBOX_KINDS)[number]["id"];

export async function countPendingByKind(businessId: string): Promise<Record<InboxKind, number>> {
  await connectDb();
  const [posts, plans, steps, diagnoses] = await Promise.all([
    Post.countDocuments({ businessId, status: "pending" }),
    Project.countDocuments({ businessId, status: "pending" }),
    Task.countDocuments({ businessId, type: "project_step", status: "pending" }),
    Diagnosis.countDocuments({ businessId, status: "pending" }),
  ]);
  return { posts, proyectos: plans + steps, diagnosticos: diagnoses };
}
