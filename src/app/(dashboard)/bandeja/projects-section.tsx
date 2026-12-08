import Link from "next/link";
import { connectDb } from "@/lib/db/connect";
import { Project } from "@/lib/db/models/Project";
import { Task } from "@/lib/db/models/Task";
import { TaskCard } from "@/components/task-card";

export async function ProjectsSection({ businessId }: { businessId: string }) {
  await connectDb();
  const [plans, tasks] = await Promise.all([
    Project.find({ businessId, status: "pending" }).sort({ updatedAt: -1 }).lean(),
    Task.find({ businessId, type: "project_step", status: "pending" }).sort({ createdAt: -1 }).lean(),
  ]);
  const pendingPlanIds = new Set(plans.map((p) => String(p._id)));
  // Las tareas de un plan pendiente se aprueban junto con el plan; acá van solo los pasos sueltos.
  const looseTasks = tasks.filter((t) => !pendingPlanIds.has(String(t.relatedId)));
  const projectTitles = new Map(
    (await Project.find({ _id: { $in: looseTasks.map((t) => t.relatedId) }, businessId }, { title: 1 }).lean()).map((p) => [
      String(p._id),
      p.title,
    ]),
  );

  if (plans.length === 0 && looseTasks.length === 0) {
    return <div className="card text-center text-sm text-slate-500">No hay planes ni pasos de proyectos pendientes.</div>;
  }

  return (
    <div className="space-y-6">
      {plans.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Planes de proyecto para revisar</h2>
          <div className="grid gap-3 lg:grid-cols-2">
            {plans.map((p) => (
              <Link key={String(p._id)} href={`/proyectos/${String(p._id)}`} className="card block hover:border-brand-500">
                <p className="font-medium">{p.title}</p>
                <p className="text-sm text-slate-600">{p.goal}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {p.milestones.length} hitos · primer entregable: {p.firstDeliverable}
                </p>
                <p className="mt-2 text-sm text-brand-600">Revisar y aprobar →</p>
              </Link>
            ))}
          </div>
        </section>
      )}
      {looseTasks.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Próximos pasos propuestos</h2>
          <div className="grid gap-3 lg:grid-cols-2">
            {looseTasks.map((t) => (
              <TaskCard
                key={String(t._id)}
                task={{
                  id: String(t._id),
                  title: t.title,
                  description: t.description,
                  dueAt: t.dueAt,
                  draftMessage: "",
                  context: projectTitles.get(String(t.relatedId)) ?? "Proyecto",
                  href: `/proyectos/${String(t.relatedId)}`,
                }}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
