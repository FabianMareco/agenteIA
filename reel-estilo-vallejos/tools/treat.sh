#!/bin/bash
HERE="$(cd "$(dirname "$0")/.." && pwd)"; L="$HERE/../.claude/skills/hyperframes/scripts/plugin-cli.mjs"
G='{"preset":"vintage-wash","intensity":0.85,"details":{"grain":0.45,"grainSize":0.35,"vignette":0.4},"effects":{"filmArtifacts":0.5}}'
for d in vertical horizontal; do cd "$HERE/$d"
 for pair in "hook:#hook-v1" "hoy:#hoy-arch" "cecilia:#cecilia-arch"; do f=${pair%%:*}; sel=${pair#*:}
  node $L media-treatment --file compositions/$f.html --selector "$sel" --grading "$G" --apply --json >/dev/null 2>&1 && echo "ok $d $sel" || echo "FAIL $d $sel"; done; done
