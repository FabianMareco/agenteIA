export type SocialNetwork = "instagram" | "linkedin";
export const SOCIAL_NETWORKS: SocialNetwork[] = ["instagram", "linkedin"];

export type HttpFetch = (input: string, init?: RequestInit) => Promise<Response>;

/** Lo mínimo de un post para publicarlo. */
export interface PublishablePost {
  channel: string;
  format: string;
  caption: string;
  hashtags: string[];
  cta: string;
  mediaUrls: string[];
}

export interface PublishResult {
  externalId: string;
  externalUrl: string;
}

export interface TokenResult {
  accessToken: string;
  expiresAt: Date | null;
  accountId: string;
  accountName: string;
  scopes: string[];
}

/** Error de la API de una red. `retryable` dice si vale la pena reintentar más tarde. */
export class SocialApiError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
    readonly authExpired = false,
  ) {
    super(message);
  }
}

/** Texto final: caption + llamada a la acción + hashtags (sin repetir los que ya están). */
export function composeText(post: PublishablePost, maxLength: number): string {
  const tags = post.hashtags
    .map((t) => (t.startsWith("#") ? t : `#${t}`))
    .filter((t) => !post.caption.toLowerCase().includes(t.toLowerCase()));
  const parts = [post.caption.trim()];
  if (post.cta && !post.caption.includes(post.cta)) parts.push(post.cta.trim());
  if (tags.length) parts.push(tags.join(" "));
  const text = parts.filter(Boolean).join("\n\n");
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

export const isVideoUrl = (url: string) => /\.(mp4|mov|m4v)(\?|$)/i.test(url);

export async function readJson(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** Clasifica un error HTTP: 429 y 5xx se reintentan; 401 pide reconectar. */
export function httpError(network: string, status: number, body: Record<string, unknown>): SocialApiError {
  const err = body.error as { message?: string } | string | undefined;
  const message = typeof err === "string" ? err : err?.message ?? (body.message as string | undefined) ?? `HTTP ${status}`;
  return new SocialApiError(`${network}: ${message}`, status === 429 || status >= 500, status === 401);
}
