"use client";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="card mx-auto max-w-lg space-y-3 text-center">
      <h2 className="text-lg font-semibold">Algo salió mal</h2>
      <p className="text-sm text-slate-500">
        Revisá que <code>MONGODB_URI</code> esté bien configurada y que tu IP tenga acceso en MongoDB Atlas.
      </p>
      {error.digest && <p className="text-xs text-slate-400">Código: {error.digest}</p>}
      <button className="btn-primary" onClick={reset}>
        Reintentar
      </button>
    </div>
  );
}
