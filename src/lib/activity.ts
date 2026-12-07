import { connectDb } from "@/lib/db/connect";
import { ActivityLog } from "@/lib/db/models/ActivityLog";

export interface ActivityEntry {
  businessId: string;
  actor: "agent" | "admin";
  actorName: string;
  action: string;
  targetId?: string;
  model?: string;
  tokensIn?: number;
  tokensOut?: number;
  details?: string;
}

export type LogActivity = (entry: ActivityEntry) => Promise<void>;

/** Guarda una entrada en ActivityLog. Un error al registrar nunca rompe la acción principal. */
export const logActivity: LogActivity = async (entry) => {
  try {
    await connectDb();
    await ActivityLog.create(entry);
  } catch (error) {
    console.error("No se pudo registrar la actividad", error);
  }
};
