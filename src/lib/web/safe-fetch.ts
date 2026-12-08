import "server-only";
import http from "node:http";
import https from "node:https";
import dns from "node:dns";
import net from "node:net";

/*
 * Descarga de páginas públicas con protección SSRF:
 *  - solo http/https, puertos 80/443;
 *  - la IP se valida en el momento de conectar (lookup propio), así un DNS que cambia
 *    entre la validación y la conexión no puede apuntar a la red interna;
 *  - redirecciones seguidas a mano (máximo 3), validando cada destino;
 *  - límite de tamaño, de tiempo y de tipo de contenido.
 */

const MAX_BYTES = 1_000_000;
const TEXT_TYPES = /text\/html|text\/plain|application\/xhtml/;
const TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 3;

export class FetchBlockedError extends Error {}

function ipv4ToInt(ip: string): number {
  return ip.split(".").reduce((acc, part) => (acc << 8) + Number(part), 0) >>> 0;
}

const BLOCKED_V4: [string, number][] = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

/** true si la IP es privada, local, reservada o de metadatos de la nube. */
export function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const value = ipv4ToInt(ip);
    return BLOCKED_V4.some(([base, bits]) => {
      const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
      return (value & mask) === (ipv4ToInt(base) & mask);
    });
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateIp(mapped[1]);
    if (lower === "::" || lower === "::1") return true;
    return /^(fc|fd|fe[89ab]|ff)/.test(lower) || lower.startsWith("64:ff9b:") || lower.startsWith("2001:db8");
  }
  return true;
}

/** Valida la URL antes de pedirla. */
export function checkUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new FetchBlockedError("URL inválida");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new FetchBlockedError("Solo se permiten URLs http o https");
  if (url.username || url.password) throw new FetchBlockedError("La URL no puede tener usuario ni contraseña");
  if (url.port && url.port !== "80" && url.port !== "443") throw new FetchBlockedError("Puerto no permitido");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host) && isPrivateIp(host)) throw new FetchBlockedError("Dirección no permitida");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) {
    throw new FetchBlockedError("Dirección no permitida");
  }
  return url;
}

const safeLookup: net.LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 4);
    const list = addresses as dns.LookupAddress[];
    const bad = list.find((a) => isPrivateIp(a.address));
    if (bad || list.length === 0) {
      return callback(new FetchBlockedError("El dominio apunta a una dirección no permitida"), "", 4);
    }
    if ((options as dns.LookupOptions).all) return callback(null, list as never, 4);
    callback(null, list[0].address, list[0].family);
  });
};

interface RawResponse {
  status: number;
  location?: string;
  contentType: string;
  body: Buffer;
}

function requestOnce(url: URL, allowed: RegExp, maxBytes: number, truncate: boolean): Promise<RawResponse> {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === "https:" ? https : http;
    const req = lib.request(
      url,
      {
        method: "GET",
        lookup: safeLookup,
        timeout: TIMEOUT_MS,
        headers: { "user-agent": "CopilotoBot/1.0 (+lectura de perfil)", accept: "text/html,text/plain" },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const contentType = String(res.headers["content-type"] ?? "");
        if (status >= 300 && status < 400) {
          res.resume();
          return resolve({ status, location: res.headers.location, contentType, body: Buffer.alloc(0) });
        }
        if (!allowed.test(contentType)) {
          res.destroy();
          return reject(new FetchBlockedError(`Tipo de contenido no soportado: ${contentType || "desconocido"}`));
        }
        let size = 0;
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > maxBytes) {
            res.destroy();
            if (truncate) resolve({ status, contentType, body: Buffer.concat(chunks) });
            else reject(new FetchBlockedError("El archivo es demasiado grande"));
            return;
          }
          chunks.push(chunk);
        });
        res.on("end", () => resolve({ status, contentType, body: Buffer.concat(chunks) }));
        res.on("error", reject);
      },
    );
    req.on("timeout", () => req.destroy(new Error("Tiempo de espera agotado")));
    req.on("error", reject);
    req.end();
  });
}

async function safeRequest(raw: string, allowed: RegExp, maxBytes: number, truncate: boolean) {
  let url = checkUrl(raw);
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const res = await requestOnce(url, allowed, maxBytes, truncate);
    if (res.status >= 300 && res.status < 400) {
      if (!res.location) throw new Error("Redirección sin destino");
      url = checkUrl(new URL(res.location, url).toString());
      continue;
    }
    if (res.status >= 400) throw new Error(`La dirección respondió ${res.status}`);
    return { url: url.toString(), res };
  }
  throw new FetchBlockedError("Demasiadas redirecciones");
}

export async function safeFetchText(raw: string): Promise<{ url: string; html: string }> {
  const { url, res } = await safeRequest(raw, TEXT_TYPES, MAX_BYTES, true);
  return { url, html: res.body.toString("utf8") };
}

/** Descarga una imagen pública (para subirla a LinkedIn). Máximo 8 MB. */
export async function safeFetchImage(raw: string): Promise<{ body: Uint8Array; contentType: string }> {
  const { res } = await safeRequest(raw, /^image\/(jpeg|png|gif|webp)/, 8_000_000, false);
  return { body: new Uint8Array(res.body), contentType: res.contentType.split(";")[0] };
}
