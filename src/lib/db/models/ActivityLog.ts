import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

// Registro de todo lo que pasa: acciones de agentes (con tokens usados) y decisiones del admin.
const activityLogSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    actor: { type: String, enum: ["agent", "admin"], required: true },
    // Nombre del agente (content, receptionist...) o "admin"
    actorName: { type: String, required: true },
    action: { type: String, required: true },
    targetId: { type: String },
    model: { type: String },
    tokensIn: { type: Number, default: 0 },
    tokensOut: { type: Number, default: 0 },
    details: { type: String },
    at: { type: Date, default: () => new Date(), index: true },
  },
  { timestamps: true },
);

export type ActivityLogDoc = InferSchemaType<typeof activityLogSchema>;

export const ActivityLog: Model<ActivityLogDoc> =
  (models.ActivityLog as Model<ActivityLogDoc>) ?? model("ActivityLog", activityLogSchema);
