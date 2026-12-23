#!/bin/bash
# De los cuadros de Blender al video de la intro. Uso: bash herramientas/pelicula.sh <carpeta de cuadros> <horizontal|vertical>
# AV1 para casi todos (el grano se sintetiza al reproducir, no pesa) y H.264 para lo que no lo lee.
set -e
C="$1/$2"; O=public/intro
ffmpeg -y -loglevel error -nostdin -framerate 24 -i "$C/%04d.png" -vf "format=yuv420p10le" -c:v libsvtav1 -preset 5 -crf 25 -g 132 -svtav1-params "tune=0:film-grain=9:film-grain-denoise=0" -color_primaries bt709 -color_trc bt709 -colorspace bt709 -an "$O/$2.webm"
ffmpeg -y -loglevel error -nostdin -framerate 24 -i "$C/%04d.png" -vf "noise=alls=3:allf=t,format=yuv420p" -c:v libx264 -preset slower -crf 21.5 -profile:v high -movflags +faststart -color_primaries bt709 -color_trc bt709 -colorspace bt709 -an "$O/$2.mp4"
ls -l "$O"
