"""Las hojas del cuaderno. Cada una es un lugar de papel y la lámpara es su sol.

Todo está pegado como en un libro desplegable de verdad: lo que está parado es paralelo a la pared y lo que está acostado es paralelo al piso.
Por eso basta una sola cuenta para abrirlo y cerrarlo (ver `dobla` en cuaderno.py).
"""
from papel import *

ANCHO, ALTO = 4.9, 5.2 # una hoja del cuaderno, en decímetros
ANCHO2 = 11.8 # la de compu, que es apaisada
def lejos(x, ancha): return x + math.copysign(max(0, abs(x) - 1.6) * .32, x) if ancha else x # en la apaisada lo de las orillas se recorre


def pagina(nombre, pinta=None, hoyos=(), pared=True, w=ANCHO, h=ALTO, **k):
    """Una hoja completa. La pared nace en el doblez y sube; el piso nace en el doblez y viene hacia ti."""
    p = [(-w/2 + .10, 0), (w/2 - .10, 0), (w/2, .10), (w/2, h - .16), (w/2 - .16, h), (-w/2 + .16, h), (-w/2, h - .16), (-w/2, .10)]
    n = int(w / .188); anillos = [circulo(-w/2 + .22 + i * (w - .44) / (n - 1), .13, .042, 14) for i in range(n)]
    o = dibujada(nombre, p, list(hoyos) + anillos, pinta, pasa=.24, **k)
    if pared: de_pie(o)
    else: o.matrix_world = Matrix(((1, 0, 0, 0), (0, -1, 0, 0), (0, 0, -1, 0), (0, 0, 0, 1)))
    PAGINAS[nombre] = dict(tinta=os.path.join(TEX, nombre + '.png'), caja=(-w/2 - .02, -.02, w/2 + .02, h + .02), figura=p, hoyos=list(hoyos) + anillos)
    return o
PAGINAS = {}
def espiral(w=ANCHO):
    """El alambre doble del cuaderno, como el de verdad."""
    m = mat_simple('Alambre', (.05, .05, .05), .28, .6, Metallic=.9); L = []; n = int(w / .188)
    for i in range(n):
        x = -w/2 + .22 + i * (w - .44) / (n - 1)
        for dx in (-.018, .018):
            L.append(hilo('Anillo', [(x + dx, .13 * math.cos(a) - .02, .13 * math.sin(a) + .02) for a in np.linspace(-.5, 2 * math.pi - .5, 26)], .0085, m))
    return L


def ventanas(t, x, y, w, h, nx, ny, a=.13, b=.19, techo=False):
    r = []
    for i in range(nx):
        for j in range(ny):
            cx = x + (i + .5) * w / nx; cy = y + (j + .5) * h / ny; q = arco(cx - a/2, cy - b/2, a, b) if techo else rect(cx - a/2, cy - b/2, a, b)
            r.append(q)
            if t: t.contorno([(p + (p - cx) * .22, s + (s - cy) * .16) for p, s in q], .010); t.raya([(cx - a * .8, cy - b * .62), (cx + a * .8, cy - b * .62)], .018)
    return r


def casa(nombre, x, y, w, h, d, nx=2, ny=2, sem=1, techo='plano', cruza=False, a=.13, b=.19):
    """Una caja de papel: frente, techo y costados. `y` es dónde queda su frente."""
    r = np.random.default_rng(sem); hoy = ventanas(None, .05, .12, w - .1, h - .30, nx, ny, a, b, techo=sem % 3 == 0)
    def pinta(t):
        t.contorno(rect(0, 0, w, h), .018)
        ventanas(t, .05, .12, w - .1, h - .30, nx, ny, a, b, techo=sem % 3 == 0)
        if sem % 2: # tabique
            for j in range(int(h / .075)):
                z = j * .075
                if r.random() < .5:
                    x0 = r.uniform(0, w * .7); n = r.integers(2, 6)
                    for i in range(n): t.contorno(rect(x0 + i * .11 + (j % 2) * .055, z, .10, .060), .006, .8)
        t.trama([(0, 0), (w, 0), (w, h * .22), (0, h * .10)], 62, .034, .007, .85)
        t.trama([(w * .80, 0), (w, 0), (w, h), (w * .88, h)], 62, .030, .008, .9)
        t.raya([(0, h - .09), (w, h - .09)], .020); t.raya([(0, h - .055), (w, h - .055)], .008)
    f = dibujada(nombre, rect(0, 0, w, h), hoy, pinta); de_pie(f, x, y, 0); L = [f]
    m = f.data.materials[0]
    L.append(acostada(carta(nombre + ' techo', [rect(0, 0, w, d)], [], m), x, y, h))
    for xx in (x, x + w): L.append(de_lado(carta(nombre + ' lado', [rect(-d, 0, d, h)], [], m), xx, y, 0))
    return L


def tinaco(x, y, z, k=1.0, sem=1):
    w, h = .40 * k, .46 * k
    p = suaviza([(0, 0), (w, 0), (w, h * .82), (w * .72, h * .96), (w * .64, h), (w * .36, h), (w * .28, h * .96), (0, h * .82)], 1)
    def pinta(t):
        t.contorno(p, .014)
        for j in range(5): t.raya([(.01, h * (.12 + .15 * j)), (w - .01, h * (.12 + .15 * j))], .020)
        t.trama([(w * .66, 0), (w, 0), (w, h), (w * .75, h)], 80, .024, .010)
    o = de_pie(dibujada(f'Tinaco{sem}', p, (), pinta), x - w/2, y, z + .10 * k, (azar(sem) - .5) * .3)
    pz = de_pie(carta('Patas tinaco', [rect(0, 0, .035, .11 * k), rect(w - .035, 0, .035, .11 * k)], [], o.data.materials[0]), x - w/2, y, z)
    return [o, pz]
def antena(x, y, z, k=1.0, g=.35):
    L = [hilo('Antena', [(x, y, z), (x + .02 * k, y, z + .85 * k)], .008)]
    for i, (h, w) in enumerate(((.80, .20), (.70, .26), (.60, .32), (.50, .38))): L.append(hilo('Vara', [(x - w/2 * k, y - g * w * k, z + h * k), (x + w/2 * k, y + g * w * k, z + h * k)], .006))
    return L
ROPA = {
    'playera': [(.10, 0), (.40, 0), (.40, .30), (.50, .26), (.54, .38), (.36, .48), (.30, .45), (.20, .45), (.14, .48), (-.04, .38), (0, .26), (.10, .30)],
    'pantalon': [(0, 0), (.13, 0), (.17, .38), (.21, .38), (.25, 0), (.38, 0), (.34, .56), (.04, .56)],
    'calcetin': [(.02, .04), (.05, 0), (.20, 0), (.22, .06), (.14, .10), (.14, .26), (.02, .26)],
    'vestido': [(0, 0), (.44, 0), (.32, .30), (.33, .48), (.27, .50), (.24, .43), (.20, .43), (.17, .50), (.11, .48), (.12, .30)],
    'toalla': [(0, 0), (.34, 0), (.34, .46), (0, .46)],
}
def tendedero(a, b, prendas, panza=.10, sem=1):
    P = cuelga_hilo(a, b, panza, 40); L = [hilo('Tendedero', P, .007)]; n = len(prendas)
    for i, q in enumerate(prendas):
        p = np.array(P[int((i + .6) / (n + .2) * 39)]); f = suaviza(ROPA[q], 1) if q != 'toalla' else ROPA[q]; hh = max(y for _, y in f); ww = max(x for x, _ in f)
        def pinta(t, f=f, q=q, hh=hh, ww=ww):
            t.contorno(f, .012)
            if q == 'toalla': [t.raya([(0, y), (ww, y)], .018) for y in (.05, .08, .38, .41)]
            elif i % 2: t.trama(f, 0, .045, .014)
            else: t.trama([(ww * .6, 0), (ww, 0), (ww, hh), (ww * .7, hh)], 70, .028, .009)
        o = dibujada(f'Prenda{sem}{i}', f, (), pinta, grueso=.005) if False else dibujada(f'Prenda{sem}{i}', f, (), pinta)
        L.append(de_pie(o, p[0] - ww / 2, p[1] - .012, p[2] - hh + .02, (azar(i * 3 + sem) - .5) * .5, (azar(i + sem) - .5) * .16))
        for dx in (.25, .75): L.append(de_pie(carta('Pinza', [rect(0, 0, .022, .07)], [], mat_simple('Pinza', (.20, .20, .20), .7)), p[0] - ww / 2 + ww * dx, p[1] - .03, p[2] - .03))
    return L


def azotea(ancha=False):
    """MOD 05. La azotea al atardecer: tinacos, tendederos y antenas. De lejos sus tres anillos también parecen un tinaco."""
    L = []
    def cielo(t):
        t.taza(-.55, 3.05, .78, .75)
        for (x, y, n) in ((-1.5, 3.1, 7), (1.2, 4.55, 8), (-.6, 4.35, 6), (1.75, 2.75, 6)) + (((-4.0, 3.6, 8), (3.9, 3.7, 9), (4.8, 2.8, 6), (-4.9, 2.6, 6)) if ancha else ()):
            for i in range(n):
                w = .35 + .75 * math.sin((i + .5) / n * math.pi); t.raya(curva_([(x - w + R.normal(0, .06), y + i * .05), (x, y + i * .05 + .015), (x + w + R.normal(0, .06), y + i * .05)], 14), .012, .8)
        for (x, y, k) in ((-.9, 3.75, 1), (-.55, 3.92, .8), (-1.15, 4.0, .7), (.1, 4.72, .6)): t.raya(curva_([(x - .14 * k, y + .04 * k), (x - .05 * k, y + .07 * k), (x, y), (x + .05 * k, y + .07 * k), (x + .14 * k, y + .04 * k)], 16), .014)
    I = arma('azotea', cielo, None, ancha)
    mx = -1.7 if ancha else 0; W = ANCHO2 / 2 if ancha else ANCHO / 2
    # el Nevado y el Volcán de Fuego, que en Ciudad Guzmán se ven desde cualquier azotea
    nev = [(-2.4, 0), (-2.4, .75), (-1.95, 1.05), (-1.62, 1.42), (-1.42, 1.52), (-1.25, 1.80), (-1.08, 1.72), (-.95, 1.86), (-.78, 1.60), (-.52, 1.42), (-.2, 1.10), (.25, .86), (.62, .74), (.6, 0)]
    def pn(t):
        t.contorno(nev, .016); t.trama(nev, 68, .040, .008, .8)
        t.d.polygon(t._p([(-1.42, 1.52), (-1.25, 1.80), (-1.08, 1.72), (-.95, 1.86), (-.78, 1.60), (-.86, 1.50), (-.95, 1.60), (-1.05, 1.46), (-1.15, 1.58), (-1.28, 1.44)]), fill=0); t.raya([(-1.42, 1.50), (-1.28, 1.44), (-1.15, 1.58), (-1.05, 1.46), (-.95, 1.60), (-.86, 1.50), (-.78, 1.58)], .012)
    L.append(de_pie(dibujada('Nevado', nev, (), pn), mx, -.30, 0))
    vol = [(.05, 0), (.30, .55), (.72, 1.05), (1.02, 1.50), (1.13, 1.62), (1.30, 1.60), (1.42, 1.48), (1.72, 1.02), (2.12, .60), (2.40, .42), (2.40, 0)]
    def pv(t):
        t.contorno(vol, .016); t.trama(vol, 112, .036, .009, .85)
        for a in np.linspace(.2, 1, 7): t.raya(curva_([(1.21, 1.60 - .1 * a), (1.21 + (a - .6) * .7, 1.1), (1.21 + (a - .6) * 1.9, .4)], 16), .012)
    for i, (x, z, k) in enumerate(((1.26, 1.86, .34), (1.42, 2.16, .44), (1.70, 2.46, .52), (2.02, 2.76, .40))): rollo(f'HumoA{i}', x - mx, -.20 - .03 * i, z, k, i + 9)
    L.append(de_pie(dibujada('Volcan', vol, (), pv), -mx, -.44, 0))
    if ancha: loma('LomaZ', -.20, (-W + .05, W - .05), lambda x: .55 + .22 * math.sin(x * 1.1 + 1) + .10 * math.sin(x * 3.1), 66)
    # las casas de atrás
    for i, (x, w, h, d, nx, ny) in enumerate(((-2.35, .85, 1.05, .30, 2, 2), (-1.45, .70, .82, .34, 2, 2), (.62, .78, .92, .34, 2, 2), (1.46, .92, 1.22, .30, 3, 3))): L += casa(f'CasaA{i}', x, -.98 - .05 * i, w, h, d, nx, ny, sem=i + 2)
    L += tinaco(-1.98, -.92, 1.05, 1.0, 1) + antena(-1.62, -.9, 1.05, 1.0) + tinaco(1.72, -1.0, 1.22, .9, 2) + antena(2.12, -1.0, 1.22, .9, -.3) + antena(.95, -1.0, .92, .7) + tinaco(-1.12, -.92, .82, .72, 5)
    # las de en medio, a los lados de la lámpara
    for i, (x, w, h, d, nx, ny) in enumerate(((-2.40, .92, .80, .62, 2, 1), (1.40, 1.02, .66, .62, 3, 1))): L += casa(f'CasaB{i}', x, -2.35 - .15 * i, w, h, d, nx, ny, sem=i + 7, a=.15, b=.22)
    L += tinaco(-2.02, -2.15, .80, 1.15, 3) + antena(2.12, -2.2, .66, 1.15, .4)
    L += tendedero((-1.52, -2.62, 1.42), (-1.1, -1.1, 1.02), ['calcetin', 'calcetin'], .06, 3)
    if ancha:
        for i, (x, w, h, d, nx, ny) in enumerate(((-5.75, .95, 1.10, .30, 3, 2), (-4.70, .80, .78, .34, 2, 1), (-3.80, 1.05, 1.34, .30, 3, 3), (2.75, .85, .80, .34, 2, 2), (3.70, 1.05, 1.42, .30, 3, 3), (4.85, .85, 1.0, .34, 2, 2))): L += casa(f'CasaD{i}', x, -.98 - .05 * (i % 3), w, h, d, nx, ny, sem=i + 21)
        L += tinaco(-5.3, -.92, 1.10, 1.0, 11) + tinaco(-3.2, -.92, 1.34, .9, 12) + antena(-3.55, -.9, 1.34, 1.0) + antena(-4.4, -.9, .78, .9, -.3) + tinaco(3.0, -.92, .80, .9, 13) + antena(4.5, -1.0, 1.42, 1.0) + tinaco(5.3, -1.0, 1.0, 1.0, 14)
        for i, (x, w, h, d, nx, ny) in enumerate(((-5.80, 1.15, .92, .62, 3, 1), (-3.95, 1.05, .70, .62, 2, 1), (3.05, 1.10, .74, .62, 3, 1), (4.70, 1.10, .96, .62, 2, 1))): L += casa(f'CasaE{i}', x, -2.35 - .12 * i, w, h, d, nx, ny, sem=i + 31, a=.15, b=.22)
        L += tinaco(-5.2, -2.15, .92, 1.2, 15) + antena(-3.4, -2.3, .70, 1.2, .4) + antena(3.5, -2.3, .74, 1.1, -.4) + tinaco(5.25, -2.4, .96, 1.15, 16) + tendedero((-4.7, -2.5, 1.35), (-3.9, -1.1, 1.62), ['calcetin', 'playera'], .08, 21)
        L += casa('CasaF0', -5.85, -3.62, 2.3, .52, .70, 4, 1, sem=41, a=.17, b=.17) + casa('CasaF1', 3.35, -3.70, 2.4, .56, .68, 4, 1, sem=42, a=.17, b=.18) + tinaco(4.9, -3.45, .56, 1.25, 17) + antena(3.75, -3.5, .56, 1.1, .3)
    # enfrente: la azotea por donde pasa el gato
    b0 = -3.55
    L += casa('CasaC0', -2.45, b0, 1.72, .60, .72, 3, 1, sem=11, a=.17, b=.20) + casa('CasaC1', 1.05, b0 - .1, 1.40, .46, .66, 3, 1, sem=12, a=.16, b=.15)
    L += tendedero((1.12, b0 + .10, 1.14), (2.38, b0 + .02, 1.04), ['calcetin', 'pantalon', 'vestido'], .07, 7) # a un lado: enfrente de la base parecía que la lámpara traía ropa adentro
    L += [hilo('Palo', [(x, y, .44), (x, y, z)], .016, mat_simple('Pinza', (.20, .20, .20), .7)) for x, y, z in ((1.12, b0 + .10, 1.20), (2.38, b0 + .02, 1.10))]
    L.append(de_pie(gato('Gato azotea', .62, paso=.18), -2.30, b0 + .22, .600))
    return I


# ── Piezas para los demás lugares ───────────────────────────────────────────────────────────
def arma(nombre, cielo, piso, ancha, w=None):
    w = w or (ANCHO2 if ancha else ANCHO); pagina('Cielo ' + nombre, cielo, w=w); pagina('Piso ' + nombre, piso or (lambda t: None), pared=False, w=w)
    return dict(piso=PAGINAS['Piso ' + nombre], cielo=PAGINAS['Cielo ' + nombre], luces=[])
def foquito(x, y, z, e=1.0, r=.04):
    l = bpy.data.lights.new('Foquito', 'POINT'); l.energy = e; l.shadow_soft_size = r; o = cuelga(bpy.data.objects.new('Foquito', l)); o.location = (x, y, z); o['e'] = e; o.visible_camera = False; return o
def nubes(t, L, sem=1):
    q = np.random.default_rng(sem)
    for (x, y, n, k) in L:
        for i in range(n):
            w = k * (.35 + .75 * math.sin((i + .5) / n * math.pi)); t.raya(curva_([(x - w + q.normal(0, .06), y + i * .05), (x, y + i * .05 + .015), (x + w + q.normal(0, .06), y + i * .05)], 14), .012, .85)
def estrellas(t, n, x0, x1, y0, y1, sem=2):
    q = np.random.default_rng(sem)
    for _ in range(n):
        x, y, r = q.uniform(x0, x1), q.uniform(y0, y1), q.uniform(.022, .060)
        for a in (0, 45, 90, 135):
            k = r if a % 90 == 0 else r * .45; dx, dy = k * math.cos(math.radians(a)), k * math.sin(math.radians(a)); t.raya([(x - dx, y - dy), (x + dx, y + dy)], .009, .9)
def glifo(ch, px=700):
    """Una letra del esténcil: sus pedazos sueltos, de 0 a 1 de alto. Lo que falta entre ellos son los puentes que la sostienen."""
    from PIL import ImageFont
    from shapely.geometry import Polygon
    import cv2
    f = ImageFont.truetype(os.path.join(DATOS, 'estencil.ttf'), px); im = Image.new('L', (px * 2, px * 2), 0); ImageDraw.Draw(im).text((px // 2, px // 4), ch, font=f, fill=255); a = np.asarray(im)
    H = Image.new('L', (px * 2, px * 2), 0); ImageDraw.Draw(H).text((px // 2, px // 4), 'H', font=f, fill=255); y = np.where(np.asarray(H).max(1) > 128)[0]; y0, y1 = y[0], y[-1]; k = 1 / (y1 - y0); x0 = np.where(a.max(0) > 128)[0][0]
    F, J = cv2.findContours((a > 128).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); L = []
    for q, h in zip(F, J[0]):
        if h[3] >= 0 or len(q) < 30: continue
        L.append(Polygon([((x - x0) * k, (y1 - y) * k) for x, y in q[:, 0]]).simplify(.004).buffer(0))
    return L
def letras(texto, y, alto, ancho, orilla=.052, z=0.0, aprieta=1.0):
    """La plantilla del estudio: cartulina negra con la letra calada y papel delgado atrás. De noche, la lámpara la prende."""
    from shapely.ops import unary_union
    from shapely import affinity
    G = [[affinity.scale(p, alto * aprieta, alto, origin=(0, 0)) for p in glifo(ch)] for ch in texto]; W = [max(p.bounds[2] for p in g) for g in G]; aire = (ancho - sum(W) - 2 * orilla) / (len(G) - 1)
    x = -ancho / 2 + orilla; sale_ = []; negro = mat_papel('Cartulina negra', negro=True) if 'Cartulina negra' not in bpy.data.materials else bpy.data.materials['Cartulina negra']
    for i, (g, w) in enumerate(zip(G, W)):
        placa = unary_union(g).buffer(orilla + .03).buffer(-.03).union(unary_union([p for p in g])).simplify(.003); placa = max(placa.geoms, key=lambda q: q.area) if placa.geom_type != 'Polygon' else placa
        o = carta(f'Letra{i} {texto[i]}', [list(placa.exterior.coords)[:-1]], [list(p.exterior.coords)[:-1] for p in g], negro, .035); gi = (azar(i * 7 + 2) - .5) * .10
        def pinta(t, w=w): t.trama(rect(-.1, -.1, w + .2, alto * .30), 62, .030, .007, .55); t.trama(rect(-.1, -.1, w + .2, alto * .12), 118, .030, .007, .6)
        b = placa.buffer(-.018); b = max(b.geoms, key=lambda q: q.area) if b.geom_type != 'Polygon' else b
        h = dibujada(f'HojaLetra{i}', list(b.exterior.coords)[:-1], (), pinta, grueso=.004, pasa=.86) if False else dibujada(f'HojaLetra{i}', list(b.exterior.coords)[:-1], (), pinta, pasa=.86)
        h.parent = o; h.location = (0, 0, -.030); de_pie(o, x, y + (azar(i * 3) - .5) * .05, z, gi); sale_.append((x, x + w)); x += w + aire
    return sale_


def loma(nombre, y, xs, f, ang=60, paso=.040, detalle=None):
    p = [(xs[0], 0)] + corrida(np.linspace(xs[0], xs[-1], 60), f) + [(xs[-1], 0)]
    def pinta(t):
        t.contorno(p, .015); t.trama(p, ang, paso, .008, .85)
        if detalle: detalle(t)
    return de_pie(dibujada(nombre, p, (), pinta), 0, y, 0)


def rollo(nombre, x, y, z, k, i):
    """Una bocanada de humo enroscada."""
    p = suaviza([(k * .5 * (1 + .16 * math.cos(5 * a + i)) * math.cos(a), k * .42 * (1 + .16 * math.sin(4 * a + i)) * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 15)[:-1]], 2)
    return de_pie(dibujada(nombre, p, (), lambda t: (t.contorno(p, .012), t.raya([(k * .05 * a * math.cos(a), k * .045 * a * math.sin(a)) for a in np.linspace(.4, 7.4, 50)], .013), t.trama([q for q in p if q[1] < 0], 20, .04, .008))), x, y, z)


# ── Portada ─────────────────────────────────────────────────────────────────────────────────
def portada(ancha=False):
    W = ANCHO2 / 2 if ancha else ANCHO / 2
    def cielo(t):
        t.taza(.95 if not ancha else 3.0, 4.18 if not ancha else 3.9, .58, .80, 4)
        estrellas(t, 26 if not ancha else 52, -W + .3, W - .3, 2.4, 5.0, 5); nubes(t, [(-1.4, 4.2, 6, .8), (1.3, 2.75, 7, .9)] + ([(-3.6, 3.3, 8, 1.1), (3.7, 4.1, 7, 1.0)] if ancha else []), 6)
    I = arma('portada', cielo, None, ancha)
    loma('Loma1', -.25, (-W + .05, W - .05), lambda x: .95 + .35 * math.sin(x * 1.3 + 1) + .22 * math.sin(x * 2.9), 66)
    loma('Loma2', -.60, (-W + .05, W - .05), lambda x: .62 + .24 * math.sin(x * 1.9 + 3) + .10 * math.sin(x * 4.7), 118, .034)
    xs = np.arange(-W + .35, W - .2, .62 if ancha else .74)
    for i, x in enumerate(xs):
        if abs(x) > .95: casa(f'CasaP{i}', x, -1.05 - .25 * azar(i), .40 + .22 * azar(i + 4), .42 + .5 * azar(i * 3), .22, 2, 2 if azar(i * 3) > .5 else 1, sem=i + 20, a=.085, b=.12)
    R_ = letras('SKULLCAT', -3.55, .72 if not ancha else 1.26, 4.36 if not ancha else 8.6, .037 if not ancha else .056, z=.045, aprieta=.76 if not ancha else .86)
    # la base de la lámpara les tapa la luz a las dos L: detrás llevan su propio foquito, que nada más las alumbra a ellas
    alto = .72 if not ancha else 1.26; ellas = bpy.data.collections.new('Las eles'); [ellas.objects.link(bpy.data.objects[f'HojaLetra{i}']) for i in (3, 4)]
    for q in ellas.collection_objects: q.light_linking.link_state = 'INCLUDE'
    for i in (3, 4):
        for z in (.24, .70): l = foquito(sum(R_[i]) / 2, -3.55 + .52 * alto, .045 + z * alto, 2.1 * (alto / .72) ** 1.35, .22 * alto); l.light_linking.receiver_collection = ellas; I['luces'].append(l)
    k = .50 if not ancha else .72; x = R_[1][0] - .34 * k; de_pie(gato('Gato portada', k, pose='sentado', cola=.3), x, -3.55, (.79 if not ancha else 1.345))
    return I


# ── MOD 01: el faro ─────────────────────────────────────────────────────────────────────────
def ola(nombre, y, x0, x1, alto, largo, fase, sem=1):
    """Una fila de olas con su cresta enroscada."""
    p = []; n = int((x1 - x0) / largo) + 2; xs = x0 - fase * largo
    for i in range(n):
        a = xs + i * largo
        for u, v in ((0, .30), (.12, .34), (.26, .52), (.38, .80), (.50, .98), (.62, 1.0), (.72, .90), (.76, .74), (.70, .62), (.62, .64), (.60, .54), (.68, .42), (.82, .32)): p.append((a + u * largo, alto * (v * (.86 + .28 * azar(i + sem)))))
    p = suaviza([(a, b) for a, b in p], 1, cerrado=False); from shapely.geometry import Polygon, box
    q = Polygon([(xs - .1, 0)] + p + [(xs + n * largo + .1, 0)]).buffer(0).intersection(box(x0, 0, x1, alto * 2)); q = max(q.geoms, key=lambda g: g.area) if q.geom_type != 'Polygon' else q; fig = list(q.exterior.coords)[:-1]
    def pinta(t):
        t.contorno(fig, .016)
        for d in (.05, .095, .145, .20):
            for g in ([q.buffer(-d)] if q.buffer(-d).geom_type == 'Polygon' else q.buffer(-d).geoms):
                if not g.is_empty:
                    c = [z for z in g.exterior.coords if z[1] > .06]
                    for i in range(0, len(c) - 3, 1):
                        if math.hypot(c[i+1][0]-c[i][0], c[i+1][1]-c[i][1]) < .3: t.raya(c[i:i+2], .010, .85, fin=False)
    return de_pie(dibujada(nombre, fig, (), pinta), 0, y, 0)
def barquito(x, y, z, k=1.0, sem=1, voltea=False):
    s = -1 if voltea else 1
    casco = [(-.50, .24), (-.30, 0), (.30, 0), (.50, .24), (.18, .16), (0, .30), (-.18, .16)]; vela = [(-.19, .15), (0, .56), (.19, .15), (0, .29)]
    c = [(s * a * k, b * k) for a, b in casco]; v = [(s * a * k, b * k) for a, b in vela]
    def pc(t): t.contorno(c, .012); t.trama([c[1], c[2], c[3], c[4]], 70, .026, .008); t.raya([c[4], c[2]], .008)
    def pv(t): t.contorno(v, .012); t.raya([v[1], v[3]], .010); t.trama([v[1], v[2], v[3]], 60, .024, .008)
    de_pie(dibujada(f'Vela{sem}', v, (), pv), x, y + .03, z, (azar(sem) - .5) * .3); return de_pie(dibujada(f'Barco{sem}', c, (), pc), x, y, z, (azar(sem) - .5) * .3)
def gaviota(x, y, z, k=1.0, sem=1, cuelga_de=5.1):
    p = suaviza([(-.40, .16), (-.22, .20), (-.06, .08), (0, .11), (.06, .08), (.22, .20), (.40, .16), (.24, .11), (.08, 0), (0, -.03), (-.08, 0), (-.24, .11)], 1); p = [(a * k, b * k) for a, b in p]
    de_pie(dibujada(f'Gaviota{sem}', p, (), lambda t: (t.contorno(p, .010), t.trama([p[0], p[1], p[2], p[-1]], 80, .02, .007))), x, y, z, (azar(sem) - .5) * .9, -.2)
    hilo('HiloG', [(x, y, z + .08 * k), (x, y, cuelga_de)], .0035)
def faro(ancha=False):
    W = ANCHO2 / 2 if ancha else ANCHO / 2; dx = 0
    def cielo(t):
        t.trama(rect(-W + .06, .3, 2 * W - .12, 4.8), 0, .056, .020, .86)
        for (a0, a1) in ((13, 30), (150, 167), (52, 60), (119, 127)): t.d.polygon(t._p([(0, 2.35), (9 * math.cos(math.radians(a0)), 2.35 + 9 * math.sin(math.radians(a0))), (9 * math.cos(math.radians(a1)), 2.35 + 9 * math.sin(math.radians(a1)))]), fill=0)
        t.d.polygon(t._p(circulo(1.12, 4.28, .50)), fill=0); t.taza(1.12, 4.28, .50, .75, 2); estrellas(t, 22 if not ancha else 46, -W + .3, W - .3, 3.2, 5.0, 9); nubes(t, [(-1.5, 3.35, 9, .85), (1.7, 3.0, 6, .7)] + ([(-3.7, 4.2, 8, 1.1), (3.6, 3.4, 9, 1.0)] if ancha else []), 3)
    def piso(t):
        for i in range(30): y = .5 + i * .16; t.raya(curva_([(x, y + .04 * math.sin(x * 3 + i)) for x in np.linspace(-W + .1, W - .1, 14)], 60), .010, .7)
    I = arma('faro', cielo, piso, ancha)
    ola('Ola1', -.45, -W + .06, W - .06, .78, .82, .1, 1); ola('Ola2', -1.05, -W + .02, W - .02, .70, .90, .55, 2); ola('Ola3', -1.60, -W + .06, W - .06, .56, .78, .2, 3)
    ola('Ola4', -3.05, -W + .02, W - .02, .52, .95, .62, 4); ola('Ola5', -3.75, -W + .04, W - .04, .44, 1.05, .15, 5)
    # la piedra donde está parado
    pie = suaviza([(-1.05, 0), (-.92, .20), (-.62, .26), (-.40, .16), (-.1, .22), (.25, .15), (.55, .27), (.86, .20), (1.02, 0)], 1)
    de_pie(dibujada('Piedra', pie, (), lambda t: (t.contorno(pie, .014), t.trama(pie, 52, .030, .010, .9, cruza=True))), 0, -2.95, 0)
    barquito(-1.62, -1.32, .42, .95, 1); barquito(1.72, -.78, .55, .62, 2, True); barquito(1.55, -3.42, .22, 1.05, 3, True)
    if ancha: barquito(-4.4, -1.35, .40, 1.0, 4); barquito(4.1, -1.35, .38, .9, 5, True); barquito(-3.9, -3.4, .24, 1.25, 6); barquito(3.9, -3.42, .22, 1.3, 7, True)
    for i, (x, y, z, k) in enumerate(((-1.55, -.9, 3.35, 1.0), (-.95, -1.5, 3.95, .8), (1.62, -1.1, 2.85, .9)) + (((-3.5, -1.2, 3.0, 1.1), (3.4, -1.3, 3.7, 1.0)) if ancha else ())): gaviota(lejos(x, ancha), y, z, k, i)
    # la cola de una ballena, por si alguien se fija
    col = suaviza([(-.10, 0), (-.05, .32), (-.42, .62), (-.60, .60), (-.36, .80), (-.05, .66), (0, .58), (.05, .66), (.36, .80), (.60, .60), (.42, .62), (.05, .32), (.10, 0)], 2)
    de_pie(dibujada('Ballena', col, (), lambda t: (t.contorno(col, .014), t.trama(col, 82, .030, .009))), 1.95 if not ancha else 5.0, -1.32, .30, .2)
    # el gato pesca
    k = .56; x0, y0, z0 = (-2.12, -3.30, .30) if not ancha else (-1.95, -3.35, .30); barquito(x0 + .46, y0 - .03, z0 - .18, 1.45, 9); de_pie(gato('Gato faro', k, pose='sentado', cola=.1), x0, y0 + .03, z0 - .02)
    hilo('Caña', [(x0 + .56, y0, z0 + .30), (x0 + 1.22, y0 - .02, z0 + .98)], .011, mat_simple('Pinza', (.20, .20, .20), .7)); hilo('Sedal', cuelga_hilo((x0 + 1.22, y0 - .02, z0 + .98), (x0 + 1.32, y0 - .05, .20), -.02), .0035)
    return I


# ── MOD 02: los globos de Cantoya ───────────────────────────────────────────────────────────
def globo(x, y, z, k=1.0, sem=1, prende=.5, I=None):
    """De papel de China, con su mecha: cada uno trae su lucecita."""
    p = suaviza([(-.12, 0), (-.30, .28), (-.42, .58), (-.38, .86), (-.20, 1.04), (0, 1.09), (.20, 1.04), (.38, .86), (.42, .58), (.30, .28), (.12, 0)], 1); p = [(a * k, b * k) for a, b in p]
    def pinta(t):
        t.contorno(p, .012)
        for u in (-.62, -.22, .22, .62): t.raya(curva_([(u * .24 * k, 0), (u * .84 * k * .9, .58 * k), (u * .30 * k, 1.05 * k)], 18), .008)
        if sem % 3 == 0: [t.raya([(-.40 * k, h * k), (.40 * k, h * k)], .03, .8) for h in (.48, .66)]
        elif sem % 3 == 1: t.trama([q for q in p if q[1] > .5 * k], 0, .07 * k, .02 * k, .8)
    o = dibujada(f'Globo{sem}', p, (), pinta) ; gi = (azar(sem) - .5) * .4; de_pie(o, x, y, z, gi); m = o.data.materials[0]
    for a in (math.pi / 3, -math.pi / 3): de_pie(carta(f'Globo{sem}b', [p], [], m), x, y, z, gi + a)
    if I is not None and prende: I['luces'].append(foquito(x, y - .16 * k, z + .20 * k, prende * k * k * 5, .05))
def arbol(x, y, h, sem=1, z=0):
    r = h * .34; q = np.random.default_rng(sem); p = suaviza([(r * (1 + .22 * q.normal()) * math.cos(a), h * .66 + r * 1.05 * (1 + .18 * q.normal()) * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 13)[:-1]], 2); tr = [(-.03 * h, 0), (.03 * h, 0), (.02 * h, h * .5), (-.02 * h, h * .5)]
    de_pie(dibujada(f'Arbol{sem}', p, (), lambda t: (t.contorno(p, .012), t.trama(p, 50 + sem * 13 % 60, .034, .010, .9), [t.raya(circulo(q.uniform(-r * .5, r * .5), h * .66 + q.uniform(-r * .5, r * .5), r * .22, 10, a0=.3, a1=3.4), .009) for _ in range(6)])), x, y, z, (azar(sem) - .5) * .5)
    de_pie(carta(f'Tronco{sem}', [tr], [], mat_papel(f'Tronco{sem}', tono=.5)), x, y + .015, z, (azar(sem) - .5) * .5)
def iglesia(x, y, k=1.0):
    p = [(0, 0), (1.3 * k, 0), (1.3 * k, .72 * k), (1.12 * k, .72 * k), (1.12 * k, 1.25 * k), (1.02 * k, 1.42 * k), (.92 * k, 1.25 * k), (.92 * k, .80 * k), (.65 * k, 1.04 * k), (.38 * k, .80 * k), (.38 * k, 1.25 * k), (.28 * k, 1.42 * k), (.18 * k, 1.25 * k), (.18 * k, .72 * k), (0, .72 * k)]
    h = [arco(.52 * k, 0.04, .26 * k, .42 * k), arco(.23 * k, .98 * k, .10 * k, .18 * k), arco(.97 * k, .98 * k, .10 * k, .18 * k), circulo(.65 * k, .70 * k, .09 * k, 16)]
    def pinta(t): t.contorno(p, .014); [t.contorno([(a + (a - sum(z[0] for z in q) / len(q)) * .2, b + (b - sum(z[1] for z in q) / len(q)) * .15) for a, b in q], .010) for q in h]; t.trama([(1.12 * k, 0), (1.3 * k, 0), (1.3 * k, .72 * k), (1.12 * k, .72 * k)], 60, .03, .009); t.raya([(0, .66 * k), (1.3 * k, .66 * k)], .012)
    return de_pie(dibujada('Iglesia', p, h, pinta), x, y, 0)
def globos(ancha=False):
    W = ANCHO2 / 2 if ancha else ANCHO / 2
    def cielo(t): t.taza(-.35 if not ancha else -1.2, 3.62, .62, .75, 6); estrellas(t, 40 if not ancha else 84, -W + .3, W - .3, 1.9, 5.0, 12); nubes(t, [(1.35, 4.5, 6, .7), (-1.6, 2.7, 6, .7)], 8)
    I = arma('globos', cielo, None, ancha)
    loma('Cerro1', -.22, (-W + .05, W - .05), lambda x: 1.05 + .45 * math.sin(x * .9 + .4) + .12 * math.sin(x * 3.1), 70); loma('Cerro2', -.50, (-W + .05, W - .05), lambda x: .66 + .22 * math.sin(x * 1.7 + 2), 115, .034)
    iglesia(-2.25 if not ancha else -4.2, -.95, .95 if not ancha else 1.15); n = 9 if ancha else 4
    for i in range(n):
        x = (-W + .2) + (2 * W - .5) * i / (n - 1)
        if not ancha: x = (-.95, .62, 1.18, 1.72)[i]
        if ancha and x < -1.8 and x > -3.9: continue
        casa(f'CasaG{i}', lejos(x - .1, ancha), -1.02 - .18 * azar(i), .50 + .16 * azar(i + 2), .46 + .34 * azar(i * 5), .26, 2, 1 if azar(i * 5) < .6 else 2, sem=i + 40, a=.09, b=.13)
    for i, (x, y, h) in enumerate(((-2.15, -2.5, .95), (2.12, -2.35, 1.05), (-2.25, -3.6, .75), (2.25, -3.75, .70), (-1.62, -1.5, .62)) + (((-4.2, -2.4, 1.1), (4.3, -2.5, 1.2), (3.4, -1.6, .9), (-3.2, -3.5, .8), (3.3, -3.7, .85)) if ancha else ())): arbol(lejos(x, ancha), y, h, i + 1)
    G = ((-1.72, -1.15, 3.05, .92), (1.55, -.95, 3.42, 1.0), (-.85, -.62, 4.12, .60), (.72, -.55, 4.45, .52), (2.05, -1.9, 2.05, .74), (-2.10, -2.1, 1.92, .62), (.15, -.45, 3.72, .40))
    if ancha: G += ((-3.4, -1.0, 3.3, 1.05), (3.6, -1.2, 3.0, 1.1), (4.3, -.7, 4.2, .6), (-4.3, -.7, 4.3, .6), (-2.7, -.6, 4.55, .5), (2.7, -.6, 4.5, .55), (4.2, -2.4, 2.2, .7))
    for i, (x, y, z, k) in enumerate(G): globo(lejos(x, ancha), y, z, k, i + 1, 1.6, I)
    # el gato se fue colgado de uno
    k = .52; gx, gy, gz = (1.30, -3.1, 1.62) if not ancha else (2.75, -3.0, 1.9); globo(gx + .50, gy + .02, gz + 1.02, .98, 30, 2.0, I); de_pie(gato('Gato globos', k, pose='colgado', cola=.2), gx, gy, gz)
    return I


# ── MOD 03: el fondo del mar ────────────────────────────────────────────────────────────────
def alga(x, y, h, sem=1, k=1.0):
    q = np.random.default_rng(sem); L = [tira(curva_([(.10 * math.sin(i * 1.1 + sem) * k, h * i / 6) for i in range(7)], 40), [.030 * k, .024 * k, .012 * k])]
    for i in range(int(h / .17)):
        z = .12 + i * .17; s = 1 if i % 2 else -1; bx = .10 * math.sin(z / h * 6 * 1.1 + sem) * k; l = (.30 - .12 * z / h) * k; L.append(tira(curva_([(bx, z), (bx + s * l * .6, z + .10), (bx + s * l, z + .24)], 14), [.020 * k, .058 * k, .010 * k]))
    from shapely.ops import unary_union
    g = unary_union(L).buffer(.004); g = max(g.geoms, key=lambda a: a.area) if g.geom_type != 'Polygon' else g; p = list(g.exterior.coords)[:-1]
    return de_pie(dibujada(f'Alga{sem}', p, [list(r.coords)[:-1] for r in g.interiors if len(r.coords) > 4 and __import__('shapely').geometry.Polygon(r).area > .002], lambda t: (t.contorno(p, .009), t.trama(p, 88, .030, .006, .7))), x, y, 0, (azar(sem) - .5) * .5)
def coral(x, y, h, sem=1):
    L = []
    def rama(a, b, ang, l, g, n):
        c, d = a + l * math.sin(ang), b + l * math.cos(ang); L.append(tira([(a, b), (c, d)], [g, g * .8]))
        if n: [rama(c, d, ang + e, l * .74, g * .8, n - 1) for e in (-.52 - .2 * azar(sem + n), .46 + .2 * azar(sem * 2 + n))]
    rama(0, 0, 0, h * .34, .045, 4); from shapely.ops import unary_union
    g = unary_union(L).buffer(.012).buffer(-.012); g = max(g.geoms, key=lambda a: a.area) if g.geom_type != 'Polygon' else g; p = list(g.exterior.coords)[:-1]
    return de_pie(dibujada(f'Coral{sem}', p, [list(r.coords)[:-1] for r in g.interiors if len(r.coords) > 4], lambda t: (t.contorno(p, .009), [t.raya(circulo(a, b, .010, 6), .006) for a, b in [(azar(i) * h - h / 2, azar(i * 7) * h) for i in range(40)]])), x, y, 0, (azar(sem) - .5) * .5)
def pez(x, y, z, k=1.0, sem=1, voltea=False, cuelga_de=None):
    s = -1 if voltea else 1; p = suaviza([(.50, 0), (.34, .15), (.05, .19), (-.22, .08), (-.46, .20), (-.40, 0), (-.46, -.20), (-.22, -.08), (.05, -.17), (.34, -.12)], 1); p = [(s * a * k, b * k) for a, b in p]
    def pinta(t): t.contorno(p, .010); t.raya(circulo(s * .34 * k, .04 * k, .026 * k, 10), .010); [t.raya(curva_([(s * (.18 - i * .11) * k, .13 * k), (s * (.12 - i * .11) * k, 0), (s * (.18 - i * .11) * k, -.12 * k)], 8), .008) for i in range(4)]; t.trama([q for q in p if s * q[0] < -.2 * k], 0, .03 * k, .008)
    de_pie(dibujada(f'Pez{sem}', p, [circulo(s * .34 * k, .04 * k, .020 * k, 10)], pinta), x, y, z, (azar(sem) - .5) * .7)
    if cuelga_de: hilo('HiloP', [(x, y, z + .16 * k), (x, y, cuelga_de)], .0033)
def fondo(ancha=False):
    W = ANCHO2 / 2 if ancha else ANCHO / 2
    def cielo(t):
        for i in range(13): # la luz que baja del agua
            a = -.75 + i * .125; x = a * W * 1.1; t.trama([(x, 5.1), (x + .22, 5.1), (x * 1.5 + .75, 1.4), (x * 1.5 + .10, 1.4)], 96 - a * 22, .055, .008, .55)
        for i in range(9): y = 4.95 - i * .06; t.raya(curva_([(x, y + .03 * math.sin(x * 5 + i)) for x in np.linspace(-W + .1, W - .1, 16)], 60), .010, .8)
    def piso(t):
        q = np.random.default_rng(3)
        for i in range(34): y = .4 + i * .14; t.raya(curva_([(x, y + .05 * math.sin(x * 2.2 + i * .6)) for x in np.linspace(-W + .1, W - .1, 12)], 40), .008, .5)
        for _ in range(50): x, y = q.uniform(-W, W), q.uniform(.3, 5); t.raya(circulo(x, y, q.uniform(.02, .06), 9), .008, .8)
    I = arma('fondo', cielo, piso, ancha)
    # un barco que ya no salió
    bar = [(-.95, .10), (-.80, 0), (.75, 0), (1.02, .52), (.70, .42), (.62, .60), (.30, .52), (.34, 1.35), (.27, 1.35), (.22, .50), (-.30, .40), (-.34, 1.02), (-.41, 1.02), (-.44, .38), (-.80, .34)]
    de_pie(dibujada('Naufragio', bar, [circulo(-.5, .20, .05, 12), circulo(-.2, .22, .05, 12), circulo(.1, .24, .05, 12), circulo(.4, .27, .05, 12)], lambda t: (t.contorno(bar, .014), t.trama(bar, 6, .05, .010, .9), t.trama(bar, 74, .06, .006, .7))), -1.35 if not ancha else -3.6, -.42, 0, 0)
    A = [(-2.2, -1.1, 2.6), (-1.85, -1.5, 1.9), (2.15, -1.0, 2.9), (1.75, -1.35, 2.1), (-2.25, -2.6, 1.5), (2.28, -2.7, 1.7), (1.35, -.62, 1.7), (-.95, -.55, 1.5)]
    if ancha: A += [(-4.5, -1.0, 3.0), (-4.1, -1.6, 2.2), (4.5, -1.1, 3.1), (4.0, -1.5, 2.3), (3.2, -.7, 2.0), (-4.4, -3.0, 1.7), (4.5, -3.0, 1.9), (-2.6, -.7, 1.8), (3.1, -3.2, 1.2)]
    for i, (x, y, h) in enumerate(A): alga(lejos(x, ancha), y, h, i + 1, 1.0 + .3 * azar(i))
    for i, (x, y, h) in enumerate([(-1.55, -2.35, .85), (1.62, -2.2, .95), (-1.75, -3.6, .62), (1.95, -3.65, .58), (.95, -1.1, .7)] + ([(-3.5, -2.3, 1.0), (3.6, -2.4, 1.1), (-3.0, -3.7, .7), (2.7, -3.9, .6)] if ancha else [])): coral(lejos(x, ancha), y, h, i + 1)
    F = [(-1.45, -1.2, 3.35, .62), (-.98, -1.35, 3.62, .55), (-1.62, -1.0, 3.88, .58), (-1.10, -1.1, 4.15, .46), (-1.85, -1.3, 3.55, .40), (1.52, -1.4, 2.72, .9), (.95, -.9, 4.05, .5), (1.72, -1.1, 3.92, .44)]
    if ancha: F += [(-3.6, -1.2, 3.0, .8), (-3.0, -1.1, 3.5, .6), (-3.9, -1.0, 3.8, .55), (3.4, -1.3, 3.1, 1.0), (3.9, -1.0, 4.0, .6), (2.9, -.9, 4.2, .5)]
    for i, (x, y, z, k) in enumerate(F): pez(lejos(x, ancha), y, z, k, i + 1, i in (5, 7, 11), 5.1)
    q = np.random.default_rng(8)
    for i in range(16 if not ancha else 28): # burbujas de papel
        r = q.uniform(.035, .10); x, y, z = q.choice([-1, 1]) * q.uniform(.95, W - .25), -q.uniform(.8, 3.2), q.uniform(1.2, 4.4); de_pie(carta(f'Burbuja{i}', [circulo(0, 0, r, 22)], [circulo(0, 0, r * .72, 22)], mat_papel(f'Burbuja{i % 4}') if f'Burbuja{i % 4}' not in bpy.data.materials else bpy.data.materials[f'Burbuja{i % 4}']), x, y, z, q.uniform(-.6, .6)); hilo('HiloB', [(x, y, z + r), (x, y, 5.1)], .003)
    # el gato, con escafandra
    k = .60; x0, y0 = (-2.22, -3.35) if not ancha else (-1.9, -3.4); de_pie(gato('Gato fondo', k, paso=.62), x0, y0, .0); cx, cz = x0 + 1.86 * k, 1.27 * k
    M = mat_papel('Casco', tono=.95); de_pie(carta('Casco', [circulo(0, 0, .62 * k, 44)], [circulo(0, 0, .50 * k, 44)], M), cx, y0 - .05, cz); [de_pie(carta('Perno', [circulo(0, 0, .030 * k, 10)], [], bpy.data.materials['Cartulina negra']), cx + .56 * k * math.cos(a), y0 - .065, cz + .56 * k * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 9)[:-1]]
    hilo('Manguera', [(cx - .3 * k, y0 + .05, cz + .5 * k)] + [(cx - .3 * k - .35 * math.sin(t * 3.0), y0 + .4 + t * .5, cz + .5 * k + t * 3.4) for t in np.linspace(.05, 1, 20)], .016, bpy.data.materials['Cartulina negra'])
    return I


# ── MOD 04: el volcán ───────────────────────────────────────────────────────────────────────
def volcan(ancha=False):
    W = ANCHO2 / 2 if ancha else ANCHO / 2
    def cielo(t):
        t.taza(-1.45, 4.32, .46, .80, 3); estrellas(t, 18 if not ancha else 40, -W + .3, W - .3, 3.0, 5.0, 15)
        for i in range(26): # el resplandor
            a = math.pi * (i + .5) / 26; r0, r1 = 1.75 + .12 * azar(i), 2.7 + .7 * azar(i * 3); t.raya([(r0 * math.cos(a), 1.9 + r0 * math.sin(a)), (r1 * math.cos(a), 1.9 + r1 * math.sin(a))], .014, .8)
    I = arma('volcan', cielo, None, ancha)
    def capa(n, y, W0, alto, boca, sem, lava):
        q = np.random.default_rng(sem); L = [(-W0, 0), (-W0, .18)]
        for i in range(1, 9): u = i / 9; L.append((-W0 + (W0 - boca) * u, .18 + (alto - .18) * u ** 1.75 + q.normal(0, .035)))
        L += [(-boca, alto), (-boca * .82, alto - .10), (-boca * .4, alto - .16), (boca * .3, alto - .13), (boca * .8, alto - .09), (boca, alto + .02)]
        for i in range(8, 0, -1): u = i / 9; L.append((W0 - (W0 - boca) * u, .18 + (alto - .18) * u ** 1.75 + q.normal(0, .035)))
        L += [(W0, .18), (W0, 0)]; hoy = []
        from shapely.geometry import Polygon
        P_ = Polygon(L).buffer(-.05)
        for (x, a) in lava: # por aquí escurre
            pts = [(x + a * t + .07 * math.sin(t * 7 + x * 3), alto - .16 - t * (alto - .34)) for t in np.linspace(.06, .88, 9)]; g = tira(curva_(pts, 30), [.030, .055, .034, .062, .020]).intersection(P_)
            for h in ([g] if g.geom_type == 'Polygon' else list(getattr(g, 'geoms', []))):
                if h.area > .004: hoy.append(list(h.exterior.coords)[:-1])
        def pinta(t):
            t.contorno(L, .015); t.trama([p for p in L if p[0] <= 0] + [(0, alto - .15), (0, 0)], 64, .038, .009, .85); t.trama([(0, 0), (0, alto - .15)] + [p for p in L if p[0] >= 0], 116, .030, .011, .9); [t.contorno([(a, b) for a, b in h], .014) for h in hoy]
        return de_pie(dibujada(n, L, hoy, pinta), 0, y, 0)
    capa('VolcanA', -.30, W - .05, 2.75, .62, 1, [(-.25, -.35), (.30, .30)]); capa('VolcanB', -.85, W - .15 if not ancha else W - .9, 2.10, .92, 2, [(.62, .50), (.80, 1.22)] + ([(.92, 2.1), (-.80, -1.9)] if ancha else [])) # la lava baja casi toda de un lado: pareja, parecían brazos
    capa('VolcanC', -3.32, W - .02, .80 if not ancha else .92, 1.25 if not ancha else 1.7, 5, [])
    for (x, y, z, e) in ((-.42, -.58, 1.9, 5), (.78, -.60, 1.75, 34), (-.9, -.58, .8, 4), (1.10, -.60, 1.05, 40), (1.55, -.60, .55, 26), (0, -.12, 2.2, 7), (-.6, -.14, 1.2, 4), (.7, -.14, 1.2, 4)): I['luces'].append(foquito(x, y, z, e, .12))
    # el humo, en rollos
    for i, (x, y, z, k) in enumerate(((-.55, -.36, 2.62, .55), (.10, -.42, 2.95, .72), (.72, -.34, 3.38, .62), (.28, -.28, 3.92, .82), (1.12, -.26, 4.25, .60)) + (((1.9, -.25, 4.5, .7),) if ancha else ())):
        rollo(f'Humo{i}', x, y, z, k, i)
    def pino(x, y, h, sem):
        n = 5; p = [(-.03 * h, 0), (-.03 * h, .14 * h)]
        for i in range(n): u = i / n; p += [(-(.24 * (1 - u) + .02) * h, (.14 + .80 * u) * h), (-(.13 * (1 - u)) * h, (.14 + .80 * (u + .16)) * h)]
        p = p + [(0, h)] + [(-a, b) for a, b in p[::-1]]
        de_pie(dibujada(f'Pino{sem}', p, (), lambda t: (t.contorno(p, .010), t.trama(p, 72, .026, .010, .95))), x, y, 0, (azar(sem) - .5) * .5)
    P_ = [(-2.2, -1.5, .95), (-1.85, -1.75, .75), (2.2, -1.45, 1.05), (1.8, -1.7, .7), (-2.28, -2.45, 1.15), (2.28, -2.5, 1.2), (-1.55, -2.2, .62), (1.55, -2.15, .60), (-2.1, -3.75, .85), (2.2, -3.85, .9)]
    if ancha: P_ += [(s * x, y, h) for s in (-1, 1) for (x, y, h) in ((4.4, -1.4, 1.2), (3.9, -1.7, .95), (3.4, -1.5, .8), (4.5, -2.6, 1.3), (3.8, -2.9, 1.0), (3.1, -2.3, .7), (4.2, -3.8, .9))]
    for i, (x, y, h) in enumerate(P_): pino(lejos(x, ancha), y, h, i + 1)
    for i, x in enumerate((-1.25, -.72, .62, 1.12) if not ancha else (-2.6, -1.9, -1.2, -.6, .7, 1.3, 2.0, 2.7)): casa(f'CasaV{i}', lejos(x, ancha), -3.92 - .1 * azar(i), .34 + .1 * azar(i), .24 + .14 * azar(i * 3), .18, 2, 1, sem=i + 60, a=.065, b=.09)
    # el gato asa un bombón en la lava
    k = .58; x0, y0, z0 = (-2.05, -3.12, .30) if not ancha else (-2.7, -3.1, .30); de_pie(gato('Gato volcan', k, pose='sentado', cola=.4), x0, y0, z0); palo = mat_simple('Pinza', (.20, .20, .20), .7)
    hilo('Palito', [(x0 + .60, y0 - .02, z0 + .34), (x0 + 1.30, y0 + .02, z0 + .66)], .010, palo); de_pie(carta('Bombon', [suaviza(rect(-.055, -.045, .13, .10), 2)], [], mat_papel('Bombon', tono=1.15)), x0 + 1.32, y0 - .02, z0 + .68, 0)
    return I


# ── La tuya: una hoja en blanco, un foco pelón y el gato esperando ──────────────────────────
def blanca(ancha=False, eje=0.0):
    """`eje`: dónde va la raya punteada en la pared, para que desde la cámara quede arriba del foco. Aquí la gente dibuja. Cuando la suya se prende, alrededor se para un pueblo entero (ver `pueblo`)."""
    W = ANCHO2 / 2 if ancha else ANCHO / 2
    def cielo(t):
        # la hoja de trabajo del estudio: cuadrícula de puntos, el eje y sus medidas
        for i in range(int(2 * W / .245) + 1):
            for j in range(20): x, y = -W + .12 + i * .245, .42 + j * .245; t.raya([(x - .012, y), (x + .012, y)], .020, .62, fin=False)
        for j in range(26): t.raya([(eje, .95 + j * .15), (eje, 1.03 + j * .15)], .013, .8, fin=False)
    import papel; papel.PAREJO = True; I = arma('blanca', cielo, None, ancha); papel.PAREJO = False
    x = -2.18 if not ancha else -3.4; de_pie(gato('Gato blanca', .60, pose='sentado', cola=.15), x, -3.0, 0)
    # las hojas que ya no quisieron ser
    q = np.random.default_rng(5); m = mat_papel('Bolita', tono=1.05)
    for i, (bx, by, r) in enumerate(((1.75, -3.5, .20), (2.08, -3.05, .15), (1.42, -3.95, .13)) if not ancha else ((3.3, -3.4, .24), (3.75, -2.9, .18), (2.9, -3.9, .15), (4.1, -3.6, .13))):
        P = []; C = []; n, k = 26, 16
        for a in range(k + 1):
            for b in range(n): u, v = math.pi * a / k, 2 * math.pi * b / n; rr = r * (1 + .20 * (azar(int(a * 1.0) * 7 + int(b / 2) * 13 + i * 31) - .5) + .10 * math.sin(5 * v + 3 * u + i)); P.append((bx + rr * math.sin(u) * math.cos(v), by + rr * math.sin(u) * math.sin(v), r * .86 + rr * math.cos(u)))
        for a in range(k):
            for b in range(n): C.append((a * n + b, a * n + (b + 1) % n, (a + 1) * n + (b + 1) % n, (a + 1) * n + b))
        objeto(f'Bolita{i}', malla('Bolita', P, C, liso=False), m)
    return I
def pueblo(ancha=False):
    """Lo que se para alrededor de tu lámpara. Cada pieza trae `sale`: en qué momento se levanta."""
    antes = set(bpy.data.objects); W = ANCHO2 / 2 if ancha else ANCHO / 2; L = []
    def pon_(f, t0):
        a = set(bpy.data.objects); f()
        for o in bpy.data.objects:
            if o not in a and o.parent is None: o['sale'] = t0
    pon_(lambda: loma('Fondo1', -.22, (-W + .05, W - .05), lambda x: .92 + .34 * math.sin(x * 1.1 + 2.2) + .10 * math.sin(x * 3.7), 66), .30)
    pon_(lambda: loma('Fondo2', -.55, (-W + .05, W - .05), lambda x: .52 + .18 * math.sin(x * 1.9 + .4), 112, .034), .22)
    pon_(lambda: iglesia(-2.30 if not ancha else -5.5, -.98, .92 if not ancha else 1.2), .34)
    C = ((-1.28, -1.05, .52, .74), (.86, -1.02, .50, .92), (1.44, -1.10, .80, .62), (-2.36, -1.95, .62, .72), (1.72, -1.95, .66, .86)) if not ancha else ((-2.7, -1.1, .7, .9), (-1.9, -1.0, .6, .7), (1.35, -1.0, .62, .84), (2.05, -1.1, .8, 1.1), (2.95, -1.05, .7, .76), (3.75, -1.1, .9, 1.0), (-3.7, -2.0, .7, .8), (-4.6, -2.1, .8, .7), (3.2, -2.1, .8, .9), (4.05, -2.2, .76, .66))
    for i, (x, y, w, h) in enumerate(C): pon_(lambda: casa(f'CasaT{i}', lejos(x, ancha), y, w, h, .30, 2, 2 if h > .7 else 1, sem=i + 80, a=.10, b=.14), .10 + .05 * i)
    for i, (x, y, h) in enumerate(((-1.62, -1.9, .66), (1.48, -2.35, .58), (2.26, -2.75, .84), (-2.32, -3.72, .62), (2.28, -3.95, .60)) if not ancha else ((-3.0, -1.9, .8), (2.75, -1.9, .72), (4.6, -2.9, 1.0), (-4.65, -3.0, 1.05), (-4.2, -3.8, .7), (4.3, -3.9, .75), (2.6, -3.0, .6))): pon_(lambda: arbol(lejos(x, ancha), y, h, i + 50), .16 + .06 * i)
    def poste(x, y, h):
        p = [(-.012, 0), (.012, 0), (.012, h - .16), (.05, h - .15), (.035, h), (0, h + .04), (-.035, h), (-.05, h - .15), (-.012, h - .16)]; de_pie(carta('Poste', [p], [], mat_papel('Poste', tono=.4) if 'Poste' not in bpy.data.materials else bpy.data.materials['Poste']), x, y, 0)
    for i, (x, y) in enumerate(((-1.15, -3.62), (1.12, -3.72)) if not ancha else ((-1.7, -3.7), (1.7, -3.8), (-3.0, -3.0), (3.1, -3.4))): pon_(lambda: poste(lejos(x, ancha), y, .74), .30 + .05 * i)
    for x in ((-1.9, .55, 1.95) if not ancha else (-3.8, -2.3, 2.6, 4.2)): pon_(lambda: hilo('Cable', cuelga_hilo((x - .8, -.95, 1.02 + .1 * azar(x)), (x + .5, -.9, .98), .12), .004), .5)
    return [o for o in bpy.data.objects if o not in antes and o.parent is None]


# ── La caja: así llega ──────────────────────────────────────────────────────────────────────
def caja(ancha=False):
    """La caja en que llega es un farol: trae el sello calado, y con la lámpara adentro lo pinta en el piso."""
    from shapely.geometry import Polygon
    W = ANCHO2 / 2 if ancha else ANCHO / 2
    def cielo(t): t.taza(1.15 if not ancha else 2.7, 4.10, .54, .80, 4); estrellas(t, 34 if not ancha else 70, -W + .3, W - .3, 2.4, 5.0, 21); nubes(t, [(-1.4, 3.9, 7, .8), (.6, 3.0, 6, .8)] + ([(-3.6, 3.2, 8, 1.1), (4.0, 3.2, 6, .8)] if ancha else []), 9)
    I = arma('caja', cielo, None, ancha)
    loma('LomaK1', -.25, (-W + .05, W - .05), lambda x: .80 + .30 * math.sin(x * 1.2 + 2.6) + .16 * math.sin(x * 2.7 + 1), 66); loma('LomaK2', -.55, (-W + .05, W - .05), lambda x: .50 + .18 * math.sin(x * 1.8 + 1), 116, .034)
    k = 1.22 if ancha else 1.0 # en la apaisada la caja crece con su lámpara
    w, h, d, y0 = 2.65 * k, 1.72 * k, 2.10 * k, -3.10; x0 = -w / 2; # que quepa la MOD 05, que es de tres picos: 21 cm de frente y 19 de fondo
    m = mat_papel('Carton', tono=1.15, pasa=.30, corre=(.4, .2))
    # el sello calado en el frente, con papel delgado atrás
    C = Image.open(os.path.join(DATOS, 'gato.png')).convert('L'); lado = 1.36 * k; cx, cy = 0, h * .50
    sello = [(cx + (x - .5) * lado, cy + (y - .5) * lado) for x, y in contorno_de(os.path.join(DATOS, 'gato.png'), mas=9)]
    def frente(t):
        t.contorno(rect(x0, 0, w, h), .018); t.trama([(x0, 0), (-x0, 0), (-x0, h * .14), (x0, h * .10)], 60, .034, .008); t.raya([(x0, h * .5), (x0 + .24, h * .5)], .010); t.raya([(-x0 - .24, h * .5), (-x0, h * .5)], .010)
        for a, b in (((x0 + .12, .16), (x0 + .12, .42)), ((x0 + .22, .16), (x0 + .22, .42))): t.raya([a, b], .014); t.raya([(b[0] - .05, b[1] - .07), b, (b[0] + .05, b[1] - .07)], .014)
        t.raya([(x0 + .06, .12), (x0 + .28, .12)], .014)
    f = dibujada('Frente', rect(x0, 0, w, h), [sello], frente, pasa=.16, tono=1.22); de_pie(f, 0, y0, 0)
    inv = os.path.join(TEX, 'sello-caja.png'); Image.fromarray(255 - np.asarray(C)).save(inv)
    ho = carta('SelloHoja', [list(Polygon(sello).buffer(.03).exterior.coords)[:-1]], [], mat_papel('SelloHoja', (cx - lado / 2, cy - lado / 2, cx + lado / 2, cy + lado / 2), inv, pasa=.88), .004); ho.parent = f; ho.location = (0, 0, -.014)
    for x in (x0, -x0): de_lado(carta('Costado', [rect(-d, 0, d, h)], [], m), x, y0, 0)
    de_pie(carta('Atras', [rect(x0, 0, w, h)], [], m), 0, y0 + d, 0)
    # las cuatro tapas, abiertas. Van dobladas: son lo único del libro que no es paralelo a nada
    def tapa(P): objeto('Tapa', malla('Tapa', P, [(0, 1, 2, 3)], liso=False), m).modifiers.new('g', 'SOLIDIFY').thickness = .02
    a = .62 * k; tapa([(x0, y0, h), (-x0, y0, h), (-x0 - .04, y0 - a * .86, h - a * .42), (x0 + .04, y0 - a * .86, h - a * .42)]); tapa([(x0, y0 + d, h), (-x0, y0 + d, h), (-x0 - .04, y0 + d + a * .5, h + a * .75), (x0 + .04, y0 + d + a * .5, h + a * .75)])
    for s_, sale, sube in ((-1, .9, .10), (1, .62, .42)): tapa([(s_ * -x0, y0, h), (s_ * -x0, y0 + d, h), (s_ * (-x0 + a * sale), y0 + d - .04, h + a * sube), (s_ * (-x0 + a * sale), y0 + .04, h + a * sube)])
    de_pie(gato('Gato caja', .86 * k, pose='asoma'), -1.86 * k, y0 + .30, h - .20 * k)
    I['x'], I['f'] = .225 * k, -(y0 + .884 * k)
    l = foquito(-1.6 * k, y0 - 2.6, 2.5 * k, 34 * k * k, .55); l['luna'] = 1; I['luces'].append(l) # un poco de luna de frente, para que la caja se lea
    for i, (x, y, q) in enumerate(((-2.0, -2.0, .8), (2.05, -1.9, .95)) if not ancha else ((-3.9, -1.9, 1.2), (3.8, -1.8, 1.3), (-2.9, -1.5, .8), (4.4, -2.8, 1.0))): arbol(lejos(x, ancha), y, q, i + 70)
    return I
