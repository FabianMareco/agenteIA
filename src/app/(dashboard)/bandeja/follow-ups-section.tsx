import { connectDb } from "@/lib/db/connect";
import { Task } from "@/lib/db/models/Task";
import { Proposal } from "@/lib/db/models/Proposal";
import { TaskCard } from "@/components/task-card";

export async function FollowUpsSection({ businessId }: { businessId: string }) {
  await connectDb();
  const tasks = await Task.find({ businessId, type: "follow_up", status: { $in: ["pending", "todo"] } })
    .sort({ status: 1, dueAt: 1 })
    .lean();
  const proposals = await Proposal.find({ _id: { $in: tasks.map((t) => t.relatedId) }, businessId }, { title: 1 }).lean();
  const titles = new Map(proposals.map((p) => [String(p._id), p.title]));

  if (tasks.length === 0) {
    return (
      <div className="card text-center text-sm text-slate-500">
        No hay seguimientos. Se proponen solos cuando una propuesta enviada lleva 7 días sin respuesta.
      </div>
    );
  }
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {tasks.map((t) => (
        <TaskCard
          key={String(t._id)}
          sentButton
          task={{
            id: String(t._id),
            title: t.status === "todo" ? `${t.title} (aprobado, falta enviarlo)` : t.title,
            description: t.description,
            dueAt: t.dueAt,
            draftMessage: t.draftMessage,
            context: titles.get(String(t.relatedId)) ?? "Seguimiento",
            href: `/propuestas/${String(t.relatedId)}`,
          }}
        />
      ))}
    </div>
  );
}
