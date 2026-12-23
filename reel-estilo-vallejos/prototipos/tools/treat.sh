#!/bin/bash
# Grade de los prototipos: archivo diferenciado, material actual unificado.
HERE="$(cd "$(dirname "$0")/.." && pwd)"; L="$HERE/../../.claude/skills/hyperframes/scripts/plugin-cli.mjs"; cd "$HERE"
ARCH='{"preset":"vintage-wash","intensity":0.85,"details":{"grain":0.5,"grainSize":0.4,"vignette":0.45},"effects":{"filmArtifacts":0.55}}'
HOY='{"preset":"muted-editorial","intensity":0.6,"adjust":{"temperature":0.1,"tint":0.08,"contrast":0.12,"highlights":-0.25,"blacks":-0.08},"details":{"grain":0.22,"grainSize":0.3,"vignette":0.28}}'
t(){ node "$L" media-treatment --file "compositions/$1" --selector "$2" --grading "$3" --apply --json >/dev/null 2>&1 && echo "ok $2" || echo "FAIL $2"; }
t p2-legado.html "#p2-arch" "$ARCH"; t p2-legado.html "#p2-fg" "$ARCH"
for s in "p1-tipografia.html:#p1-fijar-v" "p1-tipografia.html:#p1-fijar-img" "p1-tipografia.html:#p1-cuerpo-v" "p3-transicion.html:#p3-giro" "p3-transicion.html:#p3-tango" "p4-cecilia.html:#p4-v" "p5-cierre.html:#p5-v"; do t "${s%%:*}" "${s#*:}" "$HOY"; done
t p6-transmision.html "#p6-arch" "$ARCH"; t p6-transmision.html "#p6-hoy" "$HOY"
FOTO='{"preset":"vintage-wash","intensity":0.35,"adjust":{"contrast":0.08,"blacks":-0.06},"details":{"grain":0.42,"grainSize":0.4,"vignette":0.35},"effects":{"filmArtifacts":0.25}}'
t p7-telon.html "#p7-foto" "$FOTO"
