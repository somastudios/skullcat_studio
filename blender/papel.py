"""Papel: cartas recortadas, dibujadas a tinta y dobladas, para armar escenas como las de un libro desplegable.

Una carta es una silueta con sus hoyos y su dibujo. Se dibuja con PIL a buena resolución, se recorta con una curva de Blender (que ya sabe de
hoyos) y se le da el grueso de una cartulina, para que la orilla agarre luz.
"""
import atexit, math, os, shutil
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from taller import *

# Los dibujos de cada corrida van en su propia carpeta: si dos corren al mismo tiempo y comparten archivos, a una le puede tocar uno a medio escribir
TEX = os.path.join(DATOS, 'tinta', str(os.getpid())); os.makedirs(TEX, exist_ok=True); atexit.register(shutil.rmtree, TEX, True)
PX = 190 # pixeles por decímetro
GRUESO = .011
R = np.random.default_rng(7)


# ── Figuras ─────────────────────────────────────────────────────────────────────────────────
def rect(x, y, w, h): return [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]
def circulo(x, y, r, n=48, ry=None, a0=0, a1=2 * math.pi):
    return [(x + r * math.cos(a0 + (a1 - a0) * i / n), y + (ry or r) * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + (0 if abs(a1 - a0 - 2 * math.pi) < 1e-6 else 1))]
def arco(x, y, w, h, n=16):
    """Un hueco con el techo redondo."""
    r = w / 2; return [(x, y), (x + w, y)] + [(x + r + r * math.cos(math.pi * i / n), y + h - r + r * math.sin(math.pi * i / n)) for i in range(n + 1)]
def suaviza(p, veces=2, cerrado=True):
    """Chaikin: le quita los picos a una silueta."""
    p = [np.array(q, float) for q in p]
    for _ in range(veces):
        q = []
        n = len(p)
        for i in range(n if cerrado else n - 1):
            a, b = p[i], p[(i + 1) % n]; q += [a * .75 + b * .25, a * .25 + b * .75]
        p = q if cerrado else [p[0]] + q + [p[-1]]
    return [tuple(q) for q in p]
def corrida(xs, f): return [(x, f(x)) for x in xs]
def tiembla(p, k=.006, semilla=1):
    r = np.random.default_rng(semilla); return [(x + r.normal(0, k), y + r.normal(0, k)) for x, y in p]


# ── Tinta ───────────────────────────────────────────────────────────────────────────────────
class Tinta:
    """Un pedazo de papel donde se dibuja. Las medidas van en decímetros, con el origen abajo a la izquierda de su caja."""
    S = 3
    def __init__(self, x0, y0, x1, y1, px=PX):
        self.c = (x0, y0, x1, y1); self.k = px * self.S; self.w = max(8, int((x1 - x0) * px)); self.h = max(8, int((y1 - y0) * px))
        self.im = Image.new('L', (self.w * self.S, self.h * self.S), 0); self.d = ImageDraw.Draw(self.im)
        self.rojo = Image.new('L', (self.w, self.h), 0)
    def _p(self, p): return [((x - self.c[0]) * self.k, (self.c[3] - y) * self.k) for x, y in p]
    def raya(self, p, g=.012, t=1.0, tiembla_=.003, fin=True):
        """Una línea de pluma: carga al centro y se adelgaza en las puntas."""
        q = np.array(p, float)
        if len(q) == 2:
            n = max(2, int(np.hypot(*(q[1] - q[0])) / .05)); q = q[0] + (q[1] - q[0]) * np.linspace(0, 1, n + 1)[:, None]
        n = len(q); q = q + R.normal(0, tiembla_, q.shape); q = self._p(q)
        for i in range(n - 1):
            u = (i + .5) / (n - 1); w = g * (min(1, .35 + 2.6 * min(u, 1 - u)) if fin else 1) * (1 + .22 * math.sin(i * 1.7 + n))
            r = max(1, w * self.k); a, b = q[i], q[i + 1]
            self.d.line([a, b], fill=int(255 * t), width=int(round(r)))
            if r > 3: self.d.ellipse([b[0] - r / 2, b[1] - r / 2, b[0] + r / 2, b[1] + r / 2], fill=int(255 * t))
    def contorno(self, p, g=.016, t=1.0): self.raya(list(p) + [p[0]], g, t, fin=False)
    def llena(self, p, t=1.0): self.d.polygon(self._p(p), fill=int(255 * t))
    def trama(self, p, ang=45, paso=.045, g=.009, t=.9, cruza=False):
        """Rayado de grabado, adentro de una figura."""
        m = Image.new('L', self.im.size, 0); ImageDraw.Draw(m).polygon(self._p(p), fill=255)
        capa = Image.new('L', self.im.size, 0); d = ImageDraw.Draw(capa); x0, y0, x1, y1 = self.c; L = math.hypot(x1 - x0, y1 - y0); cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        for a in ([ang, ang + 78] if cruza else [ang]):
            dx, dy = math.cos(math.radians(a)), math.sin(math.radians(a)); n = int(L / paso)
            for i in range(-n, n + 1):
                o = i * paso + R.normal(0, paso * .10); ox, oy = cx - dy * o, cy + dx * o
                a0, a1 = self._p([(ox - dx * L, oy - dy * L), (ox + dx * L, oy + dy * L)]); d.line([a0, a1], fill=int(255 * t), width=max(1, int(g * self.k * (1 + R.normal(0, .25)))))
        self.im = Image.fromarray(np.maximum(np.asarray(self.im), np.minimum(np.asarray(capa), np.asarray(m)))); self.d = ImageDraw.Draw(self.im)
    def taza(self, x, y, r, t=.34, semilla=3):
        """El círculo que deja una taza de café."""
        q = np.random.default_rng(semilla); n = 220
        for i in range(n):
            a = 2 * math.pi * i / n; k = .55 + .45 * math.sin(a * 1.0 + semilla) + .15 * math.sin(a * 5 + 1)
            for dr, g in ((0, .034), (-.05, .012), (.028, .010)):
                rr = r + dr + q.normal(0, .004); b = 2 * math.pi * (i + 1.2) / n
                p0, p1 = self._p([(x + rr * math.cos(a), y + rr * math.sin(a)), (x + rr * math.cos(b), y + rr * math.sin(b))]); self.d.line([p0, p1], fill=int(255 * t * max(0, min(1, k))), width=max(1, int(g * self.k * (.6 + .6 * k))))
    def guarda(self, nombre):
        a = self.im.resize((self.w, self.h), Image.LANCZOS)
        # la tinta se corre tantito en la fibra
        b = a.filter(ImageFilter.GaussianBlur(.6)); ruta = os.path.join(TEX, nombre + '.png'); b.save(ruta); return ruta


# ── El material ─────────────────────────────────────────────────────────────────────────────
PAREJO = False # la hoja en blanco va casi sin manchas: ahí no hay dibujo que las acompañe y parecían humedad
def papel_limpio():
    """El papel del sitio sin sus círculos de café: aquí cada hoja trae uno solo, y es su luna."""
    if PAREJO: return papel_parejo()
    ruta = os.path.join(DATOS, 'papel-limpio.png')
    if not os.path.exists(ruta):
        import cv2
        a = cv2.imread(os.path.join(RAIZ, 'public', 'img', 'papel.webp')); m = np.zeros(a.shape[:2], np.uint8)
        for x, y, r in ((478, 460, 153), (1270, 335, 188), (1005, 958, 200), (270, 1278, 191)): cv2.circle(m, (x, y), r, 255, 44)
        a = cv2.resize(a, (800, 800), interpolation=cv2.INTER_AREA); m = cv2.resize(m, (800, 800), interpolation=cv2.INTER_NEAREST); cv2.imwrite(TEX + '-limpio.png', cv2.inpaint(a, m, 9, cv2.INPAINT_TELEA)); os.replace(TEX + '-limpio.png', ruta)
    return ruta
def papel_parejo():
    """El mismo papel con sus fibras y sus pecas, y las manchas grandes a la cuarta parte."""
    global PAREJO
    ruta = os.path.join(DATOS, 'papel-parejo.png')
    if not os.path.exists(ruta):
        import cv2
        PAREJO = False; a = cv2.imread(papel_limpio()).astype(np.float32); PAREJO = True
        b = cv2.GaussianBlur(a, (0, 0), 14, borderType=cv2.BORDER_REFLECT); m = b.mean((0, 1)); cv2.imwrite(ruta, np.clip(a / b * (m + (b - m) * .25), 0, 255).astype(np.uint8))
    return ruta
def papel_base(N, o, giro=0.0, corre=(0, 0), escala=.17, tono=1.0, negro=False):
    """El papel viejo, sin color: el color se lo pone la luz. Devuelve lo que se ve de frente, lo que se ve a contraluz y su relieve."""
    uv = N.n('Mapping', {'Vector': o, 'Scale': (escala, escala, escala), 'Location': (corre[0], corre[1], 0), 'Rotation': (0, 0, giro)}).outputs[0]
    foto = N.img(papel_limpio(), True, uv, extension='MIRROR'); arr = N.img(os.path.join(RAIZ, 'public', 'img', 'arrugas.webp'), False, uv, extension='MIRROR')
    fibra = N.n('TexNoise', {'Vector': N.n('Mapping', {'Vector': o, 'Scale': (30, 30, 30)}).outputs[0], 'Scale': 1.6, 'Detail': 5, 'Roughness': .68}).outputs[0]
    g = N.n('RGBToBW', {0: foto.outputs[0]}).outputs[0]; g = N.por(N.rampa(g, .12, .66, .20, .84), N.rampa(fibra, .25, .75, .90, 1.05), tono)
    if negro: g = N.rampa(fibra, .25, .75, .020, .036)
    n = N.n('Bump', {'Height': N.mas(N.por(arr.outputs[0], 1.2), N.por(fibra, .10)), 'Strength': .42, 'Distance': .05}).outputs[0]
    c = N.n('CombineXYZ', {0: g, 1: g, 2: g}).outputs[0]
    return c, N.escala(c, N.rampa(fibra, .2, .8, .70, 1.16)), n
def mat_papel(nombre, caja=None, tinta=None, tono=1.0, pasa=.30, giro=0.0, corre=(0, 0), negro=False, escala=.17):
    """`pasa`: cuánta luz cruza la hoja. `tinta`: el dibujo, colocado en `caja` (x0, y0, x1, y1) de la carta."""
    N = Nodos(nombre); o = N.n('TexCoord').outputs['Object']; tono = tono if isinstance(tono, (int, float)) else sum(tono) / 3
    color, luz, n = papel_base(N, o, giro, corre, escala, tono, negro)
    if tinta:
        x0, y0, x1, y1 = caja; s = N.n('SeparateXYZ', {0: o})
        u = N.n('CombineXYZ', {0: N.mate('DIVIDE', N.mate('SUBTRACT', s.outputs[0], x0), x1 - x0), 1: N.mate('DIVIDE', N.mate('SUBTRACT', s.outputs[1], y0), y1 - y0)}).outputs[0]
        t = N.img(tinta, False, u, extension='CLIP').outputs[0]
        color = N.mix(color, (.022, .022, .022), t); luz = N.escala(luz, N.mate('SUBTRACT', 1.0, N.por(t, .75)))
    return N.sale(N.n('MixShader', {0: pasa if not negro else .08, 1: N.n('BsdfDiffuse', {'Color': color, 'Roughness': .6, 'Normal': n}), 2: N.n('BsdfTranslucent', {'Color': luz, 'Normal': n})}).outputs[0])


# ── Las cartas ──────────────────────────────────────────────────────────────────────────────
def carta(nombre, figuras, hoyos=(), mat=None, grueso=GRUESO, col=None):
    """Una o varias siluetas en el plano (x, y) local. Se acomoda después con su matriz."""
    c = bpy.data.curves.new(nombre, 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = grueso / 2; c.resolution_u = 1
    for p in list(figuras) + list(hoyos):
        s = c.splines.new('POLY'); s.points.add(len(p) - 1); s.use_cyclic_u = True
        for q, (x, y) in zip(s.points, p): q.co = (x, y, 0, 1)
    o = cuelga(bpy.data.objects.new(nombre, c), col)
    if mat: c.materials.append(mat)
    return o
def de_pie(o, x=0, y=0, z=0, gira=0.0, inclina=0.0):
    """Parada de frente a la cámara: su x local va a la derecha y su y local va hacia arriba."""
    o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(gira, 4, 'Z') @ Matrix.Rotation(math.pi / 2 - inclina, 4, 'X')
    return o
def acostada(o, x=0, y=0, z=0, gira=0.0):
    o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(gira, 4, 'Z'); return o
def de_lado(o, x=0, y=0, z=0):
    """De perfil: su x local va hacia ti y su y local hacia arriba."""
    o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix(((0, 0, 1, 0), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))); return o


def dibujada(nombre, figura, hoyos=(), pinta=None, margen=.02, px=PX, **k):
    """Carta con dibujo: `pinta(t)` recibe la tinta ya del tamaño de la figura."""
    P = np.array([q for f in ([figura] if isinstance(figura[0][0], (int, float)) else figura) for q in f]); x0, y0 = P.min(0) - margen; x1, y1 = P.max(0) + margen
    t = Tinta(x0, y0, x1, y1, px)
    if pinta: pinta(t)
    m = mat_papel(nombre, (x0, y0, x1, y1), t.guarda(nombre), corre=(azar(len(nombre) * 3.1), azar(sum(map(ord, nombre)))), giro=azar(sum(map(ord, nombre)) * .7) * 3, **k)
    return carta(nombre, [figura] if isinstance(figura[0][0], (int, float)) else figura, hoyos, m)


def hilo(nombre, puntos, g=.006, mat=None):
    c = bpy.data.curves.new(nombre, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = g; c.bevel_resolution = 2
    s = c.splines.new('POLY'); s.points.add(len(puntos) - 1)
    for q, p in zip(s.points, puntos): q.co = (*p, 1)
    c.materials.append(mat or mat_simple('Hilo', (.02, .014, .012), .8, .1)); return cuelga(bpy.data.objects.new(nombre, c))
def cuelga_hilo(a, b, panza=.25, n=24):
    a, b = np.array(a, float), np.array(b, float); return [tuple(a + (b - a) * t - np.array((0, 0, panza * 4 * t * (1 - t)))) for t in np.linspace(0, 1, n)]


# ── El gato: por fuera cartulina negra, por dentro la calavera ──────────────────────────────
def puntos_svg(d, n=14):
    """Pasa un trazo de SVG (M, L, C, Z y sus minúsculas) a polígonos."""
    import re
    T = re.findall(r'[MmLlCcZzHhVvSs]|-?\d*\.?\d+(?:e-?\d+)?', d); i = 0; F = []; p = []; x = y = 0; cmd = None; c2 = None
    def num():
        nonlocal i
        v = float(T[i]); i += 1; return v
    while i < len(T):
        if re.match(r'[A-Za-z]', T[i]): cmd = T[i]; i += 1
        if cmd in 'Zz':
            if p: F.append(p)
            p = []; continue
        rel = cmd.islower(); C = cmd.upper(); bx, by = (x, y) if rel else (0, 0)
        if C == 'M':
            if p: F.append(p)
            x, y = bx + num(), by + num(); p = [(x, y)]; cmd = 'l' if rel else 'L'
        elif C == 'L': x, y = bx + num(), by + num(); p.append((x, y))
        elif C == 'H': x = bx + num(); p.append((x, y))
        elif C == 'V': y = by + num(); p.append((x, y))
        elif C in 'CS':
            if C == 'C': x1, y1 = bx + num(), by + num()
            else: x1, y1 = (2 * x - c2[0], 2 * y - c2[1]) if c2 else (x, y)
            x2, y2, x3, y3 = bx + num(), by + num(), bx + num(), by + num()
            for k in range(1, n + 1):
                t = k / n; u = 1 - t; p.append((u**3*x + 3*u*u*t*x1 + 3*u*t*t*x2 + t**3*x3, u**3*y + 3*u*u*t*y1 + 3*u*t*t*y2 + t**3*y3))
            c2 = (x2, y2); x, y = x3, y3; continue
        c2 = None
    if p: F.append(p)
    return F


def _cv():
    import cv2; return cv2
def contorno_de(ruta, umbral=128, inverso=False, mas=0):
    """La silueta de afuera de una imagen, como polígono de 0 a 1 (y hacia arriba)."""
    cv2 = _cv(); a = cv2.imread(ruta, 0); a = 255 - a if inverso else a; b = (a > umbral).astype(np.uint8) * 255
    if mas: b = cv2.dilate(b, np.ones((mas, mas), np.uint8)); b = cv2.erode(b, np.ones((mas, mas), np.uint8))
    F, _ = cv2.findContours(b, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); f = max(F, key=cv2.contourArea)[:, 0].astype(float); h, w = a.shape
    f = f[::max(1, len(f) // 420)]; return [(x / w, 1 - y / h) for x, y in f]


def tira(eje, anchos):
    """Un palito con grueso a lo largo de una línea: para patas, colas y ramas."""
    from shapely.geometry import Point
    from shapely.ops import unary_union
    P = np.array(eje, float); n = len(P); W = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(anchos)), anchos); L = []
    for i in range(n - 1): L.append(Point(P[i]).buffer(W[i]).union(Point(P[i + 1]).buffer(W[i + 1])).convex_hull)
    return unary_union(L)
def curva_(pts, n=26):
    """Catmull-Rom por los puntos."""
    P = [np.array(p, float) for p in pts]; P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; r = []
    for i in range(1, len(P) - 2):
        for t in np.linspace(0, 1, max(3, n // (len(P) - 3)), endpoint=False):
            a, b, c, d = P[i-1:i+3]; r.append(.5 * (2*b + (c-a)*t + (2*a-5*b+4*c-d)*t*t + (3*b-a-3*c+d)*t**3))
    return [tuple(q) for q in r] + [tuple(P[-2])]


def _cabeza(cx, cy, giro=9, k=.74, oreja=0):
    """El sello puesto de cabeza: la calavera de verdad, con su piel y sus orejas."""
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    from shapely import affinity
    cal = Polygon([(x * .86, y * .86) for x, y in contorno_de(os.path.join(DATOS, 'gato.png'), mas=9)]).buffer(0)
    b = cal.bounds; cal = affinity.translate(cal, -(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2); e = k / (b[2] - b[0]); cal = affinity.scale(cal, e, e, origin=(0, 0)); cal = affinity.rotate(cal, giro, origin=(0, 0)); cal = affinity.translate(cal, cx, cy)
    piel = cal.buffer(.052).buffer(.05).buffer(-.05); q = k / .74
    o1 = Polygon([(-.30, .20), (-.225, .55), (-.03, .30)]).buffer(.018); o2 = Polygon([(-.10, .27), (.055, .56), (.12, .22)]).buffer(.018); o2 = affinity.rotate(o2, oreja, origin=(.02, .25))
    cab = unary_union([piel] + [affinity.translate(affinity.rotate(affinity.scale(o, q, q, origin=(0, 0)), giro - 9, origin=(0, 0)), cx, cy) for o in (o1, o2)])
    return cab, cal, dict(cx=cx, cy=cy, k=e * .86, giro=giro, b=b)


def figura_gato(pose='anda', paso=0.0, cola=0.0, cabeza=0.0, escala=1.0, brio=1.0, hx=0.0, hy=0.0, oreja=0.0):
    """El gato de perfil, mirando a la derecha. `paso` y `cola` van de 0 a 1 y se repiten. `brio`: qué tanto menea la cola; `hx` y `hy`: a dónde estira la cabeza. Devuelve (silueta, hoyos, calavera, dónde va el dibujo)."""
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    T = 2 * math.pi; m = math.sin(T * cola) * brio; piezas = []
    if pose == 'anda':
        sube = .022 * math.sin(2 * T * paso); m = math.sin(T * (paso + cola)) * brio
        piezas.append(tira(curva_([(.36, .95 + sube), (.58, 1.03 + sube), (.98, 1.03 + sube), (1.34, 1.03 + sube), (1.56, 1.10 + sube)]), [.185, .205, .150, .195, .150]))
        def pata(cadera, fase, atras):
            a = T * (paso + fase); s, c = math.sin(a), math.cos(a); alza = max(0, c); x0, y0 = cadera; largo = .40 if atras else .42
            ang = (.10 if atras else -.04) + .46 * s; rod = (-.55 if atras else .35) * (.35 + .95 * alza)
            x1, y1 = x0 + largo * math.sin(ang), y0 - largo * math.cos(ang); a2 = ang + rod; x2, y2 = x1 + .40 * math.sin(a2), y1 - .40 * math.cos(a2); y2 = max(y2, .05 + .13 * alza)
            return tira(curva_([(x0, y0), (x1, y1), (x2, y2)], 20), [.150 if atras else .105, .058, .042]).union(tira([(x2 - .01, y2), (x2 + .10, y2 - .012 + .03 * alza)], [.044, .038]))
        for cad, f, at in (((.40, .88), 0.0, True), ((.46, .86), .5, True), ((1.44, .92), .25, False), ((1.50, .90), .75, False)): piezas.append(pata(cad, f, at))
        piezas.append(tira(curva_([(.28, 1.02 + sube), (.08, 1.12), (-.10 + m * .03, 1.38), (-.10 + m * .10, 1.70), (.05 + m * .16, 1.93), (.20 + m * .20, 1.95)], 40), [.072, .058, .052, .048, .046, .030]))
        cx, cy = 1.86, 1.235 + sube; piezas.append(tira([(1.50, 1.08 + sube), (1.74, 1.18 + sube)], [.155, .17]))
    elif pose == 'sentado':
        piezas.append(tira(curva_([(.52, .30), (.56, .62), (.74, .98), (.92, 1.22)]), [.33, .32, .22, .15])) # lomo
        piezas.append(tira(curva_([(.96, 1.10), (1.00, .70), (1.00, .30), (1.00, .05)]), [.13, .085, .055, .046])); piezas.append(tira([(.98, .045), (1.10, .040)], [.046, .040]))
        piezas.append(tira(curva_([(.60, .26), (.80, .16), (.88, .05)]), [.24, .10, .046])); piezas.append(tira([(.70, .050), (.94, .045)], [.052, .042]))
        piezas.append(tira(curva_([(.34, .16), (.10, .07), (-.16, .08 + .02 * m), (-.36, .20 + .08 * m), (-.40 + .05 * m, .42 + .06 * m)], 36), [.080, .058, .052, .048, .030]))
        cx, cy = 1.16, 1.42; piezas.append(tira([(.90, 1.18), (1.06, 1.34)], [.155, .17]))
    elif pose == 'colgado': # estirado de las patas de enfrente
        piezas.append(tira(curva_([(.90, 1.12), (.80, .82), (.72, .50), (.74, .26)]), [.15, .155, .14, .17]))
        for dx, l in ((0, 0), (.16, .05)): piezas.append(tira(curva_([(.90 + dx * .5, 1.12), (.92 + dx, 1.45), (.90 + dx, 1.86 + l)]), [.10, .062, .046]))
        for dx, l in ((0, .0), (.17, -.06)): piezas.append(tira(curva_([(.72 + dx, .24), (.66 + dx + .06 * m, -.04), (.74 + dx + .08 * m, -.30 + l)]), [.13, .062, .042]))
        piezas.append(tira(curva_([(.62, .20), (.46, .02), (.38 + .05 * m, -.24), (.46 + .12 * m, -.50), (.38 + .18 * m, -.66)], 34), [.070, .054, .050, .046, .028]))
        cx, cy = 1.26, 1.17; piezas.append(tira([(.92, 1.06), (1.12, 1.14)], [.15, .16]))
    elif pose == 'asoma': # nomás la cabeza y las manos, para la caja
        cx, cy = .95, .62; piezas.append(tira([(.62, .10), (.80, .52)], [.26, .18]))
        for x in (.62, .98): piezas.append(tira(curva_([(x, .02), (x + .02, .18), (x + .07, .24), (x + .10, .13)], 16), [.052, .060, .062, .055]))
    cx += hx; cy += hy; cab, cal, q = _cabeza(cx, cy, 9 + cabeza, oreja=oreja); piezas.append(cab)
    todo = unary_union(piezas).buffer(.020).buffer(-.034).buffer(.014)
    if todo.geom_type != 'Polygon': todo = max(todo.geoms, key=lambda g: g.area)
    e = lambda P: [(x * escala, y * escala) for x, y in P]; q = {**q, 'cx': q['cx'] * escala, 'cy': q['cy'] * escala, 'k': q['k'] * escala}
    return e(list(todo.exterior.coords)[:-1]), [e(list(r.coords)[:-1]) for r in todo.interiors], e(list(cal.exterior.coords)[:-1]), q, []


def gato(nombre='Gato', escala=1.0, luz=(1, .96, .90), **k):
    """Cartulina negra calada. En la cabeza lleva pegada por atrás una hojita delgada con la calavera del sello: solo se ve a contraluz."""
    sil, hoy, cal, q, br = figura_gato(escala=escala, **k)
    negro = mat_papel('Cartulina negra', negro=True) if 'Cartulina negra' not in bpy.data.materials else bpy.data.materials['Cartulina negra']
    cuerpo = carta(nombre, [sil], hoy + [cal], negro, .014)
    x0, y0 = np.min(cal, 0); x1, y1 = np.max(cal, 0); m = .02 * escala
    # el dibujo del sello, girado igual que la cabeza
    im = Image.open(os.path.join(DATOS, 'gato.png')).convert('L'); W = int((x1 - x0 + 2 * m) * 420 / escala); H = int((y1 - y0 + 2 * m) * 420 / escala)
    a = math.radians(q['giro']); s = q['k'] / 1024 * 1.0; bx = (q['b'][0] + q['b'][2]) / 2 / .86; by = (q['b'][1] + q['b'][3]) / 2 / .86
    ppu = W / (x1 - x0 + 2 * m); M = []
    # de pixel de salida a pixel del sello
    ca, sa = math.cos(-a), math.sin(-a); K = 1024 / q['k'] / ppu
    X0 = x0 - m - q['cx']; Y1 = y1 + m - q['cy']
    # x' = (px/ppu + X0), y' = (Y1 - py/ppu) → girar −a → /k + centro
    A = (ca * K, sa * K, 1024 * bx + 1024 / q['k'] * (ca * X0 - sa * Y1), sa * -K * -1 * 0 + 0, 0, 0)
    a11 = ca * K; a12 = sa * K; c1 = 1024 * bx + 1024 / q['k'] * (ca * X0 - sa * Y1)
    a21 = -sa * K; a22 = ca * K; c2 = 1024 * (1 - by) - 1024 / q['k'] * (sa * X0 + ca * Y1)
    t = im.transform((W, H), Image.AFFINE, (a11, a12, c1, a21, a22, c2), Image.BICUBIC, fillcolor=0)
    ruta = os.path.join(TEX, nombre + '-calavera.png'); Image.fromarray(255 - np.asarray(t)).save(ruta)
    hojita = mat_papel(nombre + ' hojita', (x0 - m, y0 - m, x1 + m, y1 + m), ruta, tono=1.0, pasa=.80)
    from shapely.geometry import Polygon
    atras = carta(nombre + ' calavera', [list(Polygon(cal).buffer(.03 * escala).exterior.coords)[:-1]], [], hojita, .004)
    atras.parent = cuerpo; atras.location = (0, 0, -.012)
    return cuerpo
