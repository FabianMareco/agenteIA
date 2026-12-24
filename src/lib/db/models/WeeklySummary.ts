import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

// Resumen semanal para el dueño (no se envía a clientes).
const weeklySummarySchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    weekStart: { type: String, required: true }, // lunes, YYYY-MM-DD
    headline: { type: String, default: "" },
    highlights: { type: [String], default: [] },
    priorities: { type: [new Schema({ title: String, why: String }, { _id: false })], default: [] },
    risks: { type: [String], default: [] },
    stats: { type: Schema.Types.Mixed, default: {} },
    emailed: { type: Boolean, default: false },
  },
  { timestamps: true },
);
weeklySummarySchema.index({ businessId: 1, weekStart: 1 }, { unique: true });

export type WeeklySummaryDoc = InferSchemaType<typeof weeklySummarySchema>;

export const WeeklySummary: Model<WeeklySummaryDoc> =
  (models.WeeklySummary as Model<WeeklySummaryDoc>) ?? model("WeeklySummary", weeklySummarySchema);
