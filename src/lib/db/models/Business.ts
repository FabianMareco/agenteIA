import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { CHANNELS, CURRENCIES, LANGUAGES } from "@/lib/constants";

const serviceSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String, default: "" },
    priceFrom: { type: Number },
    currency: { type: String, enum: CURRENCIES, default: "USD" },
  },
  { _id: false },
);

const caseSchema = new Schema(
  {
    title: { type: String, required: true },
    summary: { type: String, default: "" },
    url: { type: String, default: "" },
  },
  { _id: false },
);

// Business es el "perfil del negocio": todo lo que hacen los agentes sale de acá.
// Es la única colección sin businessId porque su propio _id ES el businessId.
const businessSchema = new Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    industry: { type: String, default: "" },
    description: { type: String, default: "" },
    audience: { type: String, default: "" },
    tone: { type: String, default: "" },
    ownerName: { type: String, default: "" },
    languages: { type: [String], enum: LANGUAGES, default: ["es"] },
    channels: { type: [String], enum: CHANNELS, default: [] },
    services: { type: [serviceSchema], default: [] },
    cases: { type: [caseSchema], default: [] },
    website: { type: String, default: "" },
    contact: {
      email: { type: String, default: "" },
      whatsapp: { type: String, default: "" },
      instagram: { type: String, default: "" },
    },
    rules: { type: [String], default: [] },
    // Perfiles ficticios de la demo pública (Fase 5): solo lectura, sin publicar ni enviar nada.
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

export type BusinessDoc = InferSchemaType<typeof businessSchema>;

export const Business: Model<BusinessDoc> =
  (models.Business as Model<BusinessDoc>) ?? model("Business", businessSchema);
