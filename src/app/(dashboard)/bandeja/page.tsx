import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import { EmptyBusiness } from "@/components/empty-business";
import { countPendingByKind, INBOX_KINDS, type InboxKind } from "@/lib/inbox";
import { PostsSection } from "./posts-section";
import { ProjectsSection } from "./projects-section";
import { DiagnosesSection } from "./diagnoses-section";
import { ProposalsSection } from "./proposals-section";
import { FollowUpsSection } from "./follow-ups-section";

// Algunas acciones de la bandeja llaman al modelo ("Regenerar con corrección").
export const maxDuration = 300;

export default async function InboxPage({ searchParams }: PageProps<"/bandeja">) {
  await requireAdmin();
  const business = await getCurrentBusiness();
  if (!business) return <EmptyBusiness />;

  const params = await searchParams;
  const kind: InboxKind = INBOX_KINDS.find((k) => k.id === params.tipo)?.id ?? "posts";
  const counts = await countPendingByKind(business.id);
  const estado = typeof params.estado === "string" ? params.estado : undefined;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Bandeja</h1>
        <p className="text-sm text-slate-500">
          Todo lo que generan los agentes espera acá. Nada se publica, se envía ni se promete sin tu aprobación.
        </p>
      </div>
      <nav className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {INBOX_KINDS.map((k) => (
          <Link
            key={k.id}
            href={`/bandeja?tipo=${k.id}`}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
              k.id === kind ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {k.label}
            {counts[k.id] > 0 && (
              <span className={`ml-1 rounded-full px-1.5 text-xs ${k.id === kind ? "bg-white/20" : "bg-amber-100 text-amber-800"}`}>
                {counts[k.id]}
              </span>
            )}
          </Link>
        ))}
      </nav>
      {kind === "posts" && <PostsSection businessId={business.id} estado={estado} />}
      {kind === "proyectos" && <ProjectsSection businessId={business.id} />}
      {kind === "diagnosticos" && <DiagnosesSection businessId={business.id} />}
      {kind === "propuestas" && <ProposalsSection businessId={business.id} />}
      {kind === "seguimientos" && <FollowUpsSection businessId={business.id} />}
    </div>
  );
}
