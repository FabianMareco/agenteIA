import type { BusinessProfile } from "@/lib/schemas/business";
import type { ProfileDraft } from "@/lib/agents/profile-import";

export const DRAFT_FIELDS = [
  ["name", "Nombre"],
  ["industry", "Rubro"],
  ["description", "Descripción"],
  ["audience", "Público"],
  ["tone", "Tono"],
  ["languages", "Idiomas"],
  ["channels", "Redes"],
  ["services", "Servicios"],
  ["cases", "Casos"],
  ["contact", "Contacto"],
] as const;
export type DraftField = (typeof DRAFT_FIELDS)[number][0];

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Aplica al perfil solo los campos elegidos del borrador. Las listas se suman, no se pisan. */
export function mergeDraft(profile: BusinessProfile, draft: ProfileDraft, fields: Set<DraftField>): BusinessProfile {
  const next = { ...profile, contact: { ...profile.contact } };
  for (const key of ["name", "industry", "description", "audience", "tone"] as const) {
    if (fields.has(key) && draft[key]) next[key] = draft[key];
  }
  if (fields.has("name") && draft.name && !profile.slug) next.slug = slugify(draft.name);
  if (fields.has("languages")) next.languages = Array.from(new Set([...profile.languages, ...draft.languages]));
  if (fields.has("channels")) next.channels = Array.from(new Set([...profile.channels, ...draft.channels]));
  if (fields.has("services")) {
    const ids = new Set(profile.services.map((s) => s.id));
    const added = draft.services
      .map((s) => ({ id: slugify(s.name) || "servicio", name: s.name, description: s.description, currency: "USD" as const }))
      .filter((s) => !ids.has(s.id) && (ids.add(s.id), true));
    next.services = [...profile.services, ...added];
  }
  if (fields.has("cases")) {
    const titles = new Set(profile.cases.map((c) => c.title.toLowerCase()));
    const added = draft.cases
      .filter((c) => !titles.has(c.title.toLowerCase()))
      .map((c) => ({ title: c.title, summary: c.summary, url: /^https?:\/\//.test(c.url) ? c.url : "" }));
    next.cases = [...profile.cases, ...added];
  }
  if (fields.has("contact")) {
    for (const key of ["email", "whatsapp", "instagram"] as const) {
      if (draft.contact[key]) next.contact[key] = draft.contact[key];
    }
  }
  return next;
}
