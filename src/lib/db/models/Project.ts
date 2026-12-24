import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { PROJECT_STATUSES } from "@/lib/constants";

const milestoneSchema = new Schema(
  {
    name: { type: String, required: true },
    goal: { type: String, default: "" },
    startsAt: { type: String, required: true }, // YYYY-MM-DD
    endsAt: { type: String, required: true },
    deliverables: { type: [String], default: [] },
  },
  { _id: false },
);

const assumptionSchema = new Schema(
  {
    text: { type: String, required: true },
    validated: { type: Boolean, default: false },
  },
  { _id: false },
);

// Un proyecto nace como "idea" (una línea) y el agente de proyectos lo convierte en plan.
const projectSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    title: { type: String, required: true },
    idea: { type: String, required: true },
    problem: { type: String, default: "" },
    audience: { type: String, default: "" },
    goal: { type: String, default: "" },
    successCriteria: { type: [String], default: [] },
    firstDeliverable: { type: String, default: "" },
    assumptions: { type: [assumptionSchema], default: [] },
    risks: { type: [String], default: [] },
    hoursPerWeek: { type: Number, default: 5 },
    targetDate: { type: String, default: "" },
    milestones: { type: [milestoneSchema], default: [] },
    status: { type: String, enum: PROJECT_STATUSES, default: "idea", index: true },
    feedback: { type: String, default: "" },
    error: { type: String, default: "" },
    lastProgressAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true },
);

export type ProjectDoc = InferSchemaType<typeof projectSchema>;

export const Project: Model<ProjectDoc> =
  (models.Project as Model<ProjectDoc>) ?? model("Project", projectSchema);
