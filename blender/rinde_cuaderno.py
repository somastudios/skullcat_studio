"""Rinde el cuaderno. Se puede cortar y volver a correr: cada cuadro se guarda aparte y los que ya están se brincan.

  python rinde_cuaderno.py paso portada faro --ancha          un cambio de hoja, 60 cuadros
  python rinde_cuaderno.py quieta portada                     una hoja en reposo, en grande
  python rinde_cuaderno.py pueblo                             el pueblo que se para alrededor de tu lámpara
  python rinde_cuaderno.py pueblo-quieto                      el pueblo ya parado, en fino: es el fondo de la lámpara que dibujaste
  python rinde_cuaderno.py dia faro                           se apaga la lámpara y amanece: el sol se mueve y las sombras caminan
  python rinde_cuaderno.py dia-quieta faro                    la misma hoja ya de día, en grande
  python rinde_cuaderno.py apertura                           la película con que abre. Primero a 24 por segundo; con --de 1 salen los de en medio
  … --prueba 0,15,30,45,60,75,90 --pasada 45                  nomás unos ángulos, chiquitos
"""
import argparse, time
from cuaderno import *
import hojas, cv2

ap = argparse.ArgumentParser(); ap.add_argument('que'); ap.add_argument('cuales', nargs='*'); ap.add_argument('--ancha', action='store_true'); ap.add_argument('--cuadros', type=int, default=60)
ap.add_argument('--pasada', type=int, default=100); ap.add_argument('--muestras', type=int, default=8); ap.add_argument('--prueba'); ap.add_argument('--salida', default=os.path.join(DATOS, 'cuadros')); ap.add_argument('--de', type=int, default=0); ap.add_argument('--cada', type=int, default=1)
ap.add_argument('--solo', help='nomás estos cuadros: 1,3,5'); ap.add_argument('--lampara', action='store_true', help='segunda pasada: solo el pedazo donde está la lámpara, con más muestras. empaca.py lo monta encima')
ap.add_argument('--pedazo', help='lo mismo con cualquier pedazo: x,y,ancho,alto de 0 a 1 desde arriba a la izquierda'); ap.add_argument('--nombre', default='pedazo', help='cómo se llama ese pedazo')
A = ap.parse_args(); LADO = 'ancha' if A.ancha else 'alta'

def guarda16(a, ruta):
    """Las tres luces, con raíz cuarta para que lo oscuro no pierda escalones."""
    q = (np.clip(a / 40, 0, 1) ** .25 * 65535 + .5).astype(np.uint16); tmp = ruta + '.tmp.png'; cv2.imwrite(tmp, q[..., ::-1]); os.replace(tmp, ruta)
def aparta(r):
    """Varios de estos pueden correr al mismo tiempo: cada quien aparta el cuadro que va a hacer. Si alguien se murió a medias, a los 15 minutos se suelta."""
    f = r + '.mio'
    try:
        if os.path.exists(f) and time.time() - os.path.getmtime(f) > 900: os.remove(f)
        os.close(os.open(f, os.O_CREAT | os.O_EXCL)); return True
    except FileExistsError: return False
def corre(nombre, lista, pose, libro):
    if A.solo and nombre == 'apertura': lista = [q for q in lista if q[0] in [int(i) for i in A.solo.split(',')]]
    rect = [float(v) for v in A.pedazo.split(',')] if A.pedazo else ([.39, .26, .27, .54] if A.ancha else [.26, .30, .56, .34]) if A.lampara else None
    if rect: # con pocas muestras el quitarruido le borra el tejido a la pantalla, y al ir y venir entre cuadros se nota
        nombre += '-lampara' if A.lampara else '-' + A.nombre; rx, ry, rw, rh = rect; r = libro.sc.render; r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = rx, rx + rw, 1 - ry - rh, 1 - ry
        os.makedirs(os.path.join(A.salida, LADO, nombre), exist_ok=True); json.dump(dict(rect=rect), open(os.path.join(A.salida, LADO, nombre, 'donde.json'), 'w'))
    d = os.path.join(A.salida, LADO, nombre); os.makedirs(d, exist_ok=True); t0 = time.time(); n = 0
    for i, v in lista:
        r = os.path.join(d, '%03d.png' % i)
        if not A.prueba and (os.path.exists(r) or not aparta(r)): continue
        t = time.time(); pose(v); a = rinde(libro.sc, os.path.join(d, 'x%d.exr' % (os.getpid()))); guarda16(a, r); os.path.exists(r + '.mio') and os.remove(r + '.mio'); n += 1; print(LADO, nombre, i, round(v, 1), round(time.time() - t, 1), flush=True)
    x = os.path.join(d, 'x%d.exr' % os.getpid())
    if os.path.exists(x): os.remove(x)
    print('listo', LADO, nombre, n, round(time.time() - t0), flush=True)
def libro(w=None, h=None): return Libro(A.ancha, *((w, h) if w else (1152, 648) if A.ancha else (576, 1152)), A.muestras, A.pasada)
def espiral_():
    for o in espiral(ANCHO2 if A.ancha else ANCHO): o['fijo'] = 1

if A.que == 'paso':
    x, y = A.cuales; L = libro(); a = Hoja(x, getattr(hojas, x), A.ancha); b = Hoja(y, getattr(hojas, y), A.ancha); espiral_(); en = pasa(L, a, b, sol_de(a, 0, A.ancha), sol_de(b, 1, A.ancha))
    lista = [(int(float(v)), float(v)) for v in A.prueba.split(',')] if A.prueba else [(i, 90 * i / (A.cuadros - 1)) for i in range(A.de, A.cuadros, A.cada)]
    if A.solo: lista = [(int(i), 90 * int(i) / (A.cuadros - 1)) for i in A.solo.split(',')]
    corre(x + '-' + y, lista, en, L)
elif A.que == 'quieta':
    for x in A.cuales:
        L = libro(*((1728, 972) if A.ancha else (864, 1728))); L.sc.cycles.samples = max(A.muestras, 14); h = Hoja(x, getattr(hojas, x), A.ancha); espiral_(); s = sol_de(h, 0, A.ancha, 1); con_luces(h, s.pose('cierra', 0)); corre('quieta', [(ORDEN.index(x), 0)], lambda v: None, L)
elif A.que in ('pueblo', 'pueblo-quieto'):
    fina = A.que == 'pueblo-quieto'; L = libro(*(((1728, 972) if A.ancha else (864, 1728)) if fina else ())); L.sc.cycles.samples = 14 if fina else A.muestras; h = Hoja('blanca', hojas.blanca, A.ancha); T = hojas.pueblo(A.ancha); bpy.context.view_layer.update(); espiral_(); s = sol_de(h, 0, A.ancha); s.pose('cierra', 0); M = [o.matrix_world.copy() for o in T]
    def holgura(o):
        """Cuánto se puede pasar de parado sin atravesar la pared de atrás."""
        P = [q.matrix_world @ Vector(v) for q in [o] + list(o.children_recursive) if q.type in ('MESH', 'CURVE') for v in q.bound_box]; return max(0, .88 * (-max(p.y for p in P) - .02) / max(.05, max(p.z for p in P)))
    D = [holgura(o) for o in T]; eje = cuelga(bpy.data.objects.new('EjeP', None))
    for o in T: o.parent = eje
    def en(t):
        for o, m, d in zip(T, M, D):
            u = tramo(t, o['sale'], o['sale'] + .42); f = 90 * (1 - (1 - u) ** 3 * math.cos(u * 7.2)) if u > 0 else 0 # se para, se pasa tantito y se asienta
            c = max(math.cos(math.radians(max(f, 0))), -d); z = math.sqrt(1 - c * c); o.matrix_parent_inverse = Matrix(((1, 0, 0, 0), (0, 1, -c, 0), (0, 0, z, 0), (0, 0, 0, 1))); o.matrix_basis = m; o.hide_render = u <= 0
    lista = [(int(float(v) * 100), float(v)) for v in A.prueba.split(',')] if A.prueba else [(i, i / (A.cuadros - 1)) for i in range(A.de, A.cuadros, A.cada)]
    corre(A.que, [(0, 1.0)] if fina else lista, en, L)


# ── Qué tan lejos está cada cosa, para que la hoja se asome cuando mueves el celular ─────────
def lejos_():
    N = Nodos('Lejos'); z = N.n('CameraData').outputs['View Z Depth']; v = N.n('MapRange', {'Value': N.mate('DIVIDE', 1.0, z), 'From Min': 1 / 21.0, 'From Max': 1 / 11.6, 'To Min': 0.0, 'To Max': 1.0}, clamp=True).outputs[0]
    return N.sale(N.n('Emission', {'Color': N.n('CombineXYZ', {0: v, 1: v, 2: v}).outputs[0]}).outputs[0])
if A.que == 'fondo':
    for x in A.cuales:
        L = libro(*((864, 486) if A.ancha else (432, 864))); L.sc.cycles.samples = 4; L.sc.cycles.use_denoising = False; h = Hoja(x, getattr(hojas, x), A.ancha); s = sol_de(h, 0, A.ancha, 2); s.pose('cierra', 0); L.sc.view_layers[0].material_override = lejos_(); L.cam.data.dof.use_dof = False
        d = os.path.join(A.salida, LADO, 'fondo'); os.makedirs(d, exist_ok=True); a = rinde(L.sc, os.path.join(d, 'x.exr'))[..., 0]; os.remove(os.path.join(d, 'x.exr')); a = cv2.medianBlur((np.clip(a, 0, 1) * 255).astype(np.uint8), 3)
        # lo de cerca se engorda un poquito: así la orilla que se estira es la del fondo y no la del gato
        cv2.imwrite(os.path.join(d, '%03d.png' % ORDEN.index(x)), cv2.GaussianBlur(cv2.dilate(a, np.ones((5, 5), np.uint8)), (0, 0), 1.6)); print('listo', LADO, 'fondo', x, a.min(), a.max(), flush=True)


# ── Lo que se mueve en cada hoja mientras la ves ─────────────────────────────────────────────
def regato(nombre, **k):
    """El mismo gato con la cola en otro lado."""
    v = bpy.data.objects[nombre]; m = v.matrix_basis.copy(); inv = v.matrix_parent_inverse.copy(); pa = v.parent; col = [c for c in v.children]
    n = gato(nombre + '*', **k); n.parent = pa; n.matrix_parent_inverse = inv; n.matrix_basis = m
    for o in col + [v]: d = o.data; bpy.data.objects.remove(o); bpy.data.curves.remove(d) if d.users == 0 else None
    n.name = nombre
def gira_en(o, m, p, ang, eje='Y'):
    q = Matrix.Translation(p); o.matrix_basis = q @ Matrix.Rotation(ang, 4, eje) @ q.inverted() @ m
T2 = 2 * math.pi
def onda_(t, f=0.0): return math.sin(T2 * (t + f))
def vida(x, ancha):
    """Regresa (rectángulo, cuadros por segundo, función del tiempo). El rectángulo va de 0 a 1 en la foto."""
    B = {o.name: o.matrix_basis.copy() for o in bpy.data.objects}; O = bpy.data.objects
    def por(prefijos): return [o for o in list(O) if any(o.name.startswith(p) for p in prefijos) and o.name in B]
    if x == 'portada': return (((.02, .490, .30, .135) if not ancha else (.21, .40, .13, .25)), 9, lambda t: regato('Gato portada', escala=.50 if not ancha else .72, pose='sentado', cola=.3 + t, cabeza=2.5 * onda_(t, .2)))
    if x == 'faro':
        ol = por(['Ola4', 'Ola5']); ba = por(['Barco3', 'Vela3', 'Barco9', 'Vela9', 'Caña', 'Sedal'] + (['Barco6', 'Vela6', 'Barco7', 'Vela7'] if ancha else []))
        def f(t):
            regato('Gato faro', escala=.56, pose='sentado', cola=.1 + t)
            for i, o in enumerate(ol): o.matrix_basis = Matrix.Translation((.10 * onda_(t, .5 * i), 0, .014 * onda_(t, .25 + .5 * i))) @ B[o.name]
            for o in ba + [O['Gato faro']]:
                izq = o.name in ('Barco9', 'Vela9', 'Caña', 'Sedal', 'Gato faro'); p = Vector(((-1.66 if not ancha else -1.49), -3.33, .12)) if izq else Vector((B[o.name].translation.x, -3.42, .2)); m = B[o.name] if o.name in B else o.matrix_basis; gira_en(o, m, p, math.radians(2.2) * onda_(t, .1 if izq else .45)); o.matrix_basis = Matrix.Translation((0, 0, .016 * onda_(t, .3 if izq else .8))) @ o.matrix_basis
        return ((.0, .505, 1.0, .205) if not ancha else (.10, .50, .80, .33)), 8, f
    if x == 'globos':
        gl = por(['Globo30', 'Hilo30']); tod = por(['Globo%d' % i for i in range(1, 15)])
        def f(t):
            k = .52; regato('Gato globos', escala=k, pose='colgado', cola=.2 + t); p = Vector(((1.80 if not ancha else 3.25), -3.1, 4.6))
            for o in gl + [O['Gato globos']]: gira_en(o, B.get(o.name, o.matrix_basis), p, math.radians(2.6) * onda_(t)); o.matrix_basis = Matrix.Translation((0, 0, .03 * onda_(t, .3))) @ o.matrix_basis
            for o in tod: n = int(''.join(c for c in o.name[5:7] if c.isdigit()) or 1); o.matrix_basis = Matrix.Translation((0, 0, .045 * onda_(t, n * .37))) @ B[o.name]
        return ((.0, .115, 1.0, .40) if not ancha else (.12, .09, .76, .44)), 8, f
    if x == 'fondo':
        al = por(['Alga']); pe = por(['Pez', 'HiloP'])
        def f(t):
            regato('Gato fondo', escala=.60, paso=.62, cola=.1 + t)
            for i, o in enumerate(al): m = B[o.name]; o.matrix_basis = m @ Matrix(((1, .035 * onda_(t, i * .23), 0, 0), (0, 1, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))
            for i, o in enumerate(pe): n = int(''.join(c for c in o.name[3:5] if c.isdigit()) or 1) if o.name.startswith('Pez') else 0; o.matrix_basis = Matrix.Translation(((.05 * onda_(t, n * .29)) if n else 0, 0, 0)) @ B[o.name]
        return ((.0, .115, 1.0, .60) if not ancha else (.11, .09, .78, .70)), 7, f
    if x == 'volcan':
        hu = por(['Humo'])
        def f(t):
            regato('Gato volcan', escala=.58, pose='sentado', cola=.4 + t)
            for o in por(['Palito', 'Bombon']): gira_en(o, B[o.name], Vector(((-1.45 if not ancha else -2.1), -3.12, .64)), math.radians(3.2) * onda_(t))
            for i, o in enumerate(hu): m = B[o.name]; c = m.translation.copy(); o.matrix_basis = Matrix.Translation((.05 * onda_(t, i * .2), 0, .04 * onda_(t, .25 + i * .2))) @ Matrix.Translation(c) @ Matrix.Rotation(math.radians(5) * onda_(t, i * .2), 4, 'Y') @ Matrix.Translation(-c) @ m
        return ((.02, .13, .90, .50) if not ancha else (.27, .08, .45, .68)), 8, f
    if x == 'azotea':
        ro = por(['Prenda7', 'Pinza', 'Prenda3']); 
        def f(t):
            regato('Gato azotea', escala=.62, paso=.18, cola=.0 + t if False else 0) if False else regato('Gato azotea', escala=.62, paso=.18, cola=t)
            for i, o in enumerate(ro):
                if o.name.startswith('Prenda'): m = B[o.name]; o.matrix_basis = m @ Matrix(((1, .10 * onda_(t, i * .19) + .02, 0, 0), (0, 1, 0, 0), (0, .05 * onda_(t, i * .19), 1, 0), (0, 0, 0, 1)))
        return ((.0, .43, 1.0, .19) if not ancha else (.31, .46, .40, .31)), 8, f
    if x == 'blanca': return (((.0, .47, .30, .20) if not ancha else (.21, .44, .17, .34)), 8, lambda t: regato('Gato blanca', escala=.60, pose='sentado', cola=.15 + t, cabeza=3 * onda_(t, .1)))
    if x == 'caja':
        z0 = B['Gato caja']
        def f(t):
            regato('Gato caja', escala=.86 * (1.22 if ancha else 1), pose='asoma', cabeza=4 * onda_(t, .15)); u = max(0, onda_(t)); O['Gato caja'].matrix_basis = Matrix.Translation((0, 0, -.10 * u)) @ z0
        return ((.10, .33, .38, .17) if not ancha else (.34, .32, .16, .26)), 8, f
if A.que == 'pata':
    for x in A.cuales:
        L = libro(*((1728, 972) if A.ancha else (864, 1728))); h = Hoja(x, getattr(hojas, x), A.ancha); espiral_(); s = sol_de(h, 0, A.ancha, 1); con_luces(h, s.pose('cierra', 0)); bpy.context.view_layer.update()
        (rx, ry, rw, rh), fps, f = vida(x, A.ancha); r = L.sc.render; r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = rx, rx + rw, 1 - ry - rh, 1 - ry
        n = 24; lista = [(int(float(v) * 100), float(v)) for v in A.prueba.split(',')] if A.prueba else [(i, i / n) for i in range(n)]
        d = os.path.join(A.salida, LADO, 'pata-' + x); os.makedirs(d, exist_ok=True); json.dump(dict(rect=[rx, ry, rw, rh], fps=fps), open(os.path.join(d, 'donde.json'), 'w')); corre('pata-' + x, lista, f, L)


# ── De día: se apaga la lámpara y entra el sol ───────────────────────────────────────────────
class Dia:
    """La misma hoja con su lámpara apagada. También son tres luces sin color, pero dicen otra cosa: rojo es lo que el sol le da al papel,
    verde lo que le da el cielo, y azul los dos juntos con lo que pasa por el plástico. Al restar queda la lámpara sola, y la página la pinta de su color."""
    def __init__(self, L, h, s, ancha):
        s.pose('cierra', 0); con_luces(h, 0); s.mh.node_tree.nodes['foco'].outputs[0].default_value = 0
        for l in (s.luces_ if isinstance(s, Foco) else [s.L.luz, s.L.cuerpo]): l.data.energy = 0
        for o in list(bpy.data.objects):
            if o.name.startswith('Marco') or o is L.luna: bpy.data.objects.remove(o)
        if isinstance(s, Foco): # en el pueblo solo queda la base: la lámpara, con todo y su sombra, la pone la página
            for o in s.piezas: o.hide_render = o.name.startswith(('Rosca', 'Bombilla', 'HiloF'))
        else: pon(s.L.mat, fino=(0, 0, .92), grueso=(0, 0, .34), cuerpo=.95, lechoso=.92, sombra=.8)
        w = L.sc.world.node_tree.nodes['Background']; w.inputs[0].default_value = (0, 1, 1, 1); w.inputs[1].default_value = .10
        self.mira = Vector((0, -1.7, 1.3)); self.fin = Vector((-.74, -.56, .60)).normalized(); self.ini = Vector((-.95, -.26, .17)).normalized()
        l = bpy.data.lights.new('Cielo', 'AREA'); l.shape = 'DISK'; l.size = 9; l.color = (0, 1, 1); l.energy = 900; o = cuelga(bpy.data.objects.new('CieloLuz', l)); o.location = self.mira + self.fin * 12; o.rotation_euler = (-self.fin).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
        l = bpy.data.lights.new('Sol', 'SUN'); l.color = (1, 0, 1); l.energy = 4.2; l.angle = math.radians(1.1); self.sol = cuelga(bpy.data.objects.new('SolLuz', l))
        # la ventana no se mueve: lo que camina es su mancha de luz
        q = (-self.fin).to_track_quat('-Z', 'Y').to_matrix().to_4x4(); C = self.mira + self.fin * 9.5; neg = mat_simple('Marco', (0, 0, 0), 1, 0); a, h_, g = (2.75, 3.4, .10) if not ancha else (5.0, 3.6, .11)
        def tabla(x0, y0, x1, y1):
            t = objeto('Marco', malla('Marco', [(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0)], [(0, 1, 2, 3)], liso=False), neg); t.matrix_world = Matrix.Translation(C) @ q; t.visible_camera = t.visible_diffuse = t.visible_glossy = False
        for x in ((0,) if not ancha else (-1.7, 1.7)): tabla(x - g, -h_, x + g, h_)
        for y in (.75,): tabla(-a, y - g, a, y + g)
        for (x0, y0, x1, y1) in ((-60, -60, -a, 60), (a, -60, 60, 60), (-a, h_, a, 60), (-a, -60, a, -h_)): tabla(x0, y0, x1, y1)
    def en(self, t):
        d = self.ini.lerp(self.fin, t).normalized(); self.sol.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
if A.que in ('dia', 'dia-quieta'):
    fina = A.que == 'dia-quieta'
    for x in A.cuales:
        L = libro(*(((1728, 972) if A.ancha else (864, 1728)) if fina else ())); L.sc.cycles.samples = 16 if fina else A.muestras; h = Hoja('blanca' if x == 'pueblo' else x, hojas.blanca if x == 'pueblo' else getattr(hojas, x), A.ancha); x == 'pueblo' and hojas.pueblo(A.ancha); espiral_(); s = sol_de(h, 0, A.ancha, 1); D = Dia(L, h, s, A.ancha); n = 24
        lista = [(int(float(v) * 100), float(v)) for v in A.prueba.split(',')] if A.prueba else [(i, i / (n - 1)) for i in range(A.de, n, A.cada)]
        corre(('dia-quieta' if fina else 'dia-' + x), [(6 if x == 'pueblo' else ORDEN.index(x), 1.0)] if fina else lista, D.en, L)


# ── La apertura: le cae el sello, se asoma a lo que trae adentro, y se abre ──────────────────
def cubierta(ancha):
    """La pasta del cuaderno: de cartón, con el sello en rojo. El rojo va en el canal que aquí no usa nadie."""
    w = ANCHO2 if ancha else ANCHO; N = Nodos('Pasta'); o = N.n('TexCoord').outputs['Object']; v = N.n('TexNoise', {'Vector': o, 'Scale': 60, 'Detail': 3}).outputs[0]
    m = N.sale(N.n('BsdfPrincipled', {'Base Color': N.n('CombineXYZ', {0: .34, 1: 0.0, 2: N.rampa(v, .3, .7, .26, .42)}).outputs[0], 'Roughness': .78, 'Specular IOR Level': .3, 'Normal': N.n('Bump', {'Height': v, 'Strength': .5, 'Distance': .012}).outputs[0]}).outputs[0])
    from shapely.geometry import box
    c = carta('Pasta', [list(box(-w / 2 - .06, 0, w / 2 + .06, ALTO + .06).buffer(-.16).buffer(.16).exterior.coords)[:-1]], [], m, .05)
    N = Nodos('SelloTinta'); s = N.n('SeparateXYZ', {0: N.n('TexCoord').outputs['Object']}); l = 3.0; u = N.n('CombineXYZ', {0: N.mate('ADD', N.mate('DIVIDE', s.outputs[0], l), .5), 1: N.mate('ADD', N.mate('DIVIDE', s.outputs[1], l), .5)}).outputs[0]
    im = N.img(os.path.join(DATOS, 'gato.png'), False, u, extension='CLIP').outputs[0]; q = N.n('TexNoise', {'Vector': N.n('TexCoord').outputs['Object'], 'Scale': 9, 'Detail': 6, 'Roughness': .7}).outputs[0]
    hay = N.por(N.rampa(im, .35, .6), N.rampa(q, .30, .46, .35, 1.0)); t = N.n('MixShader', {0: hay, 1: N.n('BsdfTransparent'), 2: N.n('BsdfPrincipled', {'Base Color': (0, .80, .012, 1), 'Roughness': .4, 'Specular IOR Level': .2})}); N.sale(t.outputs[0])
    se = carta('SelloPasta', [rect(-l / 2, -l / 2, l, l)], [], N.m, .002)
    return c, se
def gomita():
    """El sello de goma con que lo marcan: su bloque de madera y su mango."""
    e = cuelga(bpy.data.objects.new('Gomita', None)); mad = mat_simple('Madera', (.20, .20, .20), .45, .4); gom = mat_simple('Goma', (.34, .34, .34), .7, .2); P = []
    def caja(x, y, z0, z1, mt): Q = [(a * x, b * y, z) for a in (-1, 1) for b in (-1, 1) for z in (z0, z1)]; o = objeto('Bloque', malla('Bloque', Q, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], liso=False), mt); o.modifiers.new('b', 'BEVEL').width = .05; o.modifiers['b'].segments = 3; return o
    # el mango va torneado: un pie, un cuello delgado y una bola del tamaño de la palma
    pie = [(.001, .62), (.36, .62), (.385, .66), (.36, .71), (.27, .80), (.215, .95), (.185, 1.15), (.175, 1.38), (.19, 1.58), (.225, 1.74)]
    bola = [(.50 * math.cos(a), 2.20 + .50 * math.sin(a)) for a in np.linspace(math.radians(-62), math.radians(89.8), 26)]; perfil = pie + [(max(r, .001), z) for r, z in bola]
    P += [caja(1.72, 1.55, .10, .62, mad), caja(1.64, 1.47, .0, .10, gom), objeto('Mango', torno(perfil, 96), mad)]
    for o in P: o.parent = e
    return e, P
CORTES = [ # qué hoja, desde dónde se ve (alta y ancha), y qué se mira
    ('faro', (-1.0, -7.2, 1.6), (-1.35, -3.0, 1.10), 60, 'rosa'), ('globos', (1.5, -8.2, .9), (1.35, -2.6, 2.45), 52, 'purpura'), ('fondo', (-1.9, -7.0, 1.2), (-.95, -2.9, .98), 60, 'azul'),
    ('volcan', (-2.2, -6.9, 1.5), (-.95, -2.7, 1.12), 58, 'naranja'), ('azotea', (-.7, -7.7, 1.25), (-1.15, -3.0, 1.22), 58, 'blanco'),
]
NA, NC, NF = 26, 10, 58 # cuadros del sello, de cada corte y de la abierta, a 24 por segundo. En el archivo van al doble: los pares son estos y los nones los de en medio
if A.que == 'apertura':
    d0 = os.path.join(A.salida, LADO, 'apertura'); os.makedirs(d0, exist_ok=True); json.dump([[0, 'naranja']] + [[2 * (NA + i * NC), c[4]] for i, c in enumerate(CORTES)] + [[2 * (NA + len(CORTES) * NC), 'naranja']], open(os.path.join(d0, 'colores.json'), 'w'))
    def quiero(a, n):
        """Los cuadros de una toma que hacen falta, contados desde el principio de toda la película."""
        L_ = [(2 * (a + i) + m, i + m / 2) for i in range(n) for m in (0, 1)]; L_ = [q for q in L_ if q[0] <= 2 * (NA + len(CORTES) * NC + NF - 1)]
        cuales = A.prueba or A.solo; return [q for q in L_ if q[0] in [int(v) for v in cuales.split(',')]] if cuales else L_[A.de::2]
    def mira_(L, de, a, lente=None, sx=0, sy=0, ladea=0):
        o = L.cam; o.location = de; o.rotation_euler = ((Vector(a) - Vector(de)).to_track_quat('-Z', 'Y') @ Quaternion((0, 0, 1), math.radians(ladea))).to_euler(); o.data.dof.focus_distance = (Vector(a) - Vector(de)).length
        if lente: o.data.lens = lente
        o.data.shift_x, o.data.shift_y = sx, sy
    def cerrado(L):
        c, se = cubierta(A.ancha); K = 1 if not A.ancha else 1.0; l = bpy.data.lights.new('LunaRoja', 'AREA'); l.shape = 'DISK'; l.size = .5; canal(l, 1); l.energy = 5200; o = cuelga(bpy.data.objects.new('LunaRoja', l)); o.location = L.luna.location; o.rotation_euler = L.luna.rotation_euler # la misma luna, para que la ventana también le haga sombra
        re = bpy.data.collections.new('NomasSello'); re.objects.link(se); re.collection_objects[0].light_linking.link_state = 'INCLUDE'; o.light_linking.receiver_collection = re
        def pon_(phi):
            r = Matrix.Rotation(math.radians(90 - phi), 4, 'X'); c.matrix_world = r @ Matrix.Translation((0, .045, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X'); se.matrix_world = r @ Matrix.Translation((0, .074, 2.62)) @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Diagonal((1, 1, 1, 1))
            # visto por fuera, el sello queda derecho para quien está enfrente
            se.matrix_world = r @ Matrix.Translation((0, .074, 2.62)) @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Rotation(math.pi, 4, 'X')
        return c, se, pon_, o
    q = quiero(0, NA)
    if q: # le cae el sello
        L = libro(); c, se, pon_, lr = cerrado(L); pon_(0); g, P = gomita(); base_ = (0, -2.62, .10); L.luna.data.energy *= 1.5
        def f(i):
            cae, sube = 7, 11; z = 0 if cae <= i < sube else (5.4 * (1 - i / cae) ** 1.7 if i < cae else 6.2 * suave(tramo(i, sube, sube + 11)) ** 1.15); g.location = (base_[0] + .5 * tramo(i, sube, sube + 12), base_[1] - .2 * tramo(i, sube, sube + 12), base_[2] + z); g.rotation_euler = (0, 0, .06 - .22 * tramo(i, sube, sube + 12))
            se.hide_render = i < cae; t = i - cae; s = .055 * math.exp(-t * .55) * math.cos(t * 2.6) if t >= 0 else 0; u = suave(tramo(i, 0, NA))
            y = -7.7 - .5 * u if not A.ancha else -8.6 - .4 * u; mira_(L, (.55 - .4 * u + s, y, 7.0 + s), (0, -2.55 + s * .4, .1), 41 if not A.ancha else 47)
        corre('apertura', q, f, L)
    for k, (x, de, a, lente, col) in enumerate(CORTES): # lo que trae adentro
        q = quiero(NA + k * NC, NC)
        if not q: continue
        L = libro(); h = Hoja(x, getattr(hojas, x), False); espiral_(); s = sol_de(h, 0, False); de, a = Vector(de), Vector(a); L.sc.cycles.samples = A.muestras + 1; bpy.context.view_layer.update(); vive = vida(x, False)[2]
        def f(i, s=s, h=h, de=de, a=a, lente=lente, L=L, vive=vive, k=k):
            vive(.10 + .40 * i / (NC - 1)) # en cada corte algo se mueve: el gato jala la caña, los globos se mecen, los peces nadan
            v = float(np.interp(i, range(10), (0, .7, .12, .55, .8, .92, 1.0, 1.04, 1.02, 1.0))); con_luces(h, s.pose('cierra', 0) * v); s.L.luz.data.energy = s.L.watts * v; s.L.cuerpo.data.energy = s.L.watts2 * v; s.mh.node_tree.nodes['foco'].outputs[0].default_value = 60 * v
            u = min(1.05, i / (NC - 1)); w = 1 - max(0, 1 - u) ** 1.7; mira_(L, de.lerp(a, .20 * w), a, lente * (1 if not A.ancha else .80), ladea=(-1) ** k * 2.4 * (1 - w)); # entra con prisa y se va deteniendo
            L.cam.data.dof.aperture_fstop = 1.6
        corre('apertura', q, f, L)
    q = quiero(NA + len(CORTES) * NC, NF)
    if q: # se abre
        L = libro(); h = Hoja('portada', hojas.portada, A.ancha); espiral_(); s = sol_de(h, 1, A.ancha); c, se, pon_, lr = cerrado(L); fin = (L.cam.location.copy(), Vector((0, -1.55, 1.42)) if not A.ancha else Vector((0, -1.2, 1.95)), L.cam.data.lens, L.cam.data.shift_y); foc = L.cam.data.dof.focus_distance
        canal(s.L.luz.data, 0); canal(s.L.cuerpo.data, 0)
        for n in (s.mh.node_tree.nodes['Emission'],): n.inputs[0].default_value = (1, 0, 0, 1)
        T = s.L.mat.node_tree; cx = [n for n in T.nodes if n.type == 'COMBXYZ' and n.outputs[0].links and n.outputs[0].links[0].to_node == s.em][0]; or_ = cx.inputs[1].links[0].from_socket; T.links.remove(cx.inputs[1].links[0]); T.links.new(or_, cx.inputs[0])
        def f(i):
            u = min(1, i / (NF - 1)); phi = 90 * suave2(tramo(u, .10, .74)); p = suave2(tramo(u, .0, .80)); de = Vector((0, -10.4, 9.6)) if not A.ancha else Vector((0, -11.6, 9.4)); a = Vector((0, -2.6, .1))
            mira_(L, de.lerp(fin[0], p), a.lerp(fin[1], p), mezcla(58 if not A.ancha else 44, fin[2], p), 0, fin[3] * p); L.cam.data.dof.focus_distance = mezcla((de - a).length, foc, p)
            h.dobla('abre', max(phi, .2)); h.ve(phi > .4); pon_(phi); v = s.pose('abre', phi if phi < 89.7 else 90); con_luces(h, v); lr.data.energy = 5200 * (1 - tramo(phi, 20, 60)); se.hide_render = phi > 70
        corre('apertura', q, f, L)
