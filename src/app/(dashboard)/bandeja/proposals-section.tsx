import Link from "next/link";
import { listProposals } from "@/lib/proposal-service";

export async function ProposalsSection({ businessId }: { businessId: string }) {
  const proposals = await listProposals(businessId, "pending");
  if (proposals.length === 0) {
    return <div className="card text-center text-sm text-slate-500">No hay propuestas en borrador.</div>;
  }
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {proposals.map((p) => (
        <Link key={p.id} href={`/propuestas/${p.id}`} className="card block hover:border-brand-500">
          <p className="text-xs font-semibold text-brand-700">Propuesta · {p.clientName}</p>
          <p className="font-medium">{p.title}</p>
          <p className="line-clamp-2 text-sm text-slate-600">{p.problem}</p>
          <p className="mt-1 text-xs text-slate-500">
            {p.phases.length} etapas · USD {p.totalUsd.toLocaleString("es-AR")} · válida hasta {p.validUntil}
          </p>
          <p className="mt-2 text-sm text-brand-600">Revisar, editar y aprobar →</p>
        </Link>
      ))}
    </div>
  );
}
