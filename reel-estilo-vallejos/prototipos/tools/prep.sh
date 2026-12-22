#!/bin/bash
# Prepara los recortes 9:16 de los prototipos a partir de los originales (deterministico).
set -e
U=${1:?carpeta de originales}; HERE="$(cd "$(dirname "$0")/.." && pwd)"; O="$HERE/assets/src"; mkdir -p "$O"
V="$HERE/../vertical/assets"
SC="fps=30,scale=1080:1920:flags=lanczos,unsharp=5:5:0.5,setsar=1"
enc(){ ffmpeg -v error -y "$@" -an -c:v libx264 -crf 15 -preset slow -pix_fmt yuv420p; }
# Archivo de Manuel a lo ancho (frame break), 4,8 s
enc -ss 0.2 -t 4.8 -i "$U"/*Manuel_Vallejos*.mp4 -vf "fps=30,scale=1080:-2:flags=lanczos,unsharp=5:5:0.4" "$O/archivo.mp4"
# FIJAR: battement vertical nativo, hasta el pico de la patada + still del pico
enc -ss 21.9 -t 1.2 -i "$V/battements-vertical.mp4" -vf "crop=477:848:1:0,$SC" "$O/fijar.mp4"
ffmpeg -v error -y -ss 23.1 -i "$V/battements-vertical.mp4" -frames:v 1 -vf "crop=477:848:1:0,scale=1080:1920:flags=lanczos,unsharp=5:5:0.5" "$O/fijar-pico.jpg"
# PONER EL CUERPO: tango, bajada al piso
enc -ss 16.6 -t 3.0 -i "$U"/*tango_across*.mp4 -vf "crop=270:480:50:0,$SC" "$O/cuerpo.mp4"
# WHIP: deboules, la bailarina gira hacia la derecha (recorte que la sigue)
enc -ss 0.2 -t 1.0 -i "$U"/*Deboules.mp4 -vf "crop=270:480:'min(250+380*t,578)':0,$SC" "$O/giro.mp4"
# CECILIA: paneo lento que recorre la elongacion de la cabeza a los pies
enc -ss 28.7 -t 4.0 -i "$U"/6625cd2e*.mp4 -vf "crop=270:480:'40+34*t':0,$SC" "$O/cecilia.mp4"
# TRANSMISION: Cecilia demostrando entre alumnas (mitad inferior del split)
enc -ss 6.0 -t 4.5 -i "$U"/41a978a3*.mp4 -vf "crop=540:480:'170+6*t':0,fps=30,scale=1080:960:flags=lanczos,unsharp=5:5:0.5,setsar=1" "$O/ensena.mp4"
echo listo
