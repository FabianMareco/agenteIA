/*
 * Carga (o reinicia) los tres negocios de la demo pública con datos ficticios.
 * Uso: npm run seed:demo
 *
 * Borra y vuelve a crear SOLO los datos de negocios marcados como demo (isDemo: true).
 * Nunca toca negocios reales.
 */
import mongoose, { type Types } from "mongoose";
import { Business } from "../src/lib/db/models/Business";
import { ContentPlan } from "../src/lib/db/models/ContentPlan";
import { Post } from "../src/lib/db/models/Post";
import { Lead } from "../src/lib/db/models/Lead";
import { Conversation } from "../src/lib/db/models/Conversation";
import { Diagnosis } from "../src/lib/db/models/Diagnosis";
import { Proposal } from "../src/lib/db/models/Proposal";
import { Project } from "../src/lib/db/models/Project";
import { Task } from "../src/lib/db/models/Task";
import { ActivityLog } from "../src/lib/db/models/ActivityLog";
import { WeeklySummary } from "../src/lib/db/models/WeeklySummary";
import { businessProfileSchema } from "../src/lib/schemas/business";
import { DEMO_BUSINESSES } from "../src/lib/demo/data";
import { addDays, todayIso, zonedToDate } from "../src/lib/dates";

const today = todayIso();
const day = (offset: number) => addDays(today, offset);
const ago = (days: number) => new Date(Date.now() - days * 86_400_000);

async function wipe(businessId: Types.ObjectId) {
  const filter = { businessId };
  await Promise.all(
    [ContentPlan, Post, Lead, Conversation, Diagnosis, Proposal, Project, Task, ActivityLog, WeeklySummary].map((m) =>
      (m as unknown as mongoose.Model<unknown>).deleteMany(filter),
    ),
  );
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Falta MONGODB_URI");
  await mongoose.connect(uri);

  for (const demo of DEMO_BUSINESSES) {
    const profile = businessProfileSchema.parse(demo.profile);
    const existing = await Business.findOne({ slug: profile.slug });
    if (existing && !existing.isDemo) {
      console.warn(`Salteado: ya existe un negocio real con el slug ${profile.slug}`);
      continue;
    }
    const business = await Business.findOneAndUpdate({ slug: profile.slug }, { ...profile, isDemo: true }, { upsert: true, returnDocument: "after" });
    await wipe(business._id);
    const businessId = business._id;

    const plan = await ContentPlan.create({
      businessId,
      month: today.slice(0, 7),
      goals: ["Mostrar el producto en la demo"],
      channels: profile.channels,
      languages: [profile.languages[0]],
      strategySummary: "Plan de ejemplo de la demo.",
      pillars: Array.from(new Set(demo.posts.map((p) => p.pillar))),
      status: "approved",
    });
    await Post.insertMany(
      demo.posts.map((p) => ({
        businessId,
        planId: plan._id,
        date: day(p.day),
        channel: p.channel,
        format: p.format,
        language: profile.languages[0],
        pillar: p.pillar,
        hook: p.hook,
        caption: p.caption,
        script: p.script ?? "",
        slides: p.slides ?? [],
        hashtags: p.hashtags,
        cta: p.cta,
        visualBrief: p.visualBrief,
        status: p.status,
        scheduledAt: p.status === "scheduled" ? zonedToDate(`${day(p.day)}T10:00`) : undefined,
        publishedAt: p.status === "published" ? zonedToDate(`${day(p.day)}T10:00`) : undefined,
      })),
    );

    for (const l of demo.leads) {
      const conversation = await Conversation.create({
        businessId,
        messages: l.messages.map((m) => ({ ...m, at: ago(l.daysAgo) })),
        status: "open",
      });
      const lead = await Lead.create({
        businessId,
        name: l.name,
        contact: { email: l.email, whatsapp: "" },
        source: "demo_seed",
        businessType: l.businessType,
        language: profile.languages[0],
        consent: true,
        consentAt: ago(l.daysAgo),
        stage: l.stage === "diagnosed" && l.proposal?.status === "sent" ? "proposal" : l.stage,
        conversationId: conversation._id,
        lastContactAt: ago(l.daysAgo),
      });
      conversation.leadId = lead._id;
      if (l.diagnosis) {
        const diagnosis = await Diagnosis.create({ businessId, leadId: lead._id, conversationId: conversation._id, budgetRange: "", ...l.diagnosis });
        conversation.diagnosisId = diagnosis._id;
        if (l.proposal) {
          const total = l.proposal.items.reduce((acc, i) => acc + i.priceUsd, 0);
          await Proposal.create({
            businessId,
            leadId: lead._id,
            diagnosisId: diagnosis._id,
            language: profile.languages[0],
            clientName: l.name,
            totalUsd: total,
            validUntil: day(20),
            sentAt: l.proposal.status === "sent" ? ago(1) : undefined,
            ...l.proposal,
          });
        }
      }
      await conversation.save();
    }

    for (const p of demo.projects) {
      const project = await Project.create({
        businessId,
        title: p.title,
        idea: p.idea,
        goal: p.goal,
        firstDeliverable: p.firstDeliverable,
        status: p.status,
        hoursPerWeek: 4,
        milestones: p.milestones.map((m) => ({ name: m.name, goal: m.goal, startsAt: day(m.startDay), endsAt: day(m.endDay), deliverables: m.deliverables })),
        lastProgressAt: ago(p.daysWithoutProgress),
      });
      await Task.insertMany(
        p.tasks.map((t) => ({
          businessId,
          type: "project_step",
          relatedId: project._id,
          title: t.title,
          milestoneIndex: t.milestoneIndex,
          estimateHours: t.estimateHours,
          dueAt: day(t.dueDay),
          status: t.status,
          completedAt: t.status === "done" ? ago(p.daysWithoutProgress) : undefined,
        })),
      );
    }
    console.log(`Demo lista: ${profile.name} (/demo/${profile.slug})`);
  }
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
