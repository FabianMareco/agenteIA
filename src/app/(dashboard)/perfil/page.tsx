import { requireAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import { ProfileEditor } from "@/components/profile-editor";
import { EmptyBusiness } from "@/components/empty-business";

export default async function ProfilePage() {
  await requireAdmin();
  const business = await getCurrentBusiness();
  if (!business) return <EmptyBusiness />;
  const { id, ...profile } = business;
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Perfil del negocio</h1>
        <p className="text-sm text-slate-500">
          Todo lo que generan los agentes sale de acá. Si un dato no está cargado, los agentes no lo inventan.
        </p>
      </div>
      {/* key: al cambiar de negocio se reinicia el formulario */}
      <ProfileEditor key={id} businessId={id} initial={profile} />
    </div>
  );
}
