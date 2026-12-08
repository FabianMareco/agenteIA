import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

// Contador por día (por ejemplo, mensajes de la demo). Se borra solo a los 2 días.
const dailyCounterSchema = new Schema({
  key: { type: String, required: true },
  day: { type: String, required: true }, // YYYY-MM-DD
  count: { type: Number, default: 0 },
  createdAt: { type: Date, default: () => new Date(), expires: 2 * 24 * 3600 },
});
dailyCounterSchema.index({ key: 1, day: 1 }, { unique: true });

export type DailyCounterDoc = InferSchemaType<typeof dailyCounterSchema>;

export const DailyCounter: Model<DailyCounterDoc> =
  (models.DailyCounter as Model<DailyCounterDoc>) ?? model("DailyCounter", dailyCounterSchema);
