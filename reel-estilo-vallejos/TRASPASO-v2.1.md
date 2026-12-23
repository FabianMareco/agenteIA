# Traspaso · Reel Estilo Vallejos 2027 · v2.1

## Estado

- **Video:** completo y aprobado en lo visual. Revisión sin música: `renders/estilo-vallejos-2027-reel-9x16-v2.1-revision.mp4`, 1080×1920, 30 fps, 36,5 s.
- **Música:** pendiente. Hay que generarla con el plugin Creative Claw (Mureka) usando la **opción A** de `MUSICA-SUNO.md` (jazz-funk bailable, 106 BPM, instrumental).
- **Proyecto editable (9:16):** `prototipos/`. La versión 4:5 se regenera con `python3 tools/make_4x5.py`, desde `prototipos/`, y se escribe en `../publicacion-4x5/`.

## Línea de tiempo (index.html)

| Escena | Archivo | Inicio | Duración |
|---|---|---|---|
| FIJAR / PONER EL CUERPO | p1-tipografia | 0 | 5,4 |
| MANUEL VALLEJOS (archivo, recorte) | p2-legado | 5,4 | 4,6 |
| TRANSITAR (whip pan) | p3-transicion | 10,0 | 3,0 |
| Cecilia Guterman | p4-cecilia | 13,0 | 4,0 |
| Ella lo aprendió de él, hoy lo transmite (split) | p6-transmision | 17,0 | 4,5 |
| Telón de terciopelo, foto de Manuel y cita | p7-telon | 21,5 | 6,0 |
| Placa final con canal de Instagram y correo | p5-cierre | 27,5 | 9,0 |

## Lo que falta

1. Generar la música (opción A). Si sale más larga, elegir los 36,5 s que mejor calcen y cerrar con un remate limpio, sin fade out.
2. Detectar el pulso (`hyperframes beats`) y ajustar las entradas de texto y los cortes a los acentos, sin ralentizar escenas.
3. La música tiene que respirar en el telón (21,5–27,5) y crecer hacia el remate en el cierre.
4. Sumar el audio al `index.html`, chequear, renderizar el MP4 definitivo en 9:16, regenerar y renderizar el 4:5.

## Reglas del proyecto (no romper)

- Decir "Estilo", nunca "Método". No mencionar el Cubo Vallejos.
- Sin precios ni datos personales. El único contacto es `equipoestilovallejos@gmail.com`, en la placa final.
- CTA: "Unite al canal de difusión en Instagram".
- El material de clases es de la Cátedra Guterman (Técnica de la Danza Jazz I y II, UNA). No rotularlo como "clase de Manuel".
- Cecilia Guterman: "Discípula directa de Manuel Vallejos".
- No cambiar la cita: «Enseñarás a volar, pero no volarán tu vuelo».
- No inventar material histórico ni generar imágenes de Manuel. La única foto es `assets/src/manuel-foto.png`, aportada por el equipo.
- Tipografías:
  - Big Shoulders Display: títulos.
  - Archivo itálica: textos secundarios.
  - IBM Plex Mono: etiquetas.
  - EB Garamond itálica: la cita.
- Paleta: negro #0B0908, bordó #5E1621, dorado #D9A441, crema #F2E8D8.
- Cada vez que se cambie un video, aplicar el color con `tools/treat.sh`.
