# Decisiones técnicas

Registro corto de por qué el código está como está. Sumá una entrada cada vez que cambie algo importante.

## Fase 0 y 1

- **Next.js 16 sin Cache Components.** Todas las pantallas del dashboard dependen de la sesión y del
  negocio elegido, así que son dinámicas igual. Desactivarlo simplifica el código mientras aprendés.
- **Auth.js con un único admin por variables de entorno.** No hay tabla de usuarios. Cada página,
  server action y endpoint llama a `requireAdmin()`/`getAdmin()`: el layout solo no alcanza, porque
  una server action se puede invocar directamente.
- **Negocio actual en una cookie** (`copiloto_business`). Cada consulta filtra por `businessId` y
  cada acción sobre un post verifica que pertenezca al negocio seleccionado.
- **Ciclo de herramientas propio (no el "tool runner" del SDK).** Queremos registrar tokens en cada
  vuelta, validar con Zod y devolverle al modelo los errores de validación. Está en `src/lib/llm.ts`.
- **`tool_choice: auto` + instrucción en el prompt.** Los modelos actuales (Sonnet 5.5) no aceptan
  forzar una herramienta. Si el modelo termina sin llamar a la herramienta final, se lo recordamos
  hasta 2 veces.
- **Validación en dos capas.** Zod valida la forma (`planDraftSchema`); `validatePlanAgainstRequest`
  valida el pedido (fechas dentro del mes, redes e idiomas pedidos, cantidad según frecuencia,
  carruseles con láminas, reels con guion). Si falla, el plan no se guarda y el modelo corrige.
- **Streaming + `finalMessage()`.** Un plan de 30 días es una respuesta larga; el streaming evita
  timeouts aunque no mostremos los tokens uno a uno. El progreso del agente sí se transmite a la
  pantalla como NDJSON.
- **Prompt caching.** El prompt de sistema se marca con `cache_control`: las vueltas siguientes del
  mismo agente leen esa parte de caché y cuestan menos.
- **Fallback del servidor ante rechazos.** Con modelos que lo soportan, si un filtro de seguridad
  rechaza el pedido, la API reintenta con otro modelo automáticamente (`fallbacks: "default"`).
- **Agentes con dependencias inyectadas.** `runContentAgent` recibe funciones (`getBusinessProfile`,
  `listRecentPosts`, `savePlan`, `client`). En producción las conecta `content-service.ts` con MongoDB;
  en los tests se usan versiones simuladas, sin base ni API.
- **Seed honesto.** Los perfiles de partida solo tienen lo que dice el brief. Precios, casos y
  contacto quedan vacíos para que no aparezcan datos inventados en los posts.

## Fase 2 (Recepcionista)

- **Tres capas contra prompt injection.** (1) Las reglas viven en el prompt de sistema y el texto del
  visitante va siempre en mensajes `user`. (2) Las herramientas del recepcionista no pueden hacer daño:
  leen servicios y guardan datos *pending*. (3) `guardReply` revisa la respuesta final: si aparece un
  precio que no es un "desde" del perfil, o una promesa de plazo, se reemplaza por una respuesta segura
  antes de mostrarla y se cuenta en `guardFlags`.
- **Consentimiento en el esquema.** `upsertLead` exige `consent: true` (literal): sin consentimiento el
  modelo recibe un error y no se guarda nada. `saveDiagnosis` exige el contacto guardado antes.
- **Límites.** 1000 caracteres por mensaje, 20 por conversación y 40 por hora por IP (guardamos solo el
  hash de la IP, con un índice TTL que lo borra a la hora).
- **Importar desde la web con protección SSRF.** Solo http/https en 80/443, sin credenciales en la URL,
  y la IP se valida *al conectar* (lookup propio), así un DNS que cambia no apunta a la red interna.
  El borrador no se guarda: se aplica al formulario y hay que tocar Guardar.

## Fase 3 (Propuestas, seguimiento y resumen)

- **El agente propone precios, el dueño decide.** El brief pide precio en USD. El agente no puede bajar
  de un precio "desde" en USD, el total tiene que cerrar con los ítems y, si un servicio no tiene
  precio de referencia, tiene que explicar la estimación en `pricingNotes` (que no sale en el PDF).
- **PDF con la impresión del navegador.** `/imprimir/propuesta/[id]` es una página pensada para
  "Guardar como PDF": sin dependencias, con el mismo texto que se editó y en el idioma del contacto.
- **Seguimientos sin envío automático.** Un cron diario crea una tarea *pending* con borrador de
  mensaje cuando una propuesta enviada lleva 7 días sin respuesta (máximo 3). El dueño la copia y la
  manda; "El cliente respondió" reinicia la cuenta. Ganada/perdida cierra los seguimientos abiertos.
- **Resumen semanal que no depende del modelo.** El snapshot sale de la base; si no hay clave o el
  modelo falla, se arma un resumen solo con números. Una semana sin movimiento no llama al modelo.
- **Crons protegidos.** Vercel manda `Authorization: Bearer CRON_SECRET`; sin secreto configurado los
  endpoints responden 401. La comparación es de tiempo constante.

## Fase 4 (Publicación automática)

- **Solo `scheduled` se publica, y a `scheduled` solo se llega desde `approved`.** "Publicar ahora" es
  programar para este momento y publicar en el acto: pasa por el mismo control.
- **Tokens cifrados con AES-256-GCM** (`TOKEN_ENCRYPTION_KEY`), nunca se mandan al navegador. El
  `state` de OAuth va firmado (HMAC con `AUTH_SECRET`) y guardado en una cookie httpOnly.
- **Candado por post.** El cron toma cada post con un `findOneAndUpdate` atómico (`publishLockedAt`):
  dos ejecuciones simultáneas no publican dos veces.
- **Reintentos acotados.** Errores temporales (429, 5xx, red) se reintentan a los 15 y 30 minutos.
  Al tercer fallo, o ante un error definitivo, el post vuelve a "Aprobado" con el error visible y un
  email: nada queda programado en el limbo.
- **Vencimientos.** Instagram se renueva solo (faltando 10 días). LinkedIn no da refresh token a apps
  comunes: se avisa por email 7 días antes para reconectar.
- **Medios por URL pública.** Instagram exige imagen o video; para no sumar un servicio de
  almacenamiento, se pega una URL https. Para LinkedIn la imagen se descarga con la misma protección
  SSRF que la importación del perfil.
- **Versiones de API en variables** (`META_GRAPH_VERSION`, `LINKEDIN_API_VERSION`): cambian seguido y
  no tienen que obligar a tocar código. Los endpoints se escribieron sin poder consultar la
  documentación oficial desde el entorno de desarrollo: verificarlos antes del primer uso real.

## Fase 5 (Demo pública)

- **Demo = negocios con `isDemo: true`.** Las páginas `/demo` solo consultan esos negocios (un slug
  real da 404). El seed de la demo borra y recrea solo datos de negocios demo.
- **Privacidad en la demo.** Si alguien escribe de verdad en el chat de un negocio demo, su contacto
  se guarda (lo ve el admin) pero nunca se muestra en `/demo`: ahí solo aparecen los del seed.
- **Gasto acotado.** Chat demo: 10 mensajes por hora por IP y un tope diario global
  (`DEMO_DAILY_LIMIT`). Los crons ignoran los negocios demo y no se pueden conectar redes.
- **Sin precios de modelo en el código.** El script de métricas calcula costos solo si cargás los
  precios por variable de entorno, porque cambian.
