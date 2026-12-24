import { connectDb } from "@/lib/db/connect";
import { Diagnosis } from "@/lib/db/models/Diagnosis";
import { Lead } from "@/lib/db/models/Lead";
import { getBusinessById } from "@/lib/business";
import { toDiagnosisView } from "@/lib/leads";
import { DiagnosisCard } from "@/components/diagnosis-card";

export async function DiagnosesSection({ businessId }: { businessId: string }) {
  await connectDb();
  const [docs, business] = await Promise.all([
    Diagnosis.find({ businessId, status: "pending" }).sort({ createdAt: -1 }).lean(),
    getBusinessById(businessId),
  ]);
  const leads = await Lead.find({ _id: { $in: docs.map((d) => d.leadId) }, businessId }).lean();
  const leadById = new Map(leads.map((l) => [String(l._id), l]));
  const serviceNames = Object.fromEntries((business?.services ?? []).map((s) => [s.id, s.name]));

  if (docs.length === 0) {
    return <div className="card text-center text-sm text-slate-500">No hay diagnósticos pendientes.</div>;
  }
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {docs.map((doc) => {
        const lead = leadById.get(String(doc.leadId));
        return (
          <DiagnosisCard
            key={String(doc._id)}
            diagnosis={toDiagnosisView(doc)}
            leadName={lead?.name ?? "Contacto"}
            leadContact={[lead?.contact?.email, lead?.contact?.whatsapp].filter(Boolean).join(" · ")}
            serviceNames={serviceNames}
          />
        );
      })}
    </div>
  );
}
