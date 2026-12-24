"""Leer los cuadros que rinde Blender, ya con todo lo suyo montado. Lo usan empaca.py y parpadeo.py."""
import json, os
import cv2, numpy as np


def lee(ruta): a = cv2.imread(ruta, -1)[..., ::-1].astype(np.float32) / 65535; return a ** 4 * 40
def exacto(rect, W, H, w, h, quien=''):
    """Blender recorta en pixeles enteros: el lugar exacto de un pedazo sale de ahí y no de lo que se le pidió, o la orilla se nota. Desde arriba a la izquierda."""
    rx, ry, rw, rh = rect; x0, x1, y0, y1 = [int(v + 1e-3) for v in (rx * W, (rx + rw) * W, (1 - ry - rh) * H, (1 - ry) * H)]
    if (x1 - x0, y1 - y0) != (w, h): print('ojo:', quien, 'mide', (w, h), 'y se esperaba', (x1 - x0, y1 - y0))
    return x0, H - y1
def con_lampara(f):
    """Un cuadro de una vuelta, con su lámpara de la segunda pasada montada encima si la hay."""
    a = lee(f); d = os.path.dirname(f) + '-lampara'; g = os.path.join(d, os.path.basename(f))
    if not os.path.exists(g): return a
    c = lee(g); h, w = c.shape[:2]; x, y = exacto(json.load(open(os.path.join(d, 'donde.json')))['rect'], a.shape[1], a.shape[0], w, h, g); m = np.zeros((h, w), np.float32); m[9:-9, 9:-9] = 1; m = cv2.GaussianBlur(m, (0, 0), 3.2)[..., None]
    a[y:y+h, x:x+w] = a[y:y+h, x:x+w] * (1 - m) + c * m; return a
