import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { decrypt, encrypt, sign, verifySignature } from "@/lib/crypto";
import { composeText, SocialApiError, type HttpFetch, type PublishablePost } from "@/lib/social/types";
import { instagramPublish } from "@/lib/social/instagram";
import { escapeLittleText, linkedinPublish } from "@/lib/social/linkedin";
import { nextStepAfterError, retryDelayMinutes } from "@/lib/social/retry";
import { dateToZoned, zonedToDate } from "@/lib/dates";

beforeEach(() => {
  vi.stubEnv("TOKEN_ENCRYPTION_KEY", Buffer.alloc(32, 7).toString("base64"));
  vi.stubEnv("AUTH_SECRET", "secreto-de-prueba");
});
afterEach(() => vi.unstubAllEnvs());

const basePost: PublishablePost = {
  channel: "instagram",
  format: "carousel",
  caption: "3 errores al limpiar tu piel",
  hashtags: ["skincare", "#belleza"],
  cta: "Reservá tu turno",
  mediaUrls: ["https://cdn.example.com/1.jpg"],
};

/** fetch simulado: responde en orden y guarda cada pedido. */
function mockFetch(responses: { status?: number; body?: unknown; headers?: Record<string, string> }[]) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fn: HttpFetch = async (url, init) => {
    calls.push({ url, init });
    const r = responses[calls.length - 1];
    if (!r) throw new Error(`Sin respuesta para ${url}`);
    return new Response(JSON.stringify(r.body ?? {}), { status: r.status ?? 200, headers: r.headers });
  };
  return { fn, calls };
}
const form = (init?: RequestInit) => Object.fromEntries(new URLSearchParams(String(init?.body)));

describe("cifrado de tokens", () => {
  it("cifra y descifra, y cada cifrado es distinto", () => {
    const a = encrypt("token-secreto");
    expect(a).not.toContain("token-secreto");
    expect(a).not.toBe(encrypt("token-secreto"));
    expect(decrypt(a)).toBe("token-secreto");
  });
  it("detecta un token alterado", () => {
    const [v, iv, tag] = encrypt("abc").split(".");
    expect(() => decrypt([v, iv, tag, Buffer.from("xyz").toString("base64")].join("."))).toThrow();
  });
  it("firma el state de OAuth", () => {
    expect(verifySignature("instagram.b1.n", sign("instagram.b1.n"))).toBe(true);
    expect(verifySignature("instagram.b2.n", sign("instagram.b1.n"))).toBe(false);
  });
});

describe("composeText", () => {
  it("suma CTA y hashtags sin duplicar y respeta el largo", () => {
    expect(composeText(basePost, 2200)).toBe("3 errores al limpiar tu piel\n\nReservá tu turno\n\n#skincare #belleza");
    expect(composeText({ ...basePost, caption: "Hola #skincare" }, 2200)).not.toContain("#skincare #belleza");
    expect(composeText(basePost, 10)).toHaveLength(10);
  });
  it("escapa caracteres reservados de LinkedIn", () => {
    expect(escapeLittleText("Hola (mundo) @ana")).toBe("Hola \\(mundo\\) \\@ana");
  });
});

describe("instagramPublish", () => {
  const account = { accountId: "17841", accessToken: "tok" };
  const sleep = async () => {};

  it("publica una imagen: contenedor → estado → media_publish → enlace", async () => {
    const { fn, calls } = mockFetch([
      { body: { id: "c1" } },
      { body: { status_code: "FINISHED" } },
      { body: { id: "m1" } },
      { body: { permalink: "https://instagram.com/p/x" } },
    ]);
    const r = await instagramPublish(account, basePost, { fetchFn: fn, sleep });
    expect(r).toEqual({ externalId: "m1", externalUrl: "https://instagram.com/p/x" });
    expect(calls[0].url).toMatch(/graph\.instagram\.com\/v[\d.]+\/17841\/media$/);
    expect(form(calls[0].init)).toMatchObject({ image_url: basePost.mediaUrls[0], access_token: "tok" });
    expect(form(calls[2].init)).toMatchObject({ creation_id: "c1" });
  });

  it("arma un carrusel con hijos y espera el procesamiento", async () => {
    const { fn, calls } = mockFetch([
      { body: { id: "k1" } },
      { body: { id: "k2" } },
      { body: { id: "car" } },
      { body: { status_code: "IN_PROGRESS" } },
      { body: { status_code: "FINISHED" } },
      { body: { id: "m2" } },
      { body: {} },
    ]);
    await instagramPublish(account, { ...basePost, mediaUrls: ["https://a/1.jpg", "https://a/2.png"] }, { fetchFn: fn, sleep });
    expect(form(calls[0].init)).toMatchObject({ is_carousel_item: "true" });
    expect(form(calls[2].init)).toMatchObject({ media_type: "CAROUSEL", children: "k1,k2" });
  });

  it("publica un video como reel", async () => {
    const { fn, calls } = mockFetch([{ body: { id: "r1" } }, { body: { status_code: "FINISHED" } }, { body: { id: "m3" } }, { body: {} }]);
    await instagramPublish(account, { ...basePost, mediaUrls: ["https://a/v.mp4"] }, { fetchFn: fn, sleep });
    expect(form(calls[0].init)).toMatchObject({ media_type: "REELS", video_url: "https://a/v.mp4" });
  });

  it("sin imagen no llama a la API; 429 se puede reintentar y 400 no", async () => {
    const { fn, calls } = mockFetch([]);
    await expect(instagramPublish(account, { ...basePost, mediaUrls: [] }, { fetchFn: fn, sleep })).rejects.toMatchObject({ retryable: false });
    expect(calls).toHaveLength(0);
    const limited = mockFetch([{ status: 429, body: { error: { message: "Too many" } } }]);
    await expect(instagramPublish(account, basePost, { fetchFn: limited.fn, sleep })).rejects.toMatchObject({ retryable: true });
    const bad = mockFetch([{ status: 400, body: { error: { message: "Invalid image" } } }]);
    await expect(instagramPublish(account, basePost, { fetchFn: bad.fn, sleep })).rejects.toMatchObject({ retryable: false });
  });
});

describe("linkedinPublish", () => {
  const account = { accountId: "abc123", accessToken: "tok" };
  it("publica texto en el perfil con la versión de la API", async () => {
    const { fn, calls } = mockFetch([{ status: 201, headers: { "x-restli-id": "urn:li:share:1" } }]);
    const r = await linkedinPublish(account, { ...basePost, channel: "linkedin", mediaUrls: [] }, { fetchFn: fn });
    expect(r.externalUrl).toBe("https://www.linkedin.com/feed/update/urn:li:share:1/");
    const headers = calls[0].init?.headers as Record<string, string>;
    expect(headers["LinkedIn-Version"]).toMatch(/^\d{6}$/);
    const body = JSON.parse(String(calls[0].init?.body));
    expect(body).toMatchObject({ author: "urn:li:person:abc123", visibility: "PUBLIC", lifecycleState: "PUBLISHED" });
    expect(body.content).toBeUndefined();
  });
  it("sube la imagen y la adjunta", async () => {
    const { fn, calls } = mockFetch([
      { body: { value: { uploadUrl: "https://upload.linkedin/x", image: "urn:li:image:9" } } },
      { status: 201 },
      { status: 201, headers: { "x-restli-id": "urn:li:share:2" } },
    ]);
    const download = vi.fn(async () => ({ body: new Uint8Array([1, 2]), contentType: "image/png" }));
    await linkedinPublish(account, { ...basePost, channel: "linkedin" }, { fetchFn: fn, download });
    expect(download).toHaveBeenCalledWith(basePost.mediaUrls[0]);
    expect(calls[1].init?.method).toBe("PUT");
    expect(JSON.parse(String(calls[2].init?.body)).content).toEqual({ media: { id: "urn:li:image:9" } });
  });
  it("401 pide reconectar", async () => {
    const { fn } = mockFetch([{ status: 401, body: { message: "Expired token" } }]);
    const err = await linkedinPublish(account, { ...basePost, mediaUrls: [] }, { fetchFn: fn }).catch((e) => e);
    expect(err).toBeInstanceOf(SocialApiError);
    expect(err.authExpired).toBe(true);
  });
});

describe("reintentos", () => {
  const now = new Date("2027-01-05T13:00:00Z");
  it("espera 15 y 30 minutos y se rinde al tercer intento", () => {
    expect(retryDelayMinutes(1)).toBe(15);
    expect(retryDelayMinutes(2)).toBe(30);
    expect(nextStepAfterError(1, true, now).nextAttemptAt?.toISOString()).toBe("2027-01-05T13:15:00.000Z");
    expect(nextStepAfterError(3, true, now).giveUp).toBe(true);
    expect(nextStepAfterError(1, false, now).giveUp).toBe(true);
  });
});

describe("zonas horarias", () => {
  it("convierte hora de Buenos Aires a UTC y vuelve", () => {
    const d = zonedToDate("2027-01-05T10:30");
    expect(d.toISOString()).toBe("2027-01-05T13:30:00.000Z");
    expect(dateToZoned(d)).toBe("2027-01-05T10:30");
    expect(zonedToDate("2027-07-01T09:00", "Europe/Madrid").toISOString()).toBe("2027-07-01T07:00:00.000Z");
  });
});
