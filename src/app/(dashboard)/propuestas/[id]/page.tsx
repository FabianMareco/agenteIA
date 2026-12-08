import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import { getProposal } from "@/lib/proposal-service";
import { connectDb } from "@/lib/db/connect";
import { Lead } from "@/lib/db/models/Lead";
import { EmptyBusiness } from "@/components/empty-business";
import { ProposalEditor } from "@/components/proposal-editor";
import { PROPOSAL_STATUS_LABELS } from "@/lib/constants";

// "Regenerar con corrección" llama al modelo.
export const maxDuration = 300;

export default async function ProposalPage(props: PageProps<"/propuestas/[id]">) {
  await requireAdmin();
  const business = await getCurrentBusiness();
  if (!business) return <EmptyBusiness />;
  const { id } = await props.params;
  const proposal = await getProposal(business.id, id);
  if (!proposal) notFound();
  await connectDb();
  const lead = await Lead.findOne({ _id: proposal.leadId, businessId: business.id }).lean();

  return (
    <div className="space-y-4">
      <div>
        <Link href="/propuestas" className="text-sm text-brand-600 hover:underline">← Propuestas</Link>
        <h1 className="text-2xl font-bold">{proposal.title}</h1>
        <p className="text-sm text-slate-500">
          {PROPOSAL_STATUS_LABELS[proposal.status]} · para{" "}
          <Link href={`/contactos?lead=${proposal.leadId}`} className="text-brand-600 hover:underline">{lead?.name ?? "contacto"}</Link>
          {proposal.sentAt && ` · enviada el ${new Date(proposal.sentAt).toLocaleDateString("es-AR")}`}
        </p>
      </div>
      <ProposalEditor
        key={proposal.id}
        proposal={proposal}
        services={business.services.map((s) => ({ id: s.id, name: s.name, priceFrom: s.priceFrom, currency: s.currency }))}
      />
    </div>
  );
}
