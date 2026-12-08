import Link from "next/link";
import { listDemoBusinesses } from "@/lib/demo/service";

// Lee la base en cada visita (si no, Next la congelaría en el build).
export const dynamic = "force-dynamic";

export default async function DemoHome() {
  const businesses = await listDemoBusinesses();
  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h1 className="text-3xl font-bold">Un equipo de agentes que trabaja para tu negocio, con vos al mando</h1>
        <p className="max-w-3xl text-slate-600">
          Copiloto planifica el contenido de tus redes, atiende consultas en tu web, arma diagnósticos y propuestas,
          hace seguimiento y no deja que tus proyectos queden en ideas. Todo lo que genera espera tu aprobación.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Ver como…</h2>
        {businesses.length === 0 ? (
          <p className="card text-sm text-slate-500">La demo todavía no tiene datos. Corré <code>npm run seed:demo</code>.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {businesses.map((b) => (
              <Link key={b.slug} href={`/demo/${b.slug}`} className="card block hover:border-brand-500">
                <p className="text-xs font-semibold uppercase text-brand-600">{b.industry}</p>
                <p className="text-lg font-semibold">{b.name}</p>
                <p className="mt-1 text-sm text-slate-600">{b.description}</p>
                <p className="mt-3 text-sm text-brand-600">Entrar →</p>
              </Link>
            ))}
          </div>
        )}
      </section>
      <section className="grid gap-4 text-sm md:grid-cols-4">
        {[
          ["Contenido", "Plan mensual por red e idioma, con guiones y textos listos."],
          ["Recepcionista", "Chat en tu web que entiende el problema y arma un diagnóstico."],
          ["Propuestas", "Del diagnóstico a una propuesta en PDF, con seguimiento."],
          ["Proyectos", "Tus ideas pasan a un plan con hitos y próximos pasos."],
        ].map(([title, text]) => (
          <div key={title} className="card">
            <p className="font-semibold">{title}</p>
            <p className="text-slate-600">{text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
