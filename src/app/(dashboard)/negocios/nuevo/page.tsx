import { requireAdmin } from "@/lib/session";
import { ProfileForm } from "@/components/profile-form";
import { EMPTY_PROFILE } from "@/lib/schemas/business";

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
      <ProfileForm businessId={null} initial={EMPTY_PROFILE} />
    </div>
  );
}
