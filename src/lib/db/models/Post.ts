import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { CHANNELS, LANGUAGES, POST_FORMATS, POST_STATUSES } from "@/lib/constants";

const postSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    planId: { type: Schema.Types.ObjectId, ref: "ContentPlan", required: true, index: true },
    // Fecha de publicación sugerida (YYYY-MM-DD)
    date: { type: String, required: true },
    channel: { type: String, enum: CHANNELS, required: true },
    format: { type: String, enum: POST_FORMATS, required: true },
    language: { type: String, enum: LANGUAGES, required: true },
    pillar: { type: String, default: "" },
    hook: { type: String, default: "" },
    caption: { type: String, default: "" },
    script: { type: String, default: "" },
    slides: { type: [String], default: [] },
    hashtags: { type: [String], default: [] },
    cta: { type: String, default: "" },
    visualBrief: { type: String, default: "" },
    // Human in the loop: todo post nace "pending" y solo un humano lo aprueba.
    status: { type: String, enum: POST_STATUSES, default: "pending", index: true },
    feedback: { type: String, default: "" },
    editedByAdmin: { type: Boolean, default: false },
    // Publicación (Fase 4). Las imágenes/videos tienen que estar en una URL pública.
    mediaUrls: { type: [String], default: [] },
    scheduledAt: { type: Date, index: true },
    publishedAt: { type: Date },
    externalId: { type: String, default: "" },
    externalUrl: { type: String, default: "" },
    publishAttempts: { type: Number, default: 0 },
    nextAttemptAt: { type: Date },
    publishError: { type: String, default: "" },
    // Evita que dos ejecuciones del cron publiquen el mismo post.
    publishLockedAt: { type: Date },
  },
  { timestamps: true },
);

postSchema.index({ businessId: 1, date: 1 });

export type PostDoc = InferSchemaType<typeof postSchema>;

export const Post: Model<PostDoc> = (models.Post as Model<PostDoc>) ?? model("Post", postSchema);
