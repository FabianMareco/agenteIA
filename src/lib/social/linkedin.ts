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
 * LinkedIn: publicar en el perfil personal con el producto "Share on LinkedIn" (w_member_social)
 * y "Sign In with LinkedIn using OpenID Connect" (openid, profile) para saber el id de la persona.
 * Los tokens duran ~60 días y, salvo apps aprobadas como partner, no hay refresh token: hay que
 * reconectar. La versión de la API se cambia con LINKEDIN_API_VERSION (formato YYYYMM).
 */

export const LINKEDIN_SCOPES = ["openid", "profile", "w_member_social"];
const apiVersion = () => process.env.LINKEDIN_API_VERSION || "202510";
const MAX_COMMENTARY = 3000;

export function linkedinAuthUrl(clientId: string, redirectUri: string, state: string): string {
  const url = new URL("https://www.linkedin.com/oauth/v2/authorization");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("scope", LINKEDIN_SCOPES.join(" "));
  return url.toString();
}

export async function linkedinExchangeCode(
  code: string,
  config: { clientId: string; clientSecret: string; redirectUri: string },
  fetchFn: HttpFetch = fetch,
): Promise<TokenResult> {
  const res = await fetchFn("https://www.linkedin.com/oauth/v2/accessToken", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: config.redirectUri,
      client_id: config.clientId,
      client_secret: config.clientSecret,
    }),
  });
  const token = await readJson(res);
  if (!res.ok) throw httpError("LinkedIn", res.status, token);
  const accessToken = String(token.access_token);
  const meRes = await fetchFn("https://api.linkedin.com/v2/userinfo", { headers: { Authorization: `Bearer ${accessToken}` } });
  const me = await readJson(meRes);
  if (!meRes.ok) throw httpError("LinkedIn", meRes.status, me);
  return {
    accessToken,
    expiresAt: typeof token.expires_in === "number" ? new Date(Date.now() + token.expires_in * 1000) : null,
    accountId: String(me.sub),
    accountName: String(me.name ?? ""),
    scopes: String(token.scope ?? LINKEDIN_SCOPES.join(" ")).split(/[ ,]+/),
  };
}

function headers(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    "LinkedIn-Version": apiVersion(),
    "X-Restli-Protocol-Version": "2.0.0",
    "Content-Type": "application/json",
  };
}

/** Sube una imagen: la pide a LinkedIn (initializeUpload), la descarga y la sube. */
async function uploadImage(
  fetchFn: HttpFetch,
  token: string,
  author: string,
  imageUrl: string,
  download: (url: string) => Promise<{ body: Uint8Array; contentType: string }>,
): Promise<string> {
  const init = await fetchFn("https://api.linkedin.com/rest/images?action=initializeUpload", {
    method: "POST",
    headers: headers(token),
    body: JSON.stringify({ initializeUploadRequest: { owner: author } }),
  });
  const initBody = await readJson(init);
  if (!init.ok) throw httpError("LinkedIn", init.status, initBody);
  const value = initBody.value as { uploadUrl: string; image: string };
  const file = await download(imageUrl);
  const put = await fetchFn(value.uploadUrl, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": file.contentType },
    body: file.body as BodyInit,
  });
  if (!put.ok) throw httpError("LinkedIn", put.status, await readJson(put));
  return value.image;
}

export interface LinkedinPublishOptions {
  fetchFn?: HttpFetch;
  download?: (url: string) => Promise<{ body: Uint8Array; contentType: string }>;
}

export async function linkedinPublish(
  account: { accountId: string; accessToken: string },
  postData: PublishablePost,
  options: LinkedinPublishOptions = {},
): Promise<PublishResult> {
  const fetchFn = options.fetchFn ?? fetch;
  const author = `urn:li:person:${account.accountId}`;
  const body: Record<string, unknown> = {
    author,
    commentary: escapeLittleText(composeText(postData, MAX_COMMENTARY)),
    visibility: "PUBLIC",
    distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] },
    lifecycleState: "PUBLISHED",
    isReshareDisabledByAuthor: false,
  };
  const image = postData.mediaUrls.find((u) => !isVideoUrl(u));
  if (image) {
    if (!options.download) throw new SocialApiError("No hay forma de descargar la imagen", false);
    const imageUrn = await uploadImage(fetchFn, account.accessToken, author, image, options.download);
    body.content = { media: { id: imageUrn } };
  }
  const res = await fetchFn("https://api.linkedin.com/rest/posts", {
    method: "POST",
    headers: headers(account.accessToken),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw httpError("LinkedIn", res.status, await readJson(res));
  const id = res.headers.get("x-restli-id") ?? "";
  return { externalId: id, externalUrl: id ? `https://www.linkedin.com/feed/update/${id}/` : "" };
}

/**
 * El campo commentary usa el formato "little text" de LinkedIn: algunos caracteres
 * reservados se escapan con barra para que no se pierda el texto.
 */
export function escapeLittleText(text: string): string {
  return text.replace(/[\\|{}@[\]()<>*_~]/g, (c) => `\\${c}`);
}
