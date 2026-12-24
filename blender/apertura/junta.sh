#!/usr/bin/env bash
# Pega los pedazos de la apertura con su sonido. Uso: bash blender/apertura/junta.sh
set -euo pipefail
aqui=$(cd "$(dirname "$0")" && pwd); de=${APERTURA:-$aqui/../datos/apertura}; web=$aqui/../../public/cuaderno/apertura.mp4
cd "$de"; ls a[0-9]*.mp4 | sort -V | sed "s/.*/file '&'/" > pedazos.txt
color="-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv"
# para la página: lo que cualquier teléfono abre, con su índice al principio para que empiece luego luego
ffmpeg -y -loglevel error -f concat -safe 0 -i pedazos.txt -i apertura.wav -vf "scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p" -c:v libx264 -preset veryslow -profile:v high -level 4.1 -crf "${CRF:-24}" -maxrate 5M -bufsize 8M -g 48 -bf 3 $color -c:a aac -b:a 128k -movflags +faststart -map_metadata -1 "$web"
# para mandarla
ffmpeg -y -loglevel error -f concat -safe 0 -i pedazos.txt -i apertura.wav -vf "scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p" -c:v libx264 -preset slow -profile:v high -crf 17 $color -c:a aac -b:a 192k -movflags +faststart -map_metadata -1 apertura-completa.mp4
ffprobe -v error -show_entries format=duration,size -of csv=p=0 "$web"
