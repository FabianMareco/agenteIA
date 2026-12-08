import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

export const LEAD_STAGES = ["new", "diagnosed", "proposal", "won", "lost"] as const;

// Contacto que llegó por el chat (u otro canal). Solo se guarda con consentimiento.
const leadSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    name: { type: String, required: true },
    contact: {
      email: { type: String, default: "" },
      whatsapp: { type: String, default: "" },
    },
    businessType: { type: String, default: "" },
    source: { type: String, default: "web_chat" },
    language: { type: String, default: "es" },
    consent: { type: Boolean, required: true },
    consentAt: { type: Date },
    stage: { type: String, enum: LEAD_STAGES, default: "new", index: true },
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation" },
    lastContactAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true },
);

export type LeadDoc = InferSchemaType<typeof leadSchema>;

export const Lead: Model<LeadDoc> = (models.Lead as Model<LeadDoc>) ?? model("Lead", leadSchema);
