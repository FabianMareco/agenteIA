import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import { getProposal } from "@/lib/proposal-service";
import { PrintButton } from "./print-button";

export const metadata = { robots: { index: false } };

const TEXTS = {
  es: { for: "Propuesta para", problem: "El desafío", solution: "La solución", scope: "Incluye", out: "No incluye", phases: "Etapas", weeks: "semanas (estimado)", investment: "Inversión", total: "Total", payment: "Condiciones de pago", valid: "Válida hasta", contact: "Contacto" },
  en: { for: "Proposal for", problem: "The challenge", solution: "The solution", scope: "Included", out: "Not included", phases: "Phases", weeks: "weeks (estimate)", investment: "Investment", total: "Total", payment: "Payment terms", valid: "Valid until", contact: "Contact" },
  pt: { for: "Proposta para", problem: "O desafio", solution: "A solução", scope: "Inclui", out: "Não inclui", phases: "Etapas", weeks: "semanas (estimativa)", investment: "Investimento", total: "Total", payment: "Condições de pagamento", valid: "Válida até", contact: "Contato" },
} as const;

/** Versión imprimible: el navegador la guarda como PDF ("Guardar como PDF"). */
export default async function PrintProposalPage(props: PageProps<"/imprimir/propuesta/[id]">) {
  await requireAdmin();
  const business = await getCurrentBusiness();
  if (!business) notFound();
  const { id } = await props.params;
  const p = await getProposal(business.id, id);
  if (!p) notFound();
  const t = TEXTS[(p.language as keyof typeof TEXTS) in TEXTS ? (p.language as keyof typeof TEXTS) : "es"];
  const names = new Map(business.services.map((s) => [s.id, s.name]));
  const money = (n: number) => `USD ${n.toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;
  const contact = [business.contact.email, business.contact.whatsapp, business.website].filter(Boolean).join(" · ");

  return (
    <main className="mx-auto max-w-3xl bg-white p-10 text-[15px] leading-relaxed text-slate-800 print:p-0">
      <div className="mb-6 flex justify-end print:hidden">
        <PrintButton />
      </div>
      <header className="mb-8 border-b-2 border-brand-600 pb-4">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand-600">{business.name}</p>
        <h1 className="mt-1 text-3xl font-bold">{p.title}</h1>
        {p.clientName && <p className="mt-1 text-slate-500">{t.for} {p.clientName}</p>}
      </header>
      <section className="mb-6 break-inside-avoid">
        <h2 className="mb-1 text-lg font-semibold">{t.problem}</h2>
        <p className="whitespace-pre-line">{p.problem}</p>
      </section>
      <section className="mb-6 break-inside-avoid">
        <h2 className="mb-1 text-lg font-semibold">{t.solution}</h2>
        <p className="whitespace-pre-line">{p.solution}</p>
      </section>
      <section className="mb-6 grid gap-6 sm:grid-cols-2 print:grid-cols-2">
        <div className="break-inside-avoid">
          <h2 className="mb-1 text-lg font-semibold">{t.scope}</h2>
          <ul className="list-disc pl-5">{p.scope.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
        {p.outOfScope.length > 0 && (
          <div className="break-inside-avoid">
            <h2 className="mb-1 text-lg font-semibold">{t.out}</h2>
            <ul className="list-disc pl-5 text-slate-600">{p.outOfScope.map((s) => <li key={s}>{s}</li>)}</ul>
          </div>
        )}
      </section>
      <section className="mb-6">
        <h2 className="mb-2 text-lg font-semibold">{t.phases}</h2>
        <ol className="space-y-3">
          {p.phases.map((ph, i) => (
            <li key={i} className="break-inside-avoid rounded-lg border border-slate-200 p-3">
              <p className="font-medium">{i + 1}. {ph.name} <span className="text-sm font-normal text-slate-500">· {ph.durationWeeks} {t.weeks}</span></p>
              {ph.description && <p className="text-sm">{ph.description}</p>}
              {ph.deliverables.length > 0 && <ul className="mt-1 list-disc pl-5 text-sm">{ph.deliverables.map((d) => <li key={d}>{d}</li>)}</ul>}
            </li>
          ))}
        </ol>
      </section>
      <section className="mb-6 break-inside-avoid">
        <h2 className="mb-2 text-lg font-semibold">{t.investment}</h2>
        <table className="w-full text-sm">
          <tbody>
            {p.items.map((item, i) => (
              <tr key={i} className="border-b border-slate-200">
                <td className="py-2 pr-2"><span className="font-medium">{names.get(item.serviceId) ?? item.serviceId}</span><br />{item.description}</td>
                <td className="py-2 text-right whitespace-nowrap">{money(item.priceUsd)}</td>
              </tr>
            ))}
            <tr><td className="py-2 font-semibold">{t.total}</td><td className="py-2 text-right font-semibold">{money(p.totalUsd)}</td></tr>
          </tbody>
        </table>
        <p className="mt-3 text-sm"><span className="font-medium">{t.payment}:</span> {p.paymentTerms}</p>
        <p className="text-sm"><span className="font-medium">{t.valid}:</span> {p.validUntil}</p>
      </section>
      <footer className="mt-10 border-t border-slate-200 pt-3 text-sm text-slate-500">
        {business.ownerName && <p>{business.ownerName} · {business.name}</p>}
        {contact && <p>{t.contact}: {contact}</p>}
      </footer>
    </main>
  );
}
