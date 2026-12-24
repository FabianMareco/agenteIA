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

export const PROJECT_STATUSES = ["idea", "planning", "pending", "active", "paused", "done", "archived"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  idea: "Idea",
  planning: "Generando plan",
  pending: "Plan pendiente",
  active: "Activo",
  paused: "Pausado",
  done: "Terminado",
  archived: "Archivado",
};

export const TASK_TYPES = ["follow_up", "publish", "review", "project_step"] as const;
export type TaskType = (typeof TASK_TYPES)[number];

// pending = propuesta de un agente, todavía sin aprobar.
export const TASK_STATUSES = ["pending", "todo", "doing", "done", "skipped", "rejected"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  pending: "Propuesta",
  todo: "Por hacer",
  doing: "En curso",
  done: "Hecha",
  skipped: "Salteada",
  rejected: "Rechazada",
};

/** Días sin avances para considerar un proyecto "frenado". */
export const STALLED_DAYS = 14;

// pending: borrador del agente sin revisar · approved: lista para enviar · sent: enviada al cliente
export const PROPOSAL_STATUSES = ["pending", "approved", "sent", "won", "lost", "rejected"] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];
export const PROPOSAL_STATUS_LABELS: Record<ProposalStatus, string> = {
  pending: "Borrador",
  approved: "Lista para enviar",
  sent: "Enviada",
  won: "Ganada",
  lost: "Perdida",
  rejected: "Descartada",
};

/** Días sin respuesta a una propuesta enviada para proponer un seguimiento. */
export const FOLLOW_UP_DAYS = 7;
