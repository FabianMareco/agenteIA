# Música original · Reel Estilo Vallejos 2027 (v2.1)

Tres prompts para generar en **Suno** (modo *Custom*, con **Instrumental** activado). Los escribí con la skill *music-prompt*:
- los tags de estilo van en inglés y tienen menos de 180 caracteres;
- no llevan adjetivos valorativos;
- no nombran artistas (Suno los bloquea, y además no queremos imitar un tema existente).

La referencia a Quincy Jones está traducida a recursos concretos: big band con metales escritos en secciones, bajo eléctrico con groove, Rhodes, cuerdas de film score y sonido analógico de estudio.

## Mapa musical del reel (36,5 s)

| Tiempo | Imagen | Música |
|---|---|---|
| 0 – 5,4 | FIJAR / PONER EL CUERPO | Intro intrigante: Rhodes, cuerdas que crecen, hi-hat |
| 5,4 – 10 | Manuel Vallejos (archivo) | Entra el groove de bajo y batería |
| 10 – 21,5 | Transitar, Cecilia, transmisión | Banda completa: metales, percusión latina y acentos en los cortes |
| 21,5 – 27,5 | Telón y foto de Manuel | Baja la densidad: Rhodes, cuerdas y escobillas. Espacio para la cita |
| 27,5 – 36,5 | Placa final | Crescendo de metales y remate final limpio, sin fade out |

Suno genera temas de 2 a 4 minutos. **No hace falta que dure 36 s**: elijo los 36,5 s que mejor calcen, detecto el pulso y ajusto los cortes del reel a los acentos de la música.

## A · Jazz-funk bailable

**Style** (152 caracteres)
```
Jazz-funk, big band, buoyant, no vocals, 106 BPM, slap electric bass, tight live drums, punchy trumpet and sax section, Rhodes, congas, warm analog tape
```
**Por qué funciona:** `slap electric bass` es el tag que pone el cuerpo en movimiento; el resto lo viste.

## B · Jazz cinematográfico orquestal

**Style** (175 caracteres)
```
Cinematic orchestral jazz, suspenseful to triumphant, no vocals, 96 BPM swung, lush strings, muted trumpet, Rhodes, upright-to-electric bass, brushed drums, 70s film score mix
```
**Por qué funciona:** `suspenseful to triumphant` le da el arco (intriga → remate), y `70s film score mix` fija la época del sonido.

## C · Jazz teatral con metales protagonistas

**Style** (166 caracteres)
```
Theatrical jazz, brass-led big band, dramatic and playful, no vocals, 112 BPM, trombone and trumpet stabs, bari sax riffs, walking bass, timbales, live room recording
```
**Por qué funciona:** `trombone and trumpet stabs` son los golpes que van a coincidir con las palabras que entran a pantalla.

## Estructura (opcional)

Si tu versión de Suno deja escribir en el campo de letra con Instrumental activado, pegá esta estructura:
```
[Intro: Rhodes and strings, building]
[Groove: bass and drums enter]
[Full band: brass hits, latin percussion]
[Breakdown: Rhodes, soft strings, brushes]
[Finale: brass crescendo]
[Big band hit]
[End]
```

## Para que salga limpia

Si aparecen voces o tarareos, sumá al final del style: `no wordless vocals, no fade out`.

## Tu prompt largo

El prompt que escribiste también sirve tal cual: Suno acepta hasta 1000 caracteres en el estilo. Conviene sacarle las frases que no suenan, como "no generic corporate background music" o "irresistible", porque el modelo no sabe qué hacer con ellas; las exclusiones solo sirven para cosas que podrían aparecer en el audio. Es básicamente la opción A a 104 BPM.

## Qué necesito de vuelta

El archivo de la versión que elijas (WAV o MP3), subido a esta conversación. Con eso:
1. detecto el pulso;
2. ajusto los cortes y las entradas de texto a los acentos;
3. hago la mezcla final y renderizo el MP4 definitivo.
