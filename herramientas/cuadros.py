"""Leer los cuadros que rinde Blender, ya con todo lo suyo montado. Lo usan empaca.py y parpadeo.py."""
import glob, json, os
import cv2, numpy as np


def lee(ruta): a = cv2.imread(ruta, -1)[..., ::-1].astype(np.float32) / 65535; return a ** 4 * 40
def exacto(rect, W, H, w, h, quien=''):
    """Blender recorta en pixeles enteros: el lugar exacto de un pedazo sale de ahí y no de lo que se le pidió, o la orilla se nota. Desde arriba a la izquierda."""
    rx, ry, rw, rh = rect; x0, x1, y0, y1 = [int(v + 1e-3) for v in (rx * W, (rx + rw) * W, (1 - ry - rh) * H, (1 - ry) * H)]
    if (x1 - x0, y1 - y0) != (w, h): print('ojo:', quien, 'mide', (w, h), 'y se esperaba', (x1 - x0, y1 - y0))
    return x0, H - y1
def montado(f):
    """Un cuadro con los pedazos de su segunda pasada montados encima, si los hay: los de `portada-faro` están en `portada-faro-lampara`, `portada-faro-letras`…"""
    a = lee(f)
    for d in sorted(glob.glob(os.path.dirname(f) + '-*')):
        g = os.path.join(d, os.path.basename(f)); z = os.path.join(d, 'donde.json')
        if not (os.path.exists(g) and os.path.exists(z)): continue
        c = lee(g); h, w = c.shape[:2]; x, y = exacto(json.load(open(z))['rect'], a.shape[1], a.shape[0], w, h, g); m = np.zeros((h, w), np.float32); m[9:-9, 9:-9] = 1; m = cv2.GaussianBlur(m, (0, 0), 3.2)[..., None]
        a[y:y+h, x:x+w] = a[y:y+h, x:x+w] * (1 - m) + c * m
    return a
def estela(lee, n, M, curva, obturador=.62, tomas=5):
    """De `n` cuadros rendidos a `M` que ya traen la velocidad y la estela de una cámara de verdad. `curva(t)`: por dónde va, de 0 a 1.
    Cada uno junta lo que pasó mientras el obturador estuvo abierto, y se junta en luz y no en pantalla: así lo claro deja más rastro que lo oscuro."""
    cerca = {}
    def en(i):
        if i not in cerca:
            for k in [k for k in cerca if abs(k - i) > 6]: cerca.pop(k)
            cerca[i] = lee(i)
        return cerca[i]
    for j in range(M):
        t = j / (M - 1); h = obturador / (M - 1) / 2; X = [t] if j in (0, M - 1) else [min(1, max(0, t + h * (2 * q / (tomas - 1) - 1))) for q in range(tomas)]; peso = {}
        for x in X:
            x = curva(x) * (n - 1); i = min(n - 1, int(x)); f = x - i; peso[i] = peso.get(i, 0) + 1 - f
            if f > 1e-6: peso[min(n - 1, i + 1)] = peso.get(min(n - 1, i + 1), 0) + f
        yield sum(en(i) * (w / len(X)) for i, w in sorted(peso.items()))
