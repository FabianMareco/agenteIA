import "server-only";
import { connectDb } from "@/lib/db/connect";
import { Business } from "@/lib/db/models/Business";
import { Post } from "@/lib/db/models/Post";
import { Lead } from "@/lib/db/models/Lead";
import { Conversation } from "@/lib/db/models/Conversation";
import { Diagnosis } from "@/lib/db/models/Diagnosis";
import { Proposal } from "@/lib/db/models/Proposal";
import { Project } from "@/lib/db/models/Project";
import { Task } from "@/lib/db/models/Task";
import { toProfile } from "@/lib/business";
import { toPostView } from "@/lib/posts";
import { toDiagnosisView } from "@/lib/leads";
import { toProposalView } from "@/lib/proposal-service";
import { toProjectView } from "@/lib/project-service";

/*
 * Lectura de la demo pública. Todas las consultas exigen isDemo: true, así que la demo nunca
 * puede mostrar un negocio real. De los contactos, solo se muestran los cargados por el seed
 * (source "demo_seed"): si alguien escribe de verdad en el chat de la demo, sus datos no se
 * muestran en público.
 */

export async function listDemoBusinesses() {
  await connectDb();
  const docs = await Business.find({ isDemo: true }).sort({ createdAt: 1 }).lean();
  return docs.map((d) => ({ slug: d.slug, name: d.name, industry: d.industry, description: d.description }));
}

export async function getDemo(slug: string) {
  if (!/^[a-z0-9-]{2,60}$/.test(slug)) return null;
  await connectDb();
  const doc = await Business.findOne({ slug, isDemo: true }).lean();
  if (!doc) return null;
  const businessId = doc._id;
  const [posts, leads, proposals, projects, tasks] = await Promise.all([
    Post.find({ businessId }).sort({ date: 1 }).lean(),
    Lead.find({ businessId, source: "demo_seed" }).sort({ lastContactAt: -1 }).lean(),
    Proposal.find({ businessId }).lean(),
    Project.find({ businessId }).lean(),
    Task.find({ businessId, type: "project_step" }).sort({ dueAt: 1 }).lean(),
  ]);
  const leadIds = leads.map((l) => l._id);
  const [conversations, diagnoses] = await Promise.all([
    Conversation.find({ businessId, leadId: { $in: leadIds } }).lean(),
    Diagnosis.find({ businessId, leadId: { $in: leadIds } }).lean(),
  ]);
  const seededLeadIds = new Set(leadIds.map(String));

  return {
    profile: toProfile(doc),
    posts: posts.map(toPostView),
    leads: leads.map((l) => ({
      id: String(l._id),
      name: l.name,
      businessType: l.businessType,
      stage: l.stage,
      messages: (conversations.find((c) => String(c.leadId) === String(l._id))?.messages ?? []).map((m) => ({ role: m.role, content: m.content })),
      diagnosis: (() => {
        const d = diagnoses.find((x) => String(x.leadId) === String(l._id));
        return d ? toDiagnosisView(d) : null;
      })(),
    })),
    proposals: proposals.filter((p) => seededLeadIds.has(String(p.leadId))).map(toProposalView),
    projects: projects.map((p) => ({
      ...toProjectView(p),
      tasks: tasks.filter((t) => String(t.relatedId) === String(p._id)).map((t) => ({ title: t.title, dueAt: t.dueAt, status: t.status })),
    })),
  };
}
