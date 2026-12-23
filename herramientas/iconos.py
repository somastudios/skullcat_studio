"""Los iconos de la página y del panel, desde el sello. Uso: python3 herramientas/iconos.py"""
import math
from PIL import Image, ImageDraw, ImageFilter
from pathlib import Path
import numpy as np

raiz = Path(__file__).resolve().parent.parent
sd = Image.open(raiz / 'public/img/gato-sd.png').convert('L')

def icono(n):
    k = n * 2
    # fondo de noche con la lámpara prendida detrás del gato
    y, x = np.mgrid[0:k, 0:k] / k - 0.5
    r = np.hypot(x * 1.05, y + 0.04)
    luz = np.clip(1 - r / 0.62, 0, 1) ** 1.7
    base = np.array([23, 13, 8]) / 255
    c = base[None, None] + luz[..., None] * (np.array([300, 158, 52]) / 255)[None, None]
    c = np.clip(c, 0, 1) ** 0.92
    im = Image.fromarray((c * 255).astype('uint8'), 'RGB')
    t = int(k * 0.74)
    m = np.asarray(sd.resize((t, t), Image.LANCZOS)).astype(float) / 255
    m = np.clip((m - 0.5) * t / 26 + 0.5, 0, 1)
    gato = Image.new('RGB', (t, t), (20, 8, 4))
    im.paste(gato, ((k - t) // 2, (k - t) // 2), Image.fromarray((m * 255).astype('uint8'), 'L'))
    return im.resize((n, n), Image.LANCZOS)

for n in (180, 192, 512):
    icono(n).save(raiz / f'public/img/icono-{n}.png', optimize=True)
print('listos')
