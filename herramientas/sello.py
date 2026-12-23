"""Del sello en vector salen tres cosas: el SVG ligero, su silueta suave para la sombra y los lugares del gato de luz.
Uso: python3 herramientas/sello.py <sello.svg original>      Necesita numpy, pillow y svgpathtools no: lee solo M, C, L y Z."""
import json, math, re, sys
import numpy as np
from PIL import Image, ImageDraw

d = re.search(r' d="([^"]+)"', open(sys.argv[1]).read()).group(1)
tok = re.findall(r'[MCLZz]|-?\d*\.?\d+(?:e-?\d+)?', d)
rutas, i, cur, cmd = [], 0, None, None
while i < len(tok):
    if tok[i] in 'MCLZz':
        cmd = tok[i]; i += 1
        if cmd in 'Zz': continue
    if cmd == 'M':
        rutas.append([(float(tok[i]), float(tok[i+1]))]); i += 2; cmd = 'L'
    elif cmd == 'L':
        rutas[-1].append((float(tok[i]), float(tok[i+1]))); i += 2
    elif cmd == 'C':
        p0 = rutas[-1][-1]; c = [float(x) for x in tok[i:i+6]]; i += 6
        for k in range(1, 5):
            t = k / 4; u = 1 - t
            rutas[-1].append((u**3*p0[0]+3*u*u*t*c[0]+3*u*t*t*c[2]+t**3*c[4], u**3*p0[1]+3*u*u*t*c[1]+3*u*t*t*c[3]+t**3*c[5]))

def resume(P, e):
    if len(P) < 3: return P
    a, b = np.array(P[0]), np.array(P[-1]); ab = b - a; L = np.hypot(*ab)
    Q = np.array(P) - a
    dist = np.abs(ab[0]*Q[:,1]-ab[1]*Q[:,0])/L if L > 1e-6 else np.hypot(Q[:,0], Q[:,1])
    k = int(dist.argmax())
    if dist[k] <= e: return [P[0], P[-1]]
    return resume(P[:k+1], e)[:-1] + resume(P[k:], e)

sys.setrecursionlimit(20000)
def cerrada(R, e):
    m = len(R)//2
    return (resume(R[:m+1], e)[:-1] + resume(R[m:] + [R[0]], e))[:-1]
f = lambda v: ('%.1f' % v).rstrip('0').rstrip('.')
def trazo(e):
    s = ''
    for R in rutas:
        Q = cerrada(R, e)
        if len(Q) < 3: continue
        s += 'M' + 'L'.join(f(x)+' '+f(y) for x, y in Q) + 'Z'
    return s
fino = trazo(0.28)
open('public/img/sello.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 345" fill="#c62731" fill-rule="evenodd"><path d="{fino}"/></svg>')
open('src/comun/sello.js', 'w').write('/* Sale de herramientas/sello.py: el gato del estudio, en un solo trazo de 400 × 345. */\nexport const SELLO = ' + json.dumps(fino) + '\n')

# silueta: relleno parejo con huecos (regla par-impar), a 4x
E = 4; W, H = 400*E, 345*E
m = np.zeros((H, W), bool)
for R in rutas:
    im = Image.new('1', (W, H)); ImageDraw.Draw(im).polygon([(x*E, y*E) for x, y in R], fill=1)
    m ^= np.array(im)
# campo de distancias con dos barridos por renglón y columna (exacto en lo que importa: la orilla)
def edt(mask):
    INF = 1e9; h, w = mask.shape
    g = np.where(mask, 0, INF).astype(float)
    for y in range(1, h): g[y] = np.minimum(g[y], g[y-1] + 1)
    for y in range(h-2, -1, -1): g[y] = np.minimum(g[y], g[y+1] + 1)
    g2 = g*g; out = np.full_like(g2, INF); R = 90
    for dx in range(-R, R+1):
        s = np.full_like(g2, INF)
        if dx >= 0: s[:, :w-dx if dx else w] = g2[:, dx:]
        else: s[:, -dx:] = g2[:, :dx]
        out = np.minimum(out, s + dx*dx)
    return np.sqrt(out)
chico = np.array(Image.fromarray((m*255).astype('uint8')).resize((320, 276), Image.BOX)) > 127
lienzo = np.zeros((384, 384), bool); lienzo[54:330, 32:352] = chico
sd = edt(~lienzo) - edt(lienzo)
Image.fromarray(np.clip(128 + sd*4.2, 0, 255).astype('uint8')).resize((256, 256), Image.BICUBIC).save('public/img/gato-sd.png', optimize=True)

# lugares para las lámparas: repartidos parejo dentro del gato, lejos de las rayas del dibujo
rng = np.random.default_rng(11)
libre = edt(~m[::2, ::2]) / 2.0   # qué tan lejos está cada punto de la orilla del trazo
hh, ww = libre.shape
P = []
r = 8.3
celda = {}
def cabe(x, y, r):
    cx, cy = int(x//r), int(y//r)
    for a in range(cx-2, cx+3):
        for b in range(cy-2, cy+3):
            for (px, py) in celda.get((a, b), []):
                if (px-x)**2 + (py-y)**2 < r*r: return False
    return True
for _ in range(90000):
    x, y = rng.uniform(0, 400), rng.uniform(0, 345)
    if libre[min(hh-1, int(y*2)), min(ww-1, int(x*2))] < 1.7 or not cabe(x, y, r): continue
    P.append((x, y)); celda.setdefault((int(x//r), int(y//r)), []).append((x, y))
def zona(x, y):
    if (x-146)**2 + (y-164)**2 < 76**2: return 'ojo'
    if x > 300 and y > 268 or (x > 384 and y > 236): return 'colmillo'
    if x > 262 and y > 232: return 'diente'
    if x > 300: return 'nariz'
    if y > 215: return 'quijada'
    if y < 95: return 'frente'
    if x < 80: return 'nuca'
    return 'cachete'
# el orden en que se van prendiendo: del ojo hacia afuera, con algo de azar para que siempre se vea vivo
P.sort(key=lambda p: math.hypot(p[0]-146, p[1]-164) + rng.uniform(0, 260))
json.dump([[round(x, 1), round(y, 1), zona(x, y)] for x, y in P], open('datos/gato.json', 'w'), separators=(',', ':'))
from collections import Counter
print('svg', len(fino), 'lugares', len(P), Counter(zona(x, y) for x, y in P))
