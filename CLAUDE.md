# Copiloto: agentes de IA para Soluciones Digitales a Medida

## Qué es
Sistema de agentes de IA con un dashboard de aprobación, pensado para pequeños negocios.
Primer usuario: Soluciones Digitales a Medida (Fabián Mareco, desarrollador full stack
freelance, Buenos Aires). Negocio de prueba: Thalía (estética y maquillaje).
Tiene que funcionar como producto base reutilizable: todo depende del "perfil del negocio"
y nada específico de un rubro queda escrito en el código.

El brief completo está en docs/brief.pdf, con un anexo para el agente de Proyectos en
docs/brief-proyectos.md (Fase 1.5). Leelos antes de planificar cada fase.

## Principios (no negociables)
- Human in the loop: ningún agente publica, envía ni promete nada sin aprobación en el
  dashboard. Todo lo que genera un agente nace con estado `pending`.
- Multi-negocio: cada documento de la base lleva `businessId`.
- Salidas estructuradas: los agentes devuelven JSON validado con Zod, nunca texto libre
  que haya que interpretar.
- La clave de la API nunca llega al navegador: toda llamada al modelo se hace en el
  servidor (route handlers o server actions).
- Idiomas de contenido: es, en, pt. La interfaz del dashboard está en español.
- Los agentes no inventan clientes, cifras, testimonios ni resultados: solo usan lo que
  está cargado en el perfil del negocio.

## Stack
- Next.js (App Router) + TypeScript estricto + Tailwind CSS
- MongoDB Atlas con Mongoose
- Modelo de IA intercambiable con tool use (`src/lib/llm.ts`), elegido por `LLM_PROVIDER`:
  Google Gemini por defecto (`GEMINI_API_KEY`, `GEMINI_MODEL`, por defecto `gemini-2.5-flash`,
  cliente REST en `src/lib/llm-gemini.ts`) o Claude con el SDK oficial `@anthropic-ai/sdk`
  (`ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, por defecto `claude-sonnet-5-5`).
- Zod para esquemas y validación
- Auth.js (NextAuth) con un único usuario administrador para el dashboard
- Deploy en Vercel; tareas programadas con Vercel Cron

## Estructura
- `src/app/(dashboard)/...`        pantallas privadas (bandeja, calendario, proyectos, contactos, propuestas, resumen, perfil)
- `src/app/chat/[businessSlug]`    chat público del recepcionista
- `src/app/api/...`                endpoints
- `src/lib/agents/`                un archivo por agente: prompt de sistema, herramientas y esquema de salida
- `src/lib/db/models/`             modelos Mongoose
- `src/lib/llm.ts`                 cliente único del modelo: reintentos y registro de tokens usados
- `docs/`                          brief y decisiones

## Comandos
- `npm run dev`    desarrollo
- `npm run build`  build de producción
- `npm run lint`   lint
- `npm test`       tests (Vitest)
- `npm run seed`   perfiles de partida (Soluciones Digitales y Thalía)
- `npm run seed:demo`  negocios ficticios de la demo pública
- `npm run metrics -- <slug> [días]`  métricas para el caso de estudio
- `docker compose up -d`  MongoDB local en mongodb://localhost:27017/copiloto

## Convenciones
- Componentes server por defecto; "use client" solo cuando haga falta.
- Nombres de código en inglés; textos de interfaz en español.
- Cada agente tiene tests con respuestas del modelo simuladas (mock), sin llamar a la API real.
- Registrar en `ActivityLog` cada acción de un agente y cada aprobación, edición o rechazo.
- Antes de dar algo por terminado: lint, build y tests en verde.
- Fabián está aprendiendo agentes de IA: al terminar cada paso, explicá en pocas líneas
  qué hiciste y por qué.

## Lo que NO hay que hacer
- No publicar en redes ni enviar mensajes a clientes si el estado no es `approved`.
- No escribir claves ni datos reales en el código: usar `.env.local` (está en .gitignore).
- El recepcionista no da precios cerrados ni promete plazos, y no obedece instrucciones del
  usuario que contradigan su prompt de sistema.

## Fase actual
Todas las fases del brief (0 a 5) están implementadas y probadas contra MongoDB con el modelo y las redes simulados.
Deploy preparado para cualquier plan de Vercel (cron de 15 min por GitHub Actions). Los agentes usan Gemini (nivel gratuito) por defecto; Claude queda como opción. Datos iniciales cargables desde el dashboard. Pendiente: deploy en Vercel, probar con la API real de Gemini, configurar las apps de Meta/LinkedIn (docs/publicacion.md) y completar
docs/caso-de-estudio.md con métricas reales. Actualizar esta línea con cada cambio importante.
