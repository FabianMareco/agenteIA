import { cookies } from "next/headers";
import { getAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import { randomToken, sign } from "@/lib/crypto";
import { socialConfig } from "@/lib/publish-service";
import { instagramAuthUrl } from "@/lib/social/instagram";
import { linkedinAuthUrl } from "@/lib/social/linkedin";
import { SOCIAL_NETWORKS, type SocialNetwork } from "@/lib/social/types";
import { appUrl } from "@/lib/email";

const OAUTH_COOKIE = "copiloto_oauth";

/** Inicia OAuth: guarda un "state" firmado en una cookie y redirige a la red. */
export async function GET(_request: Request, ctx: RouteContext<"/api/social/[network]/connect">) {
  if (!(await getAdmin())) return Response.redirect(appUrl("/login"));
  const { network } = await ctx.params;
  if (!SOCIAL_NETWORKS.includes(network as SocialNetwork)) return new Response("Red no soportada", { status: 404 });
  const business = await getCurrentBusiness();
  if (!business) return Response.redirect(appUrl("/conexiones?error=Elegí+un+negocio"));
  const config = socialConfig(network as SocialNetwork);
  if (!config) return Response.redirect(appUrl(`/conexiones?error=${encodeURIComponent(`Faltan las claves de la app de ${network} en las variables de entorno`)}`));
  if (!process.env.TOKEN_ENCRYPTION_KEY) return Response.redirect(appUrl("/conexiones?error=Falta+TOKEN_ENCRYPTION_KEY"));

  const payload = `${network}.${business.id}.${randomToken()}`;
  const state = `${payload}.${sign(payload)}`;
  (await cookies()).set(OAUTH_COOKIE, state, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600, path: "/" });
  const url =
    network === "instagram"
      ? instagramAuthUrl(config.clientId, config.redirectUri, state)
      : linkedinAuthUrl(config.clientId, config.redirectUri, state);
  return Response.redirect(url);
}
