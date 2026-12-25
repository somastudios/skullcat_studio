"""¿Las lámparas del motor se parecen a las de las fotos? Recorta cada una de su foto, busca desde dónde se tomó y guarda las dos cosas en
pruebas/parecido.json. Con eso pruebas/parecido.mjs las pone una encima de la otra cada vez que se corren las pruebas.

  python herramientas/parecido.py [carpeta]      en la carpeta deja las fotos con la orilla del motor dibujada encima, para verlo

Se corre cuando cambie una en motor/modelos.js o haya una foto nueva. Pide numpy, scipy y opencv."""
import json, os, subprocess, sys
import cv2, numpy as np
from concurrent.futures import ProcessPoolExecutor
from scipy.optimize import minimize

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); NU, NV, Q = 72, 40, .5
# modelo, foto, la caja donde está (a 952 × 1270) y si se recorta por su luz (las naranjas brillan mucho más que la pared) o por su color
FOTOS = [('mod-01', 'mod01-rosa-completa', (318, 400, 620, 898), 0), ('mod-02', 'mod02-completa', (292, 400, 690, 850), 0), ('mod-03', 'mod03-azul-completa', (288, 396, 692, 858), 0),
         ('mod-04', 'mod04-naranja-completa', (190, 190, 780, 960), 195), ('mod-05', 'mod05-naranja-completa-1', (150, 430, 650, 850), 195), ('mod-05', 'mod05-naranja-completa-2', (235, 430, 715, 865), 195)]


def recorta(im, caja, umbral):
    x0, y0, x1, y1 = caja; w, h = x1 - x0, y1 - y0
    if umbral: z = np.zeros(im.shape[:2], np.uint8); z[y0:y1, x0:x1] = (cv2.GaussianBlur(im[..., 2].astype(np.float32), (0, 0), 1.2) > umbral)[y0:y1, x0:x1]; z = cv2.morphologyEx(z, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    else:
        m = np.full(im.shape[:2], cv2.GC_BGD, np.uint8); m[y0:y1, x0:x1] = cv2.GC_PR_BGD
        for a, b, q in ((.10, .06, cv2.GC_PR_FGD), (.24, .16, cv2.GC_FGD)): m[y0 + int(b * h):y1 - int(b * h), x0 + int(a * w):x1 - int(a * w)] = q
        cv2.setRNGSeed(1); cv2.grabCut((np.power(im / 255., 1 / 1.6) * 255).astype(np.uint8), m, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK); z = cv2.morphologyEx(((m == 1) | (m == 3)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))
    c = max(cv2.findContours(z, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea); return cv2.approxPolyDP(c, 1.0, True)[:, 0]


def proyecta(P, c):
    """c: cuántos pixeles mide un milímetro, hacia dónde está girada, desde qué tan arriba se ve, a cuántos milímetros, dónde cae su centro y qué tan chueca salió."""
    s, az, el, lejos, cx, cy, la = c; x = P[..., 0] * np.cos(az) + P[..., 2] * np.sin(az); z = P[..., 2] * np.cos(az) - P[..., 0] * np.sin(az); y = P[..., 1] * np.cos(el) - z * np.sin(el); z = P[..., 1] * np.sin(el) + z * np.cos(el)
    k = lejos / (lejos - z) * s; return np.stack([cx + x * k * np.cos(la) + y * k * np.sin(la), cy + x * k * np.sin(la) - y * k * np.cos(la)], -1)


def silueta(P, c, forma, q=Q):
    p = proyecta(P, c) * q; m = np.zeros((int(forma[0] * q), int(forma[1] * q)), np.uint8); d = np.roll(p, -1, 1)
    for t in np.round(np.stack([p[:-1], d[:-1], d[1:], p[1:]], 2).reshape(-1, 4, 2) * 8).astype(np.int32): cv2.fillConvexPoly(m, t, 1, shift=3)
    return m


def busca(x):
    modelo, foto, caja, umbral, P = x; P = np.array(P).reshape(NV + 1, NU, 3); P[..., 1] -= P[..., 1].mean(); im = cv2.resize(cv2.imread(os.path.join(RAIZ, 'public', 'fotos', foto + '.webp')), (952, 1270), interpolation=cv2.INTER_AREA); o = recorta(im, caja, umbral)
    m = np.zeros((int(1270 * Q), int(952 * Q)), np.uint8); cv2.fillPoly(m, [np.round(o * Q * 8).astype(np.int32)], 1, shift=3); x0, y0, w, h = cv2.boundingRect(o)
    cam = lambda v: (w / np.ptp(P[..., 0]) * (1 + v[0] * .03), v[1] * .2, .22 + v[2] * .08, 750 * np.exp(v[3] * .35), x0 + w / 2 + v[4] * 6, y0 + h / 2 + v[5] * 6, v[6] * .02)
    igual = lambda v: (lambda s: (s & m).sum() / (s | m).sum())(silueta(P, cam(v), im.shape)); mejor = (9,)
    for az in (-2.2, -.8, .6, 2.0):
        for d in (-.5, .7):
            r = minimize(lambda v: 1 - igual(v) + .0004 * v[3] ** 2, [0, az, 0, d, 0, 0, 0], method='Powell', options=dict(maxiter=6, xtol=.02, ftol=1e-5))
            if r.fun < mejor[0]: mejor = (r.fun, r.x)
    c = cam(mejor[1])
    if len(sys.argv) > 1: k = cv2.findContours(silueta(P, c, im.shape, 1), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]; v = (np.power(im / 255., 1 / 1.4) * 255).astype(np.uint8); cv2.drawContours(v, k, -1, (255, 255, 60), 2); os.makedirs(sys.argv[1], exist_ok=True); cv2.imwrite(os.path.join(sys.argv[1], foto + '.jpg'), v[y0 - 40:y0 + h + 60, max(0, x0 - 60):x0 + w + 60])
    return dict(modelo=modelo, foto=foto, igual=round(float(igual(mejor[1])), 4), camara=[round(float(v), 4) for v in c], orilla=o.tolist())


if __name__ == '__main__':
    M = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', "import { MODELOS, superficie } from './motor/index.js'; console.log(JSON.stringify(Object.fromEntries(MODELOS.map((m) => [m.id, Array.from(superficie(m.diseno, { nu: %d, nv: %d }).pos)]))))" % (NU, NV)], cwd=RAIZ))
    with ProcessPoolExecutor() as e: R = list(e.map(busca, [(*f, M[f[0]]) for f in FOTOS]))
    for r in R: print(r['modelo'], r['foto'], '%.1f %%' % (100 * r['igual']))
    open(os.path.join(RAIZ, 'pruebas', 'parecido.json'), 'w').write('[\n' + ',\n'.join('  ' + json.dumps(r, separators=(',', ':')) for r in R) + '\n]\n')
