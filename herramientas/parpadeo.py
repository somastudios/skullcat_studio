"""Busca cuadros que parpadearían: donde a algo se le pierde el dibujo de un cuadro al otro.

  python herramientas/parpadeo.py <carpeta con los cuadros> [cada cuántos]

Sigue el movimiento de un cuadro al siguiente y compara cuánta línea hay en cada pedazo. Si en uno se borró y en sus vecinos no, lo dice.
"""
import glob, os, sys
import cv2, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cuadros import con_lampara
D = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); D.setFinestScale(0)
b = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)


def lee(f):
    a = con_lampara(f); l = a[..., 0] + a[..., 1] + 3 * a[..., 2]; t = (l / (l + .4)) ** .6
    t = cv2.resize(t, (t.shape[1] // 2, t.shape[0] // 2), interpolation=cv2.INTER_AREA); return t, b(np.abs(t - b(t, 2.2)), 5)
def jala(im, f):
    h, w = f.shape[:2]; X, Y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); return cv2.remap(im, X + f[..., 0], Y + f[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
def falta(A, B):
    """Dónde B tiene dibujo y A no, en lo que se ve en los dos."""
    (ta, ea), (tb, eb) = A, B; g = lambda t: (np.clip(t, 0, 1) * 255).astype(np.uint8); f = D.calc(g(b(ta, 1)), g(b(tb, 1)), None); eb, tb = jala(eb, f), jala(tb, f)
    mismo = np.abs(b(ta, 4) - b(tb, 4)) < .09; m = (eb > .0085) & (ea < .42 * eb) & mismo; m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); n, _, q, c = cv2.connectedComponentsWithStats(m)
    return [(int(q[i, 4]), [round(float(v) / s, 2) for v, s in zip(c[i], ta.shape[::-1])]) for i in range(1, n) if q[i, 4] > 220]


if __name__ == '__main__':
    F = sorted(glob.glob(os.path.join(sys.argv[1], '[0-9]*.png'))); F = F[::int(sys.argv[2]) if len(sys.argv) > 2 else 1]; L = [None, None]; malos = 0
    I = [lee(f) for f in F[:2]]
    for k in range(1, len(F) - 1):
        I.append(lee(F[k + 1])); x, y, z = I[-3:]; I = I[-2:]
        p, q = falta(y, x), falta(y, z)
        # a este le falta lo que traen el de antes y el que sigue, en el mismo lugar
        j = [(n, c) for n, c in p if any(np.hypot(c[0] - c2[0], c[1] - c2[1]) < .06 for _, c2 in q)]
        if j: malos += 1; print(os.path.basename(F[k])[:3], ' '.join(f'{n}px en {c}' for n, c in sorted(j, reverse=True)[:4]), flush=True)
    print(sys.argv[1].split('cuadros/')[-1], len(F), 'cuadros,', malos, 'con algo que se borra')
