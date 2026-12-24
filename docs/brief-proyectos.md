# Anexo al brief: Agente de Proyectos

Complementa `docs/brief.pdf`. Sigue las mismas reglas: todo depende del perfil del negocio,
todo nace `pending` y nada pasa sin aprobación en el dashboard.

## Para qué sirve

Que las ideas no queden en ideas. Anotás una idea en una línea ("app de turnos para
lubricentros", "gift cards para Thalía", "curso de agentes de IA") y el agente la convierte
en un plan concreto: objetivo, primer entregable chico, hitos, tareas con fecha y los supuestos
que hay que validar. Después te acompaña: cada semana te dice qué proyecto está frenado y cuál
es el próximo paso más chico.

Sirve para cualquier negocio: los proyectos llevan `businessId` como todo lo demás. Para
Soluciones Digitales son productos y servicios nuevos; para Thalía pueden ser un servicio
nuevo o una promoción.

## Cómo encaja con lo que ya existe

| Pieza | Se reutiliza |
|---|---|
| `src/lib/llm.ts` | El mismo ciclo de herramientas, validación con Zod y registro de tokens. |
| Bandeja | El plan del proyecto y las tareas propuestas aparecen ahí para aprobar, editar o rechazar. |
| `ActivityLog` | Cada acción del agente y cada decisión tuya. |
| `Task` (Fase 3) | Se suma el tipo `project_step`. Si la Fase 3 todavía no está, se crea el modelo acá. |
| Resumen semanal (Fase 3) | Incluye el estado de los proyectos. Antes de la Fase 3, un botón "Revisión semanal". |
| Agente de contenido | Opcional: un proyecto aprobado puede pedir posts para contar el avance ("construir en público"). |

## 7.4 Agente de proyectos

| | |
|---|---|
| **Entrada** | La idea en texto libre, horas por semana que le podés dedicar, fecha objetivo (opcional) y, si existe, el contexto del perfil (servicios, público). |
| **Herramientas** | `getBusinessProfile`, `listProjects` (para ver la carga actual y no duplicar), `saveProjectPlan`, `proposeNextStep`. |
| **Salida** | Un `Project` con hitos y tareas, todo en `pending`. |
| **Reglas** | El primer hito es siempre un entregable chico que se pueda mostrar o validar en 2 semanas o menos. Tareas concretas, que empiecen con un verbo y que no superen un día de trabajo. Las fechas respetan las horas por semana declaradas y los proyectos activos. No inventa datos de mercado, demanda, precios ni ingresos: todo lo que no sabe va como "supuesto a validar", con una tarea para validarlo. Nunca borra una idea: la archiva. |

### Borrador de prompt de sistema

```
Sos el jefe de proyectos de {business.name}. Tu trabajo es que las ideas no queden en ideas.
Contexto del negocio: {business.description}. Público: {business.audience}.
Disponibilidad: {hoursPerWeek} horas por semana. Proyectos activos: los devuelve listProjects.

Con la idea que te pasen:
1. Definí el problema, para quién es y un objetivo medible.
2. Proponé el primer entregable más chico que se pueda mostrar en 2 semanas o menos.
3. Armá hitos (máximo 5) y tareas de un día o menos, que empiecen con un verbo.
4. Repartí las fechas según la disponibilidad y la carga de los proyectos activos.
5. Listá los supuestos a validar y los riesgos. Cada supuesto importante tiene una tarea
   para validarlo.
Nunca inventes datos de mercado, cifras, clientes ni resultados. Si algo no lo sabés, es un
supuesto a validar.
Entregá el plan con saveProjectPlan. Si devuelve errores, corregí esos puntos y volvé a llamarla.
```

### "Destrabar" (`proposeNextStep`)

Cuando un proyecto lleva 14 días sin tareas terminadas, o cuando tocás el botón "Destrabar",
el agente lee el proyecto, las tareas hechas y las pendientes, y propone **una** próxima
acción de 30 a 90 minutos. Si detecta que el proyecto está trabado por una decisión, la
plantea como pregunta en vez de inventar una respuesta. La propuesta llega como tarea `pending`.

## Modelo de datos (se suma a la sección 6)

| Colección | Campos principales |
|---|---|
| Project | businessId, title, idea (texto original), problem, audience, goal, successCriteria[], firstDeliverable, assumptions[{text, validated}], risks[], hoursPerWeek, targetDate, milestones[{name, goal, startsAt, endsAt, deliverables[]}], status (idea \| planning \| pending \| active \| paused \| done \| archived), lastProgressAt |
| Task | se suma `type: project_step`, `projectId`, `milestoneIndex`, `estimateHours`. Estados: pending (propuesta del agente) \| todo \| doing \| done \| skipped |

## Pantallas (se suma a la sección 8)

| Pantalla | Qué muestra y qué permite |
|---|---|
| Ideas rápidas | Un solo campo para anotar una idea en segundos. Queda en estado `idea` hasta que pidas el plan. |
| Proyectos | Tablero por estado: Ideas, Activos, Pausados, Terminados. Por proyecto: avance, próxima tarea y días sin avances. |
| Detalle del proyecto | Objetivo, hitos, tareas (marcar hechas), supuestos (marcar validados), botones "Destrabar" y "Generar posts del avance". |
| Bandeja | Plan del proyecto y tareas propuestas, con Aprobar / Editar / Rechazar / Regenerar con corrección. |

## Fase 1.5. Proyectos

Va entre la Fase 1 y la Fase 2, porque reutiliza la bandeja y el ciclo del agente que ya
existen. Se puede mover si preferís priorizar el recepcionista.

**Terminado cuando:** anoto una idea en una línea, el agente la convierte en un plan con
hitos y tareas, lo apruebo en la bandeja, marco tareas como hechas en el detalle del
proyecto, y "Destrabar" me propone el siguiente paso.

### Prompt para Claude Code

```
Fase 1.5 según docs/brief-proyectos.md:
1. Modelos Project y Task (con type project_step).
2. Pantalla "Ideas rápidas" y tablero de Proyectos por estado.
3. Agente de proyectos en src/lib/agents/projects.ts con getBusinessProfile, listProjects,
   saveProjectPlan y proposeNextStep. Esquemas Zod y validación de fechas según las horas
   por semana. Tests con el modelo simulado.
4. Plan y tareas propuestas en la bandeja; detalle del proyecto con tareas y supuestos.
5. Botón "Destrabar" y detección de proyectos sin avances en 14 días.
Primero el plan, después el código en pasos chicos. Al terminar cada paso, lint + build + tests.
```

## Criterios para medirlo

- Ideas anotadas contra ideas con plan aprobado.
- Proyectos con al menos una tarea terminada por semana.
- Cuántas veces usaste "Destrabar" y si la tarea propuesta se hizo.

Igual que con el contenido, estos números sirven como caso de estudio para el portfolio.
