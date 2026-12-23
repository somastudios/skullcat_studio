#!/bin/bash
# De los cuadros de Blender al video de la apertura. Uso: bash herramientas/pelicula.sh <carpeta de cuadros> <horizontal|vertical>
# Tres copias, para que cada aparato la lea con su chip de video y no le quite fuerza a la página:
#   .webm      AV1. La más ligera. El grano no viaja: se vuelve a poner al reproducir
#   .hevc.mp4  Para iPhone, iPad y Mac
#   .mp4       H.264. Para todo lo demás
set -e
C="$1/$2"; O=public/intro; L="$C/lista.txt"
{ echo "ffconcat version 1.0"; for p in sello boca anillos patas boquilla fila; do for f in "$C/$p"/[0-9]*.png; do echo "file '$p/$(basename "$f")'"; echo "duration 0.033333"; done; done; } > "$L"
echo "$(grep -c ^file "$L") cuadros"
E=(-y -loglevel error -nostdin -f concat -safe 0 -r 30 -i "$L")
BT=(-color_primaries bt709 -color_trc bt709 -colorspace bt709 -an)
# sin decirle la tabla, ffmpeg convierte con la de la tele vieja y todo se va tantito al naranja
M="scale=out_color_matrix=bt709:out_range=tv:flags=bicubic+accurate_rnd+full_chroma_int"
ffmpeg "${E[@]}" -vf "$M,format=yuv420p10le" -c:v libsvtav1 -preset 4 -crf "${AV1:-36}" -g 240 -svtav1-params "tune=0:film-grain=7:film-grain-denoise=1:enable-overlays=1" "${BT[@]}" "$O/$2.webm" &
ffmpeg "${E[@]}" -vf "hqdn3d=1.5:1:4:4,$M,format=yuv420p" -c:v libx265 -preset slow -crf "${HEVC:-27}" -tag:v hvc1 -x265-params "log-level=error:keyint=240:aq-mode=3" -movflags +faststart "${BT[@]}" "$O/$2.hevc.mp4" &
wait
ffmpeg "${E[@]}" -vf "hqdn3d=1.5:1:4:4,$M,format=yuv420p" -c:v libx264 -preset slower -crf "${H264:-25}" -aq-mode 3 -profile:v high -movflags +faststart "${BT[@]}" "$O/$2.mp4"
ls -l "$O" | awk -v t="$2" '$9 ~ t { printf "  %-22s %6.0f KB\n", $9, $5 / 1024 }'
