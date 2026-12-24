"""Lo que comparten todas las escenas nuevas: leer lámparas, materiales de verdad, luces y revelado.

La lámpara se copia de las fotos del estudio: plástico translúcido con miles de cuentas, cada una es un lente chiquito que agarra al foco.
La cámara ve ese plástico completo. La luz que llega a la mesa y a la pared cruza una versión sencilla, con las mismas rayas, para que el
cuadro salga limpio en segundos y no en horas.
"""
import json, math, os
import numpy as np
import bpy
from mathutils import Matrix, Quaternion, Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
DATOS = os.path.join(AQUI, 'datos')
E = json.load(open(os.path.join(DATOS, 'escena.json')))
NU, NV = E['nu'], E['nv']


# ── Tiempo ──────────────────────────────────────────────────────────────────────────────────
def tope(x, a=0.0, b=1.0): return max(a, min(b, x))
def tramo(f, a, b): return tope((f - a) / (b - a))
def suave(x): return x * x * (3 - 2 * x)
def suave2(x): return x * x * x * (x * (x * 6 - 15) + 10)
def sale(x, p=3): return 1 - (1 - x) ** p
def entra(x, p=3): return x ** p
def mezcla(a, b, t): return a + (b - a) * t
def azar(n): return (math.sin(n * 127.1 + 3.7) * 43758.5453) % 1.0


def V(x, y, z):
    """De la página a Blender: (x, y arriba, z hacia ti) → (x, −z, y)."""
    return Vector((x, -z, y))


def limpia():
    bpy.ops.wm.read_factory_settings(use_empty=True); MALLAS.clear() # las mallas guardadas se van con la escena
    sc = bpy.context.scene
    w = bpy.data.worlds.new('Nada'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[1].default_value = 0
    return sc


def cuelga(o, col=None):
    (col or bpy.context.scene.collection).objects.link(o)
    return o


def malla(nombre, puntos, caras, uv=None, liso=True, attrs=None):
    m = bpy.data.meshes.new(nombre)
    puntos = np.asarray(puntos, np.float32); caras = np.asarray(caras, np.int32); n = caras.shape[1]
    m.vertices.add(len(puntos)); m.vertices.foreach_set('co', puntos.ravel())
    m.loops.add(caras.size); m.loops.foreach_set('vertex_index', caras.ravel())
    m.polygons.add(len(caras)); m.polygons.foreach_set('loop_start', np.arange(0, caras.size, n, dtype=np.int32))
    if uv is not None: m.uv_layers.new(name='uv').data.foreach_set('uv', np.asarray(uv, np.float32)[caras.ravel()].ravel())
    for k, a in (attrs or {}).items(): m.attributes.new(k, 'FLOAT', 'POINT').data.foreach_set('value', np.asarray(a, np.float32))
    m.update(calc_edges=True)
    if liso: m.polygons.foreach_set('use_smooth', np.ones(len(caras), bool))
    return m


def objeto(nombre, m, mat=None, col=None):
    o = cuelga(bpy.data.objects.new(nombre, m), col)
    if mat:
        if not m.materials: m.materials.append(None)
        o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = mat
    return o


def torno(perfil, n=128):
    P = []; C = []; k = len(perfil)
    for i in range(n):
        u = 2 * math.pi * i / n
        for r, y in perfil: P.append((r * math.cos(u), r * math.sin(u), y))
    for i in range(n):
        for j in range(k - 1): C.append((i*k+j, ((i+1) % n)*k+j, ((i+1) % n)*k+j+1, i*k+j+1))
    return malla('Torno', P, C)


# ── Materiales como fórmulas ────────────────────────────────────────────────────────────────
class Nodos:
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
    def por(self, *a):
        r = a[0]
        for b in a[1:]: r = self.mate('MULTIPLY', r, b)
        return r
    def mas(self, *a):
        r = a[0]
        for b in a[1:]: r = self.mate('ADD', r, b)
        return r
    def vec(self, op, a, b=(0, 0, 0)):
        x = self.n('VectorMath', operation=op); self.pon(x.inputs[0], a); self.pon(x.inputs[1], b)
        return x.outputs['Value'] if op in ('DOT_PRODUCT', 'LENGTH', 'DISTANCE') else x.outputs[0]
    def suma(self, *a):
        r = a[0]
        for b in a[1:]: r = self.vec('ADD', r, b)
        return r
    def escala(self, a, k):
        x = self.n('VectorMath', operation='SCALE'); self.pon(x.inputs[0], a); self.pon(x.inputs['Scale'], k); return x.outputs[0]
    def rampa(self, x, a, b, c=0.0, d=1.0):
        return self.n('MapRange', {'Value': x, 'From Min': a, 'From Max': b, 'To Min': c, 'To Max': d}, interpolation_type='SMOOTHSTEP', clamp=True).outputs[0]
    def mix(self, a, b, f):
        x = self.n('Mix', data_type='VECTOR'); self.pon(x.inputs[0], f); self.pon(x.inputs[4], a); self.pon(x.inputs[5], b); return x.outputs[1]
    def exp(self, x): return self.mate('EXPONENT', x)
    def valor(self, nombre, v=0.0):
        x = self.n('Value'); x.name = nombre; x.outputs[0].default_value = v; return x.outputs[0]
    def color(self, nombre, v=(0, 0, 0)):
        x = self.n('CombineXYZ'); x.name = nombre
        for i in range(3): x.inputs[i].default_value = float(v[i])
        return x.outputs[0]
    def img(self, ruta, color=True, uv=None, **k):
        x = self.n('TexImage', interpolation='Cubic', **{'extension': 'REPEAT', **k})
        x.image = bpy.data.images.load(ruta, check_existing=True); x.image.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
        if uv is not None: self.pon(x.inputs[0], uv)
        return x
    def sale(self, x): self.pon(self.sal.inputs[0], x); return self.m


def pon(mat, **v):
    T = mat.node_tree.nodes
    for k, x in v.items():
        n = T.get(k)
        if n is None: continue
        if n.bl_idname == 'ShaderNodeValue': n.outputs[0].default_value = float(x)
        else:
            for i in range(3): n.inputs[i].default_value = float(x[i])


def lin(h):
    c = [int(h[i:i+2], 16) / 255 for i in (1, 3, 5)]
    return np.array([x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c])


# ── La lámpara ──────────────────────────────────────────────────────────────────────────────
# Qué deja pasar el plástico: delgado (de frente) y grueso (en las orillas y las crestas). Leído de sus fotos.
PLASTICOS = {
    'naranja': ((1.0, .235, .016), (.72, .030, .0010)),
    'blanco': ((1.0, .60, .20), (.62, .27, .055)),
    'rosa': ((1.0, .42, .27), (.46, .105, .065)),
    'purpura': ((.86, .36, .33), (.26, .070, .085)),
    'gris': ((.95, .60, .235), (.24, .125, .036)),
    'azul': ((.66, .72, .76), (.13, .185, .26)),
    'neutro': ((1.0, 1.0, 1.0), (.30, .30, .30)),
}


def lee(id):
    """La pared de una lámpara, sin su base, en decímetros: (x, y arriba, z) por renglón y columna, y qué tan cresta es cada punto."""
    b = np.fromfile(os.path.join(DATOS, id + '.bin'), np.float32)
    G = b[:NU * NV * 3].reshape(NV, NU, 3) / 100; piel = b[NU * NV * 3:].reshape(NV, NU)
    return np.concatenate([G, G[:, :1]], 1), np.concatenate([piel, piel[:, :1]], 1)
MALLAS = {}
def pared(id, A, cada=1):
    if (id, A, cada) in MALLAS: return MALLAS[id, A, cada]
    G, piel = lee(id); G, piel = G[::cada, ::cada], piel[::cada, ::cada]; nv, m = piel.shape
    i, j = np.meshgrid(np.arange(m - 1), np.arange(nv - 1)); a = (j * m + i).ravel()
    U, H = np.meshgrid(np.arange(m) / (m - 1), np.arange(nv) / (nv - 1))
    P = np.stack([G[..., 0], -G[..., 2], G[..., 1] + A], -1).reshape(-1, 3)
    me = malla('Pared ' + id, P, np.stack([a, a + m, a + m + 1, a + 1], 1), np.stack([U.ravel(), H.ravel()], 1), attrs={'piel': piel.ravel(), 'altura': (G[..., 1] / G[..., 1].max()).ravel()})
    MALLAS[id, A, cada] = me; return me


def base(tipo, R, A, M):
    """Las mismas bases que hazBases() en src/escena/index.js, con sus orillas matadas para que agarren luz."""
    if tipo == 'patas':
        L = []
        for i in range(3):
            a = i / 3 * 2 * math.pi + .35; n = 20; P = []; C = []
            for k in range(n):
                u = 2 * math.pi * k / n
                for r, y in ((.05, -.515), (.115, .515)): P.append((r * math.cos(u), y, r * math.sin(u)))
            for k in range(n): C.append((2*k, 2*((k+1) % n), 2*((k+1) % n)+1, 2*k+1))
            Q = np.array(P); rx, rz = math.sin(a) * -.3, math.cos(a) * .3
            cx, sx, cz, sz = math.cos(rx), math.sin(rx), math.cos(rz), math.sin(rz)
            Mx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Mz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
            Q = Q @ (Mx @ Mz).T + np.array([math.cos(a) * .86, .5, math.sin(a) * .86])
            L.append(objeto('Pata', malla('Pata', [V(x * R, y * A, z * R) for x, y, z in Q], C), M))
        L.append(objeto('Plato', torno([(0, A * .93), (.9 * R, A * .93), (.92 * R, A), (0, A)]), M)); return L
    if tipo == 'bloque':
        n = 96; P = []; C = []; ys = np.linspace(0, 1, 9)
        for i in range(n):
            u = 2 * math.pi * i / n; sq = 1.02 / (abs(math.cos(u)) ** 4.5 + abs(math.sin(u)) ** 4.5) ** (1 / 4.5)
            for y in ys: r = sq * (1 - .07 * abs(y * 2 - 1) ** 7) * .93 * R; P.append(V(math.cos(u) * r, y * A, math.sin(u) * r))
        for i in range(n):
            for j in range(8): C.append((i*9+j, ((i+1) % n)*9+j, ((i+1) % n)*9+j+1, i*9+j+1))
        return [objeto('Bloque', malla('Bloque', P, C), M), objeto('TapaB', torno([(0, A - .002), (R * .9, A - .002)]), M)]
    b = .02
    perfil = {
        'disco': [(0, 0), (.94 * R, 0), (R, .3 * A), (R, .8 * A), (.96 * R, A), (0, A)],
        'cono': [(0, 0), (.62 * R, 0), (.65 * R, .03 * A), (.58 * R + .004, A - b), (.58 * R - b, A), (0, A)],
    }.get(tipo) or [(0, 0), (R * .95 - b, 0), (R * .95, b), (R * .95, A - b), (R * .95 - b, A), (0, A)]
    return [objeto('Base', torno(perfil), M)]


def mat_plastico(nombre, color, textura, H, sombra=1.1):
    """`H`: lo que mide la pared. La cámara ve cuentas que refractan; la sombra cruza un filtro con las mismas rayas."""
    N = Nodos('Plástico ' + nombre)
    fino, grueso = PLASTICOS[color] if isinstance(color, str) else color
    cf, cg = N.color('fino', fino), N.color('grueso', grueso)
    piel = N.n('Attribute', attribute_name='piel').outputs['Fac']; h = N.n('Attribute', attribute_name='altura').outputs['Fac']
    g = N.n('NewGeometry'); lp = N.n('LightPath')
    corte = N.valor('corte', 9.0); hay = N.mate('GREATER_THAN', N.mate('SUBTRACT', corte, h), 0.0)
    # las capas de la impresión, que de cerca son surcos y de lejos brillo
    capas = N.n('Bump', {'Height': N.mate('SINE', N.por(h, 2 * math.pi * H * 100 / .28)), 'Strength': N.valor('capas', 0.25), 'Distance': 0.0028}).outputs[0]
    nv = N.mate('ABSOLUTE', N.vec('DOT_PRODUCT', capas, g.outputs['Incoming']))
    # cada cuenta es un lente: su centro deja pasar el foco y su orilla se hace honda
    gajo = textura in ('gajo', 'lisa')
    cuenta = N.mate('SUBTRACT', 1.0, N.por(N.mate('SUBTRACT', 1.0, piel), .55 if gajo else 1.0))
    camino = N.por(N.mas(1.52, N.por(cuenta, -.92)), N.mate('DIVIDE', 1.0, N.mate('MAXIMUM', N.mas(.30, N.por(nv, .70)), .2)))
    filtro = N.escala(N.mix(cf, cg, N.rampa(camino, .55, 1.7)), N.por(N.rampa(cuenta, .05, .95, .80 if gajo else .42, 1.22), N.valor('cuerpo', .60)))
    vidrio = N.n('BsdfRefraction', {'Color': filtro, 'Roughness': N.valor('rugoso', .05), 'IOR': N.valor('dobla', 1.10), 'Normal': capas})
    # lo lechoso: por fuera se ve la luz que cruzó, por dentro la que le pega de frente
    leche = N.n('AddShader', {0: N.n('BsdfTranslucent', {'Color': N.escala(filtro, .92), 'Normal': capas}), 1: N.n('BsdfDiffuse', {'Color': N.escala(N.mix(cf, cg, .35), .55), 'Normal': capas})})
    cuerpo = N.n('MixShader', {0: N.valor('lechoso', .80), 1: vidrio, 2: leche})
    brillo = N.n('BsdfGlossy', {'Color': (1, 1, 1, 1), 'Roughness': .17, 'Normal': capas})
    de_canto = N.n('LayerWeight', {'Blend': .28, 'Normal': capas}).outputs['Fresnel']
    camara = N.n('MixShader', {0: N.por(de_canto, N.mate('SUBTRACT', 1.0, g.outputs['Backfacing']), .30), 1: cuerpo, 2: brillo})
    # Para la luz que sale: un filtro con las crestas marcadas. Así caen rayas en la mesa como en las fotos
    cruza = N.n('BsdfTransparent', {'Color': N.escala(N.mix(cf, cg, N.rampa(piel, .1, .95)), N.por(N.valor('sombra', sombra), N.rampa(piel, .0, 1.0, 1.35, .45)))})
    rebota = N.n('BsdfTranslucent', {'Color': N.escala(cf, .62)})
    otros = N.n('MixShader', {0: lp.outputs['Is Shadow Ray'], 1: rebota, 2: cruza})
    ve = N.mate('MAXIMUM', lp.outputs['Is Camera Ray'], lp.outputs['Is Glossy Ray'])
    todo = N.n('MixShader', {0: ve, 1: otros, 2: camara})
    # la orilla recién impresa, al rojo
    falta = N.mate('SUBTRACT', corte, h); borde = N.exp(N.por(falta, -90.0)); cal = N.valor('caliente', 0.0)
    fuego = N.suma(N.escala((1.0, .17, .02), N.por(borde, cal, 5.0)), N.escala((1.0, .55, .2), N.por(borde, borde, borde, cal, 14.0)))
    todo = N.n('AddShader', {0: todo, 1: N.n('Emission', {'Color': fuego, 'Strength': 1.0})})
    N.sale(N.n('MixShader', {0: hay, 1: N.n('BsdfTransparent'), 2: todo}).outputs[0])
    N.m.cycles.emission_sampling = 'NONE'
    return N.m


def mat_simple(nombre, color, rugoso=.5, brillo=.4, **k):
    if nombre in bpy.data.materials: return bpy.data.materials[nombre]
    N = Nodos(nombre)
    return N.sale(N.n('BsdfPrincipled', {'Base Color': (*color, 1), 'Roughness': rugoso, 'Specular IOR Level': brillo, **k}).outputs[0])


# ── Revelado ────────────────────────────────────────────────────────────────────────────────
def lee_exr(ruta):
    im = bpy.data.images.load(ruta); w, h = im.size
    a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im)
    return a.reshape(h, w, 4)[::-1, :, :3]
def borra_en(c, sx, sy=None):
    """Un desenfoque de campana, hecho con sumas acumuladas: rápido y sin librerías."""
    sy = sx if sy is None else sy
    for eje, s in ((0, sy), (1, sx)):
        r = max(1, int(round(s * 1.05)))
        for _ in range(3):
            p = np.pad(c, [(r + 1, r) if k == eje else (0, 0) for k in range(3)], mode='edge'); q = np.cumsum(p, axis=eje, dtype=np.float64)
            a = np.take(q, range(2 * r + 1, q.shape[eje]), axis=eje); b = np.take(q, range(0, q.shape[eje] - 2 * r - 1), axis=eje); c = ((a - b) / (2 * r + 1)).astype(np.float32)
    return c
def florece(c, cuanto=1.0, umbral=1.0):
    """Lo muy claro se derrama, como en una foto de noche."""
    h, w = c.shape[:2]; m = min(w, h) / 720
    alto = np.maximum(c - umbral, 0); alto = np.minimum(alto, 6)
    chico = alto[::2, ::2]
    s = sum(k * borra_en(chico, r * m / 2) for r, k in ((5, .16), (18, .09), (60, .055), (150, .03)))
    s = np.repeat(np.repeat(s, 2, 0), 2, 1)[:h, :w]
    return c + s * cuanto
def a_pantalla(c, expo=1.0):
    """La curva de la película: hombro largo en lo claro y un pie que no se va a gris."""
    x = np.maximum(c * expo, 0); a, b, d, e, f = 2.51, .03, 2.43, .59, .14
    y = np.clip((x * (a * x + b)) / (x * (d * x + e) + f), 0, 1)
    return np.where(y <= .0031308, y * 12.92, 1.055 * y ** (1 / 2.4) - .055)
def guarda(c, ruta, grano=.012, semilla=1):
    from PIL import Image
    r = np.random.default_rng(semilla); n = r.normal(0, 1, c.shape[:2])[..., None]
    c = c + n * grano * (.25 + c.mean(-1, keepdims=True)) + (r.random(c.shape) - .5) / 255
    Image.fromarray((np.clip(c, 0, 1) * 255 + .5).astype(np.uint8)).save(ruta)


def ajusta(sc, w, h, muestras=32, pasada=100, rebotes=6, transparentes=24):
    r = sc.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, pasada; r.use_persistent_data = True
    c = sc.cycles; c.device = 'CPU'; c.samples = muestras; c.use_adaptive_sampling = True; c.adaptive_threshold = .02
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_prefilter = 'ACCURATE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    c.max_bounces = rebotes; c.diffuse_bounces = 4; c.glossy_bounces = 3; c.transmission_bounces = 5; c.transparent_max_bounces = transparentes
    c.sample_clamp_indirect = 4; c.caustics_reflective = c.caustics_refractive = False
    r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '16'
    if os.environ.get('HILOS'): r.threads_mode, r.threads = 'FIXED', int(os.environ['HILOS']) # con varios procesos a la vez, uno por núcleo rinde más que todos peleándose por todos
    sc.view_settings.view_transform = 'Raw' if 'Raw' in [v.name for v in bpy.types.ColorManagedViewSettings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
    return sc
def rinde(sc, ruta):
    sc.render.filepath = ruta; bpy.ops.render.render(write_still=True)
    return lee_exr(ruta + ('' if ruta.endswith('.exr') else '.exr'))


# ── Una lámpara completa ────────────────────────────────────────────────────────────────────
def mat_filamento():
    if 'Filamento' in bpy.data.materials: return bpy.data.materials['Filamento']
    N = Nodos('Filamento'); N.sale(N.n('Emission', {'Color': (1, .74, .40, 1), 'Strength': N.valor('foco', 60.0)}).outputs[0]); N.m.cycles.emission_sampling = 'NONE'; return N.m
class Lampara:
    """`luz`: watts del foco. El foco es de filamento, como el de las fotos: cuatro hilos que se adivinan a través del plástico."""
    def __init__(self, nombre, id, color='naranja', donde=(0, 0, 0), cada=1, luz=60, gira=0.0, sombra=.8, cuerpo=.8, col=None, tono=(1, .78, .50), baño=None):
        self.l = l = dict(E['lamparas'][id]); A = self.A = l['altoBase']; R = l['pie']
        self.mat = mat_plastico(nombre, color, l['textura'], l['alto'], sombra)
        self.raiz = cuelga(bpy.data.objects.new('Lámpara ' + nombre, None), col); self.raiz.location = donde; self.raiz.rotation_euler[2] = gira
        self.oscuro = mat_simple('Oscuro', (.012, .010, .009), .48, .35)
        self.pantalla = objeto('Pantalla ' + nombre, pared(id, A, cada), self.mat, col)
        piezas = [self.pantalla] + base(l['base'], R, A, self.oscuro)
        r0 = l['linea'][0][0]; piezas.append(objeto('Piso', torno([(.001, A + .001), (r0 + .015, A + .001), (r0 + .015, A - .02), (.001, A - .02)]), self.oscuro))
        cy = self.cy = A + min(l['foco']['centro'] / 100, l['alto'] * .62)
        # los hilos: lo único del foco que se ve
        self.hilos = []
        for k in range(2):
            a = k * math.pi + .4; h = .15
            o = objeto('Hilo', torno([(.001, -h), (.0085, -h), (.0085, h), (.001, h)], 10), mat_filamento(), col); o.location = (math.cos(a) * .012, math.sin(a) * .012, cy); o.rotation_euler = (math.sin(a) * .05, -math.cos(a) * .05, 0)
            o.visible_diffuse = o.visible_shadow = False; self.hilos.append(o); piezas.append(o)
        piezas.append(objeto('Rosca', torno([(.001, A), (.13, A), (.13, max(A + .06, cy - .34)), (.10, max(A + .1, cy - .30)), (.001, max(A + .1, cy - .30))], 40), self.oscuro))
        lu = bpy.data.lights.new('Luz ' + nombre, 'POINT'); lu.shadow_soft_size = .11; lu.color = tono; lu.energy = luz
        self.luz = cuelga(bpy.data.objects.new('Luz ' + nombre, lu), col); self.luz.visible_camera = False; self.luz.location = (0, 0, cy); piezas.append(self.luz)
        # el cuerpo encendido alumbra como lo que es, una pared grande y suave. Esa luz no choca con su propia pantalla
        r = max(x[0] for x in l['linea'][::8]); h = l['alto']
        lu2 = bpy.data.lights.new('Cuerpo ' + nombre, 'POINT'); lu2.shadow_soft_size = min(r * .8, h * .42); fino = PLASTICOS[color][0] if isinstance(color, str) else color[0]
        lu2.color = baño or tuple(np.array(fino) / max(fino)); self.watts2 = luz * cuerpo; lu2.energy = self.watts2
        self.cuerpo = cuelga(bpy.data.objects.new('Cuerpo ' + nombre, lu2), col); self.cuerpo.visible_camera = self.cuerpo.visible_glossy = False; self.cuerpo.location = (0, 0, A + h * .46); piezas.append(self.cuerpo)
        bl = bpy.data.collections.new('Tapan ' + nombre); bl.objects.link(self.pantalla); bl.collection_objects[0].light_linking.link_state = 'EXCLUDE'
        self.cuerpo.light_linking.blocker_collection = bl
        re = bpy.data.collections.new('Alumbra ' + nombre); re.objects.link(self.pantalla); re.collection_objects[0].light_linking.link_state = 'EXCLUDE'
        self.cuerpo.light_linking.receiver_collection = re
        for o in piezas:
            o.parent = self.raiz
        self.piezas = piezas; self.watts = luz
    def prende(self, v, **k):
        self.luz.data.energy = self.watts * v; self.cuerpo.data.energy = self.watts2 * v; pon(mat_filamento(), foco=60 * v); pon(self.mat, **k)


def camara(sc, donde, mira, lente=60, sensor=36, foco=None, f=None, sx=0.0, sy=0.0):
    c = bpy.data.cameras.new('Cam'); o = cuelga(bpy.data.objects.new('Cam', c)); sc.camera = o
    c.lens = lente; c.sensor_width = sensor; c.sensor_fit = 'AUTO'; c.shift_x, c.shift_y = sx, sy
    o.location = donde; d = Vector(mira) - Vector(donde); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    if f: c.dof.use_dof = True; c.dof.aperture_fstop = f; c.dof.focus_distance = foco if foco else d.length
    return o
