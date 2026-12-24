import type { BusinessProfile } from "@/lib/schemas/business";
import type { PlanDraft, PostDraft } from "@/lib/agents/content";

// Perfil ficticio para tests: no son datos reales de ningún negocio.
export const testBusiness: BusinessProfile = {
  name: "Estudio Ejemplo",
  slug: "estudio-ejemplo",
  industry: "Estética",
  description: "Centro de estética de prueba",
  audience: "Personas de 25 a 45 años",
  tone: "Cálido y claro",
  ownerName: "Ana",
  languages: ["es"],
  channels: ["instagram", "tiktok"],
  services: [
    { id: "limpieza-facial", name: "Limpieza facial", description: "", currency: "ARS" },
  ],
  cases: [],
  website: "",
  contact: { email: "", whatsapp: "", instagram: "" },
  rules: ["No hablar de tratamientos médicos"],
};

export function makePost(overrides: Partial<PostDraft> = {}): PostDraft {
  return {
    date: "2027-01-05",
    channel: "instagram",
    format: "carousel",
    language: "es",
    pillar: "Cuidado facial",
    hook: "3 errores al limpiar tu piel",
    caption: "Texto del post",
    script: "",
    slides: ["Lámina 1", "Lámina 2"],
    hashtags: ["#skincare"],
    cta: "Reservá tu turno",
    visualBrief: "Foto de producto con luz natural",
    ...overrides,
  };
}

/** Plan válido para enero 2027 con 1 post semanal en Instagram y TikTok. */
export function makeValidPlan(): PlanDraft {
  const days = ["03", "10", "17", "24"];
  return {
    strategySummary: "Educar sobre cuidado de la piel",
    pillars: ["Cuidado facial"],
    posts: [
      ...days.map((d) => makePost({ date: `2027-01-${d}` })),
      ...days.map((d) =>
        makePost({ date: `2027-01-${d}`, channel: "tiktok", format: "video", script: "Guion", slides: [] }),
      ),
    ],
  };
}
