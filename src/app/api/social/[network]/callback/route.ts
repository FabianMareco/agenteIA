import { cookies } from "next/headers";
import { getAdmin } from "@/lib/session";
import { verifySignature } from "@/lib/crypto";
import { saveConnection, socialConfig } from "@/lib/publish-service";
import { instagramExchangeCode } from "@/lib/social/instagram";
import { linkedinExchangeCode } from "@/lib/social/linkedin";
import { type SocialNetwork } from "@/lib/social/types";
import { appUrl } from "@/lib/email";

const OAUTH_COOKIE = "copiloto_oauth";
const back = (query: string) => Response.redirect(appUrl(`/conexiones?${query}`));

/** Vuelta de OAuth: verifica el state, cambia el código por un token y lo guarda cifrado. */
export async function GET(request: Request, ctx: RouteContext<"/api/social/[network]/callback">) {
  if (!(await getAdmin())) return Response.redirect(appUrl("/login"));
  const { network } = await ctx.params;
  const params = new URL(request.url).searchParams;
  const jar = await cookies();
  const saved = jar.get(OAUTH_COOKIE)?.value;
  jar.delete(OAUTH_COOKIE);

  if (params.get("error")) return back(`error=${encodeURIComponent(params.get("error_description") ?? params.get("error") ?? "Cancelado")}`);
  const state = params.get("state") ?? "";
  const code = params.get("code") ?? "";
  const [stateNetwork, businessId, nonce, signature] = state.split(".");
  if (
    !saved ||
    saved !== state ||
    stateNetwork !== network ||
    !signature ||
    !verifySignature(`${stateNetwork}.${businessId}.${nonce}`, signature) ||
    !code
  ) {
    return back("error=La+conexión+no+es+válida.+Probá+de+nuevo.");
  }
  const config = socialConfig(network as SocialNetwork);
  if (!config) return back("error=Faltan+las+claves+de+la+app");

  try {
    const token =
      network === "instagram" ? await instagramExchangeCode(code, config) : await linkedinExchangeCode(code, config);
    await saveConnection(businessId, network as SocialNetwork, token);
    return back(`ok=${network}`);
  } catch (error) {
    console.error(error);
    return back(`error=${encodeURIComponent(error instanceof Error ? error.message : "No se pudo conectar")}`);
  }
}
