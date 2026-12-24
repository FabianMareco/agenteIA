# Caso de estudio: Copiloto

> Plantilla para el portfolio de Soluciones Digitales a Medida. Completá lo que está entre [corchetes]
> con datos reales: **no inventes cifras**. Las métricas salen de `npm run metrics -- <slug> 30` y las
> capturas de `node scripts/screenshots.mjs` (usan la demo, con datos ficticios).

## Resumen en una línea

Un sistema de agentes de IA con aprobación humana que le ahorra a un pequeño negocio [X horas por semana]
en redes, atención de consultas, propuestas y seguimiento de proyectos.

## El problema

- Los dueños de pequeños negocios hacen todo: atienden, venden, publican y además tienen ideas que
  nunca arrancan.
- Las herramientas de IA genéricas no conocen el negocio y "inventan": precios, clientes, resultados.
- [Contá el caso de Thalía: cómo manejaba antes el contenido y las consultas.]

## La solución

- **Perfil del negocio como única fuente de verdad.** Servicios, tono, público, casos reales y reglas.
  Cambiando el perfil, el mismo sistema sirve para una estética, un almacén o un estudio.
- **Agentes con tareas acotadas:** contenido, recepcionista, propuestas y seguimiento, proyectos,
  resumen semanal y publicación.
- **Nada sale sin aprobación.** Todo nace "pendiente" y se aprueba, edita o rechaza en una bandeja.

![Demo: inicio](capturas/01-demo-inicio.png)
![Contenido generado](capturas/02-contenido.png)
![Diagnóstico del recepcionista](capturas/03-contactos.png)
![Propuesta](capturas/04-propuesta.png)

## Cómo está construido

- Next.js (App Router) + TypeScript estricto + Tailwind, MongoDB Atlas, Auth.js, Vercel Cron.
- Modelo de IA intercambiable (Google Gemini o Claude de Anthropic) con herramientas: cada agente devuelve JSON validado con Zod; si algo no
  cumple las reglas del negocio, el error vuelve al modelo para que corrija.
- Seguridad: la clave de la API nunca llega al navegador, defensa contra prompt injection en el chat
  (filtro de precios y plazos), tokens de redes cifrados, protección SSRF y límites de uso.
- [N] tests automáticos con el modelo simulado: no se gasta API para probar.

## Resultados ([período])

| Métrica | Valor |
|---|---|
| Posts generados | [ ] |
| Tasa de aprobación sin cambios | [ ] |
| Contactos atendidos por el chat | [ ] |
| Propuestas enviadas / ganadas | [ ] |
| Proyectos que pasaron de idea a plan | [ ] |
| Costo de IA del mes (USD) | [ ] |
| Tiempo ahorrado estimado | [ ] (explicá cómo lo estimaste) |

## Lo que aprendí

- [Por ejemplo: validar la salida del modelo con reglas de negocio vale más que un prompt larguísimo.]
- [Por ejemplo: el "human in the loop" genera confianza en el cliente.]

## Próximos pasos

- [Publicación en TikTok cuando la app pase la auditoría.]
- [Más rubros en la demo.]

**Probalo:** [URL de la demo] · **Contacto:** [tu email o WhatsApp]
