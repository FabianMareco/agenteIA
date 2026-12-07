/*
 * Carga dos perfiles de partida: Soluciones Digitales a Medida y Thalía.
 * Uso: npm run seed
 *
 * Solo incluye datos que figuran en el brief. Servicios con precio, casos reales, web y
 * contacto quedan vacíos a propósito: completalos en "Perfil del negocio". Los agentes
 * nunca inventan lo que no está cargado.
 * Es seguro correrlo varias veces: si el negocio ya existe (mismo slug), no lo toca.
 */
import mongoose from "mongoose";
import { Business } from "../src/lib/db/models/Business";
import { businessProfileSchema, type BusinessProfileInput } from "../src/lib/schemas/business";

const profiles: BusinessProfileInput[] = [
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

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Falta MONGODB_URI en .env.local");
  await mongoose.connect(uri);
  for (const raw of profiles) {
    const profile = businessProfileSchema.parse(raw);
    const exists = await Business.exists({ slug: profile.slug });
    if (exists) {
      console.log(`= ${profile.name} ya existe, no se modifica`);
    } else {
      await Business.create(profile);
      console.log(`+ ${profile.name} creado`);
    }
  }
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
