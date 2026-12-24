/*
 * Datos iniciales: los perfiles de partida y los negocios ficticios de la demo.
 * Los usan los scripts (npm run seed, npm run seed:demo) y el botón "Datos iniciales" del
 * dashboard. Ambas funciones esperan una conexión abierta a MongoDB y devuelven qué hicieron.
 */
import mongoose, { type Types } from "mongoose";
import { Business } from "@/lib/db/models/Business";
import { ContentPlan } from "@/lib/db/models/ContentPlan";
import { Post } from "@/lib/db/models/Post";
import { Lead } from "@/lib/db/models/Lead";
import { Conversation } from "@/lib/db/models/Conversation";
import { Diagnosis } from "@/lib/db/models/Diagnosis";
import { Proposal } from "@/lib/db/models/Proposal";
import { Project } from "@/lib/db/models/Project";
import { Task } from "@/lib/db/models/Task";
import { ActivityLog } from "@/lib/db/models/ActivityLog";
import { WeeklySummary } from "@/lib/db/models/WeeklySummary";
import { businessProfileSchema, type BusinessProfileInput } from "@/lib/schemas/business";
import { DEMO_BUSINESSES } from "@/lib/demo/data";
import { addDays, todayIso, zonedToDate } from "@/lib/dates";

/*
 * Perfiles de partida: Soluciones Digitales a Medida y Thalía.
 * Solo incluyen datos que figuran en el brief. Servicios con precio, casos reales, web y
 * contacto quedan vacíos a propósito: se completan en "Perfil del negocio".
 */
export const STARTER_PROFILES: BusinessProfileInput[] = [
  {
    name: "Soluciones Digitales a Medida",
    slug: "soluciones-digitales",
    industry: "Desarrollo web y soluciones digitales",
    description:
      "Desarrollo full stack freelance en Buenos Aires: sitios y aplicaciones web a medida para pequeños negocios.",
    audience: "Dueños de pequeños negocios y emprendedores que necesitan presencia digital o herramientas a medida.",
    tone: "Cercano, claro y profesional; explica lo técnico sin tecnicismos innecesarios.",
    ownerName: "Fabián",
    languages: ["es", "en", "pt"],
    channels: ["instagram", "tiktok", "linkedin"],
    services: [
      {
        id: "sitio-web",
        name: "Sitio web a medida",
        description: "Diseño y desarrollo de sitios web para negocios.",
      },
      {
        id: "aplicacion-web",
        name: "Aplicación web a medida",
        description: "Sistemas web hechos a medida: turnos, paneles, catálogos y gestión.",
      },
      {
        id: "agentes-ia",
        name: "Agentes de IA con aprobación humana",
        description: "Asistentes de IA para contenido, atención de consultas y propuestas, siempre con revisión del dueño.",
      },
    ],
    cases: [],
    rules: [
      "No mencionar clientes ni resultados que no estén en la lista de casos.",
      "No prometer plazos de entrega.",
    ],
  },
  {
    name: "Thalía",
    slug: "thalia",
    industry: "Estética y maquillaje",
    description: "Estética y maquillaje con reserva de turnos online con seña.",
    audience: "",
    tone: "Cálido y cercano.",
    ownerName: "Thalía",
    languages: ["es"],
    channels: ["instagram", "tiktok"],
    services: [
      { id: "tratamientos-faciales", name: "Tratamientos faciales", description: "" },
      { id: "maquillaje", name: "Maquillaje", description: "" },
    ],
    cases: [],
    rules: [
      "Las reservas se hacen en la sección /turnos del sitio, con seña.",
      "No hacer promesas sobre resultados de tratamientos.",
    ],
  },
];

/** Crea los perfiles de partida que falten. Nunca modifica un negocio que ya existe. */
export async function seedStarterProfiles(): Promise<string[]> {
  const lines: string[] = [];
  for (const raw of STARTER_PROFILES) {
    const profile = businessProfileSchema.parse(raw);
    if (await Business.exists({ slug: profile.slug })) {
      lines.push(`${profile.name} ya existe, no se modificó`);
    } else {
      await Business.create(profile);
      lines.push(`${profile.name} creado`);
    }
  }
  return lines;
}

const ago = (days: number) => new Date(Date.now() - days * 86_400_000);

async function wipe(businessId: Types.ObjectId) {
  const filter = { businessId };
  await Promise.all(
    [ContentPlan, Post, Lead, Conversation, Diagnosis, Proposal, Project, Task, ActivityLog, WeeklySummary].map((m) =>
      (m as unknown as mongoose.Model<unknown>).deleteMany(filter),
    ),
  );
}

/** Borra y vuelve a crear SOLO los negocios marcados como demo (isDemo: true). */
export async function seedDemoBusinesses(): Promise<string[]> {
  const lines: string[] = [];
  const today = todayIso();
  const day = (offset: number) => addDays(today, offset);
  for (const demo of DEMO_BUSINESSES) {
    const profile = businessProfileSchema.parse(demo.profile);
    const existing = await Business.findOne({ slug: profile.slug });
    if (existing && !existing.isDemo) {
      lines.push(`Salteado: ya existe un negocio real con el slug ${profile.slug}`);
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
    lines.push(`Demo lista: ${profile.name} (/demo/${profile.slug})`);
  }
  return lines;
}
