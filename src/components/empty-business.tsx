import Link from "next/link";

export function EmptyBusiness() {
  return (
    <div className="card mx-auto max-w-lg text-center">
      <h2 className="text-lg font-semibold">Todavía no hay negocios</h2>
      <p className="mt-2 text-sm text-slate-500">
        Creá el primer perfil o cargá los de ejemplo con <code>npm run seed</code>.
      </p>
      <Link href="/negocios/nuevo" className="btn-primary mt-4">
        Crear negocio
      </Link>
    </div>
  );
}
