# Prototipos · Etapa D (Vallejos Workshop 2027)

Cinco pruebas en vertical 1080×1920 a 30 fps, en secuencia (23 s). Preview: `../renders/prototipos-etapa-D.mp4`.

| # | Archivo | Tiempo | Qué prueba |
|---|---|---|---|
| 1 | `compositions/p1-tipografia.html` | 0–5,4 | FIJAR: freeze real en el pico del battement y palabra que se clava en 2 cuadros. PONER EL CUERPO: el grosor de la letra pasa de 100 a 900 mientras el cuerpo baja al piso |
| 2 | `compositions/p2-legado.html` | 5,4–10 | Archivo a lo ancho con el nombre por detrás de la bailarina (recorte de figura) |
| 3 | `compositions/p3-transicion.html` | 10–13 | Whip pan motivado por el giro (Deboules → tango), con TRANSITAR que llega estirado por la velocidad |
| 4 | `compositions/p4-cecilia.html` | 13–17 | Full-screen 9:16 desde material 848×480 (paneo de cabeza a pies) e identificación editorial |
| 5 | `compositions/p5-cierre.html` | 17–23 | Danza adentro de las letras, que después se llenan de crema; cierre con jerarquía |

## Recursos

- **Fuentes** (`assets/fonts`, licencia OFL, de github.com/google/fonts):
  - Big Shoulders Display, variable de 100 a 900.
  - Cormorant Garamond itálica, variable.
  - IBM Plex Mono Medium.
- **GSAP** local en `assets/vendor/gsap.min.js`.
- **Recortes de video:** `tools/prep.sh <carpeta de originales>` regenera `assets/src`. Es determinista (ffmpeg).
- **Recorte de figura del archivo:**
  1. `npx hyperframes remove-background assets/src/archivo.mp4 -o fg.webm`.
  2. Volcar los cuadros a PNG y limpiarlos con `python3 tools/clean_matte.py <entrada> <salida> 0.012`.
  3. Reencodar a VP9 con alfa y la etiqueta `ALPHA_MODE=1` en mayúsculas (sin esa etiqueta el render ignora la transparencia):
     `ffmpeg -framerate 30 -i out/%04d.png -c:v libvpx-vp9 -pix_fmt yuva420p -b:v 3M -auto-alt-ref 0 -metadata:s:v:0 ALPHA_MODE=1 archivo-fg-clean.webm`
- **Color:** `tools/treat.sh` aplica dos grades con media-treatment:
  - Archivo: vintage-wash con grano y artefactos de película.
  - Material actual: muted-editorial más cálido, con menos verde y grano suave.
