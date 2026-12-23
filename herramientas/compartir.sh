#!/bin/bash
# Las imágenes que salen al mandar una liga por WhatsApp. Necesita el servidor de desarrollo corriendo.
#   bash herramientas/compartir.sh                    apagada.jpg, la de un regalo: sale de la página misma
#   bash herramientas/compartir.sh <cuadro.png>       y compartir.jpg, la del sitio: es un cuadro de la película, con más calidad
#     python blender/pelicula.py --toma horizontal --plano fila --cuadros 42-42 --escala 100 --muestras 36 --salida <carpeta>
T=$(mktemp -d); cd "$(dirname "$0")/.."
# otro modo que no sea «normal», para que la página no la regrese a su lugar cuando lleguen los datos
PONE="demo.app.modo='foto'; document.querySelectorAll('header nav, header button, header canvas, #pie-antes, #pie-despues, #pista, canvas:not(#escena), .salta').forEach(e=>{e.style.visibility='hidden';e.style.opacity=0}); const t=document.querySelector('#titulo'); t.style.fontSize='92px'; t.style.maxWidth='7.4em'; demo.app.escena.pon(demo.L.MODELOS[0].diseno,{ms:0}); demo.app.escena.imprime(1,{ya:true}); t.textContent='Te mandaron una lámpara.'; await new Promise(r=>setTimeout(r,600)); demo.ya()"
node herramientas/foto.mjs "$T/b.png" 1200x630 "/?quieto&ejemplo" "$PONE" 300
python3 - "$T" "$1" <<'P'
import sys
from PIL import Image
def guarda(im, n): im.save(f'public/img/{n}.jpg', quality=86, optimize=True, progressive=True); print(n, im.size)
guarda(Image.open(f'{sys.argv[1]}/b.png').convert('RGB'), 'apagada')
if sys.argv[2]:
    i = Image.open(sys.argv[2]).convert('RGB'); w, h = i.size; a = round(w * 630 / 1200)
    guarda(i.crop((0, (h - a) // 2, w, (h - a) // 2 + a)).resize((1200, 630), Image.LANCZOS), 'compartir')
P
rm -r "$T"
