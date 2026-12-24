"""Empaca los cuadros del cuaderno para la web: de blender/cuadros a public/cuaderno.

  python herramientas/empaca.py vueltas --lado alta          pasar la hoja, de ida y de regreso
  python herramientas/empaca.py quietas --lado alta          las hojas en reposo, con su profundidad y su versión ya pintada
  python herramientas/empaca.py pueblo | patas | apertura | dias
  python herramientas/empaca.py compartir                    las dos imágenes que salen al mandar una liga por WhatsApp
  … --solo portada-faro                                      nomás uno

Cada cuadro se guarda en gris y en tres pedazos: cuánta luz hay (T), y de quién es (u y v) a la mitad de tamaño.
Así ningún video le embarra los colores, y el color se pone en la página (ver blender/revelado.py y src/cuaderno/tinte.js).

Lo que se mueve va a 60 cuadros por segundo, con su velocidad y su estela ya puestas: el teléfono nomás lo pasa de corrido, como un video.
Uno de cada dos cuadros se puede brincar sin que los demás lo noten, para los aparatos que no alcanzan a leer 60.
"""
import argparse, glob, json, os, subprocess, sys
import cv2, numpy as np

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0] = [os.path.join(RAIZ, 'blender'), os.path.join(RAIZ, 'herramientas')]
import revelado as rv
from cuadros import montado, exacto, lee, estela

ap = argparse.ArgumentParser(); ap.add_argument('que'); ap.add_argument('--lado', default='alta'); ap.add_argument('--solo'); ap.add_argument('--cuadros', default=os.path.join(RAIZ, 'blender', 'cuadros')); ap.add_argument('--h264', type=int, default=27); ap.add_argument('--rapido', action='store_true', help='para probar: empaca en un momento y pesa más')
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
    h, w = G[0].shape[0] - CARTA, G[0].shape[1] * 2 // 3; B = [cv2.GaussianBlur(g[:h, :w], (0, 0), 1.5) for g in G]; E = np.array([np.abs(g[:h, :w].astype(np.int16) - b).mean() for g, b in zip(G, B)]) + 1e-3
    for i in range(1, len(G) - 1):
        if (E[i] - E[i - 1]) * (E[i] - E[i + 1]) > 0: k = np.clip((E[i - 1] + 2 * E[i] + E[i + 1]) / 4 / E[i], .8, 1.25); G[i][:h, :w] = np.clip(B[i] + (G[i][:h, :w].astype(np.float32) - B[i]) * k + .5, 0, 255)
    return G


CARTA = 16 # renglones de abajo con dieciséis grises que ya se saben: con ellos la página ve cómo lee los videos este aparato, y lo corrige
CABEZA = 12 # los primeros cuadros van en su propio paquete: se dejan leídos desde antes, y son los que siguen al dedo
def de_lado(a, w, h, foco=True):
    """Un cuadro de cinta: T a la izquierda, u y v en una columna a la derecha y la carta abajo. Así acostado o parado cabe en 1080, que es lo que lee el chip de cualquier teléfono."""
    a = cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA if a.shape[1] > w else cv2.INTER_CUBIC); g = tres(np.maximum(a, 0), foco=foco); T, uv = g[:h], g[h:]; m = w // 2
    carta = (np.arange(w + m) * 16 // (w + m)) / 15
    return np.concatenate([np.concatenate([T, np.concatenate([uv[:, :m], uv[:, m:]], 0)], 1), np.repeat(carta[None], CARTA, 0)], 0)
MIDE = (720, 1440) if A.lado == 'alta' else (1280, 720)

def escribe(nombre, cuadros, op, fps, mas):
    h, w = cuadros[0].shape; h -= h % 2; w -= w % 2; r = os.path.join(SALE, nombre + '.mp4')
    base = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'gray', '-color_range', 'pc', '-s', f'{w}x{h}', '-r', str(fps), '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709']
    subprocess.run(base + ['-c:v', 'libx264', '-preset', 'veryfast' if A.rapido else 'veryslow', '-profile:v', 'high'] + op + ['-map_metadata', '-1', '-fflags', '+bitexact', '-metadata', 'comment=' + json.dumps(mas, separators=(',', ':')), '-movflags', '+faststart', r], input=b''.join(np.ascontiguousarray(c[:h, :w]).tobytes() for c in cuadros), check=True, stderr=subprocess.DEVNULL)
    return os.path.getsize(r) // 1024
def cinta(nombre, cuadros, cabeza=CABEZA, crf=None, **mas):
    """Lo que se pasa de corrido a 60. Uno sí y uno no son cuadros de los que nadie depende."""
    llaves = ['-force_key_frames', f'expr:eq(n,0)+eq(n,{cabeza})'] if cabeza else []
    return escribe(nombre, cuadros, ['-level', '4.2', '-crf', str(crf or A.h264), '-x264-params', 'keyint=9999:min-keyint=1:scenecut=0:bframes=1:b-adapt=0:b-pyramid=none:ref=3:aq-mode=3:deblock=-1,-1'] + llaves, 60, dict(alto=MIDE[1], **mas))
def vuelta_y_vuelta(nombre, cuadros, **mas):
    """Lo que se repite solo mientras ves la hoja. Es chico y se guarda completo."""
    return escribe(nombre, cuadros, ['-crf', '25', '-g', str(len(cuadros)), '-bf', '0', '-refs', '3', '-x264-params', 'scenecut=0:deblock=0,0'], 30, mas)
def webp(ruta, g, q): cv2.imwrite(ruta, g, [cv2.IMWRITE_WEBP_QUALITY, q]); return os.path.getsize(ruta) // 1024


def con_el_dedo(x): return (1 - (1 - x) ** 2.1) * .55 + x * x * (3 - 2 * x) * .45 # sale con el dedo, corre y se asienta
if A.que == 'vueltas':
    for a, b in zip(HOJAS, HOJAS[1:]):
        n = a + '-' + b; F = sorted(glob.glob(os.path.join(DE, n, '[0-9]*.png')))
        if (A.solo and A.solo != n) or len(F) < 60: continue
        for nombre, curva in ((n, con_el_dedo), (b + '-' + a, lambda x: 1 - con_el_dedo(x))):
            print(A.lado, nombre, cinta(nombre, [ocho(de_lado(c, *MIDE), i) for i, c in enumerate(estela(lambda i: montado(F[i]), len(F), 60, curva))]), 'KB', flush=True)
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
    F = sorted(glob.glob(os.path.join(DE, 'pueblo', '[0-9]*.png'))); print(A.lado, 'pueblo', len(F), cinta('pueblo', [ocho(de_lado(c, *MIDE), i) for i, c in enumerate(estela(lambda i: lee(F[i]), len(F), 78, lambda x: x))]), 'KB', flush=True); q = os.path.join(DE, 'pueblo-quieto', '000.png')
    if os.path.exists(q): print(A.lado, 'pueblo ya parado', webp(os.path.join(SALE, 'pueblo.webp'), ocho(tres(lee(q))), 80), 'KB')
elif A.que == 'dias':
    SEG, CAE = 1.8, 2.6 # cuánto tarda en entrar el sol y qué tan pronto se asienta. Son los mismos números de src/cuaderno/index.js
    def sale_el_sol(x): return (1 - np.exp(-CAE * SEG * x)) / (1 - np.exp(-CAE * SEG))
    for i, n in enumerate(HOJAS[1:6] + ['pueblo']):
        if A.solo and A.solo != n: continue
        F = sorted(glob.glob(os.path.join(DE, 'dia-' + n, '[0-9]*.png'))); q = os.path.join(DE, 'dia-quieta', '%03d.png' % (i + 1)); k = 0
        if os.path.exists(q): k = webp(os.path.join(SALE, n + '.dia.webp'), ocho(tres(rv.de_dia(lee(q)), foco=False)), 78)
        print(A.lado, n, 'de día', k, 'KB', len(F), cinta(n + '.dia', [ocho(de_lado(rv.de_dia(c), *MIDE, foco=False), j) for j, c in enumerate(estela(lambda i: lee(F[i]), len(F), round(SEG * 60), sale_el_sol, obturador=1.6, tomas=9))]) if len(F) > 7 else '', flush=True)
elif A.que == 'patas':
    for n in HOJAS:
        d = os.path.join(DE, 'pata-' + n); F = sorted(glob.glob(os.path.join(d, '[0-9]*.png')))
        if (A.solo and A.solo != n) or not F: continue
        dice = json.load(open(os.path.join(d, 'donde.json'))); W, H = (864, 1728) if A.lado == 'alta' else (1728, 972); h, w = cv2.imread(F[0], -1).shape[:2]; x0, y0 = exacto(dice['rect'], W, H, w, h, n)
        w, h = w - w % 4, h - h % 4; print(A.lado, n, 'pata', len(F), vuelta_y_vuelta(n + '.pata', [ocho(tres(lee(f)[:h, :w]), 3) for f in F], rect=[x0 / W, y0 / H, w / W, h / H], fps_=dice['fps']), 'KB', flush=True)
elif A.que == 'apertura':
    d = os.path.join(DE, 'apertura'); F = sorted(glob.glob(os.path.join(d, '[0-9]*.png'))); K = json.load(open(os.path.join(d, 'colores.json')))
    # cerrado, el cuaderno solo tiene la luna: se le sube la luz como lo haría el ojo, y al abrirse se le regresa
    def ojo(n): i = n / 2; return 5.0 if i < 26 else 1.0 if i < 76 else 1 + 4 * max(0, 1 - (i - 76) / 40)
    def uno(n): a = montado(F[n]); a[..., 2] *= ojo(n); return a
    G = empareja([ocho(de_lado(uno(n), *MIDE), n) for n in range(len(F))])
    print(A.lado, 'apertura', len(G), cinta('apertura', G, cabeza=0, crf=24, colores=K), 'KB', flush=True)
    # su primer cuadro, ya pintado: es lo que se ve desde el primer instante, mientras llega la película
    x = rv.revela(rv.empaca(florece(ablanda(uno(0)))), 'naranja', 'sello', luna=.12); r = np.random.default_rng(1); x = np.clip(x + (r.random(x.shape) - .5) / 255, 0, 1); m = (720 if A.lado == 'alta' else 1440) / x.shape[1]
    cv2.imwrite(os.path.join(SALE, 'apertura.jpg'), cv2.resize((x[..., ::-1] * 255 + .5).astype(np.uint8), None, fx=m, fy=m, interpolation=cv2.INTER_AREA if m < 1 else cv2.INTER_CUBIC), [cv2.IMWRITE_JPEG_QUALITY, 74, cv2.IMWRITE_JPEG_OPTIMIZE, 1, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])
elif A.que == 'compartir':
    def corta(a, color, sale, luna=.12):
        x = rv.revela(rv.empaca(florece(ablanda(a))), color, luna=luna); r = np.random.default_rng(1); x = np.clip(x + (r.random(x.shape) - .5) / 255, 0, 1); h, w = x.shape[:2]; k = 1200 / w
        im = cv2.resize((x[..., ::-1] * 255 + .5).astype(np.uint8), None, fx=k, fy=k, interpolation=cv2.INTER_AREA); y = round((im.shape[0] - 630) * .62)
        cv2.imwrite(os.path.join(RAIZ, 'public', 'img', sale), im[y:y+630], [cv2.IMWRITE_JPEG_QUALITY, 84, cv2.IMWRITE_JPEG_OPTIMIZE, 1, cv2.IMWRITE_JPEG_PROGRESSIVE, 1]); print(sale, os.path.getsize(os.path.join(RAIZ, 'public', 'img', sale)) // 1024, 'KB')
    q = os.path.join(A.cuadros, 'ancha', 'quieta', '%03d.png'); corta(lee(q % 0), 'naranja', 'compartir.jpg')
    a = lee(q % 5); a[..., :2] = 0; corta(a, 'blanco', 'apagada.jpg', .46) # una lámpara apagada, con la pura luna: es la que ve quien recibe un regalo
