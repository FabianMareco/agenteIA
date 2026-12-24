import "server-only";
import { connectDb } from "@/lib/db/connect";
import { Business } from "@/lib/db/models/Business";
import { Post } from "@/lib/db/models/Post";
import { Lead } from "@/lib/db/models/Lead";
import { Diagnosis } from "@/lib/db/models/Diagnosis";
import { Proposal } from "@/lib/db/models/Proposal";
import { Task } from "@/lib/db/models/Task";
import { WeeklySummary } from "@/lib/db/models/WeeklySummary";
import { listProjectViews } from "@/lib/project-service";
import { logActivity } from "@/lib/activity";
import { addDays, diffDays, todayIso, weekStart } from "@/lib/dates";
import { sendAdminEmail, appUrl } from "@/lib/email";
import { basicSummary, generateWeeklySummary, hasActivity, type WeeklySnapshot, type WeeklySummaryDraft } from "@/lib/agents/weekly-summary";
import type { LlmClient } from "@/lib/llm";
import { hasLlmKey } from "@/lib/llm";

/** Junta los datos de la semana anterior y lo que viene. Solo datos reales de la base. */
export async function buildSnapshot(businessId: string, businessName: string, today = todayIso()): Promise<WeeklySnapshot> {
  await connectDb();
  const monday = weekStart(today);
  const lastMonday = addDays(monday, -7);
  const since = new Date(`${lastMonday}T00:00:00-03:00`);

  const [published, approved, pending, nextPosts, newLeads, pendingDiagnoses, openProposals, closed, projects, openTasks, pendingTasks] =
    await Promise.all([
      Post.countDocuments({ businessId, status: "published", date: { $gte: lastMonday, $lt: monday } }),
      Post.countDocuments({ businessId, status: { $in: ["approved", "scheduled"] }, date: { $gte: today } }),
      Post.countDocuments({ businessId, status: "pending" }),
      Post.find({ businessId, status: { $in: ["approved", "scheduled"] }, date: { $gte: today } }).sort({ date: 1 }).limit(5).lean(),
      Lead.find({ businessId, createdAt: { $gte: since } }).limit(20).lean(),
      Diagnosis.countDocuments({ businessId, status: "pending" }),
      Proposal.find({ businessId, status: { $in: ["pending", "approved", "sent"] } }).limit(20).lean(),
      Proposal.find({ businessId, status: { $in: ["won", "lost"] }, closedAt: { $gte: since } }).lean(),
      listProjectViews(businessId),
      Task.find({ businessId, status: { $in: ["todo", "doing"] } }).sort({ dueAt: 1 }).lean(),
      Task.countDocuments({ businessId, status: "pending" }),
    ]);

  const active = projects.filter((p) => p.status === "active");
  return {
    businessName,
    weekStart: monday,
    posts: {
      published,
      approved,
      pending,
      nextScheduled: nextPosts.map((p) => ({ date: p.date, channel: p.channel, hook: p.hook })),
    },
    leads: {
      new: newLeads.map((l) => ({ name: l.name, businessType: l.businessType, stage: l.stage })),
      pendingDiagnoses,
    },
    proposals: {
      open: openProposals.map((p) => ({
        title: p.title,
        status: p.status,
        totalUsd: p.totalUsd,
        daysSinceSent: p.sentAt ? diffDays(todayIso(undefined, p.sentAt), today) : null,
      })),
      wonThisWeek: closed.filter((p) => p.status === "won").length,
      lostThisWeek: closed.filter((p) => p.status === "lost").length,
    },
    projects: {
      active: active.map((p) => ({
        title: p.title,
        daysWithoutProgress: p.daysWithoutProgress,
        stalled: p.stalled,
        nextTask: openTasks.find((t) => t.type === "project_step" && String(t.relatedId) === p.id)?.title ?? "",
      })),
      ideas: projects.filter((p) => p.status === "idea").length,
    },
    tasks: {
      overdue: openTasks.filter((t) => t.dueAt && t.dueAt < today).slice(0, 10).map((t) => ({ title: t.title, dueAt: t.dueAt })),
      pendingApproval: pendingTasks,
    },
  };
}

const QUIET_WEEK: WeeklySummaryDraft = {
  headline: "Semana sin movimiento registrado",
  highlights: [],
  priorities: [{ title: "Cargar o retomar algo", why: "No hubo posts, contactos, propuestas ni proyectos activos." }],
  risks: [],
};

export function summaryToText(summary: WeeklySummaryDraft, businessName: string, weekStartDate: string): string {
  return [
    `${businessName} · semana del ${weekStartDate}`,
    "",
    summary.headline,
    "",
    summary.highlights.length ? `Lo que pasó:\n${summary.highlights.map((h) => `- ${h}`).join("\n")}` : "",
    `Prioridades:\n${summary.priorities.map((p, i) => `${i + 1}. ${p.title}: ${p.why}`).join("\n")}`,
    summary.risks.length ? `Ojo con:\n${summary.risks.map((r) => `- ${r}`).join("\n")}` : "",
    "",
    `Ver en el dashboard: ${appUrl("/resumen")}`,
  ]
    .filter((line, i, all) => line !== "" || all[i - 1] !== "")
    .join("\n");
}

/** Genera (o regenera) el resumen de la semana de un negocio y lo manda por email al dueño. */
export async function runWeeklySummary(businessId: string, options: { today?: string; client?: LlmClient; email?: boolean } = {}) {
  await connectDb();
  const business = await Business.findById(businessId).lean();
  if (!business) throw new Error("Negocio no encontrado");
  const snapshot = await buildSnapshot(businessId, business.name, options.today);
  let summary: WeeklySummaryDraft = QUIET_WEEK;
  if (hasActivity(snapshot)) {
    summary = basicSummary(snapshot);
    if (options.client || hasLlmKey()) {
      try {
        summary = (await generateWeeklySummary(businessId, snapshot, { client: options.client })).result;
      } catch (error) {
        // Si el modelo falla, el lunes igual llega un resumen con los números.
        console.error("Resumen semanal sin IA:", error);
      }
    }
  }

  const doc = await WeeklySummary.findOneAndUpdate(
    { businessId, weekStart: snapshot.weekStart },
    { ...summary, stats: snapshot },
    { upsert: true, returnDocument: "after" },
  );
  if (options.email !== false) {
    const sent = await sendAdminEmail(
      `Resumen semanal · ${business.name}`,
      summaryToText(summary, business.name, snapshot.weekStart),
    );
    if (sent) await WeeklySummary.updateOne({ _id: doc._id }, { emailed: true });
  }
  await logActivity({ businessId, actor: "agent", actorName: "weekly_summary", action: "weekly_summary_created", targetId: String(doc._id) });
  return String(doc._id);
}

/** Recorre todos los negocios (los errores de uno no frenan a los demás). */
export async function forEachBusiness(fn: (businessId: string) => Promise<unknown>) {
  await connectDb();
  // Los negocios de la demo no generan seguimientos ni resúmenes (no gastan IA ni mandan emails).
  const businesses = await Business.find({ isDemo: { $ne: true } }, { _id: 1 }).lean();
  const results: { businessId: string; ok: boolean; value?: unknown; error?: string }[] = [];
  for (const b of businesses) {
    const businessId = String(b._id);
    try {
      results.push({ businessId, ok: true, value: await fn(businessId) });
    } catch (error) {
      console.error(error);
      results.push({ businessId, ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  }
  return results;
}
