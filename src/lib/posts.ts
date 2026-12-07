import "server-only";
import type { Channel, Language, PostFormat, PostStatus } from "@/lib/constants";

/** Post listo para mandar a un componente cliente (sin ObjectId ni Date). */
export interface PostView {
  id: string;
  planId: string;
  date: string;
  channel: Channel;
  format: PostFormat;
  language: Language;
  pillar: string;
  hook: string;
  caption: string;
  script: string;
  slides: string[];
  hashtags: string[];
  cta: string;
  visualBrief: string;
  status: PostStatus;
  feedback: string;
  editedByAdmin: boolean;
  /** Cambia en cada guardado: sirve como key para refrescar componentes. */
  version: string;
}

export function toPostView(doc: Record<string, unknown> & { _id: unknown; planId: unknown }): PostView {
  const d = doc as unknown as Omit<PostView, "id" | "planId">;
  return {
    id: String(doc._id),
    planId: String(doc.planId),
    date: d.date,
    channel: d.channel,
    format: d.format,
    language: d.language,
    pillar: d.pillar ?? "",
    hook: d.hook ?? "",
    caption: d.caption ?? "",
    script: d.script ?? "",
    slides: [...(d.slides ?? [])],
    hashtags: [...(d.hashtags ?? [])],
    cta: d.cta ?? "",
    visualBrief: d.visualBrief ?? "",
    status: d.status,
    feedback: d.feedback ?? "",
    editedByAdmin: Boolean(d.editedByAdmin),
    version: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : String(doc.updatedAt ?? ""),
  };
}
