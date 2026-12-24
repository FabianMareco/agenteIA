import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import { listProjectViews, type ProjectView } from "@/lib/project-service";
import { PROJECT_STATUS_LABELS, STALLED_DAYS } from "@/lib/constants";
import { EmptyBusiness } from "@/components/empty-business";
import { createIdeaAction } from "./actions";

const COLUMNS: { title: string; statuses: ProjectView["status"][] }[] = [
  { title: "Ideas", statuses: ["idea", "planning", "pending"] },
  { title: "Activos", statuses: ["active"] },
  { title: "Pausados", statuses: ["paused"] },
  { title: "Terminados", statuses: ["done"] },
];

export default async function ProjectsPage() {
  await requireAdmin();
  const business = await getCurrentBusiness();
  if (!business) return <EmptyBusiness />;
  const projects = await listProjectViews(business.id);
  const archived = projects.filter((p) => p.status === "archived");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Proyectos</h1>
        <p className="text-sm text-slate-500">
          Anotá una idea en una línea. El agente la convierte en un plan con hitos y tareas chicas, y te avisa cuando algo se frena.
        </p>
      </div>

      <form action={createIdeaAction} className="card flex flex-col gap-2 sm:flex-row">
        <input
          name="idea"
          required
          minLength={3}
          maxLength={2000}
          className="input flex-1"
          placeholder="Idea rápida: ej. «una app de turnos para lubricentros»"
        />
        <button type="submit" className="btn" name="open" value="0">
          Guardar idea
        </button>
        <button type="submit" className="btn-primary" name="open" value="1">
          Guardar y planificar
        </button>
      </form>

      <div className="grid gap-4 lg:grid-cols-4">
        {COLUMNS.map((col) => {
          const items = projects.filter((p) => col.statuses.includes(p.status));
          return (
            <section key={col.title} className="space-y-2">
              <h2 className="text-sm font-semibold text-slate-500">
                {col.title} ({items.length})
              </h2>
              {items.map((p) => (
                <Link key={p.id} href={`/proyectos/${p.id}`} className="card block space-y-1 hover:border-brand-500">
                  <p className="font-medium">{p.title}</p>
                  <p className="text-xs text-slate-500">{PROJECT_STATUS_LABELS[p.status]}</p>
                  {p.stalled && (
                    <p className="text-xs font-medium text-red-600">
                      Frenado: {p.daysWithoutProgress} días sin avances (más de {STALLED_DAYS})
                    </p>
                  )}
                  {p.error && <p className="text-xs text-red-600">Último error: {p.error}</p>}
                </Link>
              ))}
              {items.length === 0 && <p className="text-xs text-slate-400">Vacío</p>}
            </section>
          );
        })}
      </div>
      {archived.length > 0 && (
        <details className="text-sm text-slate-500">
          <summary className="cursor-pointer">Archivados ({archived.length}): las ideas nunca se borran</summary>
          <ul className="mt-2 list-disc pl-5">
            {archived.map((p) => (
              <li key={p.id}>
                <Link href={`/proyectos/${p.id}`} className="hover:underline">
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
