import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import { listProposals } from "@/lib/proposal-service";
import { connectDb } from "@/lib/db/connect";
import { Lead } from "@/lib/db/models/Lead";
import { EmptyBusiness } from "@/components/empty-business";
import { PROPOSAL_STATUSES, PROPOSAL_STATUS_LABELS, type ProposalStatus } from "@/lib/constants";
import { RunFollowUpsButton } from "./run-follow-ups-button";

export const maxDuration = 300;

export default async function ProposalsPage(props: PageProps<"/propuestas">) {
  await requireAdmin();
  const business = await getCurrentBusiness();
  if (!business) return <EmptyBusiness />;
  const sp = await props.searchParams;
  const estado = PROPOSAL_STATUSES.find((s) => s === sp.estado) as ProposalStatus | undefined;
  const proposals = await listProposals(business.id, estado);
  await connectDb();
  const leads = await Lead.find({ _id: { $in: proposals.map((p) => p.leadId) }, businessId: business.id }, { name: 1 }).lean();
  const leadNames = new Map(leads.map((l) => [String(l._id), l.name]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Propuestas</h1>
          <p className="text-sm text-slate-500">
            Se generan desde un diagnóstico aprobado (en Contactos). Las enviadas sin respuesta reciben un seguimiento.
          </p>
        </div>
        <RunFollowUpsButton />
      </div>
      <nav className="flex flex-wrap gap-2 border-b border-slate-200 pb-2 text-sm">
        <Link href="/propuestas" className={`rounded-lg px-3 py-1.5 ${!estado ? "bg-brand-600 text-white" : "hover:bg-slate-100"}`}>Todas</Link>
        {PROPOSAL_STATUSES.map((s) => (
          <Link key={s} href={`/propuestas?estado=${s}`} className={`rounded-lg px-3 py-1.5 ${estado === s ? "bg-brand-600 text-white" : "hover:bg-slate-100"}`}>
            {PROPOSAL_STATUS_LABELS[s]}
          </Link>
        ))}
      </nav>
      {proposals.length === 0 ? (
        <div className="card text-center text-sm text-slate-500">
          No hay propuestas{estado ? ` en "${PROPOSAL_STATUS_LABELS[estado]}"` : ""}. Aprobá un diagnóstico en{" "}
          <Link href="/contactos" className="text-brand-600 hover:underline">Contactos</Link> y tocá «Generar propuesta».
        </div>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2">Propuesta</th>
                <th className="px-3 py-2">Cliente</th>
                <th className="px-3 py-2">Estado</th>
                <th className="px-3 py-2 text-right">Total</th>
                <th className="px-3 py-2">Válida hasta</th>
              </tr>
            </thead>
            <tbody>
              {proposals.map((p) => (
                <tr key={p.id} className="border-b border-slate-100">
                  <td className="px-3 py-2">
                    <Link href={`/propuestas/${p.id}`} className="font-medium text-brand-700 hover:underline">{p.title}</Link>
                  </td>
                  <td className="px-3 py-2">{leadNames.get(p.leadId) ?? p.clientName}</td>
                  <td className="px-3 py-2">{PROPOSAL_STATUS_LABELS[p.status]}</td>
                  <td className="px-3 py-2 text-right">USD {p.totalUsd.toLocaleString("es-AR")}</td>
                  <td className="px-3 py-2 text-xs text-slate-500">{p.validUntil}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
