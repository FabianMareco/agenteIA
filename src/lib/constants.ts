// Valores compartidos entre modelos, esquemas Zod e interfaz.
// Nada de esto es específico de un rubro: los datos del negocio viven en el perfil.

export const LANGUAGES = ["es", "en", "pt"] as const;
export type Language = (typeof LANGUAGES)[number];

export const CHANNELS = ["instagram", "tiktok", "linkedin"] as const;
export type Channel = (typeof CHANNELS)[number];

export const POST_FORMATS = ["post", "carousel", "reel", "video", "text"] as const;
export type PostFormat = (typeof POST_FORMATS)[number];

export const POST_STATUSES = ["pending", "approved", "rejected", "scheduled", "published"] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

export const PLAN_STATUSES = ["generating", "pending", "approved", "rejected", "failed"] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];

export const CURRENCIES = ["USD", "ARS", "EUR", "BRL"] as const;

export const LANGUAGE_LABELS: Record<Language, string> = {
  es: "Español",
  en: "Inglés",
  pt: "Portugués",
};

export const CHANNEL_LABELS: Record<Channel, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
};

export const FORMAT_LABELS: Record<PostFormat, string> = {
  post: "Post",
  carousel: "Carrusel",
  reel: "Reel",
  video: "Video",
  text: "Texto",
};

export const STATUS_LABELS: Record<PostStatus, string> = {
  pending: "Pendiente",
  approved: "Aprobado",
  rejected: "Rechazado",
  scheduled: "Programado",
  published: "Publicado",
};
