import { requireAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import { EmptyBusiness } from "@/components/empty-business";
import { PlanForm } from "./plan-form";

function nextMonth(): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default async function NewPlanPage({ searchParams }: PageProps<"/plan/nuevo">) {
  await requireAdmin();
  const business = await getCurrentBusiness();
  if (!business) return <EmptyBusiness />;
  const { objetivo } = await searchParams;
  const defaultGoals = typeof objetivo === "string" ? objetivo.slice(0, 300) : "";
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Generar plan de contenido</h1>
        <p className="text-sm text-slate-500">
          El agente arma el plan del mes para <strong>{business.name}</strong> usando solo su perfil. Todo queda pendiente de tu aprobación.
        </p>
      </div>
      <PlanForm key={business.id} channels={business.channels} languages={business.languages} defaultMonth={nextMonth()} defaultGoals={defaultGoals} />
    </div>
  );
}
