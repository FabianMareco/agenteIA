# Banda sonora · alternativas para evaluación (Sonilo)

Todas las pistas fueron generadas con Sonilo, una por llamada y dentro de las pruebas gratis de la cuenta. Son instrumentales, originales y con licencia comercial de Sonilo.

- Análisis previo del video: `sonilo-analisis.json`.
- Tramos usados en cada pedido: `segments-A.json`, `segments-B.json` y `segments-C.json`.

| Opción | Archivo | Cómo se generó | Duración | Volumen |
|---|---|---|---|---|
| A · Jazz-funk dinámico | `A-jazz-funk-dinamico.wav` | **video-to-music**: lee los cortes del render v2.1, con tramos | 36,59 s | −11,5 LUFS, pico 0 dBFS |
| B · Jazz cinematográfico orquestal | `B-jazz-cinematografico.wav` | text-to-music con tramos, 37 s | 36,97 s | −14 LUFS, pico −1 dBFS |
| C · Jazz teatral con metales | `C-jazz-teatral-metales.wav` | text-to-music con tramos, 37 s | 36,97 s | −14 LUFS, pico −2,3 dBFS |

Las tres tienen una muestra con la imagen en `renders/musica-evaluacion/previa-*.mp4`. Esas muestras no reemplazan el render aprobado.

## Lo que mostró la medición de energía

- **A:** pareja de punta a punta y muy fuerte. No baja sola en el telón (21,5–27,5).
- **B:** baja algo después de los 18 s, pero **termina con un fundido** (desde los 33,5 s) y no con un golpe final.
- **C:** tiene un corte con silencio a los ~32,5 s, vuelve a entrar y termina con un golpe hacia los 35,5 s. Tampoco baja sola en el telón.

## Qué se corrige en la integración (etapa 4)

- Automatización de volumen para que la música respire en el telón y la cita, y crezca a los 26,5–27,5.
- Recorte exacto a 36,5 s con un golpe final limpio.
- Limitador para no saturar.
- La pista de audio queda separada en el proyecto HyperFrames, para poder seguir editándola.
