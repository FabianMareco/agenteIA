import { Schema, model, models, type Model } from "mongoose";

// Un documento por pedido al chat público. MongoDB los borra solos a la hora (índice TTL).
const rateLimitSchema = new Schema({
  key: { type: String, required: true, index: true },
  at: { type: Date, default: () => new Date(), expires: 3600 },
});

export const RateLimit: Model<{ key: string; at: Date }> =
  (models.RateLimit as Model<{ key: string; at: Date }>) ?? model("RateLimit", rateLimitSchema);
