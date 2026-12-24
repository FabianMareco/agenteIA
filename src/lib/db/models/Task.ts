import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { TASK_STATUSES, TASK_TYPES } from "@/lib/constants";

// Tareas de todos los agentes: pasos de proyectos, seguimientos de contactos, revisiones.
const taskSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    type: { type: String, enum: TASK_TYPES, required: true },
    // Proyecto, contacto o post al que se refiere la tarea
    relatedId: { type: Schema.Types.ObjectId, index: true },
    title: { type: String, required: true },
    description: { type: String, default: "" },
    milestoneIndex: { type: Number },
    estimateHours: { type: Number },
    dueAt: { type: String, default: "" }, // YYYY-MM-DD
    // Borrador de mensaje para seguimientos (nunca se envía solo)
    draftMessage: { type: String, default: "" },
    status: { type: String, enum: TASK_STATUSES, default: "pending", index: true },
    feedback: { type: String, default: "" },
    completedAt: { type: Date },
  },
  { timestamps: true },
);

export type TaskDoc = InferSchemaType<typeof taskSchema>;

export const Task: Model<TaskDoc> = (models.Task as Model<TaskDoc>) ?? model("Task", taskSchema);
