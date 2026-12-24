"""Empaca los cuadros del cuaderno para la web: de blender/cuadros a public/cuaderno.

  python herramientas/empaca.py pasos --lado alta            los cambios de hoja, en AV1 y en H.264, más su tira de respaldo
  python herramientas/empaca.py quietas --lado alta          las hojas en reposo, con su profundidad y su versión ya pintada
  python herramientas/empaca.py pueblo | patas | apertura | dias
  python herramientas/empaca.py compartir                    las dos imágenes que salen al mandar una liga por WhatsApp
  … --solo portada-faro                                      nomás uno

Cada cuadro se guarda en gris y en tres pedazos: arriba cuánta luz hay (T), abajo de quién es (u y v), a la mitad de tamaño.
Así ningún video le embarra los colores, y el color se pone en la página (ver blender/revelado.py y src/cuaderno/tinte.js).
"""
import argparse, glob, json, os, subprocess, sys
import cv2, numpy as np

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0] = [os.path.join(RAIZ, 'blender'), os.path.join(RAIZ, 'herramientas')]
import revelado as rv
from cuadros import montado, exacto, lee

ap = argparse.ArgumentParser(); ap.add_argument('que'); ap.add_argument('--lado', default='alta'); ap.add_argument('--solo'); ap.add_argument('--cuadros', default=os.path.join(RAIZ, 'blender', 'cuadros')); ap.add_argument('--av1', type=int, default=34); ap.add_argument('--h264', type=int, default=25); ap.add_argument('--rapido', action='store_true', help='para probar: empaca en un momento y pesa más')
A = ap.parse_args(); DE = os.path.join(A.cuadros, A.lado); SALE = os.path.join(RAIZ, 'public', 'cuaderno', A.lado); os.makedirs(SALE, exist_ok=True)
HOJAS = ['portada', 'faro', 'globos', 'fondo', 'volcan', 'azotea', 'blanca', 'caja']; COLOR = dict(portada='naranja', faro='rosa', globos='purpura', fondo='azul', volcan='naranja', azotea='blanco', blanca='blanco', caja='naranja')


def ablanda(a):
    """El foco a través de la pared es una mancha de luz, no una figura: a los gajos de la MOD 02 les salía cuadrado."""
    l = a.sum(-1, keepdims=True); base = a * np.minimum(1, 2.2 / np.maximum(l, 1e-6)); de_mas = a - base
    return base + .22 * de_mas + .78 * cv2.GaussianBlur(de_mas, (0, 0), .0102 * min(a.shape[:2]))
def florece(c):
    """Lo muy claro se derrama, como en una foto de noche."""
    h, w = c.shape[:2]; m = min(h, w) / 720; al = np.minimum(np.maximum(c - 1.2, 0), 6); sale = c.copy()
    for r, q in ((5, .16), (18, .09), (60, .055), (150, .03)):
        k = max(1, int(r * m / 5)); x = cv2.resize(al, (w // k, h // k), interpolation=cv2.INTER_AREA) if k > 1 else al # lo muy difuminado no necesita todos sus pixeles
        x = cv2.GaussianBlur(x, (0, 0), r * m / k); sale += .8 * q * (cv2.resize(x, (w, h), interpolation=cv2.INTER_LINEAR) if k > 1 else x)
    return sale
def tres(a, w=None, h=None, foco=True):
    """De las tres luces al cuadro gris: T completa arriba, u y v a la mitad abajo. Sin foco, como de día, nada se derrama."""
    if foco: a = florece(ablanda(a))
    if w: a = cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA)
    h, w = a.shape[:2]; b = a.copy(); b[..., 2] *= rv.LUNA_G; l = b.sum(-1); T = rv.t_de(l)
    # de quién es la luz solo importa donde hay luz: se promedia pesándola, y lo oscuro toma lo de su vecino
    k = b + 1e-5 * np.array([1, 0, .0], np.float32); s = cv2.GaussianBlur(k, (0, 0), 1.0); s = cv2.resize(s, (w // 2, h // 2), interpolation=cv2.INTER_AREA); t = s.sum(-1) + 1e-6
    lejos = cv2.GaussianBlur(s, (0, 0), 9); p = np.clip(t / .004, 0, 1)[..., None]; s = s / t[..., None] * p + lejos / (lejos.sum(-1, keepdims=True) + 1e-6) * (1 - p)
    g = np.concatenate([T, np.concatenate([s[..., 1], s[..., 2]], 1)], 0); return g
def ocho(g, semilla=0):
    """A 8 bits, con un puntito de ruido para que los degradados no se vean en escalones."""
    r = np.random.default_rng(semilla); return (np.clip(g + (r.random(g.shape) - .5) / 255 * .9, 0, 1) * 255 + .5).astype(np.uint8)


def empareja(G):
    """Si unos cuadros se rindieron con más muestras que sus vecinos, alternados titilan. A cada uno se le deja la nitidez de los de junto."""
    h = G[0].shape[0] * 2 // 3; B = [cv2.GaussianBlur(g[:h], (0, 0), 1.5) for g in G]; E = np.array([np.abs(g[:h].astype(np.int16) - b).mean() for g, b in zip(G, B)]) + 1e-3
    for i in range(1, len(G) - 1):
        if (E[i] - E[i - 1]) * (E[i] - E[i + 1]) > 0: k = np.clip((E[i - 1] + 2 * E[i] + E[i + 1]) / 4 / E[i], .8, 1.25); G[i][:h] = np.clip(B[i] + (G[i][:h].astype(np.float32) - B[i]) * k + .5, 0, 255)
    return G


def cinta(nombre, cuadros, llave=60, fps=30, **mas):
    """Escribe nombre.av1.mp4 y nombre.h264.mp4. Lo que la página necesita saber de más va en su comentario."""
    h, w = cuadros[0].shape; h -= h % 2; w -= w % 2; crudo = b''.join(np.ascontiguousarray(c[:h, :w]).tobytes() for c in cuadros); pesos = {}
    base = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'gray', '-color_range', 'pc', '-s', f'{w}x{h}', '-r', str(fps), '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709']
    for f in ('av1', 'h264'):
        r = os.path.join(SALE, f'{nombre}.{f}.mp4')
        if f == 'av1': op = ['-c:v', 'libsvtav1', '-preset', '9' if A.rapido else '3', '-crf', str(A.av1), '-g', str(llave), '-svtav1-params', 'tune=0:film-grain=0:enable-overlays=0:scd=0:fast-decode=1:lookahead=32']
        else: op = ['-c:v', 'libx264', '-preset', 'veryfast' if A.rapido else 'veryslow', '-crf', str(A.h264), '-g', str(llave), '-bf', '0', '-refs', '3', '-tune', 'fastdecode', '-profile:v', 'high', '-x264-params', 'scenecut=0:deblock=0,0']
        subprocess.run(base + op + ['-map_metadata', '-1', '-fflags', '+bitexact', '-metadata', 'comment=' + json.dumps(mas, separators=(',', ':')), '-movflags', '+faststart', r], input=crudo, check=True, stderr=subprocess.DEVNULL); pesos[f] = os.path.getsize(r) // 1024
    return pesos
def webp(ruta, g, q): cv2.imwrite(ruta, g, [cv2.IMWRITE_WEBP_QUALITY, q]); return os.path.getsize(ruta) // 1024


if A.que == 'pasos':
    for a, b in zip(HOJAS, HOJAS[1:]):
        n = a + '-' + b; F = sorted(glob.glob(os.path.join(DE, n, '[0-9]*.png')))
        if (A.solo and A.solo != n) or len(F) < 30: continue
        if len(F) < 60: F = [f for f in F if int(os.path.basename(f)[:3]) % 2 == 0]
        G = [tres(montado(f)) for f in F]; p = cinta(n, [ocho(g, i) for i, g in enumerate(G)])
        # la tira: doce cuadros chiquitos en una sola foto, para lo que tarda la cinta en llegar y para quien no puede leerla
        w, h = (288, 576) if A.lado == 'alta' else (512, 288); C = [cv2.resize(G[round(i * (len(G) - 1) / 11)], (w, h * 3 // 2), interpolation=cv2.INTER_AREA) for i in range(12)]
        col = 6 if A.lado == 'alta' else 4; T = np.concatenate([np.concatenate(C[i:i+col], 1) for i in range(0, 12, col)], 0); print(A.lado, n, len(F), p, 'tira', webp(os.path.join(SALE, n + '.tira.webp'), ocho(T), 62), 'KB', flush=True)
elif A.que == 'quietas':
    for i, n in enumerate(HOJAS):
        f = os.path.join(DE, 'quieta', '%03d.png' % i)
        if (A.solo and A.solo != n) or not os.path.exists(f): continue
        a = lee(f); g = tres(a); k = webp(os.path.join(SALE, n + '.webp'), ocho(g), 80)
        def pinta(a, luna, sale):
            x = rv.revela(rv.empaca(florece(ablanda(a))), COLOR[n], luna=luna); r = np.random.default_rng(1); x = np.clip(x + (r.random(x.shape) - .5) / 255, 0, 1); m = (720 if A.lado == 'alta' else 1440) / x.shape[1]
            cv2.imwrite(os.path.join(SALE, sale), cv2.resize((x[..., ::-1] * 255 + .5).astype(np.uint8), None, fx=m, fy=m, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 72, cv2.IMWRITE_JPEG_OPTIMIZE, 1, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])
        pinta(a, .12, n + '.jpg')
        if n == 'blanca': b = a.copy(); b[..., :2] = 0; pinta(b, .46, 'blanca-noche.jpg') # con el foco apagado: es la página que no existe
        z = os.path.join(DE, 'fondo', '%03d.png' % i); d = 0
        if os.path.exists(z): d = webp(os.path.join(SALE, n + '.fondo.webp'), cv2.resize(cv2.imread(z, 0), None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA), 60)
        print(A.lado, n, 'quieta', k, 'KB, fondo', d, 'KB, foto', os.path.getsize(os.path.join(SALE, n + '.jpg')) // 1024, 'KB', flush=True)
elif A.que == 'pueblo':
    F = sorted(glob.glob(os.path.join(DE, 'pueblo', '[0-9]*.png'))); F = F if len(F) >= 40 else [f for f in F if int(os.path.basename(f)[:3]) % 2 == 0]; print(A.lado, 'pueblo', len(F), cinta('pueblo', [ocho(tres(lee(f)), i) for i, f in enumerate(F)])); q = os.path.join(DE, 'pueblo-quieto', '000.png')
    if os.path.exists(q): print(A.lado, 'pueblo ya parado', webp(os.path.join(SALE, 'pueblo.webp'), ocho(tres(lee(q))), 80), 'KB')
elif A.que == 'dias':
    for i, n in enumerate(HOJAS[1:6] + ['pueblo']):
        if A.solo and A.solo != n: continue
        F = sorted(glob.glob(os.path.join(DE, 'dia-' + n, '[0-9]*.png'))); q = os.path.join(DE, 'dia-quieta', '%03d.png' % (i + 1)); k = 0
        if os.path.exists(q): k = webp(os.path.join(SALE, n + '.dia.webp'), ocho(tres(rv.de_dia(lee(q)), foco=False)), 78)
        print(A.lado, n, 'de día', k, 'KB', len(F), cinta(n + '.dia', [ocho(tres(rv.de_dia(lee(f)), foco=False), 5) for f in F], llave=len(F)) if len(F) > 7 else '', flush=True)
elif A.que == 'patas':
    for n in HOJAS:
        d = os.path.join(DE, 'pata-' + n); F = sorted(glob.glob(os.path.join(d, '[0-9]*.png')))
        if (A.solo and A.solo != n) or not F: continue
        dice = json.load(open(os.path.join(d, 'donde.json'))); W, H = (864, 1728) if A.lado == 'alta' else (1728, 972); h, w = cv2.imread(F[0], -1).shape[:2]; x0, y0 = exacto(dice['rect'], W, H, w, h, n)
        w, h = w - w % 2, h - h % 2; print(A.lado, n, 'pata', len(F), cinta(n + '.pata', [ocho(tres(lee(f)[:h, :w]), 3) for f in F], llave=len(F), rect=[x0 / W, y0 / H, w / W, h / H], fps_=dice['fps']), flush=True)
elif A.que == 'apertura':
    d = os.path.join(DE, 'apertura'); F = sorted(glob.glob(os.path.join(d, '[0-9]*.png'))); N = [int(os.path.basename(f)[:3]) for f in F]; doble = len(F) > 200
    if not doble: F = [f for f, n in zip(F, N) if n % 2 == 0]; N = [n for n in N if n % 2 == 0]
    # cerrado, el cuaderno solo tiene la luna: se le sube la luz como lo haría el ojo, y al abrirse se le regresa
    def ojo(n): i = n / 2; return 5.0 if i < 26 else 1.0 if i < 76 else 1 + 4 * max(0, 1 - (i - 76) / 40)
    def uno(f, n, i): a = montado(f); a[..., 2] *= ojo(n); return ocho(tres(a), i)
    K = json.load(open(os.path.join(d, 'colores.json'))); G = empareja([uno(f, n, i) for i, (f, n) in enumerate(zip(F, N))])
    def sale(nombre, G, N, llave, fps): print(A.lado, nombre, len(G), cinta(nombre, G, llave=llave, colores=[[next(i for i, n in enumerate(N) if n >= k), c] for k, c in K], fps_=fps), flush=True)
    if doble: sale('apertura', G, N, 48, 48)
    sale('apertura.24', G[::2] if doble else G, N[::2] if doble else N, 24, 24) # para quien no tiene chip de video: la mitad de cuadros que leer
elif A.que == 'compartir':
    def corta(a, color, sale, luna=.12):
        x = rv.revela(rv.empaca(florece(ablanda(a))), color, luna=luna); r = np.random.default_rng(1); x = np.clip(x + (r.random(x.shape) - .5) / 255, 0, 1); h, w = x.shape[:2]; k = 1200 / w
        im = cv2.resize((x[..., ::-1] * 255 + .5).astype(np.uint8), None, fx=k, fy=k, interpolation=cv2.INTER_AREA); y = round((im.shape[0] - 630) * .62)
        cv2.imwrite(os.path.join(RAIZ, 'public', 'img', sale), im[y:y+630], [cv2.IMWRITE_JPEG_QUALITY, 84, cv2.IMWRITE_JPEG_OPTIMIZE, 1, cv2.IMWRITE_JPEG_PROGRESSIVE, 1]); print(sale, os.path.getsize(os.path.join(RAIZ, 'public', 'img', sale)) // 1024, 'KB')
    q = os.path.join(A.cuadros, 'ancha', 'quieta', '%03d.png'); corta(lee(q % 0), 'naranja', 'compartir.jpg')
    a = lee(q % 5); a[..., :2] = 0; corta(a, 'blanco', 'apagada.jpg', .46) # una lámpara apagada, con la pura luna: es la que ve quien recibe un regalo
