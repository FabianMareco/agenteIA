import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { PROPOSAL_STATUSES } from "@/lib/constants";

const phaseSchema = new Schema(
  { name: String, description: String, durationWeeks: Number, deliverables: [String] },
  { _id: false },
);
const itemSchema = new Schema({ serviceId: String, description: String, priceUsd: Number }, { _id: false });

// Propuesta formal para un contacto, generada desde un diagnóstico aprobado.
const proposalSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    leadId: { type: Schema.Types.ObjectId, ref: "Lead", required: true, index: true },
    diagnosisId: { type: Schema.Types.ObjectId, ref: "Diagnosis", required: true },
    language: { type: String, default: "es" },
    title: { type: String, required: true },
    clientName: { type: String, default: "" },
    problem: { type: String, default: "" },
    solution: { type: String, default: "" },
    scope: { type: [String], default: [] },
    outOfScope: { type: [String], default: [] },
    phases: { type: [phaseSchema], default: [] },
    items: { type: [itemSchema], default: [] },
    totalUsd: { type: Number, default: 0 },
    paymentTerms: { type: String, default: "" },
    validUntil: { type: String, default: "" }, // YYYY-MM-DD
    pricingNotes: { type: String, default: "" }, // solo para el dueño, no va en el PDF
    status: { type: String, enum: PROPOSAL_STATUSES, default: "pending", index: true },
    feedback: { type: String, default: "" },
    sentAt: { type: Date },
    closedAt: { type: Date },
  },
  { timestamps: true },
);

export type ProposalDoc = InferSchemaType<typeof proposalSchema>;

export const Proposal: Model<ProposalDoc> =
  (models.Proposal as Model<ProposalDoc>) ?? model("Proposal", proposalSchema);
