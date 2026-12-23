"""Genera la versión publicación 4:5 (1080x1350) a partir del proyecto vertical.
Uso: python3 tools/make_4x5.py   (desde prototipos/). Escribe ../publicacion-4x5/.
Los videos 9:16 se recortan al centro (object-fit: cover); los textos suben 200 px
porque el feed no tiene la interfaz del reel encima. Las assets se copian (sin las fuentes candidatas)."""
import os, re, shutil
SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DST = os.path.join(os.path.dirname(SRC), "publicacion-4x5")
SHIFT, H = 200, 1350
os.makedirs(os.path.join(DST, "compositions"), exist_ok=True)
for f in ("package.json", "hyperframes.json", "CLAUDE.md", "AGENTS.md"):
    if os.path.exists(os.path.join(SRC, f)): shutil.copy(os.path.join(SRC, f), DST)
open(os.path.join(DST, "meta.json"), "w").write('{"id":"publicacion-4x5","name":"publicacion-4x5"}\n')
A = os.path.join(DST, "assets")
if os.path.islink(A): os.unlink(A)
shutil.copytree(os.path.join(SRC, "assets"), A, dirs_exist_ok=True,
                ignore=shutil.ignore_patterns("candidatas"))   # el renderizador no sigue enlaces

def fix(s, name=""):
    # Desplazamiento vertical por escena: el telón queda igual (el texto va debajo de la bambalina)
    # y el cierre sube parejo 80 px para quedar centrado en 1350.
    shift, minimo = {"p7-telon": (0, 300), "p5-cierre": (80, 250)}.get(os.path.basename(name)[:-5], (SHIFT, 300))
    s = s.replace('data-height="1920"', f'data-height="{H}"')
    s = s.replace('content="width=1080, height=1920"', f'content="width=1080, height={H}"')
    s = s.replace('html, body { width: 1080px; height: 1920px;', f'html, body {{ width: 1080px; height: {H}px;')
    s = s.replace("top:1700px", "top:1230px")                      # esquinas inferiores de FIJAR
    s = s.replace("top: -1000px", f"top: {-1000 - shift}px")       # video adentro de ESTILO VALLEJOS (p5)
    s = re.sub(r"(#p3-[a-z-]+[^}]*?)height: 1920px", lambda m: m.group(1) + f"height: {H}px", s)
    s = re.sub(r"top: ?(\d+)px", lambda m: m.group(0) if int(m.group(1)) < minimo or int(m.group(1)) == 1230
               else m.group(0).replace(m.group(1), str(int(m.group(1)) - shift)), s)
    return s

for name in ["index.html"] + ["compositions/" + c for c in sorted(os.listdir(os.path.join(SRC, "compositions"))) if c.endswith(".html")]:
    s = open(os.path.join(SRC, name)).read()
    open(os.path.join(DST, name), "w").write(fix(s, name))
print("ok", DST)
