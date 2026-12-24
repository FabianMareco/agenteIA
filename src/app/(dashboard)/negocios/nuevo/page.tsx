import { requireAdmin } from "@/lib/session";
import { ProfileForm } from "@/components/profile-form";
import { EMPTY_PROFILE } from "@/lib/schemas/business";
import { SeedButtons } from "./seed-buttons";

export default async function NewBusinessPage() {
  await requireAdmin();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Nuevo negocio</h1>
        <p className="text-sm text-slate-500">
          Cada negocio tiene su propio perfil, plan de contenido y bandeja. Así el mismo Copiloto sirve para cualquier proyecto.
        </p>
      </div>
      <section className="card space-y-2">
        <h2 className="font-semibold">Datos iniciales</h2>
        <p className="text-sm text-slate-500">
          Para una base recién creada: carga los perfiles de Soluciones Digitales y Thalía (si ya existen, no se tocan) y los
          negocios ficticios de la demo pública (/demo).
        </p>
        <SeedButtons />
      </section>
      <ProfileForm businessId={null} initial={EMPTY_PROFILE} />
    </div>
  );
}
