import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const messageSchema = new Schema(
  {
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true },
    at: { type: Date, default: () => new Date() },
  },
  { _id: false },
);

const conversationSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    channel: { type: String, enum: ["web", "whatsapp", "instagram"], default: "web" },
    messages: { type: [messageSchema], default: [] },
    leadId: { type: Schema.Types.ObjectId, ref: "Lead" },
    diagnosisId: { type: Schema.Types.ObjectId, ref: "Diagnosis" },
    status: { type: String, enum: ["open", "closed", "handoff"], default: "open", index: true },
    handoffReason: { type: String, default: "" },
    // Hash de la IP (nunca la IP en claro): sirve para limitar el uso.
    ipHash: { type: String, default: "" },
    // Avisos de intentos de sacar al asistente de sus reglas (precios, plazos...).
    guardFlags: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export type ConversationDoc = InferSchemaType<typeof conversationSchema>;

export const Conversation: Model<ConversationDoc> =
  (models.Conversation as Model<ConversationDoc>) ?? model("Conversation", conversationSchema);
