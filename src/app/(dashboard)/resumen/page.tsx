import { requireAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import { connectDb } from "@/lib/db/connect";
import { WeeklySummary } from "@/lib/db/models/WeeklySummary";
import { EmptyBusiness } from "@/components/empty-business";
import { RunSummaryButton } from "./run-summary-button";

export const maxDuration = 300;

export default async function SummaryPage() {
  await requireAdmin();
  const business = await getCurrentBusiness();
  if (!business) return <EmptyBusiness />;
  await connectDb();
  const summaries = await WeeklySummary.find({ businessId: business.id }).sort({ weekStart: -1 }).limit(12).lean();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Resumen semanal</h1>
          <p className="text-sm text-slate-500">
            Todos los lunes: contenido, contactos, propuestas y proyectos, con prioridades para la semana. Llega también por email.
          </p>
        </div>
        <RunSummaryButton />
      </div>
      {summaries.length === 0 && <div className="card text-center text-sm text-slate-500">Todavía no hay resúmenes.</div>}
      {summaries.map((s, index) => (
        <details key={String(s._id)} open={index === 0} className="card text-sm">
          <summary className="cursor-pointer">
            <span className="font-semibold">Semana del {s.weekStart}</span> · {s.headline}
          </summary>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            <div>
              <p className="font-medium">Prioridades</p>
              <ol className="list-decimal space-y-1 pl-5">
                {s.priorities.map((p, i) => (
                  <li key={i}>
                    <span className="font-medium">{p.title}</span>
                    <span className="text-slate-600">: {p.why}</span>
                  </li>
                ))}
              </ol>
            </div>
            <div className="space-y-3">
              {s.highlights.length > 0 && (
                <div>
                  <p className="font-medium">Lo que pasó</p>
                  <ul className="list-disc pl-5 text-slate-700">{s.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
                </div>
              )}
              {s.risks.length > 0 && (
                <div>
                  <p className="font-medium text-amber-700">Ojo con</p>
                  <ul className="list-disc pl-5 text-amber-800">{s.risks.map((r) => <li key={r}>{r}</li>)}</ul>
                </div>
              )}
            </div>
          </div>
        </details>
      ))}
    </div>
  );
}
