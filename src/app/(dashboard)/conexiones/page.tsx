import { requireAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import { listConnections, socialConfig } from "@/lib/publish-service";
import { EmptyBusiness } from "@/components/empty-business";
import { SOCIAL_NETWORKS } from "@/lib/social/types";
import { DisconnectButton } from "./disconnect-button";

const LABELS = { instagram: "Instagram (cuenta profesional)", linkedin: "LinkedIn (perfil personal)" } as const;

export default async function ConnectionsPage(props: PageProps<"/conexiones">) {
  await requireAdmin();
  const business = await getCurrentBusiness();
  if (!business) return <EmptyBusiness />;
  const sp = await props.searchParams;
  const connections = await listConnections(business.id);
  const encryptionReady = Boolean(process.env.TOKEN_ENCRYPTION_KEY);

  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Redes conectadas</h1>
        <p className="text-sm text-slate-500">
          Para publicar solo lo aprobado y programado de {business.name}. TikTok se publica a mano (copiar texto o descargar guion).
        </p>
      </div>
      {typeof sp.ok === "string" && <p className="card border-green-300 bg-green-50 text-sm">¡{sp.ok === "instagram" ? "Instagram" : "LinkedIn"} conectado!</p>}
      {typeof sp.error === "string" && <p className="card border-red-300 bg-red-50 text-sm text-red-700">{sp.error}</p>}
      {!encryptionReady && (
        <p className="card border-amber-300 bg-amber-50 text-sm">
          Falta <code>TOKEN_ENCRYPTION_KEY</code> (generala con <code>openssl rand -base64 32</code>): sin ella no se guardan tokens.
        </p>
      )}
      {SOCIAL_NETWORKS.map((network) => {
        const connection = connections.find((c) => c.network === network);
        const configured = Boolean(socialConfig(network));
        const expires = connection?.expiresAt ? new Date(connection.expiresAt) : null;
        return (
          <section key={network} className="card flex flex-wrap items-center justify-between gap-3 text-sm">
            <div>
              <p className="font-semibold">{LABELS[network]}</p>
              {connection ? (
                <p className={connection.status === "active" ? "text-slate-600" : "text-red-600"}>
                  {connection.status === "active" ? "Conectado" : "Venció: reconectá"} como {connection.accountName || "cuenta"}
                  {expires && ` · vence el ${expires.toLocaleDateString("es-AR")}`}
                  {network === "instagram" && connection.status === "active" && " (se renueva solo)"}
                </p>
              ) : (
                <p className="text-slate-500">{configured ? "Sin conectar" : "Faltan las claves de la app en las variables de entorno (ver docs/publicacion.md)"}</p>
              )}
              {connection?.lastError && <p className="text-xs text-red-600">{connection.lastError}</p>}
            </div>
            <div className="flex gap-2">
              {configured && encryptionReady && (
                // Enlace normal (no <Link>): sale del sitio hacia la red.
                <a className="btn-primary" href={`/api/social/${network}/connect`}>
                  {connection ? "Reconectar" : "Conectar"}
                </a>
              )}
              {connection && <DisconnectButton network={network} />}
            </div>
          </section>
        );
      })}
    </div>
  );
}
