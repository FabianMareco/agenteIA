# Copiloto

Agentes de IA con aprobación humana para pequeños negocios. Primer usuario: Soluciones Digitales
a Medida. Negocio de prueba: Thalía. El brief completo está en [`docs/brief.pdf`](docs/brief.pdf)
y las reglas del proyecto en [`CLAUDE.md`](CLAUDE.md). El agente de Proyectos (Fase 1.5) está
descrito en [`docs/brief-proyectos.md`](docs/brief-proyectos.md).

**Estado:** todas las fases del brief implementadas (0 a 5). Los agentes usan Google Gemini (nivel gratuito) o Claude, según la variable `LLM_PROVIDER`. Falta probarlos con la API real y las apps reales de Meta y LinkedIn.

## Qué hay hoy

| Pantalla | Qué hace |
|---|---|
| Bandeja | Posts pendientes: Aprobar, Editar, Rechazar o "Regenerar con corrección". Los aprobados tienen Copiar texto y Descargar guion. |
| Calendario | Vista mensual por red y estado. Arrastrá un post a otro día para cambiar la fecha. |
| Generar plan | Mes, objetivos, redes, frecuencia e idiomas. Lanza el agente y muestra su progreso en vivo. |
| Proyectos | Ideas → plan con hitos y tareas (agente de Proyectos), próximos pasos y aviso de proyectos frenados. |
| Contactos | Personas que dejaron sus datos en el chat: etapa, conversación completa y diagnóstico. |
| Bandeja → Diagnósticos | Lo que preparó el recepcionista: Aprobar, Editar o Rechazar. |
| Propuestas | Desde un diagnóstico aprobado: el agente arma problema, solución, alcance, etapas, precio en USD y condiciones. Editás, aprobás, exportás a PDF y marcás enviada/ganada/perdida. |
| Bandeja → Seguimientos | Si una propuesta enviada lleva 7 días sin respuesta, aparece un borrador de mensaje para mandar vos. |
| Resumen semanal | Cada lunes: lo publicado, contactos nuevos, propuestas abiertas, proyectos frenados y prioridades. También por email. |
| Redes conectadas | Conectá Instagram y LinkedIn (OAuth). Los tokens se guardan cifrados. Desde la tarjeta de un post aprobado: cargar imagen, Programar o Publicar ahora. |
| Perfil del negocio | Servicios, casos reales, tono, público, reglas. Todo lo que usan los agentes sale de acá. "Importar desde la web" propone datos leyendo tu sitio; vos elegís qué aplicar. |
| Actividad y costos | Tokens usados por día y por agente, y el historial de aprobaciones/ediciones/rechazos. |
| Selector de negocio | Arriba de todo. "+ Nuevo negocio" crea otro perfil: así el mismo Copiloto sirve para cualquier proyecto. |

## Puesta en marcha (local)

1. Instalá dependencias:
   ```bash
   npm install
   ```
2. Elegí una base MongoDB (ver [Base de datos](#base-de-datos-mongodb)).
3. Copiá `.env.example` como `.env.local` y completalo:
   - `GEMINI_API_KEY`: en aistudio.google.com → Get API key (tiene nivel gratuito). Para usar Claude en su
     lugar, cargá `ANTHROPIC_API_KEY` (platform.claude.com) y `LLM_PROVIDER=anthropic`.
   - `MONGODB_URI`: `mongodb://localhost:27017/copiloto` si usás Docker, o la cadena de Atlas.
   - `AUTH_SECRET`: `npx auth secret` (o `openssl rand -base64 32`).
   - `ADMIN_EMAIL`: tu email.
   - `ADMIN_PASSWORD_HASH`: generalo con `npm run hash-password -- "tu-contraseña"` y pegá la línea que imprime.
4. Cargá los dos perfiles de partida (Soluciones Digitales a Medida y Thalía):
   ```bash
   npm run seed
   ```
   Los perfiles traen solo lo que dice el brief. Completá precios "desde", casos reales, web y
   contacto en **Perfil del negocio**: los agentes no inventan lo que no está cargado.
5. Levantá el proyecto y entrá a http://localhost:3000:
   ```bash
   npm run dev
   ```

## Base de datos (MongoDB)

**Opción A: local con Docker (para desarrollar).** Con Docker Desktop instalado:

```bash
docker compose up -d
```

Levanta MongoDB 8 en `mongodb://localhost:27017/copiloto` y guarda los datos en un volumen.
Para apagarlo: `docker compose down` (los datos quedan; `docker compose down -v` los borra).

**Opción B: MongoDB Atlas (gratis, necesaria para Vercel).**

1. Entrá a cloud.mongodb.com, creá un proyecto "Copiloto" y un cluster **M0 (Free)**.
   Región: la más cercana (por ejemplo, São Paulo).
2. **Database Access** → Add New Database User: usuario y contraseña (sin caracteres raros como `@` o `/`, o codificalos en la URL).
3. **Network Access** → Add IP Address: tu IP para probar desde tu compu, y `0.0.0.0/0` para que Vercel pueda conectarse.
4. **Connect** → Drivers → copiá la cadena `mongodb+srv://...`, reemplazá `<password>` y agregá el nombre
   de la base antes del `?`: `...mongodb.net/copiloto?retryWrites=true&w=majority`.
5. Pegala en `MONGODB_URI` (en `.env.local` y en las variables de Vercel).

Podés usar Docker para desarrollar y Atlas en producción: solo cambia `MONGODB_URI`.

## Comandos

| Comando | Para qué |
|---|---|
| `npm run dev` | desarrollo |
| `npm run build` | build de producción |
| `npm run lint` | lint |
| `npm test` | tests (Vitest, con el modelo simulado: no gastan API) |
| `npm run seed:demo` | negocios ficticios de la demo pública (`/demo`) |
| `npm run metrics -- <slug> [días]` | métricas para el caso de estudio |
| `npm run seed` | crea los perfiles de partida si no existen |
| `npm run hash-password -- "clave"` | genera el hash de la contraseña del admin |
| `docker compose up -d` | MongoDB local |

## Chat del recepcionista (Fase 2)

Cada negocio tiene un chat público en `/chat/<slug>` (por ejemplo `/chat/thalia`, `?lang=en` para inglés).
El recepcionista pregunta de a una cosa, guarda el contacto **solo con consentimiento** y deja un
diagnóstico en la bandeja. No da precios cerrados ni plazos: si el modelo los escribe igual, un filtro
reemplaza la respuesta antes de mostrarla. Límites: 20 mensajes por conversación y 40 por hora por IP.

Para sumarlo a cualquier web, pegá antes de `</body>`:

```html
<script src="https://TU-DOMINIO/embed.js" data-business="thalia" data-lang="es"
        data-color="#7c3aed" data-label="¿Te ayudo?" defer></script>
```

Si configurás `RESEND_API_KEY`, te llega un email cuando hay un diagnóstico nuevo o alguien pide
hablar con una persona.

## Demo pública y caso de estudio (Fase 5)

- `npm run seed:demo` crea (o reinicia) tres negocios **ficticios**: estudio de desarrollo, estética y
  almacén. Nunca toca negocios reales.
- `/demo` es pública y de solo lectura: muestra contenido, contactos con diagnóstico, propuestas,
  proyectos y perfil. Solo lee negocios marcados como demo, y de los contactos solo los del seed.
- El chat de los negocios demo (`/chat/demo-estetica`, etc.) funciona con límites más estrictos:
  10 mensajes por hora por persona y `DEMO_DAILY_LIMIT` mensajes por día en total. No manda emails,
  no genera seguimientos ni resúmenes y no se puede conectar a redes.
- Caso de estudio: plantilla en [`docs/caso-de-estudio.md`](docs/caso-de-estudio.md),
  métricas con `npm run metrics -- <slug> 30` y capturas con `node scripts/screenshots.mjs`.

## Publicación automática (Fase 4)

Paso a paso de lo que hay que configurar en Meta for Developers y LinkedIn Developers:
[`docs/publicacion.md`](docs/publicacion.md). Solo se publica lo que aprobaste y programaste;
TikTok sigue siendo manual.

## Tareas programadas

`vercel.json` configura dos crons (horario UTC):

| Endpoint | Cuándo | Qué hace |
|---|---|---|
| `/api/cron/follow-ups` | todos los días 12:00 UTC (9:00 en Buenos Aires) | propone seguimientos de propuestas sin respuesta |
| `/api/cron/publish` | cada 15 minutos | publica los posts programados y renueva tokens (ver nota de planes en `docs/publicacion.md`) |
| `/api/cron/weekly-summary` | lunes 11:00 UTC (8:00 en Buenos Aires) | arma el resumen semanal y lo manda por email |

Configurá `CRON_SECRET` en Vercel: sin él, los endpoints responden 401. Para probarlos en local:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/weekly-summary
```

## Deploy en Vercel

1. Subí el repo a GitHub (privado) e importalo en vercel.com → Add New → Project.
2. En Settings → Environment Variables cargá las mismas variables de `.env.local`.
   **Ojo:** en Vercel pegá `ADMIN_PASSWORD_HASH` *sin* las barras invertidas `\` (esas solo hacen falta en `.env.local`).
3. En MongoDB Atlas → Network Access, permití el acceso desde Vercel (`0.0.0.0/0`, protegido por usuario y clave).
4. Deploy. Generar un plan puede tardar 1–3 minutos: la ruta tiene `maxDuration = 300`.

## Cómo está armado un agente

```
src/lib/llm.ts             cliente único del modelo: ciclo de herramientas, reintentos, tokens en ActivityLog
src/lib/agents/content.ts  prompt de sistema, herramientas y esquemas Zod del agente de contenido
src/lib/content-service.ts conecta el agente con MongoDB (el agente no conoce la base: así se testea)
src/app/api/agents/content lanza el agente y transmite el progreso a la pantalla
```

El ciclo (sección 4 del brief): el servidor llama al modelo con el prompt de sistema + las
herramientas → el modelo pide `getBusinessProfile` y `listRecentPosts` → nuestro código las
ejecuta y le devuelve los datos → el modelo entrega el plan con `savePlan` → Zod y las reglas
del pedido lo validan; si algo falla, el error vuelve al modelo para que lo corrija → el plan
se guarda con todos los posts en `pending` y aparece en la bandeja.

Más detalle de las decisiones en [`docs/decisiones.md`](docs/decisiones.md).
