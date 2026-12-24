import "server-only";
import { isValidObjectId } from "mongoose";
import { connectDb } from "@/lib/db/connect";
import { Business } from "@/lib/db/models/Business";
import { Conversation } from "@/lib/db/models/Conversation";
import { Lead } from "@/lib/db/models/Lead";
import { Diagnosis } from "@/lib/db/models/Diagnosis";
import { toProfile } from "@/lib/business";
import { logActivity } from "@/lib/activity";
import { appUrl, sendAdminEmail } from "@/lib/email";
import { LANGUAGES, type Language } from "@/lib/constants";
import {
  AGENT_NAME,
  MAX_USER_MESSAGES,
  runReceptionistTurn,
  type DiagnosisInput,
  type LeadInput,
} from "@/lib/agents/receptionist";
import type { BusinessProfile } from "@/lib/schemas/business";

/*
 * Conecta al recepcionista con MongoDB y el email. El chat es público: acá solo se usa el
 * slug del negocio, y cada conversación queda atada a ese negocio.
 */

export interface PublicBusiness {
  id: string;
  name: string;
  slug: string;
  ownerName: string;
  languages: Language[];
  /** Negocio ficticio de la demo: no manda emails y tiene límites más estrictos. */
  isDemo: boolean;
  profile: BusinessProfile;
}

export async function getPublicBusiness(slug: string): Promise<PublicBusiness | null> {
  if (!/^[a-z0-9-]{2,60}$/.test(slug)) return null;
  await connectDb();
  const doc = await Business.findOne({ slug }).lean();
  if (!doc) return null;
  const profile = toProfile(doc);
  return {
    id: String(doc._id),
    name: profile.name,
    slug: profile.slug,
    ownerName: profile.ownerName,
    languages: profile.languages,
    isDemo: Boolean(doc.isDemo),
    profile,
  };
}

export function greeting(business: PublicBusiness, language: Language): string {
  const owner = business.ownerName || `el equipo de ${business.name}`;
  if (language === "en") {
    return `Hi! I'm the AI assistant of ${business.name}. I'll ask you a few questions to understand what you need, and ${owner} will review everything personally. What does your business do?`;
  }
  if (language === "pt") {
    return `Olá! Sou o assistente com IA de ${business.name}. Vou fazer algumas perguntas para entender o que você precisa, e ${owner} vai revisar tudo pessoalmente. Qual é o seu negócio?`;
  }
  return `¡Hola! Soy el asistente con IA de ${business.name}. Te voy a hacer algunas preguntas para entender qué necesitás, y ${owner} va a revisar todo personalmente. ¿A qué se dedica tu negocio?`;
}

export type ChatStreamEvent =
  | { type: "conversation"; id: string }
  | { type: "text"; delta: string }
  | { type: "replace"; text: string }
  | { type: "done"; limitReached: boolean }
  | { type: "error"; message: string };

export class ChatError extends Error {}

/** Procesa un mensaje del chat público y transmite la respuesta. */
export async function handleChatMessage(options: {
  business: PublicBusiness;
  conversationId: string | null;
  message: string;
  language: Language;
  ipHash: string;
  send: (event: ChatStreamEvent) => void;
}) {
  const { business, message, send } = options;
  const language = LANGUAGES.includes(options.language) ? options.language : "es";
  await connectDb();

  let conversation =
    options.conversationId && isValidObjectId(options.conversationId)
      ? await Conversation.findOne({ _id: options.conversationId, businessId: business.id })
      : null;
  if (!conversation) {
    conversation = await Conversation.create({
      businessId: business.id,
      channel: "web",
      ipHash: options.ipHash,
      // El saludo inicial forma parte del historial: el modelo sabe que ya se presentó.
      messages: [{ role: "assistant", content: greeting(business, language) }],
    });
    await logActivity({ businessId: business.id, actor: "agent", actorName: AGENT_NAME, action: "conversation_started", targetId: String(conversation._id) });
  }
  send({ type: "conversation", id: String(conversation._id) });

  const userMessages = conversation.messages.filter((m) => m.role === "user").length;
  if (userMessages >= MAX_USER_MESSAGES || conversation.status === "closed") {
    throw new ChatError("Esta conversación llegó al límite de mensajes. ¡Gracias! Pronto te vamos a contactar.");
  }

  conversation.messages.push({ role: "user", content: message, at: new Date() });
  await conversation.save();

  const conversationId = String(conversation._id);
  const lead = conversation.leadId ? await Lead.findById(conversation.leadId).lean() : null;

  const result = await runReceptionistTurn(
    business.id,
    conversation.messages.map((m) => ({ role: m.role, content: m.content })),
    {
      leadSaved: Boolean(lead),
      leadName: lead?.name,
      diagnosisSaved: Boolean(conversation.diagnosisId),
      userMessages: userMessages + 1,
    },
    language,
    {
      getBusinessProfile: async () => business.profile,
      upsertLead: (input) => upsertLeadForConversation(business.id, conversationId, input, language),
      saveDiagnosis: (input) => saveDiagnosisForConversation(business, conversationId, input),
      requestHandoff: (reason) => requestHandoff(business, conversationId, reason),
      onText: (delta) => send({ type: "text", delta }),
    },
  );

  if (result.replaced) {
    send({ type: "replace", text: result.reply });
    await Conversation.updateOne({ _id: conversationId }, { $inc: { guardFlags: 1 } });
    await logActivity({
      businessId: business.id,
      actor: "agent",
      actorName: AGENT_NAME,
      action: "reply_blocked",
      targetId: conversationId,
      details: `motivo: ${result.guardReason}`,
    });
  }

  await Conversation.updateOne(
    { _id: conversationId },
    { $push: { messages: { role: "assistant", content: result.reply, at: new Date() } } },
  );
  send({ type: "done", limitReached: userMessages + 1 >= MAX_USER_MESSAGES });
}

async function upsertLeadForConversation(businessId: string, conversationId: string, input: LeadInput, language: Language) {
  const conversation = await Conversation.findById(conversationId);
  if (!conversation) throw new Error("Conversación no encontrada");
  const data = {
    name: input.name,
    contact: { email: input.email, whatsapp: input.whatsapp },
    businessType: input.businessType,
    consent: true,
    consentAt: new Date(),
    language,
    lastContactAt: new Date(),
  };
  if (conversation.leadId) {
    await Lead.updateOne({ _id: conversation.leadId, businessId }, data);
  } else {
    const lead = await Lead.create({ ...data, businessId, source: "web_chat", conversationId });
    conversation.leadId = lead._id;
    await conversation.save();
    await logActivity({ businessId, actor: "agent", actorName: AGENT_NAME, action: "lead_created", targetId: String(lead._id) });
  }
}

async function saveDiagnosisForConversation(business: PublicBusiness, conversationId: string, input: DiagnosisInput) {
  const conversation = await Conversation.findById(conversationId);
  if (!conversation?.leadId) throw new Error("Falta el contacto");
  const data = { ...input, status: "pending" as const };
  let diagnosisId: string;
  if (conversation.diagnosisId) {
    await Diagnosis.updateOne({ _id: conversation.diagnosisId, businessId: business.id }, data);
    diagnosisId = String(conversation.diagnosisId);
  } else {
    const diagnosis = await Diagnosis.create({ ...data, businessId: business.id, leadId: conversation.leadId, conversationId });
    diagnosisId = String(diagnosis._id);
    conversation.diagnosisId = diagnosis._id;
    await conversation.save();
  }
  await logActivity({ businessId: business.id, actor: "agent", actorName: AGENT_NAME, action: "diagnosis_saved", targetId: diagnosisId });
  if (business.isDemo) return;
  const lead = await Lead.findById(conversation.leadId).lean();
  await sendAdminEmail(
    `Nuevo diagnóstico en ${business.name}: ${lead?.name ?? "contacto"}`,
    `${input.summary}\n\nUrgencia: ${input.urgency}\n\nRevisalo en la bandeja: ${appUrl("/bandeja?tipo=diagnosticos")}`,
  );
}

async function requestHandoff(business: PublicBusiness, conversationId: string, reason: string) {
  await Conversation.updateOne({ _id: conversationId }, { status: "handoff", handoffReason: reason });
  await logActivity({ businessId: business.id, actor: "agent", actorName: AGENT_NAME, action: "handoff_requested", targetId: conversationId, details: reason.slice(0, 300) });
  if (business.isDemo) return;
  await sendAdminEmail(
    `${business.name}: alguien pide hablar con una persona`,
    `Motivo: ${reason}\n\nConversación: ${appUrl(`/contactos?conversacion=${conversationId}`)}`,
  );
}
