import { z } from "zod";
import { CHANNELS, CURRENCIES, LANGUAGES } from "@/lib/constants";

// Esquema único del perfil del negocio: lo usan el formulario, la base y los agentes.

export const serviceSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Usá minúsculas, números y guiones"),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).default(""),
  // Precio orientativo "desde". Opcional: si no está cargado, los agentes no hablan de precios.
  priceFrom: z.number().nonnegative().optional(),
  currency: z.enum(CURRENCIES).default("USD"),
});

export const caseSchema = z.object({
  title: z.string().trim().min(1).max(160),
  summary: z.string().trim().max(2000).default(""),
  url: z.union([z.url(), z.literal("")]).default(""),
});

export const businessProfileSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Usá minúsculas, números y guiones"),
  industry: z.string().trim().max(120).default(""),
  description: z.string().trim().max(2000).default(""),
  audience: z.string().trim().max(1000).default(""),
  tone: z.string().trim().max(500).default(""),
  // Nombre de quien revisa todo (lo usa el recepcionista en la Fase 2).
  ownerName: z.string().trim().max(120).default(""),
  languages: z.array(z.enum(LANGUAGES)).min(1, "Elegí al menos un idioma"),
  channels: z.array(z.enum(CHANNELS)).min(1, "Elegí al menos una red"),
  services: z.array(serviceSchema).max(50).default([]),
  cases: z.array(caseSchema).max(50).default([]),
  website: z.union([z.url(), z.literal("")]).default(""),
  contact: z
    .object({
      email: z.union([z.email(), z.literal("")]).default(""),
      whatsapp: z.string().trim().max(40).default(""),
      instagram: z.string().trim().max(80).default(""),
    })
    .default({ email: "", whatsapp: "", instagram: "" }),
  // Lo que el negocio nunca dice (una regla por línea).
  rules: z.array(z.string().trim().min(1).max(300)).max(30).default([]),
});

export type BusinessProfileInput = z.input<typeof businessProfileSchema>;
export type BusinessProfile = z.output<typeof businessProfileSchema>;

/** Perfil vacío para crear un negocio nuevo. */
export const EMPTY_PROFILE: BusinessProfile = {
  name: "",
  slug: "",
  industry: "",
  description: "",
  audience: "",
  tone: "",
  ownerName: "",
  languages: ["es"],
  channels: ["instagram"],
  services: [],
  cases: [],
  website: "",
  contact: { email: "", whatsapp: "", instagram: "" },
  rules: [],
};
