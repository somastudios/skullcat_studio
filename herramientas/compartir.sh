#!/bin/bash
# Las imágenes que salen al mandar la liga por WhatsApp. Se sacan de la página misma. Uso: bash herramientas/compartir.sh
T=$(mktemp -d); cd "$(dirname "$0")/.."
QUITA="document.querySelectorAll('header nav, header button, header canvas, #pie-antes, #pie-despues, #pista, canvas:not(#escena), .salta').forEach(e=>{e.style.visibility='hidden';e.style.opacity=0}); const C=await import('/src/pagina/coreografia.js');"
LETRA="const t=document.querySelector('#titulo'); t.style.fontSize='92px'; t.style.maxWidth='7.4em';"
A="$QUITA $LETRA demo.app.mio=demo.L.PRIMERA; demo.app.dibujada=true; t.textContent='Dibuja una línea, se vuelve lámpara.'; demo.app.escena.pon(demo.L.PRIMERA,{ms:0}); demo.app.escena.imprime(1,{ya:true}); C.luz(true); await new Promise(r=>setTimeout(r,1500)); demo.app.escena.luz(true,{ya:true}); demo.ya()"
B="$QUITA $LETRA demo.app.escena.pon(demo.L.MODELOS[0].diseno,{ms:0}); demo.app.escena.imprime(1,{ya:true}); t.textContent='Te mandaron una lámpara.'; await new Promise(r=>setTimeout(r,600)); demo.ya()"
node herramientas/foto.mjs $T/a.png 1200x630 "/?quieto&ejemplo" "$A" 300 &
node herramientas/foto.mjs $T/b.png 1200x630 "/?quieto&ejemplo" "$B" 300 &
wait
python3 - "$T" <<'P'
import sys
from PIL import Image
for a, b in (('a', 'compartir'), ('b', 'apagada')):
    im = Image.open(f'{sys.argv[1]}/{a}.png').convert('RGB')
    im.save(f'public/img/{b}.jpg', quality=86, optimize=True, progressive=True)
    print(b, im.size)
P
rm -r "$T"
