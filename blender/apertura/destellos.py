"""Cuenta los destellos de un video con la regla de WCAG 2.3.1: más de tres en un segundo, en más de la cuarta parte de lo que
se abarca de un vistazo, le puede hacer daño a alguien con epilepsia. En un teléfono esa cuarta parte es cerca del 6 % de la pantalla.

Se cuenta de dos modos. Punto por punto, que es el más estricto pero también cuenta como destello una raya que pasa. Y por zonas del
tamaño de un vistazo: ahí solo cuenta si un cuarto de la zona sube o baja junto, que es lo que hace daño. Con la luz se exigen los dos;
con el rojo, que brinca con cualquier cosa que se mueva, el de zonas.

  python destellos.py video.mp4
"""
import subprocess, sys
import numpy as np

AREA = .058  # 21 824 pixeles de una pantalla de 412 × 915
w, h = 108, 192


def cuadros(ruta):
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', ruta, '-vf', f'scale={w}:{h}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE, check=True)
    return np.frombuffer(p.stdout, np.uint8).reshape(-1, h, w, 3).astype(np.float32) / 255


def cambios(v, tope, oscuro=None):
    """Por cada pixel y cada cuadro, si ahí se completó un cambio de más de `tope` en sentido contrario al anterior."""
    alto = bajo = v[0]; va = np.zeros(v[0].shape, int); C = np.zeros(v.shape, bool)
    for i in range(1, len(v)):
        x = v[i]
        alto, bajo = np.maximum(alto, x), np.minimum(bajo, x)
        baja = (alto - x >= tope) & (va != -1); sube = (x - bajo >= tope) & (va != 1)
        if oscuro is not None: baja &= x < oscuro; sube &= bajo < oscuro
        C[i] = baja | sube; va = np.where(baja, -1, np.where(sube, 1, va))
        alto = np.where(baja | ((va == -1) & (x < bajo + 1e-6)), x, alto); bajo = np.where(sube | ((va == 1) & (x > alto - 1e-6)), x, bajo)
    return C


def peor(C, fps):
    """El segundo con más destellos: cuántos hay en el 6 % de la pantalla que más parpadea, y cuánta pantalla se pasa de tres."""
    n = int(round(fps)); S = np.concatenate([np.zeros((1, h, w), int), np.cumsum(C, 0)]); r = []
    for i in range(max(1, len(C) - n + 1)):
        q = (S[min(len(C), i + n)] - S[i]) / 2; r.append((float(np.quantile(q, 1 - AREA)), float((q > 3).mean()), i / fps))
    return max(r)


def zonas(v, tope, fps, oscuro=None):
    """Los destellos por segundo en la peor zona: cambios parejos de por lo menos un cuarto de ella, uno para arriba y otro para abajo."""
    a, b = int(w * .75), int(h * .34); m = (0, 0.0)
    for y in np.linspace(0, h - b, 7).astype(int):
        for x in (0, (w - a) // 2, w - a):
            z = v[:, y:y+b, x:x+a]; va, T = 0, []; base = z[0].copy()
            for i in range(1, len(z)):
                d = z[i] - base; ok = np.minimum(z[i], base) < oscuro if oscuro is not None else np.ones_like(d, bool)
                sube, baja = float(((d >= tope) & ok).mean()), float(((d <= -tope) & ok).mean()); s = 1 if sube - baja >= .25 else -1 if baja - sube >= .25 else 0
                if s and s != va: va = s; T.append(i); base = z[i].copy()
                elif s: base = z[i].copy() # sigue para el mismo lado
                elif i - (T[-1] if T else 0) > fps / 3: base = z[i].copy() # lo que cambia despacio no es destello
            for k, t in enumerate(T): m = max(m, (sum(t <= q < t + fps for q in T) / 2, t / fps))
    return m


if __name__ == '__main__':
    ruta = sys.argv[1]; a, b = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', ruta], capture_output=True, text=True).stdout.strip().strip(',').split('/'); fps = int(a) / int(b)
    I = cuadros(ruta); L = np.where(I <= .04045, I / 12.92, ((I + .055) / 1.055) ** 2.4); Y = L @ np.float32([.2126, .7152, .0722]); mal = False
    rojo = np.maximum(L[..., 0] - L[..., 1] - L[..., 2], 0) * 320 * (L[..., 0] / np.maximum(L.sum(-1), 1e-4) >= .8)
    for que, v, tope, oscuro in (('de luz', Y, .1, .8), ('de rojo', rojo, 20, None)):
        n, area, t = peor(cambios(v, tope, oscuro), fps); z, tz = zonas(v, tope, fps, oscuro); mal |= z > 3 or (oscuro is not None and area > AREA)
        print(f'destellos {que}: por zonas, {z:.1f} en el peor segundo ({tz:.1f}). Punto por punto, {n:.1f} ({t:.1f}), y {area * 100:.1f} % de la pantalla se pasa de 3')
    print('SE PASA' if mal else 'Queda dentro del límite'); sys.exit(mal)
