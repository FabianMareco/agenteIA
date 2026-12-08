import type { BusinessProfileInput } from "@/lib/schemas/business";

/*
 * Datos de la demo pública. TODO ES FICTICIO: negocios, personas, precios y conversaciones
 * se inventaron para mostrar el producto y no representan a nadie real.
 * Las fechas se expresan en días relativos a "hoy" para que la demo siempre se vea al día.
 */

export interface DemoPost {
  day: number; // días desde hoy
  channel: "instagram" | "tiktok" | "linkedin";
  format: "post" | "carousel" | "reel" | "video" | "text";
  status: "pending" | "approved" | "scheduled" | "published";
  pillar: string;
  hook: string;
  caption: string;
  slides?: string[];
  script?: string;
  hashtags: string[];
  cta: string;
  visualBrief: string;
}

export interface DemoLead {
  name: string;
  businessType: string;
  email: string;
  stage: "new" | "diagnosed" | "proposal";
  daysAgo: number;
  messages: { role: "user" | "assistant"; content: string }[];
  diagnosis?: {
    status: "pending" | "approved";
    summary: string;
    painPoints: string[];
    currentTools: string[];
    digitalMaturity: number;
    recommendedServices: { serviceId: string; reason: string }[];
    openQuestions: string[];
    urgency: "low" | "medium" | "high";
    proposalDraft: string;
  };
  proposal?: {
    status: "pending" | "sent";
    title: string;
    problem: string;
    solution: string;
    scope: string[];
    outOfScope: string[];
    phases: { name: string; description: string; durationWeeks: number; deliverables: string[] }[];
    items: { serviceId: string; description: string; priceUsd: number }[];
    paymentTerms: string;
  };
}

export interface DemoProject {
  title: string;
  idea: string;
  goal: string;
  firstDeliverable: string;
  status: "active" | "idea";
  daysWithoutProgress: number;
  milestones: { name: string; goal: string; startDay: number; endDay: number; deliverables: string[] }[];
  tasks: { title: string; milestoneIndex: number; dueDay: number; estimateHours: number; status: "todo" | "done" | "pending" }[];
}

export interface DemoBusiness {
  profile: BusinessProfileInput;
  posts: DemoPost[];
  leads: DemoLead[];
  projects: DemoProject[];
}

export const DEMO_BUSINESSES: DemoBusiness[] = [
  {
    profile: {
      name: "Estudio Pixel (demo)",
      slug: "demo-estudio",
      industry: "Estudio de desarrollo web",
      description: "Estudio ficticio de dos personas que hace sitios y sistemas a medida para comercios.",
      audience: "Dueños de comercios y profesionales independientes que quieren vender o atender online.",
      tone: "Claro, cercano y sin tecnicismos.",
      ownerName: "Lucía",
      languages: ["es", "en"],
      channels: ["instagram", "linkedin"],
      services: [
        { id: "landing", name: "Landing page", description: "Una página para presentar un servicio y captar consultas.", priceFrom: 250, currency: "USD" },
        { id: "tienda", name: "Tienda online", description: "Catálogo, carrito y pagos.", priceFrom: 900, currency: "USD" },
        { id: "turnos", name: "Sistema de turnos", description: "Reservas online con recordatorios.", currency: "USD" },
      ],
      cases: [{ title: "Tienda de la Librería Ejemplo (ficticio)", summary: "Catálogo de 300 libros con retiro en local.", url: "" }],
      rules: ["No prometer posicionamiento en Google"],
    },
    posts: [
      { day: -5, channel: "linkedin", format: "post", status: "published", pillar: "Proceso", hook: "Cómo arrancamos un proyecto en 3 reuniones", caption: "Antes de escribir una línea de código hacemos tres reuniones cortas: entender el negocio, definir el alcance y validar el diseño. Así nadie se lleva sorpresas.", hashtags: ["#desarrolloweb", "#pymes"], cta: "¿Querés que te contemos cómo sería el tuyo?", visualBrief: "Foto de una pizarra con tres columnas." },
      { day: 1, channel: "instagram", format: "carousel", status: "scheduled", pillar: "Educativo", hook: "5 señales de que tu negocio necesita turnos online", caption: "Si contestás WhatsApp a las 23 para dar un turno, este carrusel es para vos.", slides: ["Respondés turnos fuera de horario", "Se te pisan reservas", "Tenés ausencias sin aviso", "No sabés qué días rinden más", "Perdés consultas por no contestar a tiempo"], hashtags: ["#turnosonline", "#emprendedores"], cta: "Escribinos y lo vemos juntos", visualBrief: "Fondo claro, íconos simples, una idea por lámina." },
      { day: 3, channel: "instagram", format: "reel", status: "approved", pillar: "Detrás de escena", hook: "Un día en el estudio en 30 segundos", caption: "Café, código y una reunión con un cliente. Así se ve un día normal.", script: "Toma 1: café. Toma 2: pantalla con código. Toma 3: videollamada (sin mostrar al cliente). Cierre: logo.", hashtags: ["#detrasdeescena"], cta: "Seguinos para ver más", visualBrief: "Video vertical, cortes rápidos." },
      { day: 6, channel: "linkedin", format: "post", status: "pending", pillar: "Educativo", hook: "Landing o sitio completo: cuál te conviene", caption: "Si vendés un solo servicio, una landing alcanza. Si tenés catálogo, blog o varias líneas, un sitio completo te va a ordenar mejor.", hashtags: ["#marketingdigital"], cta: "¿Tenés dudas? Preguntanos", visualBrief: "Comparativa en dos columnas." },
      { day: 9, channel: "instagram", format: "post", status: "pending", pillar: "Comunidad", hook: "Encuesta: ¿cómo te piden turnos hoy?", caption: "WhatsApp / Teléfono / Instagram / Ya tengo sistema", hashtags: [], cta: "Votá", visualBrief: "Sticker de encuesta sobre fondo de marca." },
    ],
    leads: [
      {
        name: "Martín (ficticio)",
        businessType: "Consultorio de kinesiología",
        email: "martin@ejemplo.test",
        stage: "diagnosed",
        daysAgo: 2,
        messages: [
          { role: "assistant", content: "¡Hola! Soy el asistente con IA de Estudio Pixel. Lucía va a revisar todo personalmente. ¿A qué se dedica tu negocio?" },
          { role: "user", content: "Tengo un consultorio de kinesiología con dos profesionales." },
          { role: "assistant", content: "¡Qué bueno! ¿Qué te gustaría resolver?" },
          { role: "user", content: "Los turnos. Los doy por WhatsApp y se me pisan, y la gente falta sin avisar." },
          { role: "assistant", content: "Entiendo. ¿Hoy usás alguna agenda o planilla?" },
          { role: "user", content: "Una agenda de papel y Google Calendar a veces." },
        ],
        diagnosis: {
          status: "approved",
          summary: "Consultorio de kinesiología con dos profesionales que gestiona turnos por WhatsApp y agenda de papel; tiene superposiciones y ausencias sin aviso.",
          painPoints: ["Turnos superpuestos", "Ausencias sin aviso", "Responde mensajes fuera de horario"],
          currentTools: ["WhatsApp", "Agenda de papel", "Google Calendar"],
          digitalMaturity: 2,
          recommendedServices: [{ serviceId: "turnos", reason: "Reservas online por profesional con recordatorios automáticos." }],
          openQuestions: ["¿Cobra seña al reservar?", "¿Atiende obras sociales?"],
          urgency: "high",
          proposalDraft: "Sistema de turnos online con agenda por profesional y recordatorio por WhatsApp/email 24 h antes.",
        },
        proposal: {
          status: "sent",
          title: "Turnos online para el consultorio",
          problem: "Los turnos se gestionan por WhatsApp y papel: se superponen y hay ausencias sin aviso.",
          solution: "Un sistema de reservas online con agenda por profesional, confirmación y recordatorio automático.",
          scope: ["Reserva online por profesional", "Recordatorio 24 h antes", "Panel para ver y mover turnos"],
          outOfScope: ["Facturación", "Historia clínica"],
          phases: [
            { name: "Relevamiento y diseño", description: "Horarios, profesionales y reglas de reserva.", durationWeeks: 1, deliverables: ["Maqueta navegable"] },
            { name: "Desarrollo", description: "", durationWeeks: 3, deliverables: ["Sistema funcionando en prueba"] },
            { name: "Puesta en marcha", description: "Capacitación y ajustes.", durationWeeks: 1, deliverables: ["Sistema en producción"] },
          ],
          items: [{ serviceId: "turnos", description: "Sistema de turnos con recordatorios", priceUsd: 1200 }],
          paymentTerms: "50% al aprobar, 50% al entregar",
        },
      },
      {
        name: "Carla (ficticio)",
        businessType: "Tienda de ropa infantil",
        email: "carla@ejemplo.test",
        stage: "new",
        daysAgo: 0,
        messages: [
          { role: "assistant", content: "¡Hola! Soy el asistente con IA de Estudio Pixel. ¿A qué se dedica tu negocio?" },
          { role: "user", content: "Vendo ropa de chicos por Instagram y quiero una tienda." },
        ],
        diagnosis: {
          status: "pending",
          summary: "Tienda de ropa infantil que vende por mensajes de Instagram y quiere una tienda online propia.",
          painPoints: ["Pierde tiempo respondiendo precios y talles", "No tiene catálogo ordenado"],
          currentTools: ["Instagram", "Transferencias"],
          digitalMaturity: 3,
          recommendedServices: [{ serviceId: "tienda", reason: "Catálogo con talles y stock, y pagos online." }],
          openQuestions: ["¿Cuántos productos tiene?", "¿Hace envíos?"],
          urgency: "medium",
          proposalDraft: "Tienda online con catálogo por talle, pagos y envíos.",
        },
      },
    ],
    projects: [
      {
        title: "Plantilla de landing para profesionales",
        idea: "Una landing base reutilizable para psicólogos, kinesiólogos y nutricionistas.",
        goal: "Tener una plantilla lista para vender como producto.",
        firstDeliverable: "Primera versión publicada con un caso de ejemplo",
        status: "active",
        daysWithoutProgress: 3,
        milestones: [
          { name: "Diseño base", goal: "Definir secciones y estilo", startDay: -10, endDay: 2, deliverables: ["Maqueta"] },
          { name: "Versión 1", goal: "Plantilla funcionando", startDay: 3, endDay: 20, deliverables: ["Plantilla publicada"] },
        ],
        tasks: [
          { title: "Listar secciones imprescindibles", milestoneIndex: 0, dueDay: -7, estimateHours: 1, status: "done" },
          { title: "Diseñar la maqueta en Figma", milestoneIndex: 0, dueDay: 1, estimateHours: 4, status: "todo" },
          { title: "Armar el formulario de contacto", milestoneIndex: 1, dueDay: 8, estimateHours: 3, status: "todo" },
        ],
      },
    ],
  },
  {
    profile: {
      name: "Estética Aurora (demo)",
      slug: "demo-estetica",
      industry: "Estética y cuidado de la piel",
      description: "Centro de estética ficticio especializado en tratamientos faciales y maquillaje social.",
      audience: "Mujeres de 25 a 50 años que buscan cuidar su piel o maquillarse para eventos.",
      tone: "Cálido, cercano y profesional.",
      ownerName: "Sofía",
      languages: ["es", "pt"],
      channels: ["instagram", "tiktok"],
      services: [
        { id: "limpieza-facial", name: "Limpieza facial profunda", description: "60 minutos, todo tipo de piel.", priceFrom: 25000, currency: "ARS" },
        { id: "maquillaje-social", name: "Maquillaje social", description: "Para eventos, con prueba previa opcional.", currency: "ARS" },
      ],
      cases: [],
      rules: ["No hablar de tratamientos médicos", "No prometer resultados"],
    },
    posts: [
      { day: -3, channel: "instagram", format: "carousel", status: "published", pillar: "Educativo", hook: "3 errores al limpiar tu piel", caption: "Limpiar no es frotar fuerte. Te contamos tres errores comunes.", slides: ["Usar agua muy caliente", "Frotar con la toalla", "Saltear la hidratación"], hashtags: ["#skincare", "#cuidadodelapiel"], cta: "Reservá tu limpieza facial", visualBrief: "Fotos de producto con luz natural." },
      { day: 2, channel: "tiktok", format: "reel", status: "approved", pillar: "Detrás de escena", hook: "Así preparamos la cabina antes de cada clienta", caption: "Orden, higiene y música tranqui.", script: "Plano de la cabina vacía, manos desinfectando, toallas limpias, luz cálida.", hashtags: ["#estetica"], cta: "Te esperamos", visualBrief: "Video vertical, tonos cálidos." },
      { day: 4, channel: "instagram", format: "post", status: "pending", pillar: "Promoción", hook: "Maquillaje para casamientos: reservá con tiempo", caption: "La temporada de eventos se llena rápido. Escribinos para coordinar tu prueba.", hashtags: ["#maquillajesocial"], cta: "Escribinos por WhatsApp", visualBrief: "Foto de maquillaje terminado, fondo neutro." },
    ],
    leads: [
      {
        name: "Ana (ficticio)",
        businessType: "Particular: casamiento",
        email: "ana@ejemplo.test",
        stage: "new",
        daysAgo: 1,
        messages: [
          { role: "assistant", content: "¡Hola! Soy el asistente con IA de Estética Aurora. Sofía va a revisar tu consulta. ¿En qué te puedo ayudar?" },
          { role: "user", content: "Me caso en marzo y quiero maquillaje para mí y mi mamá." },
          { role: "assistant", content: "¡Felicitaciones! ¿Te gustaría hacer una prueba previa?" },
          { role: "user", content: "Sí, y cuánto sale exactamente?" },
          { role: "assistant", content: "No puedo darte precios cerrados por acá: Sofía te va a enviar una propuesta a medida. ¿Me pasás un email o WhatsApp para que te contacte?" },
        ],
      },
    ],
    projects: [
      {
        title: "Curso online de automaquillaje",
        idea: "Grabar un mini curso de 5 clases para vender por Instagram.",
        goal: "Validar si hay interés con una preventa.",
        firstDeliverable: "Clase 1 grabada y publicada como muestra",
        status: "active",
        daysWithoutProgress: 18,
        milestones: [{ name: "Preventa", goal: "Conseguir 10 interesadas", startDay: -20, endDay: 5, deliverables: ["Página de preventa"] }],
        tasks: [
          { title: "Escribir el temario de 5 clases", milestoneIndex: 0, dueDay: -15, estimateHours: 2, status: "done" },
          { title: "Grabar la clase de muestra", milestoneIndex: 0, dueDay: -5, estimateHours: 3, status: "todo" },
        ],
      },
    ],
  },
  {
    profile: {
      name: "Almacén Don Tito (demo)",
      slug: "demo-almacen",
      industry: "Almacén de barrio",
      description: "Almacén ficticio de barrio con fiambrería y envíos a domicilio en la zona.",
      audience: "Vecinos del barrio, familias y personas mayores que compran seguido.",
      tone: "De barrio, simpático y directo.",
      ownerName: "Tito",
      languages: ["es"],
      channels: ["instagram"],
      services: [
        { id: "pedidos", name: "Pedidos por WhatsApp", description: "Armamos el pedido y lo llevamos en el día.", currency: "ARS" },
        { id: "picadas", name: "Picadas armadas", description: "Para 4, 8 o 12 personas.", currency: "ARS" },
      ],
      cases: [],
      rules: ["No hacer promociones de alcohol"],
    },
    posts: [
      { day: 0, channel: "instagram", format: "post", status: "published", pillar: "Producto", hook: "Llegó el queso de campo", caption: "Llegó horma nueva de queso de campo. Pedilo por WhatsApp y te lo llevamos.", hashtags: ["#almacen", "#barrio"], cta: "Pedí por WhatsApp", visualBrief: "Foto de la horma en el mostrador." },
      { day: 2, channel: "instagram", format: "post", status: "approved", pillar: "Comunidad", hook: "¿Qué picada armamos el sábado?", caption: "Clásica / Con quesos / Vegetariana", hashtags: [], cta: "Votá", visualBrief: "Encuesta sobre foto de picada." },
      { day: 5, channel: "instagram", format: "carousel", status: "pending", pillar: "Servicio", hook: "Cómo pedir en 3 pasos", caption: "Escribinos, confirmamos el total y te lo llevamos.", slides: ["Mandanos tu lista", "Te confirmamos el total", "Te lo llevamos en el día"], hashtags: ["#delivery"], cta: "Guardá este post", visualBrief: "Ilustraciones simples, colores del local." },
    ],
    leads: [],
    projects: [
      {
        title: "Catálogo de picadas con precios",
        idea: "Tener un catálogo para mandar por WhatsApp.",
        goal: "Responder consultas de picadas en un solo mensaje.",
        firstDeliverable: "PDF de una página con las tres picadas",
        status: "idea",
        daysWithoutProgress: 0,
        milestones: [],
        tasks: [],
      },
    ],
  },
];
