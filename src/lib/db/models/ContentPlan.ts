import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { CHANNELS, LANGUAGES, PLAN_STATUSES } from "@/lib/constants";

const contentPlanSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    // Mes del plan en formato YYYY-MM
    month: { type: String, required: true },
    goals: { type: [String], default: [] },
    channels: { type: [String], enum: CHANNELS, default: [] },
    languages: { type: [String], enum: LANGUAGES, default: [] },
    // Publicaciones por semana, por red (ej.: { instagram: 3, tiktok: 2 })
    frequency: { type: Map, of: Number, default: {} },
    strategySummary: { type: String, default: "" },
    pillars: { type: [String], default: [] },
    status: { type: String, enum: PLAN_STATUSES, default: "generating" },
    error: { type: String },
  },
  { timestamps: true },
);

export type ContentPlanDoc = InferSchemaType<typeof contentPlanSchema>;

export const ContentPlan: Model<ContentPlanDoc> =
  (models.ContentPlan as Model<ContentPlanDoc>) ?? model("ContentPlan", contentPlanSchema);
