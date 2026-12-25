"""Empaca las hojas del cuaderno para la web: de lo que rinde blender/rinde.py a public/cuaderno.

  python herramientas/empaca.py fotos --de blender/datos/hojas --lado alta     cada hoja, su foto de arranque y qué tan lejos está cada cosa
  python herramientas/empaca.py cables --de blender/datos/hojas                 por dónde pasa el cable en cada una, a src/cuaderno/cables.js
  python herramientas/empaca.py compartir --de blender/datos/hojas              las imágenes que salen al mandar una liga
  … --solo portada                                                              nomás una

Cada foto se guarda en gris y en tres pedazos: cuánta luz hay (T, arriba), y abajo de quién es, a la mitad de tamaño: qué parte es de la lámpara
misma (u) y qué parte de la luna (v). El color se le pone en la página: ver blender/revelado.py y src/cuaderno/tinte.js.
"""
import argparse, glob, json, os, sys
import cv2, numpy as np

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0] = [os.path.join(RAIZ, 'blender')]
import revelado as rv

ap = argparse.ArgumentParser(); ap.add_argument('que', choices=['fotos', 'cables', 'compartir', 'gatos', 'repisa']); ap.add_argument('--lado', default='alta'); ap.add_argument('--solo'); ap.add_argument('--de', default=os.path.join(RAIZ, 'blender', 'datos', 'hojas'))
A = ap.parse_args(); SALE = os.path.join(RAIZ, 'public', 'cuaderno', A.lado); os.makedirs(SALE, exist_ok=True)
COLOR = dict(portada='naranja', faro='rosa', globos='purpura', fondo='azul', volcan='naranja', azotea='blanco', blanca='blanco', pueblo='blanco', caja='naranja')
HONDO = dict(faro=.6, globos=.95, fondo=.35, volcan=.3, azotea=.12) # qué tan transparente es cada una. Los mismos números de HONDO en src/cuaderno/index.js
TALLA = dict(alta=.4485, ancha=.5135) # cuánto de la foto mide una lámpara de 28 cm: talla() en src/cuaderno/index.js


def florece(c):
    """Lo muy claro se derrama, como en una foto de noche."""
    h, w = c.shape[:2]; m = min(h, w) / 720; al = np.minimum(np.maximum(c - 1.2, 0), 6); sale = c.copy()
    for r, q in ((5, .16), (18, .09), (60, .055), (150, .03)):
        k = max(1, int(r * m / 5)); x = cv2.resize(al, (w // k, h // k), interpolation=cv2.INTER_AREA) if k > 1 else al # lo muy difuminado no necesita todos sus pixeles
        x = cv2.GaussianBlur(x, (0, 0), r * m / k); sale += .8 * q * (cv2.resize(x, (w, h), interpolation=cv2.INTER_LINEAR) if k > 1 else x)
    return sale
def tres(a, foco=True):
    """De las tres luces a la foto gris: T completa arriba, u y v a la mitad abajo. Sin foco, como de día, nada se derrama."""
    if foco: a = florece(a)
    h, w = a.shape[:2]; b = a.copy(); b[..., 2] *= rv.LUNA_G; T = rv.t_de(b.sum(-1))
    # de quién es la luz solo importa donde hay luz: se promedia pesándola, y lo oscuro toma lo de su vecino
    k = b + 1e-5 * np.array([1, 0, .0], np.float32); s = cv2.GaussianBlur(k, (0, 0), 1.0); s = cv2.resize(s, (w // 2, h // 2), interpolation=cv2.INTER_AREA); t = s.sum(-1) + 1e-6
    lejos = cv2.GaussianBlur(s, (0, 0), 9); p = np.clip(t / .004, 0, 1)[..., None]; s = s / t[..., None] * p + lejos / (lejos.sum(-1, keepdims=True) + 1e-6) * (1 - p)
    return np.concatenate([T, np.concatenate([s[..., 1], s[..., 2]], 1)], 0)
def ocho(g, semilla=0):
    """A 8 bits, con un puntito de ruido para que los degradados no se vean en escalones."""
    r = np.random.default_rng(semilla); return (np.clip(g + (r.random(g.shape) - .5) / 255 * .9, 0, 1) * 255 + .5).astype(np.uint8)
def webp(ruta, g, q): cv2.imwrite(ruta, g, [cv2.IMWRITE_WEBP_QUALITY, q]); return os.path.getsize(ruta) // 1024
def lee(n): return np.load(os.path.join(A.de, A.lado, n + '.npy')).astype(np.float32)
def trasluce(a, n):
    """El foco se adivina detrás de la pared. La misma cuenta que `revela` en src/cuaderno/vidrio.js, para las fotos que ya van pintadas."""
    c = os.path.join(A.de, A.lado, n + '.json')
    if n not in HONDO or not os.path.exists(c): return a
    k, (fx, fy), (h, w) = HONDO[n], json.load(open(c))['foco'], a.shape[:2]; y, x = np.mgrid[0:h, 0:w].astype(np.float32); x = ((x / w - fx) * w / h / TALLA[A.lado]) ** 2; y = ((y / h - fy) / TALLA[A.lado]) ** 2
    g = a[..., 1]; a = a.copy(); a[..., 1] = g * np.clip(g * .19, .002, 1) ** k * (1 + k * (16 * np.exp(-x * 1500 - y * 70) + 1.5 * np.exp(-x * 70 - y * 22))); return a
def pinta(a, color, sale, luna=.12, ancho=None, calidad=74):
    x = rv.revela_hoja(florece(a), color, luna); r = np.random.default_rng(1); x = np.clip(x + (r.random(x.shape) - .5) / 255, 0, 1); im = (x[..., ::-1] * 255 + .5).astype(np.uint8)
    if ancho: m = ancho / im.shape[1]; im = cv2.resize(im, None, fx=m, fy=m, interpolation=cv2.INTER_AREA)
    cv2.imwrite(sale, im, [cv2.IMWRITE_JPEG_QUALITY, calidad, cv2.IMWRITE_JPEG_OPTIMIZE, 1, cv2.IMWRITE_JPEG_PROGRESSIVE, 1]); return os.path.getsize(sale) // 1024


if A.que == 'fotos':
    for f in sorted(glob.glob(os.path.join(A.de, A.lado, '*.npy'))):
        n = os.path.basename(f)[:-4]
        if A.solo and n not in A.solo.split(','): continue
        if n.endswith('.fondo'): print(A.lado, n, webp(os.path.join(SALE, n + '.webp'), cv2.resize((np.clip(np.load(f).astype(np.float32), 0, 1) * 255).astype(np.uint8), None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA), 60), 'KB'); continue
        if n.endswith('.dia'): print(A.lado, n, webp(os.path.join(SALE, n + '.webp'), ocho(tres(rv.de_dia(lee(n)), foco=False)), 80), 'KB'); continue
        if n.endswith('.sin'): print(A.lado, n, webp(os.path.join(SALE, n + '.webp'), ocho(tres(lee(n))), 82), 'KB'); continue # la portada con el letrero apagado
        a = lee(n); print(A.lado, n, webp(os.path.join(SALE, n + '.webp'), ocho(tres(a)), 84), 'KB, y ya pintada', pinta(trasluce(a, n), COLOR[n], os.path.join(SALE, n + '.jpg'), ancho=980 if A.lado == 'alta' else 1600), 'KB', flush=True)
        if n == 'blanca': b = a.copy(); b[..., :2] = 0; pinta(b, 'blanco', os.path.join(SALE, 'blanca-noche.jpg'), .46, 980 if A.lado == 'alta' else 1600) # con el foco apagado: es la página que no existe
elif A.que == 'cables':
    D = {l: {os.path.basename(f)[:-5]: json.load(open(f)) for f in sorted(glob.glob(os.path.join(A.de, l, '*.json')))} for l in ('alta', 'ancha')}
    open(os.path.join(RAIZ, 'src', 'cuaderno', 'cables.js'), 'w').write('/* Por dónde pasa el cable en la foto de cada hoja, de la lámpara a donde se sale. Sale de Blender (herramientas/empaca.py cables): aquí no se\n   toca a mano. `boca`: en qué parte del cable está el hocico del gato. `foco` y `cola`: dónde quedaron en la foto. Todo de 0 a 1. */\nexport const CABLES = ' + json.dumps(D, separators=(',', ':')) + '\n'); print({l: list(d) for l, d in D.items()})
elif A.que == 'gatos':
    # Las posturas del gato (blender/anima.py) en una sola imagen por hoja, en cuadrícula. No se guarda la foto sino lo que cambia contra la de siempre, donde gris es «igual»:
    # pesa la mitad, lo quieto conserva todo su detalle y nada tiembla. Del mismo tamaño que la foto y en sus mismos pixeles: más chica, al sumarla se veía la orilla de donde estaba antes
    F = os.path.join(RAIZ, 'src', 'cuaderno', 'gatos.js'); COLS = 8
    vista = lambda a: rv.t_de((a * [1, 1, rv.LUNA_G]).sum(-1).astype(np.float32)); suave = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    for f in sorted(glob.glob(os.path.join(A.de, 'gatos-' + A.lado, '*.gato.json'))):
        n = os.path.basename(f)[:-10]; J = json.load(open(f)); x, y, w, h = J['caja']; K = [os.path.join(os.path.dirname(f), f'{n}.g{k:02d}.npy') for k in range(J['n'])]
        if (A.solo and n not in A.solo.split(',')) or not all(map(os.path.exists, K)): continue
        todo = lee(n); G = np.stack([np.load(k).astype(np.float32) for k in K]); w, h = min(w, G.shape[2]) // 4 * 4 - 4, min(h, G.shape[1]) // 4 * 4 - 4; G = G[:, :h, :w]; g0 = vista(G[0])
        # Blender redondea la orilla del recorte a su modo: se busca en qué pixel cae
        _, dx, dy = min((np.abs(vista(todo[y+b:y+b+h, x+a:x+a+w]) - g0).mean(), a, b) for a in (-1, 0, 1) for b in (-1, 0, 1)); x += dx; y += dy
        base = todo[y:y+h, x:x+w]; brilla = florece(todo)[y:y+h, x:x+w] - base; E0 = tres(base + brilla, foco=False); v0 = vista(base)
        r = 12; orilla = np.minimum(np.minimum(np.arange(w), np.arange(w)[::-1])[None] / r, np.minimum(np.arange(h), np.arange(h)[::-1])[:, None] / r).clip(0, 1); C = [[], [], []]
        for g in G:
            m = cv2.GaussianBlur(cv2.dilate(suave(.02, .055, cv2.GaussianBlur(np.abs(vista(g) - v0), (0, 0), 1.6)).astype(np.float32), np.ones((9, 9), np.uint8)), (0, 0), 3) * orilla
            D = tres(base + (g - base) * m[..., None] + brilla, foco=False) - E0
            for c, p in zip(C, (D[:h], D[h:, :w // 2], D[h:, w // 2:])): c.append(p)
        filas = -(-len(G) // COLS); junta = lambda c: np.concatenate([np.concatenate((c + [c[0]] * (COLS * filas - len(c)))[i * COLS:(i + 1) * COLS], 1) for i in range(filas)], 0); T, U, V = map(junta, C)
        a = np.concatenate([T, np.concatenate([U, V], 1)], 0); dato = dict(caja=[round(x / J['de'][0], 5), round(y / J['de'][1], 5), round(w / J['de'][0], 5), round(h / J['de'][1], 5)], cols=COLS, filas=filas, n=J['n'], quieto=J['quieto'])
        json.dump(dato, open(os.path.join(os.path.dirname(f), n + '.listo'), 'w')); print(A.lado, n, a.shape[1], a.shape[0], webp(os.path.join(SALE, n + '.gato.webp'), np.round(128 + np.clip(a, -1, 1) * 127).astype(np.uint8), 78), 'KB', (dx, dy), flush=True)
    D = json.loads(open(F).read().split('export const GATOS = ')[1]) if os.path.exists(F) else {'alta': {}, 'ancha': {}}
    D[A.lado] = {os.path.basename(f)[:-6]: json.load(open(f)) for f in sorted(glob.glob(os.path.join(A.de, 'gatos-' + A.lado, '*.listo')))}
    open(F, 'w').write('/* Dónde va el gato en la foto de cada hoja y cuántas posturas trae. Sale de herramientas/empaca.py gatos: aquí no se toca a mano. */\nexport const GATOS = ' + json.dumps(D, separators=(',', ':')) + '\n')
elif A.que == 'repisa':
    # Lo de blender/repisa.py: la pared a oscuras, lo que alumbra una lámpara (sin color) y el gato recortado, en cuadrícula de ocho por dos
    D, S = os.path.join(RAIZ, 'blender', 'datos', 'repisa'), os.path.join(RAIZ, 'public', 'repisa'); os.makedirs(S, exist_ok=True); de = lambda n: np.load(os.path.join(D, n + '.npy')); PASOS = [0, .15, .35, .6, .8, .93, 1]
    LUNA = np.array([[1, 2, 6], [8, 13, 33], [22, 37, 78], [54, 84, 142], [106, 142, 198], [172, 201, 237], [236, 245, 255]], float); BLANCO = np.array([[5, 3, 2], [42, 23, 11], [110, 70, 34], [194, 142, 78], [239, 200, 138], [253, 231, 182], [255, 249, 230]], float)
    rampa = lambda R, t: np.stack([np.interp(t, PASOS, R[:, j]) for j in range(3)], -1)
    t = rv.t_de((de('fondo').mean(-1) * .17).astype(np.float32)); c = rampa(LUNA, t) * .62 + rampa(BLANCO, t) * .30; c = np.concatenate([c, c[:, ::-1]], 1) # con su espejo, para que al repetirse no se vea la junta
    print('fondo', webp(os.path.join(S, 'fondo.webp'), np.clip(c[..., ::-1] + np.random.default_rng(1).random(c.shape) - .5, 0, 255).astype(np.uint8), 93), 'KB')
    t = rv.t_de((de('luz').mean(-1) * 1.15).astype(np.float32)); x = np.linspace(0, 1, t.shape[1]); v = np.clip(np.minimum(x, 1 - x) / .30, 0, 1); t = t * (v * v * (3 - 2 * v))[None] # se acaba antes que la foto: si no, se nota dónde
    print('luz', webp(os.path.join(S, 'luz.webp'), (cv2.resize(np.clip(t, 0, 1), (733, 440), interpolation=cv2.INTER_AREA) * 255 + .5).astype(np.uint8), 92), 'KB')
    w, h = 246, 194; C = []
    for f in de('gato'):
        a = np.clip(f[..., 3:4], 0, 1); l = np.clip(f[..., :3], 0, 1).mean(-1, keepdims=True) / np.maximum(a, .02); t = np.clip((l / (l + .28)) ** .8, 0, 1)[..., 0]
        q = np.concatenate([rampa(BLANCO, np.clip(t * 1.02 - .10, 0, 1))[..., ::-1], a * 255], -1); q[..., :3] *= a; q = cv2.resize(q, (w, h), interpolation=cv2.INTER_AREA); q[..., :3] /= np.maximum(q[..., 3:] / 255, .01); C.append(np.clip(q, 0, 255).astype(np.uint8))
    print('gato', webp(os.path.join(S, 'gato.webp'), np.concatenate([np.concatenate(C[i:i + 8], 1) for i in (0, 8)], 0), 82), 'KB')
elif A.que == 'compartir':
    A.lado = 'ancha'
    def corta(a, color, sale, luna=.12):
        r = os.path.join(RAIZ, 'public', 'img', sale); pinta(a, color, r, luna, 1200, 95); im = cv2.imread(r); y = round((im.shape[0] - 630) * .3); cv2.imwrite(r, im[y:y+630], [cv2.IMWRITE_JPEG_QUALITY, 84, cv2.IMWRITE_JPEG_OPTIMIZE, 1, cv2.IMWRITE_JPEG_PROGRESSIVE, 1]); print(sale, os.path.getsize(r) // 1024, 'KB')
    corta(lee('portada'), 'naranja', 'compartir.jpg'); a = lee('azotea'); a[..., :2] = 0; corta(a, 'blanco', 'apagada.jpg', .46) # una lámpara apagada, con la pura luna: es la que ve quien recibe un regalo
