import "server-only";
import { connectDb } from "@/lib/db/connect";
import { Post } from "@/lib/db/models/Post";
import { Project } from "@/lib/db/models/Project";
import { Task } from "@/lib/db/models/Task";

/** Secciones de la bandeja: cada tipo de cosa que un agente deja pendiente. */
export const INBOX_KINDS = [
  { id: "posts", label: "Posts" },
  { id: "proyectos", label: "Proyectos" },
] as const;

export type InboxKind = (typeof INBOX_KINDS)[number]["id"];

export async function countPendingByKind(businessId: string): Promise<Record<InboxKind, number>> {
  await connectDb();
  const [posts, plans, steps] = await Promise.all([
    Post.countDocuments({ businessId, status: "pending" }),
    Project.countDocuments({ businessId, status: "pending" }),
    Task.countDocuments({ businessId, type: "project_step", status: "pending" }),
  ]);
  return { posts, proyectos: plans + steps };
}
