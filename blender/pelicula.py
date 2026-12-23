"""La intro de Skullcat Studio, en un solo plano.

Una chispa corre sobre el papel y deja una línea. La línea se levanta, da una vuelta y se vuelve lámpara.
El calor se junta en el foco, se prende, y en la pared aparece la sombra del gato. El último cuadro es el
primero de la página: misma malla, misma cámara, misma luz.

Uso:  python blender/pelicula.py --toma horizontal --final
Con el módulo de Blender (pip install bpy) no hace falta abrir el programa ni tener tarjeta de video.
"""
import argparse, json, math, os, sys, time
import numpy as np
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Euler, Matrix, Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
E = json.load(open(os.path.join(AQUI, 'datos', 'escena.json')))
FPS = 24
CUADROS = 132

# ── Tiempo ──────────────────────────────────────────────────────────────────────────────────
def tope(x, a=0.0, b=1.0): return max(a, min(b, x))
def tramo(f, a, b): return tope((f - a) / (b - a))
def suave(x): return x * x * (3 - 2 * x)
def suave2(x): return x * x * x * (x * (x * 6 - 15) + 10)
def sale(x): return 1 - (1 - x) ** 3
def mezcla(a, b, t): return a + (b - a) * t
def azar(n): return (math.sin(n * 127.1 + 3.7) * 43758.5453) % 1.0

ENCIENDE, CORRE, LEVANTA, BARRE, CIERRA, PRENDE = 6, (8, 47), (47, 68), (62, 93), (92, 98), 99

def estado(f):
    """Todo lo que se mueve, en el cuadro f (puede ser fracción)."""
    s = {}
    p = tramo(f, *CORRE)
    # la chispa arranca con duda, toma vuelo y frena al llegar
    s['corre'] = 0.0 if f < CORRE[0] else tope(0.04 + 0.96 * (0.35 * p + 0.65 * suave(p)))
    s['levanta'] = suave2(tramo(f, *LEVANTA))
    b = tramo(f, *BARRE)
    s['barre'] = (0.25 * b + 0.75 * suave(b))
    s['cierra'] = suave(tramo(f, *CIERRA))
    chispea = 0.82 + 0.18 * azar(math.floor(f * 2))
    s['chispa'] = sale(tramo(f, 2, ENCIENDE + 3)) * chispea * (1 - suave(tramo(f, 50, 66)))
    s['caliente'] = suave(tramo(f, 45, 60)) * (1 - s['cierra'])
    # el foco titubea: un golpe, oscuro, y se queda
    g = f - PRENDE
    s['foco'] = 0.0 if g < 0 else 0.55 if g < 1.5 else 0.03 if g < 4 else 0.8 if g < 5.5 else 0.42 if g < 6.5 else 1.0
    s['junta'] = suave(tramo(f, 91, 98)) * (1 if g < 0 else 0)
    s['gato'] = suave(tramo(f, PRENDE + 3, PRENDE + 9))
    s['velo'] = suave(tramo(f, PRENDE + 4, 128))
    return s

# ── De la página a Blender: (x, y arriba, z hacia ti) → (x, −z, y) ──
def V(x, y, z): return Vector((x, -z, y))

def limpia():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    w = bpy.data.worlds.new('Nada'); sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[1].default_value = 0
    return sc

def malla(nombre, puntos, caras, uv=None, liso=True):
    m = bpy.data.meshes.new(nombre)
    puntos = np.asarray(puntos, np.float32); caras = np.asarray(caras, np.int32)
    n = caras.shape[1]
    m.vertices.add(len(puntos)); m.vertices.foreach_set('co', puntos.ravel())
    m.loops.add(caras.size); m.loops.foreach_set('vertex_index', caras.ravel())
    m.polygons.add(len(caras)); m.polygons.foreach_set('loop_start', np.arange(0, caras.size, n, dtype=np.int32))
    if uv is not None:
        capa = m.uv_layers.new(name='uv')
        capa.data.foreach_set('uv', np.asarray(uv, np.float32)[caras.ravel()].ravel())
    m.update(calc_edges=True)
    if liso: m.polygons.foreach_set('use_smooth', np.ones(len(caras), bool))
    o = bpy.data.objects.new(nombre, m)
    bpy.context.scene.collection.objects.link(o)
    return o

def torno(nombre, perfil, n=128):
    P = []; C = []
    for i in range(n):
        u = 2 * math.pi * i / n
        for r, y in perfil: P.append(V(r * math.cos(u), y, r * math.sin(u)))
    k = len(perfil)
    for i in range(n):
        for j in range(k - 1): C.append((i*k+j, ((i+1) % n)*k+j, ((i+1) % n)*k+j+1, i*k+j+1))
    return malla(nombre, P, C)

# ── Materiales ──────────────────────────────────────────────────────────────────────────────
class Nodos:
    """Un poco de azúcar para escribir materiales como si fueran fórmulas."""
    def __init__(self, nombre):
        self.m = bpy.data.materials.new(nombre); self.m.use_nodes = True
        self.t = self.m.node_tree; self.t.nodes.clear()
        self.sal = self.t.nodes.new('ShaderNodeOutputMaterial')
    def n(self, tipo, entradas=None, **ajustes):
        x = self.t.nodes.new('ShaderNode' + tipo)
        for k, v in ajustes.items(): setattr(x, k, v)
        for k, v in (entradas or {}).items(): self.pon(x.inputs[k], v)
        return x
    def pon(self, e, v):
        if isinstance(v, bpy.types.NodeSocket): self.t.links.new(v, e)
        elif isinstance(v, bpy.types.Node): self.t.links.new(v.outputs[0], e)
        else: e.default_value = v
    def mate(self, op, a, b=0.0, c=None):
        x = self.n('Math', operation=op); self.pon(x.inputs[0], a); self.pon(x.inputs[1], b)
        if c is not None: self.pon(x.inputs[2], c)
        return x.outputs[0]
    def vec(self, op, a, b=(0, 0, 0)):
        x = self.n('VectorMath', operation=op); self.pon(x.inputs[0], a); self.pon(x.inputs[1], b)
        return x.outputs['Value'] if op in ('DOT_PRODUCT', 'LENGTH') else x.outputs[0]
    def escala(self, a, k):
        x = self.n('VectorMath', operation='SCALE'); self.pon(x.inputs[0], a); self.pon(x.inputs['Scale'], k); return x.outputs[0]
    def rampa(self, x, a, b): # smoothstep
        r = self.n('MapRange', {'Value': x, 'From Min': a, 'From Max': b}, interpolation_type='SMOOTHSTEP', clamp=True); return r.outputs[0]
    def mix(self, a, b, f):
        x = self.n('Mix', data_type='VECTOR'); self.pon(x.inputs[0], f); self.pon(x.inputs[4], a); self.pon(x.inputs[5], b); return x.outputs[1]
    def exp3(self, v): # e^v por canal
        s = self.n('SeparateXYZ', {0: v}); return self.n('CombineXYZ', {i: self.mate('EXPONENT', s.outputs[i]) for i in range(3)}).outputs[0]
    def valor(self, nombre, v=0.0):
        x = self.n('Value'); x.name = nombre; x.outputs[0].default_value = v; return x.outputs[0]

def lin(h):
    c = [int(h[i:i+2], 16) / 255 for i in (1, 3, 5)]
    return np.array([x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c])

def mat_papel():
    N = Nodos('Papel')
    raiz = os.path.dirname(AQUI)
    def img(ruta, color):
        x = N.n('TexImage', extension='MIRROR', interpolation='Cubic')
        x.image = bpy.data.images.load(ruta); x.image.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
        return x
    uv = N.n('UVMap', uv_map='uv').outputs[0]
    papel = img(os.path.join(raiz, 'public', 'img', 'papel.webp'), True); N.pon(papel.inputs[0], uv)
    arr = img(os.path.join(raiz, 'public', 'img', 'arrugas.webp'), False); N.pon(arr.inputs[0], uv)
    pos = N.n('NewGeometry').outputs['Position']
    # De cerca el papel tiene fibra: hebras largas, poros y motas de café que la foto no alcanza a guardar.
    m1 = N.n('Mapping', {'Vector': pos, 'Scale': (46, 7, 46), 'Rotation': (0, 0, 0.5)}).outputs[0]
    m2 = N.n('Mapping', {'Vector': pos, 'Scale': (8, 52, 52), 'Rotation': (0, 0, -0.35)}).outputs[0]
    f1 = N.n('TexNoise', {'Vector': m1, 'Scale': 1.6, 'Detail': 5, 'Roughness': 0.62}).outputs[0]
    f2 = N.n('TexNoise', {'Vector': m2, 'Scale': 1.7, 'Detail': 5, 'Roughness': 0.6}).outputs[0]
    poro = N.n('TexNoise', {'Vector': pos, 'Scale': 95, 'Detail': 3, 'Roughness': 0.7}).outputs[0]
    fibra = N.mate('ADD', N.mate('MULTIPLY', N.mate('MULTIPLY', f1, f2), 1.5), N.mate('MULTIPLY', poro, 0.35))
    cerca = N.valor('cerca', 1.0)
    b1 = N.n('Bump', {'Height': arr.outputs[0], 'Strength': 0.55, 'Distance': 0.09})
    b2 = N.n('Bump', {'Height': fibra, 'Strength': N.mate('MULTIPLY', cerca, 0.75), 'Distance': 0.012, 'Normal': b1.outputs[0]})
    tono = N.n('Gamma', {'Color': papel.outputs[0], 'Gamma': 1.15}).outputs[0]
    mota = N.mate('SUBTRACT', 1.0, N.mate('MULTIPLY', N.mate('MULTIPLY', N.rampa(fibra, 0.52, 0.9), cerca), 0.30))
    color = N.escala(tono, mota)
    d = N.n('BsdfPrincipled', {'Base Color': color, 'Roughness': 0.78, 'Specular IOR Level': 0.22, 'Normal': b2.outputs[0]})
    # Solo lo que ve la cámara merece la fibra; para los rebotes basta el color
    liso = N.n('BsdfDiffuse', {'Color': tono})
    N.pon(N.sal.inputs[0], N.n('MixShader', {0: N.n('LightPath').outputs['Is Camera Ray'], 1: liso, 2: d}).outputs[0])
    return N.m

def mat_pantalla():
    N = Nodos('Pantalla')
    luz, orilla = lin(E['color']['luz']), lin(E['color']['orilla'])
    pura = luz ** 1.34 * np.array([1, .93, .80])
    piel = N.n('Attribute', attribute_name='piel').outputs['Fac']
    uv = N.n('SeparateXYZ', {0: N.n('UVMap', uv_map='uv').outputs[0]})
    g = N.n('NewGeometry')
    nv = N.mate('ABSOLUTE', N.vec('DOT_PRODUCT', g.outputs['Normal'], g.outputs['Incoming']))
    # La misma cuenta que src/escena/glsl.js: el camino de la luz por dentro del plástico
    grueso = N.mate('ADD', 0.66, N.mate('MULTIPLY', piel, 0.72))
    sesgo = N.mate('ADD', 0.60, N.mate('DIVIDE', 0.40, N.mate('MAXIMUM', nv, 0.26)))
    camino = N.mate('MULTIPLY', grueso, sesgo)
    filtra = N.exp3(N.mix(tuple(np.log(pura + .0012)), tuple(np.log(orilla * .80 + .0008)), N.rampa(camino, .55, 2.5)))
    delgado = N.mate('EXPONENT', N.mate('MULTIPLY', N.mate('SUBTRACT', camino, .62), -1.15))
    pasa = N.escala(filtra, N.mate('MULTIPLY', delgado, 0.92))
    trans = N.n('BsdfTranslucent', {'Color': pasa})
    dentro = N.n('BsdfDiffuse', {'Color': (*(luz * 0.34 + 0.01), 1)})
    brillo = N.n('BsdfGlossy', {'Color': (0.03, 0.03, 0.03, 1), 'Roughness': 0.32})
    suma = N.n('AddShader', {0: trans, 1: dentro}); suma = N.n('AddShader', {0: suma, 1: brillo})
    # El foco se adivina a través de la pared: qué tan cerca pasa la mirada de su eje
    cam = N.n('CameraData')
    lp = N.n('LightPath').outputs['Is Camera Ray']
    foco = E['foco']; cy = E['altoBase'] + min(foco['centro'] / 100, E['alto'] * .72)
    y0, y1 = cy - 0.16, cy + 0.112
    eje = V(0, (y0 + y1) / 2, 0); alto = (y1 - y0) / 2
    P = g.outputs['Position']; D = N.escala(g.outputs['Incoming'], -1.0)
    w = N.vec('SUBTRACT', tuple(eje), P)
    q = N.vec('SUBTRACT', N.vec('ADD', P, N.escala(D, N.vec('DOT_PRODUCT', w, D))), tuple(eje))
    q = N.vec('ADD', q, N.escala(N.vec('SUBTRACT', g.outputs['Normal'], g.outputs['True Normal']), 0.2))
    s = N.n('SeparateXYZ', {0: q})
    qx = N.mate('ADD', N.mate('MULTIPLY', s.outputs[0], s.outputs[0]), N.mate('MULTIPLY', s.outputs[1], s.outputs[1]))
    qy = N.mate('MAXIMUM', N.mate('SUBTRACT', N.mate('ABSOLUTE', s.outputs[2]), alto), 0.0)
    qy2 = N.mate('MULTIPLY', qy, qy)
    camp = lambda a, b: N.mate('EXPONENT', N.mate('MULTIPLY', N.mate('ADD', N.mate('MULTIPLY', qx, a), N.mate('MULTIPLY', qy2, b)), -1.0))
    I = N.valor('foco', 0.0)
    calor = N.valor('caliente', 0.0); fase = N.valor('barre', 0.0); junta = N.valor('junta', 0.0)
    mancha = N.mate('MULTIPLY', N.mate('MULTIPLY', camp(17, 8), delgado), 3.9)
    hilo = N.mate('MULTIPLY', camp(666, 46), 0.4 + 1.3 * .28 * .28)
    vista = N.vec('ADD', N.escala(tuple((pura + .004) ** .66 * np.array([1, .94, .62])), mancha), N.escala(tuple(np.array([1, .84, .52]) * (luz + .05) ** .35 * 1.6), hilo))
    brilla = N.escala(vista, N.mate('MULTIPLY', N.mate('MULTIPLY', I, lp), 1.0))
    # La orilla que va dejando la línea sale al rojo y se enfría detrás de ella
    atras = N.mate('SUBTRACT', fase, uv.outputs[0])
    c1 = N.mate('EXPONENT', N.mate('MULTIPLY', atras, -11.0)); c2 = N.mate('EXPONENT', N.mate('MULTIPLY', atras, -70.0))
    vivo = N.mate('MULTIPLY', calor, 1.0)
    fuego = N.vec('ADD', N.escala((1.0, .13, .012), N.mate('MULTIPLY', c1, N.mate('MULTIPLY', vivo, N.mate('ADD', 0.5, N.mate('MULTIPLY', piel, 1.1))))), N.escala((1.0, .46, .12), N.mate('MULTIPLY', c2, N.mate('MULTIPLY', vivo, 6.0))))
    # y al cerrar, el calor baja hacia el foco
    hondo = N.escala((1.0, .16, .02), N.mate('MULTIPLY', N.mate('MULTIPLY', junta, 0.55), N.mate('EXPONENT', N.mate('MULTIPLY', N.mate('ADD', qx, N.mate('MULTIPLY', qy2, .7)), -5.5))))
    em = N.n('Emission', {'Color': N.vec('ADD', N.vec('ADD', brilla, fuego), hondo), 'Strength': 1.0})
    todo = N.n('AddShader', {0: suma, 1: em})
    # Para la luz que rebota en el papel, la misma pared sin tanto detalle
    media = pura ** 1.0 * .50
    simple = N.n('AddShader', {0: N.n('BsdfTranslucent', {'Color': (*media, 1)}), 1: N.n('Emission', {'Color': fuego, 'Strength': 1.0})})
    todo = N.n('MixShader', {0: lp, 1: simple, 2: todo})
    hay = N.mate('LESS_THAN', uv.outputs[0], fase)
    N.pon(N.sal.inputs[0], N.n('MixShader', {0: hay, 1: N.n('BsdfTransparent'), 2: todo}).outputs[0])
    return N.m

def mat_oscuro():
    N = Nodos('Oscuro')
    N.pon(N.sal.inputs[0], N.n('BsdfPrincipled', {'Base Color': (.014, .010, .009, 1), 'Roughness': .42, 'Specular IOR Level': .4}).outputs[0]); return N.m

def mat_foco():
    N = Nodos('Foco')
    nv = N.mate('ABSOLUTE', N.vec('DOT_PRODUCT', N.n('NewGeometry').outputs['Normal'], N.n('NewGeometry').outputs['Incoming']))
    f = N.mate('MULTIPLY', N.valor('foco'), N.mate('ADD', 1.4, N.mate('MULTIPLY', N.rampa(nv, .2, 1), 3.8)))
    vidrio = N.n('BsdfPrincipled', {'Base Color': (.32, .30, .27, 1), 'Roughness': .08, 'Coat Weight': 1.0})
    N.pon(N.sal.inputs[0], N.n('AddShader', {0: vidrio, 1: N.n('Emission', {'Color': (1, .72, .38, 1), 'Strength': f})}).outputs[0]); return N.m

def mat_linea():
    """Sale al rojo vivo y se enfría hasta quedar en tinta negra, húmeda."""
    N = Nodos('Linea')
    cabeza = N.valor('cabeza', 0.0); caliente = N.valor('caliente', 0.0); chispa = N.valor('chispa', 0.0)
    s = N.n('Attribute', attribute_name='recorrido').outputs['Fac']
    atras = N.mate('SUBTRACT', cabeza, s)
    hay = N.mate('GREATER_THAN', atras, 0.0)
    c = N.mate('EXPONENT', N.mate('MULTIPLY', atras, -16.0)); c2 = N.mate('EXPONENT', N.mate('MULTIPLY', atras, -70.0))
    rojo = N.escala((1.0, .10, .008), N.mate('ADD', N.mate('MULTIPLY', N.mate('MULTIPLY', c, chispa), 5.0), N.mate('MULTIPLY', caliente, 3.2)))
    blanco = N.escala((1.0, .52, .16), N.mate('ADD', N.mate('MULTIPLY', N.mate('MULTIPLY', c2, chispa), 26.0), N.mate('MULTIPLY', caliente, 5.5)))
    tinta = N.n('BsdfPrincipled', {'Base Color': (.010, .005, .004, 1), 'Roughness': .16, 'Coat Weight': 1.0, 'Coat Roughness': .05})
    em = N.n('Emission', {'Color': N.vec('ADD', rojo, blanco), 'Strength': 1.0})
    N.pon(N.sal.inputs[0], N.n('MixShader', {0: hay, 1: N.n('BsdfTransparent'), 2: N.n('AddShader', {0: tinta, 1: em})}).outputs[0]); return N.m

def mat_gato():
    import re
    from PIL import Image, ImageDraw
    d = re.search(r' d="([^"]+)"', open(os.path.join(os.path.dirname(AQUI), 'public', 'img', 'sello.svg')).read()).group(1)
    lado = 1024; k = lado / 400; m = np.zeros((lado, lado), bool)
    for r in d.split('M')[1:]:
        pts = [tuple(map(float, p.split(' '))) for p in r.rstrip('Z').split('L')]
        im = Image.new('1', (lado, lado)); ImageDraw.Draw(im).polygon([(x * k, y * k + 27.5 * k) for x, y in pts], fill=1); m ^= np.array(im)
    ruta = os.path.join(AQUI, 'datos', 'gato.png'); Image.fromarray((m * 255).astype('uint8')).save(ruta)
    N = Nodos('Gato'); x = N.n('TexImage', {'Vector': N.n('UVMap', uv_map='uv').outputs[0]}, extension='CLIP')
    x.image = bpy.data.images.load(ruta); x.image.colorspace_settings.name = 'Non-Color'
    f = N.mate('MULTIPLY', x.outputs[0], N.valor('gato', 0.0))
    N.pon(N.sal.inputs[0], N.n('MixShader', {0: f, 1: N.n('BsdfTransparent'), 2: N.n('BsdfDiffuse', {'Color': (0, 0, 0, 1)})}).outputs[0]); return N.m

# ── El lugar ────────────────────────────────────────────────────────────────────────────────
GATO = {'horizontal': dict(x=-2.62, y=2.34, tam=2.5), 'vertical': dict(x=-0.04, y=3.62, tam=2.45)}
LAMP = {}

def arma(toma):
    sc = limpia()
    h = E['hoja']; P = np.array(h['P']).reshape(-1, 3); uv = np.array(h['Uv']).reshape(-1, 2)
    hoja = malla('Hoja', np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1), np.array(h['I']).reshape(-1, 3), uv)
    hoja.data.materials.append(mat_papel())

    nu, nv = E['nu'], E['nv']
    b = np.fromfile(os.path.join(AQUI, 'datos', 'pantalla.bin'), np.float32)
    G = b[:nu * nv * 3].reshape(nv, nu, 3) / 100; piel = b[nu * nv * 3:].reshape(nv, nu)
    G = np.concatenate([G, G[:, :1]], 1); piel = np.concatenate([piel, piel[:, :1]], 1); m = nu + 1
    pts = np.stack([G[..., 0], -G[..., 2], G[..., 1] + E['altoBase']], -1).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(nu), np.arange(nv - 1)); a = (j * m + i).ravel()
    caras = np.stack([a, a + m, a + m + 1, a + 1], 1)
    U, H = np.meshgrid(np.arange(m) / nu, np.arange(nv) / (nv - 1))
    pan = malla('Pantalla', pts, caras, np.stack([U.ravel(), H.ravel()], 1))
    at = pan.data.attributes.new('piel', 'FLOAT', 'POINT'); at.data.foreach_set('value', piel.ravel())
    pan.data.materials.append(mat_pantalla())

    osc = mat_oscuro(); R, A = E['pie'], E['altoBase']
    base = torno('Base', [(0, 0), (R * .92, 0), (R * .95, A * .04), (R * .95, A * .95), (R * .92, A - .004), (.21, A - .004), (.21, A - .1), (0, A - .1)]); base.data.materials.append(osc)
    r0 = E['linea'][0][0] # la pantalla lleva piso: la luz no se sale por abajo
    piso = torno('Piso', [(.001, A + .001), (r0 + .012, A + .001), (r0 + .012, A - .012), (.001, A - .012)]); piso.data.materials.append(osc)
    pts = [V(*p) for p in E['cable']]
    c = bpy.data.curves.new('Cable', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = .021; c.bevel_resolution = 4; c.resolution_u = 24
    s = c.splines.new('NURBS'); s.points.add(len(pts) - 1); s.use_endpoint_u = True; s.order_u = 3
    for q, p in zip(s.points, pts): q.co = (*p, 1)
    o = bpy.data.objects.new('Cable', c); sc.collection.objects.link(o); c.materials.append(osc)

    perfil = [(.001, .02), (.135, .02), (.137, .28), (.16, .36), (.215, .47), (.278, .6), (.3, .75), (.278, .89), (.215, 1.0), (.115, 1.07), (.001, 1.09)]
    F = []
    for k in range(len(perfil) - 1): # la misma ampolleta, más fina
        p0, p1, p2, p3 = perfil[max(0, k-1)], perfil[k], perfil[k+1], perfil[min(len(perfil)-1, k+2)]
        for t in np.arange(0, 1, .2): F.append(tuple(.5*(2*p1[e]+(p2[e]-p0[e])*t+(2*p0[e]-5*p1[e]+4*p2[e]-p3[e])*t*t+(3*p1[e]-p0[e]-3*p2[e]+p3[e])*t**3) for e in (0, 1)))
    foco = torno('Foco', [(max(.001, r), y + A) for r, y in F] + [(.001, 1.09 + A)], 72); foco.data.materials.append(mat_foco()); foco.visible_diffuse = False; foco.visible_shadow = False

    # La línea: un cordón de plástico, del pie a la boca
    L = np.array(E['linea']); n = 14; P = []; C = []; rec = []
    seg = np.r_[0, np.cumsum(np.hypot(*np.diff(L, axis=0).T))]; seg /= seg[-1]
    for k in range(len(L)):
        t = L[min(len(L)-1, k+1)] - L[max(0, k-1)]; t /= np.hypot(*t) or 1; nn = np.array([t[1], -t[0]])
        ancho = .0125 * (.72 + .28 * math.sin(k * .21) ** 2) * (1 + .9 * math.exp(-k / 2.5)) # empieza con una gota
        for q in range(n):
            an = 2 * math.pi * q / n
            r = L[k] + nn * ancho * math.cos(an); P.append((r[0], r[1], ancho * .8 * math.sin(an))); rec.append(seg[k])
    for k in range(len(L) - 1):
        for q in range(n): C.append((k*n+q, k*n+(q+1) % n, (k+1)*n+(q+1) % n, (k+1)*n+q))
    # en coordenadas locales: x hacia afuera, y a lo largo, z de grueso
    lin_ = malla('Linea', P, C); at = lin_.data.attributes.new('recorrido', 'FLOAT', 'POINT'); at.data.foreach_set('value', np.array(rec, np.float32))
    lin_.data.materials.append(mat_linea())

    def luz(nombre, radio, color, ref=None):
        l = bpy.data.lights.new(nombre, 'POINT'); l.shadow_soft_size = radio; l.color = color; l.energy = 0
        x = bpy.data.objects.new(nombre, l); sc.collection.objects.link(x); x.visible_camera = False; x.visible_glossy = False; LAMP[nombre] = x; return x
    luz('Chispa', .02, (1, .42, .12))
    for k in range(5): luz(f'Filo{k}', .05, (1, .30, .06))
    f = E['foco']; cy = A + min(f['centro'] / 100, E['alto'] * .72)
    luz('Ampolleta', .16, (1, .80, .52)).location = V(0, cy - .02, 0)
    bola = torno('Bola', [(max(.0005, .017 * math.sin(a)), .017 * math.cos(a)) for a in np.linspace(math.pi, 0, 14)], 24)
    Nb = Nodos('Bola'); Nb.pon(Nb.sal.inputs[0], Nb.n('Emission', {'Color': (1, .62, .26, 1), 'Strength': Nb.mate('MULTIPLY', Nb.valor('chispa'), 60.0)}).outputs[0]); bola.data.materials.append(Nb.m)
    bola.visible_diffuse = bola.visible_glossy = bola.visible_shadow = False

    # El gato: un recorte frente a la pared que solo estorba a la luz
    g = GATO[toma]; t = g['tam'] / 2
    gato = malla('Gato', [V(-t, -t, 0), V(t, -t, 0), V(t, t, 0), V(-t, t, 0)], [(0, 1, 2, 3)], [(0, 0), (1, 0), (1, 1), (0, 1)], False)
    gato.data.materials.append(mat_gato()); gato.visible_camera = False; gato.visible_glossy = False
    # la sombra cae en la pared z = −2.5 desde la lámpara: el recorte va antes, un poco más chico
    z = -2.40; cy = A + E['alto'] * .5; k = -z / 2.5
    gato.location = V(g['x'] * k, cy + (g['y'] - cy) * k, z); gato.scale = (k, k, k)

    cam = bpy.data.cameras.new('Camara'); o = bpy.data.objects.new('Camara', cam); sc.collection.objects.link(o); sc.camera = o
    cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 24; cam.lens = 12 / math.tan(math.radians(E['campo'] / 2)); cam.clip_start = .01; cam.clip_end = 200
    cam.dof.use_dof = True
    return sc

# ── Movimiento ──────────────────────────────────────────────────────────────────────────────
def punto_linea(s):
    L = np.array(E['linea']); seg = np.r_[0, np.cumsum(np.hypot(*np.diff(L, axis=0).T))]; seg /= seg[-1]
    return np.array([np.interp(s, seg, L[:, 0]), np.interp(s, seg, L[:, 1])])

Z0 = .82 # dónde empieza la línea sobre la mesa, frente a la base
def cuerpo(s):
    """Dónde anda la línea: acostada en la mesa, levantándose o dando la vuelta. Regresa su matriz en Blender."""
    a = (1 - s['levanta']) * math.pi / 2
    rebote = math.sin(s['levanta'] * math.pi) * .10
    piv = Vector((0, mezcla(.006, E['altoBase'], sale(s['levanta'])), mezcla(Z0, 0, suave(s['levanta']))))
    u = s['barre'] * 2 * math.pi
    # en la página: local (r, h, g) → inclina alrededor de x → gira alrededor de y
    inc = Matrix(((1, 0, 0), (0, math.cos(a - rebote), -math.sin(a - rebote)), (0, math.sin(a - rebote), math.cos(a - rebote))))
    gir = Matrix(((math.cos(u), 0, -math.sin(u)), (0, 1, 0), (math.sin(u), 0, math.cos(u))))
    M = (gir @ inc).to_4x4(); M.translation = piv
    B = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    return B @ M

def camara_final(t):
    alto = max(4.25, 3.5 / (t['ancho'] / t['alto'])) / t['zoom']
    return alto / 2 / math.tan(math.radians(E['campo'] / 2))

def camara(f, s, t):
    """Pegada a la chispa y luego, sin cortar, hasta su lugar en la página."""
    vert = t['alto'] > t['ancho']
    fin = camara_final(t)
    cab = punto_linea(tope(s['corre'] - .02 + .10 * suave(tramo(f, 8, 40))))
    sigue = np.array([cab[0] - .02, .02, Z0 + cab[1]])
    k0 = dict(m=sigue, d=mezcla(1.05, 1.55, suave(tramo(f, 6, 48))) * (1.35 if vert else 1), az=mezcla(-.62, -.24, suave(tramo(f, 0, 56))), el=mezcla(.20, .34, suave(tramo(f, 0, 48))))
    p = curva(f, [(38, 0), (47, .16), (58, .62), (70, .86), (88, .955), (124, 1)])
    m = k0['m'] * (1 - p) + np.array([0, E['mira'], 0]) * p
    d = math.exp(mezcla(math.log(k0['d']), math.log(fin), p))
    az, el = mezcla(k0['az'], 0, p), mezcla(k0['el'], E['inclina'], p)
    return dict(m=m, d=d, az=az, el=el, x=t['x'] * suave(p), y=t['y'] * suave(p), p=p)

def curva(f, K):
    """Pasa por los puntos sin brincos ni regresos (cúbica monótona)."""
    x = [k[0] for k in K]; y = [k[1] for k in K]; n = len(K)
    if f <= x[0]: return y[0]
    if f >= x[-1]: return y[-1]
    d = [(y[i+1] - y[i]) / (x[i+1] - x[i]) for i in range(n - 1)]
    m = [0.0] + [0 if d[i-1] * d[i] <= 0 else 2 * d[i-1] * d[i] / (d[i-1] + d[i]) for i in range(1, n - 1)] + [0.0]
    i = max(k for k in range(n - 1) if f >= x[k]); h = x[i+1] - x[i]; t = (f - x[i]) / h
    return y[i]*(2*t**3 - 3*t*t + 1) + m[i]*h*(t**3 - 2*t*t + t) + y[i+1]*(3*t*t - 2*t**3) + m[i+1]*h*(t**3 - t*t)

def valor(mat, nombre, v, f):
    s = bpy.data.materials[mat].node_tree.nodes[nombre].outputs[0]; s.default_value = v; s.keyframe_insert('default_value', frame=f)

def pon(f, toma):
    t = E['tomas'][toma]; s = estado(f)
    M = cuerpo(s); o = bpy.data.objects['Linea']
    o.matrix_world = M; o.keyframe_insert('location', frame=f)
    o.rotation_mode = 'QUATERNION'; q = M.to_quaternion()
    if 'q' in LAMP and LAMP['q'].dot(q) < 0: q.negate()
    LAMP['q'] = q; o.rotation_quaternion = q; o.keyframe_insert('rotation_quaternion', frame=f)
    oculta = s['cierra'] >= 1; o.hide_render = oculta; o.keyframe_insert('hide_render', frame=f)
    cab = punto_linea(s['corre']); P = M @ Vector((cab[0], cab[1], .012 + .02 * s['levanta']))
    ch = LAMP['Chispa']; ch.location = P + Vector((0, 0, .045)); ch.keyframe_insert('location', frame=f); ch.data.energy = 2.3 * s['chispa']; ch.data.keyframe_insert('energy', frame=f)
    b = bpy.data.objects['Bola']; b.location = P; b.keyframe_insert('location', frame=f); b.hide_render = s['chispa'] < .002; b.keyframe_insert('hide_render', frame=f); valor('Bola', 'chispa', s['chispa'], f)
    for k in range(5):
        q = punto_linea((k + .5) / 5); l = LAMP[f'Filo{k}']; l.location = M @ Vector((q[0] + .07, q[1], 0)); l.keyframe_insert('location', frame=f)
        l.data.energy = 5.2 * s['caliente'] * (.85 + .15 * azar(f * 3 + k)); l.data.keyframe_insert('energy', frame=f)
    a = LAMP['Ampolleta']; a.data.energy = 150 * s['foco'] + 7 * s['junta']; a.data.keyframe_insert('energy', frame=f)
    valor('Pantalla', 'foco', s['foco'], f); valor('Foco', 'foco', s['foco'] + .12 * s['junta'], f)
    valor('Pantalla', 'caliente', s['caliente'], f); valor('Pantalla', 'junta', s['junta'], f)
    valor('Pantalla', 'barre', s['barre'] if s['barre'] < 1 else 1.5, f)
    valor('Linea', 'cabeza', s['corre'] if s['corre'] < 1 else 1.02, f); valor('Linea', 'caliente', s['caliente'], f); valor('Linea', 'chispa', s['chispa'], f)
    valor('Gato', 'gato', s['gato'], f)
    o = bpy.data.objects['Pantalla']; o.hide_render = f < BARRE[0]; o.keyframe_insert('hide_render', frame=f)
    c = camara(f, s, t); o = bpy.data.objects['Camara']
    pos = c['m'] + c['d'] * np.array([math.sin(c['az']) * math.cos(c['el']), math.sin(c['el']), math.cos(c['az']) * math.cos(c['el'])])
    tiembla = (1 - c['p']) * .006 # pulso de quien sostiene la cámara
    pos = pos + tiembla * np.array([math.sin(f * .31), math.sin(f * .23 + 1), 0])
    o.location = V(*pos); d = V(*c['m']) - o.location
    o.rotation_mode = 'QUATERNION'; q = d.to_track_quat('-Z', 'Y'); o.rotation_quaternion = q
    for k in ('location', 'rotation_quaternion'): o.keyframe_insert(k, frame=f)
    cam = o.data; cam.shift_x = -c['x'] * t['ancho'] / t['alto']; cam.shift_y = -c['y']
    cam.dof.focus_distance = mezcla(max(.2, c['d'] * .985), c['d'], c['p']); cam.dof.aperture_fstop = .62 * math.exp(5.4 * suave(tramo(f, 42, 92)))
    for k in ('shift_x', 'shift_y'): cam.keyframe_insert(k, frame=f)
    for k in ('focus_distance', 'aperture_fstop'): cam.dof.keyframe_insert(k, frame=f)
    valor('Papel', 'cerca', 1 - .8 * suave(tramo(f, 60, 110)), f)

def horno(toma):
    LAMP.pop('q', None)
    for f in range(-1, CUADROS + 1): pon(f, toma)
    for a in bpy.data.actions:
        for capa in getattr(a, 'layers', []):
            for tira in capa.strips:
                for bolsa in tira.channelbags:
                    for c in bolsa.fcurves:
                        for k in c.keyframe_points: k.interpolation = 'LINEAR' if c.data_path != 'hide_render' else 'CONSTANT'

# ── Revelado: de luz a pantalla, igual que la página ──
def revela(ruta_exr, f, toma, grande=True):
    im = bpy.data.images.load(ruta_exr); w, h = im.size
    a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im)
    c = np.maximum(a.reshape(h, w, 4)[..., :3], 0) # el renglón 0 es el de abajo
    t = E['tomas'][toma]
    if (w, h) != (t['ancho'], t['alto']) and grande: # los cuadros en movimiento se rinden más chicos y se amplían antes del grano
        from PIL import Image
        w, h = t['ancho'], t['alto']
        c = np.stack([np.maximum(np.array(Image.fromarray(c[..., k]).resize((w, h), Image.LANCZOS)), 0) for k in range(3)], -1)
    y, x = np.mgrid[0:h, 0:w]; px, py = (x + .5) / w, (y + .5) / h
    s = estado(f); v = s['velo']
    paso = lambda a, b, q: (lambda t: t * t * (3 - 2 * t))(np.clip((q - a) / (b - a), 0, 1))
    if toma == 'horizontal': som = paso(.5, .5 * .3, px) * .8
    else: som = np.maximum(paso(.24, .24 * .25, py), paso(1 - .3, 1, py)) * .82
    c = c * (1 - som * v)[..., None]
    r2 = (px - .5) ** 2 + (py - .5) ** 2
    c *= (1 - (1 - v) * .9 * r2)[..., None]
    c = 1 - np.exp(-c * 1.12); c = c ** (1 / 2.2)
    rng = np.random.default_rng(f); g = rng.normal(0, 1, (h, w)); g = (g + np.roll(g, 1, 0) + np.roll(g, 1, 1)) / 1.9
    c = c + (g * (.0035 + .006 * c.mean(-1)))[..., None]
    return (np.clip(c[::-1], 0, 1) * 255 + .5).astype('uint8')

if __name__ == '__main__':
    q = argparse.ArgumentParser(); q.add_argument('--toma', default='horizontal'); q.add_argument('--cuadros', default='0-131'); q.add_argument('--muestras', type=int, default=48)
    q.add_argument('--escala', type=int, default=100); q.add_argument('--salida', default=os.path.join(AQUI, 'cuadros')); q.add_argument('--paso', type=int, default=1); q.add_argument('--hilos', type=int, default=0)
    q.add_argument('--sin-gato', action='store_true'); q.add_argument('--final', action='store_true')
    O = q.parse_args()
    sc = arma(O.toma); horno(O.toma); t = E['tomas'][O.toma]
    if O.sin_gato: bpy.data.objects['Gato'].hide_render = True
    r = sc.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y, r.resolution_percentage = t['ancho'], t['alto'], O.escala
    r.use_persistent_data = True; r.use_motion_blur = True; r.motion_blur_shutter = .5; r.fps = FPS
    if O.hilos: r.threads_mode = 'FIXED'; r.threads = O.hilos
    c = sc.cycles; c.device = 'CPU'; c.samples = O.muestras; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_prefilter = 'FAST'; c.denoising_quality = 'BALANCED'; c.denoising_input_passes = 'RGB_ALBEDO'
    c.max_bounces = 4; c.diffuse_bounces = 2; c.glossy_bounces = 1; c.transmission_bounces = 2; c.transparent_max_bounces = 8; c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 3; c.sample_clamp_direct = 0; c.seed = 3; c.use_animated_seed = False; c.use_light_tree = True
    r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '16'; sc.view_settings.view_transform = 'Raw'
    a, b = (O.cuadros.split('-') + [O.cuadros])[:2]
    from PIL import Image
    os.makedirs(os.path.join(O.salida, O.toma), exist_ok=True)
    lista = list(range(int(a), int(b) + 1, O.paso))
    if O.final: lista = [f for f in lista if f >= 104][::-1] + [f for f in lista if f < 104] # primero los que empatan con la página
    for f in lista:
        listo = os.path.join(O.salida, O.toma, f'{f:04d}.png')
        if os.path.exists(listo): continue
        ultimo = os.path.join(O.salida, O.toma, 'ultimo.exr')
        if O.final and f > 124 and os.path.exists(ultimo): # ya nada se mueve: es el mismo cuadro con otro grano
            Image.fromarray(revela(ultimo, f, O.toma)).save(listo); continue
        if O.final:
            quieto = f >= 104
            r.resolution_percentage = 100 if quieto else 72
            c.samples = 20 if quieto else 13
            c.transparent_max_bounces = 8 if f > BARRE[1] else 40
        t0 = time.time(); sc.frame_set(f); tmp = os.path.join(O.salida, O.toma, f'_{f:04d}.exr'); r.filepath = tmp
        bpy.ops.render.render(write_still=True)
        Image.fromarray(revela(tmp, f, O.toma)).save(listo)
        if f == CUADROS - 1: os.replace(tmp, os.path.join(O.salida, O.toma, 'ultimo.exr'))
        else: os.remove(tmp)
        o = sc.camera; u = world_to_camera_view(sc, o, V(0, E['mira'], 0))
        print(f'cuadro {f}: {time.time() - t0:.1f} s, mira en {u.x:.4f} {u.y:.4f}', flush=True)
