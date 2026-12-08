import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const diagnosisSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    leadId: { type: Schema.Types.ObjectId, ref: "Lead", required: true, index: true },
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation" },
    summary: { type: String, required: true },
    painPoints: { type: [String], default: [] },
    currentTools: { type: [String], default: [] },
    digitalMaturity: { type: Number, min: 1, max: 5 },
    recommendedServices: {
      type: [new Schema({ serviceId: String, reason: String }, { _id: false })],
      default: [],
    },
    openQuestions: { type: [String], default: [] },
    urgency: { type: String, enum: ["low", "medium", "high"], default: "medium" },
    budgetRange: { type: String, default: "" },
    // Borrador de propuesta para que el dueño revise (no se envía al cliente).
    proposalDraft: { type: String, default: "" },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },
    feedback: { type: String, default: "" },
  },
  { timestamps: true },
);

export type DiagnosisDoc = InferSchemaType<typeof diagnosisSchema>;

export const Diagnosis: Model<DiagnosisDoc> =
  (models.Diagnosis as Model<DiagnosisDoc>) ?? model("Diagnosis", diagnosisSchema);
