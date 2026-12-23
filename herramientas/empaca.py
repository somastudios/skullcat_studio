"""Empaca los cuadros del cuaderno para la web: de blender/cuadros a public/cuaderno.

  python herramientas/empaca.py pasos --lado alta            los cambios de hoja, en AV1 y en H.264, más su tira de respaldo
  python herramientas/empaca.py quietas --lado alta          las hojas en reposo, con su profundidad y su versión ya pintada
  python herramientas/empaca.py pueblo | patas | apertura
  … --solo portada-faro                                      nomás uno

Cada cuadro se guarda en gris y en tres pedazos: arriba cuánta luz hay (T), abajo de quién es (u y v), a la mitad de tamaño.
Así ningún video le embarra los colores, y el color se pone en la página (ver blender/revelado.py y src/cuaderno/tinte.js).
"""
import argparse, base64, glob, json, os, struct, subprocess, sys
import cv2, numpy as np

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(RAIZ, 'blender'))
import revelado as rv

ap = argparse.ArgumentParser(); ap.add_argument('que'); ap.add_argument('--lado', default='alta'); ap.add_argument('--solo'); ap.add_argument('--cuadros', default=os.path.join(RAIZ, 'blender', 'cuadros')); ap.add_argument('--av1', type=int, default=34); ap.add_argument('--h264', type=int, default=25)
A = ap.parse_args(); DE = os.path.join(A.cuadros, A.lado); SALE = os.path.join(RAIZ, 'public', 'cuaderno', A.lado); os.makedirs(SALE, exist_ok=True); TMP = os.path.join(A.cuadros, 'tmp-%d' % os.getpid()); os.makedirs(TMP, exist_ok=True)
HOJAS = ['portada', 'faro', 'globos', 'fondo', 'volcan', 'azotea', 'blanca', 'caja']; COLOR = dict(portada='naranja', faro='rosa', globos='purpura', fondo='azul', volcan='naranja', azotea='blanco', blanca='blanco', caja='naranja')


def lee(ruta): a = cv2.imread(ruta, -1)[..., ::-1].astype(np.float32) / 65535; return a ** 4 * 40
def florece(c):
    """Lo muy claro se derrama, como en una foto de noche."""
    m = min(c.shape[:2]) / 720; al = np.minimum(np.maximum(c - 1.2, 0), 6)
    return c + .8 * sum(q * cv2.GaussianBlur(al, (0, 0), r * m) for r, q in ((5, .16), (18, .09), (60, .055), (150, .03)))
def tres(a, w=None, h=None):
    """De las tres luces al cuadro gris: T completa arriba, u y v a la mitad abajo."""
    a = florece(a)
    if w: a = cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA)
    h, w = a.shape[:2]; b = a.copy(); b[..., 2] *= rv.LUNA_G; l = b.sum(-1); T = rv.t_de(l)
    # de quién es la luz solo importa donde hay luz: se promedia pesándola, y lo oscuro toma lo de su vecino
    k = b + 1e-5 * np.array([1, 0, .0], np.float32); s = cv2.GaussianBlur(k, (0, 0), 1.0); s = cv2.resize(s, (w // 2, h // 2), interpolation=cv2.INTER_AREA); t = s.sum(-1) + 1e-6
    lejos = cv2.GaussianBlur(s, (0, 0), 9); p = np.clip(t / .004, 0, 1)[..., None]; s = s / t[..., None] * p + lejos / (lejos.sum(-1, keepdims=True) + 1e-6) * (1 - p)
    g = np.concatenate([T, np.concatenate([s[..., 1], s[..., 2]], 1)], 0); return g
def ocho(g, semilla=0):
    """A 8 bits, con un puntito de ruido para que los degradados no se vean en escalones."""
    r = np.random.default_rng(semilla); return (np.clip(g + (r.random(g.shape) - .5) / 255 * .9, 0, 1) * 255 + .5).astype(np.uint8)


def ivf(ruta):
    b = open(ruta, 'rb').read(); i = 32; L = []
    while i < len(b): n = struct.unpack('<I', b[i:i+4])[0]; L.append(b[i+12:i+12+n]); i += 12 + n
    return L
def anexo_b(ruta):
    """H.264 en crudo, partido por cuadro (cada uno empieza con su marca AUD)."""
    b = open(ruta, 'rb').read(); M = b'\x00\x00\x00\x01\x09'; P = [i for i in range(len(b) - 5) if b[i] == 0 and b[i:i+5] == M] if len(b) < 0 else []; i = b.find(M)
    while i >= 0: P.append(i); i = b.find(M, i + 5)
    return [b[x:y] for x, y in zip(P, P[1:] + [len(b)])]
def cinta(nombre, cuadros, llave=60, fps=30, **mas):
    """Escribe nombre.av1.cinta y nombre.h264.cinta."""
    h, w = cuadros[0].shape; h -= h % 2; w -= w % 2; crudo = b''.join(np.ascontiguousarray(c[:h, :w]).tobytes() for c in cuadros); pesos = {}
    base = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'gray', '-color_range', 'pc', '-s', f'{w}x{h}', '-r', str(fps), '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709']
    for f in ('av1', 'h264'):
        r = os.path.join(TMP, nombre + ('.ivf' if f == 'av1' else '.h264'))
        if f == 'av1': op = ['-c:v', 'libsvtav1', '-preset', '3', '-crf', str(A.av1), '-g', str(llave), '-svtav1-params', 'tune=0:film-grain=0:enable-overlays=0:scd=0:fast-decode=1:lookahead=32']
        else: op = ['-c:v', 'libx264', '-preset', 'veryslow', '-crf', str(A.h264), '-g', str(llave), '-bf', '0', '-refs', '3', '-tune', 'fastdecode', '-profile:v', 'high', '-x264-params', 'aud=1:scenecut=0:repeat-headers=1:deblock=0,0']
        subprocess.run(base + op + [r], input=crudo, check=True); T = ivf(r) if f == 'av1' else anexo_b(r); assert len(T) == len(cuadros), (f, len(T), len(cuadros))
        if f == 'av1': codec = 'av01.0.%s.08' % ('08M' if w * h <= 2228224 else '12M')
        else: i = T[0].find(b'\x67'); codec = 'avc1.%02x%02x%02x' % tuple(T[0][i+1:i+4])
        fi = dict(codec=codec, ancho=w, alto=h, n=len(T), llaves=[i for i in range(len(T)) if i % llave == 0], pesos=[len(x) for x in T], **mas); j = json.dumps(fi, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
        sal = os.path.join(SALE, f'{nombre}.{f}.cinta'); open(sal, 'wb').write(b'SKC1' + struct.pack('<I', len(j)) + j + b''.join(T)); pesos[f] = os.path.getsize(sal) // 1024
    return pesos
def webp(ruta, g, q): cv2.imwrite(ruta, g, [cv2.IMWRITE_WEBP_QUALITY, q]); return os.path.getsize(ruta) // 1024


if A.que == 'pasos':
    for a, b in zip(HOJAS, HOJAS[1:]):
        n = a + '-' + b; F = sorted(glob.glob(os.path.join(DE, n, '[0-9]*.png')))
        if (A.solo and A.solo != n) or len(F) < 30: continue
        if len(F) < 60: F = [f for f in F if int(os.path.basename(f)[:3]) % 2 == 0]
        G = [tres(lee(f)) for f in F]; p = cinta(n, [ocho(g, i) for i, g in enumerate(G)])
        # la tira: doce cuadros chiquitos en una sola foto, para lo que tarda la cinta en llegar y para quien no puede leerla
        w, h = (288, 576) if A.lado == 'alta' else (512, 288); C = [cv2.resize(G[round(i * (len(G) - 1) / 11)], (w, h * 3 // 2), interpolation=cv2.INTER_AREA) for i in range(12)]
        col = 6 if A.lado == 'alta' else 4; T = np.concatenate([np.concatenate(C[i:i+col], 1) for i in range(0, 12, col)], 0); print(A.lado, n, len(F), p, 'tira', webp(os.path.join(SALE, n + '.tira.webp'), ocho(T), 62), 'KB', flush=True)
elif A.que == 'quietas':
    for i, n in enumerate(HOJAS):
        f = os.path.join(DE, 'quieta', '%03d.png' % i)
        if (A.solo and A.solo != n) or not os.path.exists(f): continue
        a = lee(f); g = tres(a); k = webp(os.path.join(SALE, n + '.webp'), ocho(g), 80)
        x = rv.revela(rv.empaca(florece(a)), COLOR[n], luna=.12); r = np.random.default_rng(1); x = np.clip(x + (r.random(x.shape) - .5) / 255, 0, 1); h, w = x.shape[:2]; m = 720 / w if A.lado == 'alta' else 1440 / w
        im = cv2.resize((x[..., ::-1] * 255 + .5).astype(np.uint8), None, fx=m, fy=m, interpolation=cv2.INTER_AREA); cv2.imwrite(os.path.join(SALE, n + '.jpg'), im, [cv2.IMWRITE_JPEG_QUALITY, 72, cv2.IMWRITE_JPEG_OPTIMIZE, 1, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])
        z = os.path.join(DE, 'fondo', '%03d.png' % i); d = 0
        if os.path.exists(z): d = webp(os.path.join(SALE, n + '.fondo.webp'), cv2.resize(cv2.imread(z, 0), None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA), 60)
        print(A.lado, n, 'quieta', k, 'KB, fondo', d, 'KB, foto', os.path.getsize(os.path.join(SALE, n + '.jpg')) // 1024, 'KB', flush=True)
elif A.que == 'pueblo':
    F = sorted(glob.glob(os.path.join(DE, 'pueblo', '[0-9]*.png'))); print(A.lado, 'pueblo', len(F), cinta('pueblo', [ocho(tres(lee(f)), i) for i, f in enumerate(F)]))
elif A.que == 'patas':
    for n in HOJAS:
        d = os.path.join(DE, 'pata-' + n); F = sorted(glob.glob(os.path.join(d, '[0-9]*.png')))
        if (A.solo and A.solo != n) or not F: continue
        rect = json.load(open(os.path.join(d, 'donde.json'))); print(A.lado, n, 'pata', len(F), cinta(n + '.pata', [ocho(tres(lee(f)), 3) for f in F], llave=len(F), rect=rect['rect'], fps_=rect['fps']), flush=True)
elif A.que == 'apertura':
    F = sorted(glob.glob(os.path.join(DE, 'apertura', '[0-9]*.png'))); print(A.lado, 'apertura', len(F), cinta('apertura', [ocho(tres(lee(f)), i) for i, f in enumerate(F)], llave=48))
subprocess.run(['rm', '-r', TMP])
