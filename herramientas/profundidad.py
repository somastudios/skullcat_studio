"""Mapa de cerca y lejos para las fotos del estudio: la lámpara y la mesa adelante, la pared atrás.
Uso: python3 herramientas/profundidad.py      Necesita numpy y pillow."""
import glob, os
import numpy as np
from PIL import Image, ImageFilter
os.makedirs('public/fotos/hondo', exist_ok=True)
# Dónde está la lámpara en cada foto completa (izquierda, derecha, arriba, abajo; de 0 a 1), marcado a ojo
CAJA = {'mod01-gris-completa': (.385, .675, .325, .70), 'mod01-rosa-completa': (.355, .64, .34, .705), 'mod02-completa': (.305, .72, .345, .735), 'mod03-azul-completa': (.31, .705, .33, .76),
        'mod03-gris-completa': (.20, .72, .29, .85), 'mod04-naranja-completa': (.25, .77, .18, .84), 'mod05-naranja-completa-1': (.19, .64, .36, .82), 'mod05-naranja-completa-2': (.27, .715, .36, .81)}
borra = lambda a, r: np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)), float) / 255
for f in sorted(glob.glob('public/fotos/*.webp')):
    im = Image.open(f).convert('RGB').resize((300, 400)); a = np.asarray(im, float) / 255
    lum = a.max(-1); h, w = lum.shape; y, x = np.mgrid[0:h, 0:w]; y = y / h; x = x / w
    cerca = 'detalle' in f
    # lo que brilla es la lámpara; se rellena por dentro con un cierre generoso
    m = (borra(lum, 3) > np.quantile(lum, .70 if not cerca else .45)).astype(float)
    m = np.asarray(Image.fromarray((m * 255).astype('uint8')).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MedianFilter(7)), float) / 255
    if cerca:
        d = .30 + .45 * borra(m, 9) + .22 * borra(lum, 5) + .10 * (y - .5)
    else:
        x0, x1, y0, y1 = CAJA[os.path.basename(f)[:-5]]
        ex, ey = (x - (x0 + x1) / 2) / ((x1 - x0) / 2), (y - (y0 + y1) / 2) / ((y1 - y0) / 2)
        r = (np.abs(ex) ** 5 + np.abs(ey) ** 5) ** .2
        cuerpo = np.clip((1.04 - r) / .07, 0, 1) * (.80 + .20 * np.sqrt(np.clip(1 - ex ** 2, 0, 1))) # redonda: el centro queda más cerca
        mesa = np.clip((y - (y1 - .14)) / (1 - y1 + .14), 0, 1) ** .85 * .92
        d = np.maximum(np.maximum(.10 + mesa * .9, cuerpo * .86), .10)
        d = np.maximum(d, .34 * borra((lum < .045).astype(float) * (y > .12) * (y < .8) * ((x < x0) | (x > x1)), 6)) # las plantas
    d = borra(d, 3.2); d = (d - d.min()) / (d.max() - d.min() + 1e-6)
    Image.fromarray((d * 255).astype('uint8')).save('public/fotos/hondo/' + os.path.basename(f), quality=62, method=6)
print(sum(os.path.getsize(p) for p in glob.glob('public/fotos/hondo/*')) // 1024, 'KB')
