/** Extrae de un HTML lo útil para armar un perfil: título, descripción, texto y enlaces de contacto. */

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decode(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, name: string) => ENTITIES[name.toLowerCase()] ?? m);
}

export interface PageSummary {
  url: string;
  title: string;
  description: string;
  text: string;
  contactLinks: string[];
}

export function htmlToSummary(url: string, html: string, maxChars = 12_000): PageSummary {
  const title = decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").trim();
  const description = decode(
    html.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i)?.[1] ??
      html.match(/<meta[^>]+property=["']og:description["'][^>]*content=["']([^"']*)["']/i)?.[1] ??
      "",
  ).trim();

  const contactLinks = Array.from(
    new Set(
      Array.from(html.matchAll(/href=["']([^"']+)["']/gi))
        .map((m) => decode(m[1]))
        .filter((href) => /^(mailto:|tel:)|wa\.me|whatsapp\.com|instagram\.com|linkedin\.com|tiktok\.com/i.test(href)),
    ),
  ).slice(0, 20);

  const text = decode(
    html
      .replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/section|\/tr)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim()
    .slice(0, maxChars);

  return { url, title, description, text, contactLinks };
}
