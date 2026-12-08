import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { getCurrentBusiness, listBusinesses } from "@/lib/business";
import { BusinessSelector } from "@/components/business-selector";
import { NavLink } from "@/components/nav-link";
import { logoutAction } from "./actions";

const NAV = [
  { href: "/bandeja", label: "Bandeja" },
  { href: "/calendario", label: "Calendario" },
  { href: "/plan/nuevo", label: "Generar plan" },
  { href: "/proyectos", label: "Proyectos" },
  { href: "/contactos", label: "Contactos" },
  { href: "/perfil", label: "Perfil del negocio" },
  { href: "/actividad", label: "Actividad y costos" },
];

// Pantallas de fases siguientes: visibles para saber hacia dónde va el producto.
const UPCOMING = [
  { label: "Propuestas", phase: "Fase 3" },
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const [businesses, current] = await Promise.all([listBusinesses(), getCurrentBusiness()]);

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-56 shrink-0 border-r border-slate-200 bg-white p-4 md:block">
        <Link href="/bandeja" className="mb-6 block text-xl font-bold text-brand-600">
          Copiloto
        </Link>
        <nav className="space-y-1">
          {NAV.map((item) => (
            <NavLink key={item.href} href={item.href}>
              {item.label}
            </NavLink>
          ))}
          {UPCOMING.map((item) => (
            <span key={item.label} className="block px-3 py-2 text-sm text-slate-400">
              {item.label} <span className="text-xs">({item.phase})</span>
            </span>
          ))}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-3">
          <div className="flex items-center gap-4">
            <BusinessSelector businesses={businesses} currentId={current?.id ?? null} />
            <Link href="/negocios/nuevo" className="text-sm text-brand-600 hover:underline">
              + Nuevo negocio
            </Link>
          </div>
          <div className="flex items-center gap-3 text-sm text-slate-500">
            <span>{admin.email}</span>
            <form action={logoutAction}>
              <button className="btn" type="submit">
                Salir
              </button>
            </form>
          </div>
        </header>
        <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 md:hidden">
          {NAV.map((item) => (
            <NavLink key={item.href} href={item.href}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
