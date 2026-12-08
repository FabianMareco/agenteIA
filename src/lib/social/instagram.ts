import {
  composeText,
  httpError,
  isVideoUrl,
  readJson,
  SocialApiError,
  type HttpFetch,
  type PublishablePost,
  type PublishResult,
  type TokenResult,
} from "./types";

/*
 * Instagram API con inicio de sesión de Instagram (cuenta profesional, sin página de Facebook).
 * Flujo de publicación: crear contenedor(es) → esperar que el video esté listo → media_publish.
 * Verificá versiones y endpoints en la documentación oficial antes de usarlo en producción:
 * la versión se cambia con META_GRAPH_VERSION sin tocar código.
 */

export const INSTAGRAM_SCOPES = ["instagram_business_basic", "instagram_business_content_publish"];
const GRAPH = "https://graph.instagram.com";
const version = () => process.env.META_GRAPH_VERSION || "v23.0";
const MAX_CAPTION = 2200;

export function instagramAuthUrl(clientId: string, redirectUri: string, state: string): string {
  const url = new URL("https://www.instagram.com/oauth/authorize");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", INSTAGRAM_SCOPES.join(","));
  url.searchParams.set("state", state);
  return url.toString();
}

export async function instagramExchangeCode(
  code: string,
  config: { clientId: string; clientSecret: string; redirectUri: string },
  fetchFn: HttpFetch = fetch,
): Promise<TokenResult> {
  // 1. Código → token corto
  const shortRes = await fetchFn("https://api.instagram.com/oauth/access_token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      grant_type: "authorization_code",
      redirect_uri: config.redirectUri,
      code,
    }),
  });
  const short = await readJson(shortRes);
  if (!shortRes.ok) throw httpError("Instagram", shortRes.status, short);
  // 2. Token corto → token largo (60 días)
  const longUrl = new URL(`${GRAPH}/access_token`);
  longUrl.searchParams.set("grant_type", "ig_exchange_token");
  longUrl.searchParams.set("client_secret", config.clientSecret);
  longUrl.searchParams.set("access_token", String(short.access_token));
  const longRes = await fetchFn(longUrl.toString());
  const long = await readJson(longRes);
  if (!longRes.ok) throw httpError("Instagram", longRes.status, long);
  const accessToken = String(long.access_token);
  // 3. Datos de la cuenta
  const meRes = await fetchFn(`${GRAPH}/${version()}/me?fields=user_id,username&access_token=${encodeURIComponent(accessToken)}`);
  const me = await readJson(meRes);
  if (!meRes.ok) throw httpError("Instagram", meRes.status, me);
  return {
    accessToken,
    expiresAt: typeof long.expires_in === "number" ? new Date(Date.now() + long.expires_in * 1000) : null,
    accountId: String(me.user_id ?? short.user_id),
    accountName: String(me.username ?? ""),
    scopes: INSTAGRAM_SCOPES,
  };
}

/** Renueva el token largo (se puede desde que tiene 24 h y antes de que venza). */
export async function instagramRefresh(accessToken: string, fetchFn: HttpFetch = fetch) {
  const url = new URL(`${GRAPH}/refresh_access_token`);
  url.searchParams.set("grant_type", "ig_refresh_token");
  url.searchParams.set("access_token", accessToken);
  const res = await fetchFn(url.toString());
  const body = await readJson(res);
  if (!res.ok) throw httpError("Instagram", res.status, body);
  return {
    accessToken: String(body.access_token),
    expiresAt: typeof body.expires_in === "number" ? new Date(Date.now() + body.expires_in * 1000) : null,
  };
}

async function post(fetchFn: HttpFetch, path: string, token: string, params: Record<string, string>) {
  const res = await fetchFn(`${GRAPH}/${version()}/${path}`, {
    method: "POST",
    body: new URLSearchParams({ ...params, access_token: token }),
  });
  const body = await readJson(res);
  if (!res.ok) throw httpError("Instagram", res.status, body);
  return body;
}

async function waitUntilReady(
  fetchFn: HttpFetch,
  containerId: string,
  token: string,
  sleep: (ms: number) => Promise<void>,
  attempts = 20,
) {
  for (let i = 0; i < attempts; i++) {
    const res = await fetchFn(`${GRAPH}/${version()}/${containerId}?fields=status_code&access_token=${encodeURIComponent(token)}`);
    const body = await readJson(res);
    if (!res.ok) throw httpError("Instagram", res.status, body);
    if (body.status_code === "FINISHED") return;
    if (body.status_code === "ERROR" || body.status_code === "EXPIRED") {
      throw new SocialApiError(`Instagram no pudo procesar el archivo (${String(body.status_code)})`, false);
    }
    await sleep(5_000);
  }
  throw new SocialApiError("Instagram tardó demasiado en procesar el video", true);
}

export interface InstagramPublishOptions {
  fetchFn?: HttpFetch;
  sleep?: (ms: number) => Promise<void>;
}

export async function instagramPublish(
  account: { accountId: string; accessToken: string },
  postData: PublishablePost,
  options: InstagramPublishOptions = {},
): Promise<PublishResult> {
  const fetchFn = options.fetchFn ?? fetch;
  const sleep = options.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const { accountId, accessToken: token } = account;
  const media = postData.mediaUrls;
  if (media.length === 0) {
    throw new SocialApiError("Instagram necesita al menos una imagen o video con URL pública. Cargala en el post.", false);
  }
  const caption = composeText(postData, MAX_CAPTION);
  let containerId: string;

  if (media.length > 1) {
    const children: string[] = [];
    for (const url of media.slice(0, 10)) {
      const params: Record<string, string> = isVideoUrl(url)
        ? { media_type: "VIDEO", video_url: url, is_carousel_item: "true" }
        : { image_url: url, is_carousel_item: "true" };
      const child = await post(fetchFn, `${accountId}/media`, token, params);
      if (isVideoUrl(url)) await waitUntilReady(fetchFn, String(child.id), token, sleep);
      children.push(String(child.id));
    }
    const carousel = await post(fetchFn, `${accountId}/media`, token, {
      media_type: "CAROUSEL",
      children: children.join(","),
      caption,
    });
    containerId = String(carousel.id);
  } else if (isVideoUrl(media[0])) {
    const reel = await post(fetchFn, `${accountId}/media`, token, { media_type: "REELS", video_url: media[0], caption });
    containerId = String(reel.id);
  } else {
    const image = await post(fetchFn, `${accountId}/media`, token, { image_url: media[0], caption });
    containerId = String(image.id);
  }

  await waitUntilReady(fetchFn, containerId, token, sleep);
  const published = await post(fetchFn, `${accountId}/media_publish`, token, { creation_id: containerId });
  const mediaId = String(published.id);

  let permalink = "";
  try {
    const res = await fetchFn(`${GRAPH}/${version()}/${mediaId}?fields=permalink&access_token=${encodeURIComponent(token)}`);
    permalink = String((await readJson(res)).permalink ?? "");
  } catch {
    // El enlace es un extra: si falla, el post igual quedó publicado.
  }
  return { externalId: mediaId, externalUrl: permalink };
}
