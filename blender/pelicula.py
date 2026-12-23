"""La apertura de Skullcat Studio.

  sello     El gato es un letrero encendido por dentro. Se prende el ojo, la luz corre por sus líneas, y la cámara se mete por ahí.
  boca      La espiral del ojo ya es la de una lámpara, vista desde el techo.
  anillos   Tres anillos que se prenden de abajo hacia arriba.
  patas     Al ras de la mesa, tres patas y su sombra.
  boquilla  Así se hacen: el plástico sale al rojo y se enfría detrás de la boquilla.
  fila      Un solo vuelo. Ocho lámparas se prenden y cada una alumbra su letra en la pared: SKULLCAT. La última se queda sola,
            cambia de forma, se despinta hasta su foco, y ese cuadro es el primero de la página: misma cámara, misma luz.

Uso:  python blender/pelicula.py --toma horizontal --plano fila --cuadros 0-125 --paso 25 --escala 50 --muestras 12
      python blender/pelicula.py --toma horizontal --final          (todos, y si se corta sigue donde iba)
Con el módulo de Blender (pip install bpy) no hace falta abrir el programa ni tener tarjeta de video.
"""
import argparse, json, math, os, re, time
import numpy as np
import bpy
from mathutils import Matrix, Quaternion, Vector

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
DATOS = os.path.join(AQUI, 'datos')
E = json.load(open(os.path.join(DATOS, 'escena.json')))
FPS = 30
PLANOS = [('sello', 52), ('boca', 13), ('anillos', 13), ('patas', 13), ('boquilla', 14), ('fila', 126)]

# ── Tiempo ──────────────────────────────────────────────────────────────────────────────────
def tope(x, a=0.0, b=1.0): return max(a, min(b, x))
def tramo(f, a, b): return tope((f - a) / (b - a))
def suave(x): return x * x * (3 - 2 * x)
def suave2(x): return x * x * x * (x * (x * 6 - 15) + 10)
def sale(x, p=3): return 1 - (1 - x) ** p
def entra(x, p=3): return x ** p
def mezcla(a, b, t): return a + (b - a) * t
def azar(n): return (math.sin(n * 127.1 + 3.7) * 43758.5453) % 1.0
def curva(f, K):
    """Pasa por los puntos sin brincos ni regresos (cúbica monótona)."""
    x = [k[0] for k in K]; y = [k[1] for k in K]; n = len(K)
    if f <= x[0]: return y[0]
    if f >= x[-1]: return y[-1]
    d = [(y[i+1] - y[i]) / (x[i+1] - x[i]) for i in range(n - 1)]
    m = [0.0] + [0 if d[i-1] * d[i] <= 0 else 2 * d[i-1] * d[i] / (d[i-1] + d[i]) for i in range(1, n - 1)] + [0.0]
    i = max(k for k in range(n - 1) if f >= x[k]); h = x[i+1] - x[i]; t = (f - x[i]) / h
    return y[i]*(2*t**3 - 3*t*t + 1) + m[i]*h*(t**3 - 2*t*t + t) + y[i+1]*(3*t*t - 2*t**3) + m[i+1]*h*(t**3 - t*t)
def prendida(f, f0):
    """Un foco que se prende de verdad: un golpe, casi se va, se pasa tantito y se queda."""
    g = f - f0
    return 0.0 if g < 0 else 0.7 if g < 1 else 0.10 if g < 2 else 1 + 0.32 * math.exp(-(g - 2) / 2.6)

# ── De la página a Blender: (x, y arriba, z hacia ti) → (x, −z, y) ──
def V(x, y, z): return Vector((x, -z, y))

def limpia():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    w = bpy.data.worlds.new('Nada'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[1].default_value = 0
    return sc

def cuelga(o): bpy.context.scene.collection.objects.link(o); return o
def malla(nombre, puntos, caras, uv=None, liso=True):
    m = bpy.data.meshes.new(nombre)
    puntos = np.asarray(puntos, np.float32); caras = np.asarray(caras, np.int32); n = caras.shape[1]
    m.vertices.add(len(puntos)); m.vertices.foreach_set('co', puntos.ravel())
    m.loops.add(caras.size); m.loops.foreach_set('vertex_index', caras.ravel())
    m.polygons.add(len(caras)); m.polygons.foreach_set('loop_start', np.arange(0, caras.size, n, dtype=np.int32))
    if uv is not None: m.uv_layers.new(name='uv').data.foreach_set('uv', np.asarray(uv, np.float32)[caras.ravel()].ravel())
    m.update(calc_edges=True)
    if liso: m.polygons.foreach_set('use_smooth', np.ones(len(caras), bool))
    return m
def objeto(nombre, m, mat=None):
    o = cuelga(bpy.data.objects.new(nombre, m))
    if mat:
        if not m.materials: m.materials.append(None)
        o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = mat
    return o
def torno(perfil, n=128):
    P = []; C = []; k = len(perfil)
    for i in range(n):
        u = 2 * math.pi * i / n
        for r, y in perfil: P.append(V(r * math.cos(u), y, r * math.sin(u)))
    for i in range(n):
        for j in range(k - 1): C.append((i*k+j, ((i+1) % n)*k+j, ((i+1) % n)*k+j+1, i*k+j+1))
    return malla('Torno', P, C)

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
    def rampa(self, x, a, b): # smoothstep
        return self.n('MapRange', {'Value': x, 'From Min': a, 'From Max': b}, interpolation_type='SMOOTHSTEP', clamp=True).outputs[0]
    def mix(self, a, b, f):
        x = self.n('Mix', data_type='VECTOR'); self.pon(x.inputs[0], f); self.pon(x.inputs[4], a); self.pon(x.inputs[5], b); return x.outputs[1]
    def exp(self, x): return self.mate('EXPONENT', x)
    def exp3(self, v): # e^v por canal
        s = self.n('SeparateXYZ', {0: v}); return self.n('CombineXYZ', {i: self.exp(s.outputs[i]) for i in range(3)}).outputs[0]
    def valor(self, nombre, v=0.0):
        x = self.n('Value'); x.name = nombre; x.outputs[0].default_value = v; return x.outputs[0]
    def color(self, nombre, v=(0, 0, 0)):
        x = self.n('CombineXYZ'); x.name = nombre
        for i in range(3): x.inputs[i].default_value = float(v[i])
        return x.outputs[0]
def pon(mat, **v):
    """Mueve los valores con nombre de un material."""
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

def mat_papel(rotulo=None, fibra_=False):
    N = Nodos('Papel')
    def img(ruta, color, **k):
        x = N.n('TexImage', interpolation='Cubic', **{'extension': 'MIRROR', **k})
        x.image = bpy.data.images.load(ruta); x.image.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
        return x
    uv = N.n('UVMap', uv_map='uv').outputs[0]
    papel = img(os.path.join(RAIZ, 'public', 'img', 'papel.webp'), True); N.pon(papel.inputs[0], uv)
    arr = img(os.path.join(RAIZ, 'public', 'img', 'arrugas.webp'), False); N.pon(arr.inputs[0], uv)
    pos = N.n('NewGeometry').outputs['Position']
    b1 = N.n('Bump', {'Height': arr.outputs[0], 'Strength': 0.55, 'Distance': 0.09}).outputs[0]
    tono = color = N.n('Gamma', {'Color': papel.outputs[0], 'Gamma': 1.15}).outputs[0]; normal = b1
    if fibra_: # de cerca el papel tiene hebras largas, poros y motas de café que la foto no alcanza a guardar
        m1 = N.n('Mapping', {'Vector': pos, 'Scale': (46, 7, 46), 'Rotation': (0, 0, 0.5)}).outputs[0]; m2 = N.n('Mapping', {'Vector': pos, 'Scale': (8, 52, 52), 'Rotation': (0, 0, -0.35)}).outputs[0]
        f1 = N.n('TexNoise', {'Vector': m1, 'Scale': 1.6, 'Detail': 4, 'Roughness': 0.62}).outputs[0]; f2 = N.n('TexNoise', {'Vector': m2, 'Scale': 1.7, 'Detail': 4, 'Roughness': 0.6}).outputs[0]
        fibra = N.por(f1, f2, 1.5); cerca = N.valor('cerca', 1.0)
        normal = N.n('Bump', {'Height': fibra, 'Strength': N.por(cerca, 0.75), 'Distance': 0.012, 'Normal': b1}).outputs[0]; color = N.escala(tono, N.mate('SUBTRACT', 1.0, N.por(N.rampa(fibra, 0.42, 0.8), cerca, 0.30)))
    if rotulo: # las letras van pintadas con esténcil en la pared
        s = N.n('SeparateXYZ', {0: pos})
        u = N.mate('DIVIDE', N.mate('SUBTRACT', s.outputs[0], rotulo['x0']), rotulo['w']); v = N.mate('DIVIDE', N.mate('SUBTRACT', s.outputs[2], rotulo['y0']), rotulo['h'])
        t = img(rotulo['ruta'], False, extension='CLIP'); N.pon(t.inputs[0], N.n('CombineXYZ', {0: u, 1: v}).outputs[0])
        atras = N.mate('GREATER_THAN', s.outputs[1], 2.0)
        gasto = N.mate('SUBTRACT', 1.0, N.por(N.rampa(papel.outputs[0], 0.62, 0.95), 0.30))
        pinta = N.por(t.outputs[0], atras, N.valor('pintura', 1.0), gasto)
        color = N.mix(color, (.012, .006, .004), pinta); tono = N.mix(tono, (.012, .006, .004), pinta)
    d = N.n('BsdfPrincipled', {'Base Color': color, 'Roughness': 0.78, 'Specular IOR Level': 0.22, 'Normal': normal})
    # Solo lo que ve la cámara merece la fibra; para los rebotes basta el color
    N.pon(N.sal.inputs[0], N.n('MixShader', {0: N.n('LightPath').outputs['Is Camera Ray'], 1: N.n('BsdfDiffuse', {'Color': tono}), 2: d}).outputs[0])
    return N.m

def tonos(color):
    """Lo que el plástico de ese color le hace a la luz. La misma cuenta que src/escena/glsl.js."""
    luz, orilla = lin(color['luz']), lin(color['orilla'])
    pura = luz ** 1.34 * np.array([1, .93, .80])
    return dict(lpura=np.log(pura + .0012), lorilla=np.log(orilla * .80 + .0008), dentro=luz * .34 + .01, mancha=(pura + .004) ** .66 * np.array([1, .94, .62]),
                hilo=np.array([1, .84, .52]) * (luz + .05) ** .35 * 1.6, media=pura * .50)

def mat_pantalla(nombre, l, color, x0=0.0):
    N = Nodos('Pantalla ' + nombre); T = tonos(color); C = {k: N.color(k, v) for k, v in T.items()}
    piel = N.n('Attribute', attribute_name='piel').outputs['Fac']; h = N.n('Attribute', attribute_name='altura').outputs['Fac']
    uv = N.n('SeparateXYZ', {0: N.n('UVMap', uv_map='uv').outputs[0]})
    g = N.n('NewGeometry'); lp = N.n('LightPath').outputs['Is Camera Ray']
    # de cerca se ven las capas de la impresión
    capas = N.n('Bump', {'Height': N.mate('SINE', N.por(h, 1.0, 2 * math.pi * l['alto'] * 100 / .24)), 'Strength': N.valor('capas', 0.0), 'Distance': 0.0035}).outputs[0]
    nv = N.mate('ABSOLUTE', N.vec('DOT_PRODUCT', capas, g.outputs['Incoming']))
    grueso = N.mas(0.66, N.por(piel, 0.72))
    camino = N.por(grueso, N.mas(0.60, N.mate('DIVIDE', 0.40, N.mate('MAXIMUM', nv, 0.26))))
    filtra = N.exp3(N.mix(C['lpura'], C['lorilla'], N.rampa(camino, .55, 2.5)))
    delgado = N.exp(N.por(N.mate('SUBTRACT', camino, .62), -1.15))
    nivel = N.valor('nivel', 9.0); sube = N.rampa(N.mate('SUBTRACT', nivel, h), 0.0, 0.10) # hasta dónde llega la luz: para prender por anillos
    trans = N.n('BsdfTranslucent', {'Color': N.escala(filtra, N.por(delgado, 0.92, sube)), 'Normal': capas})
    dentro = N.n('BsdfDiffuse', {'Color': N.escala(C['dentro'], N.mas(1.45, N.por(piel, -1.05))), 'Normal': capas}); brillo = N.n('BsdfGlossy', {'Color': (0.03, 0.03, 0.03, 1), 'Roughness': 0.32, 'Normal': capas})
    todo = N.n('AddShader', {0: N.n('AddShader', {0: trans, 1: dentro}), 1: brillo})
    # El foco se adivina a través de la pared: qué tan cerca pasa la mirada de su eje
    cy = N.valor('cy', l['cy']); I = N.valor('foco', 0.0); alto = .136
    P = N.vec('SUBTRACT', g.outputs['Position'], (x0, 0, 0)); D = N.escala(g.outputs['Incoming'], -1.0)
    eje = N.n('CombineXYZ', {2: N.mate('SUBTRACT', cy, .024)}).outputs[0]
    q = N.vec('SUBTRACT', N.suma(P, N.escala(D, N.vec('DOT_PRODUCT', N.vec('SUBTRACT', eje, P), D))), eje)
    q = N.suma(q, N.escala(N.vec('SUBTRACT', g.outputs['Normal'], g.outputs['True Normal']), 0.2))
    s = N.n('SeparateXYZ', {0: q}); qx = N.mas(N.por(s.outputs[0], s.outputs[0]), N.por(s.outputs[1], s.outputs[1]))
    qy = N.mate('MAXIMUM', N.mate('SUBTRACT', N.mate('ABSOLUTE', s.outputs[2]), alto), 0.0); qy2 = N.por(qy, qy)
    camp = lambda a, b: N.exp(N.por(N.mas(N.por(qx, a), N.por(qy2, b)), -1.0))
    vidrio = {'lisa': 1.0, 'gajo': 1.0, 'tejida': .28}.get(l['textura'], .5)
    vista = N.suma(N.escala(C['mancha'], N.por(camp(17, 8), delgado, 3.9)), N.escala(C['hilo'], N.por(camp(700 - 460 * vidrio, 46), .4 + 1.3 * vidrio ** 2)))
    em = N.escala(vista, N.por(I, lp, sube))
    # La orilla recién impresa sale al rojo y se enfría detrás de la boquilla
    corte = N.valor('corte', 9.0); falta = N.mate('SUBTRACT', corte, h); hay = N.mate('GREATER_THAN', falta, 0.0)
    anda = N.mate('FRACT', N.mate('SUBTRACT', N.valor('angulo', 0.0), uv.outputs[0]))
    estela = N.mas(N.por(N.exp(N.por(anda, -9.0)), N.valor('estela', 0.0)), N.valor('caliente', 0.0))
    borde = N.exp(N.por(falta, -110.0)); fuego = N.suma(N.escala((1.0, .16, .018), N.por(borde, estela, 7.0)), N.escala((1.0, .55, .18), N.por(borde, borde, estela, N.exp(N.por(anda, -22.0)), 22.0)))
    todo = N.n('AddShader', {0: todo, 1: N.n('Emission', {'Color': N.suma(em, fuego), 'Strength': 1.0})})
    # Para la luz que rebota en el papel, la misma pared sin tanto detalle
    simple = N.n('AddShader', {0: N.n('BsdfTranslucent', {'Color': N.escala(C['media'], sube)}), 1: N.n('Emission', {'Color': fuego, 'Strength': 1.0})})
    todo = N.n('MixShader', {0: lp, 1: simple, 2: todo})
    N.pon(N.sal.inputs[0], N.n('MixShader', {0: hay, 1: N.n('BsdfTransparent'), 2: todo}).outputs[0])
    N.m.cycles.emission_sampling = 'NONE' # la luz sale del foco: si no, cada triángulo de la pared se cuenta como lámpara y el cuadro tarda diez veces más
    return N.m

def mat_oscuro():
    if 'Oscuro' in bpy.data.materials: return bpy.data.materials['Oscuro']
    N = Nodos('Oscuro'); N.pon(N.sal.inputs[0], N.n('BsdfPrincipled', {'Base Color': (.014, .010, .009, 1), 'Roughness': .42, 'Specular IOR Level': .4}).outputs[0]); return N.m
def mat_foco(nombre, rosca):
    N = Nodos('Foco ' + nombre); g = N.n('NewGeometry')
    arriba = N.mate('GREATER_THAN', N.n('SeparateXYZ', {0: g.outputs['Position']}).outputs[2], rosca) # de la rosca no sale luz
    nv = N.mate('ABSOLUTE', N.vec('DOT_PRODUCT', g.outputs['Normal'], g.outputs['Incoming']))
    f = N.por(N.valor('foco'), arriba, N.mas(1.4, N.por(N.rampa(nv, .2, 1), 3.8)))
    vidrio = N.n('BsdfPrincipled', {'Base Color': (.32, .30, .27, 1), 'Roughness': .08, 'Coat Weight': 1.0})
    N.pon(N.sal.inputs[0], N.n('AddShader', {0: vidrio, 1: N.n('Emission', {'Color': (1, .72, .38, 1), 'Strength': f})}).outputs[0]); N.m.cycles.emission_sampling = 'NONE'; return N.m

# ── Las piezas ──────────────────────────────────────────────────────────────────────────────
FOCOS = {
    'bulbo': [(.137, .28), (.16, .36), (.215, .47), (.278, .6), (.3, .75), (.278, .89), (.215, 1.0), (.115, 1.07), (.001, 1.09)],
    'globo': [(.137, .28), (.17, .34), (.215, .44), (.226, .55), (.2, .67), (.13, .76), (.001, .79)],
    'tubo': [(.137, .28), (.15, .32), (.15, .6), (.15, 1.05), (.12, 1.15), (.001, 1.19)],
    'tira': [(.08, .28), (.08, .3), (.08, .5), (.08, .64), (.05, .69), (.001, .7)],
}
def base(tipo, R, A):
    M = mat_oscuro()
    if tipo == 'patas':
        L = []
        for i in range(3):
            a = i / 3 * 2 * math.pi + .35; n = 20; P = []; C = []
            for k in range(n):
                u = 2 * math.pi * k / n
                for r, y in ((.05, -.515), (.115, .515)): P.append((r * math.cos(u), y, r * math.sin(u)))
            for k in range(n): C.append((2*k, 2*((k+1) % n), 2*((k+1) % n)+1, 2*k+1))
            # las mismas patas que hazBases() en src/escena/index.js
            ex, ez = -math.sin(a) * -.3, -math.cos(a) * -.3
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
    perfil = {
        'disco': [(0, 0), (.94, 0), (1, .3), (1, .8), (.96, 1), (0, 1)],
        'cono': [(0, 0), (.62, 0), (.65, .03), (.58, .97), (.55, 1), (0, 1)],
    }.get(tipo)
    if perfil: return [objeto('Base', torno([(r * R, y * A) for r, y in perfil]), M)]
    return [objeto('Base', torno([(0, 0), (R * .92, 0), (R * .95, A * .04), (R * .95, A * .95), (R * .92, A - .004), (.21, A - .004), (.21, A - .1), (0, A - .1)]), M)]

NU, NV = E['nu'], E['nv']
def lee(id):
    """La pared de una lámpara, en unidades de la escena y sin su base: (x, y arriba, z) por renglón y columna."""
    b = np.fromfile(os.path.join(DATOS, id + '.bin'), np.float32)
    G = b[:NU * NV * 3].reshape(NV, NU, 3) / 100; piel = b[NU * NV * 3:].reshape(NV, NU)
    G = np.concatenate([G, G[:, :1]], 1); return G, np.concatenate([piel, piel[:, :1]], 1)
def puntos(G, A): return np.stack([G[..., 0], -G[..., 2], G[..., 1] + A], -1).reshape(-1, 3).astype(np.float32)
MALLAS = {}
def pared(id, A, cada=1):
    """`cada`: de cuántos en cuántos puntos se toma. Para las que salen chicas en el cuadro sobra con la mitad."""
    if (id, A, cada) in MALLAS: return MALLAS[id, A, cada]
    G, piel = lee(id); G, piel = G[::cada, ::cada], piel[::cada, ::cada]; nv, m = piel.shape
    i, j = np.meshgrid(np.arange(m - 1), np.arange(nv - 1)); a = (j * m + i).ravel()
    U, H = np.meshgrid(np.arange(m) / (m - 1), np.arange(nv) / (nv - 1))
    me = malla('Pared ' + id, puntos(G, A), np.stack([a, a + m, a + m + 1, a + 1], 1), np.stack([U.ravel(), H.ravel()], 1))
    me.attributes.new('piel', 'FLOAT', 'POINT').data.foreach_set('value', piel.ravel())
    me.attributes.new('altura', 'FLOAT', 'POINT').data.foreach_set('value', (G[..., 1] / G[..., 1].max()).ravel().astype(np.float32))
    MALLAS[id, A, cada] = me; return me

class Lampara:
    """Una lámpara completa, lista para prenderse."""
    def __init__(self, nombre, id, color=None, x=0.0, cable=False, sobre=None, cada=1):
        self.l = l = dict(E['lamparas'][id]); color = E['colores'][color] if color else l['color']
        A = l['altoBase']; R = l['pie']; tipo = l['base']
        if sobre: b = E['lamparas'][sobre]; A, R, tipo = b['altoBase'], b['pie'], b['base'] # otra pantalla en la misma base
        self.A = A; f = l['foco']; l['cy'] = A + min(f['centro'] / 100, l['alto'] * .72)
        self.mat = mat_pantalla(nombre, l, color, x)
        self.pantalla = objeto('Pantalla ' + nombre, pared(id, A, cada), self.mat); piezas = [self.pantalla] + base(tipo, R, A)
        r0 = self.r0 = l['linea'][0][0]; self.piso = objeto('Piso', torno([(.001, A + .001), (r0 + .03, A + .001), (r0 + .03, A - .012), (.001, A - .012)]), mat_oscuro()); piezas.append(self.piso) # la luz no se sale por abajo
        sube = A + f['sube'] / 100; self.mfoco = mat_foco(nombre, sube + .27)
        p = [(.001, .02), (.135, .02)] + FOCOS[f['id']]; F = []
        for k in range(len(p) - 1):
            p0, p1, p2, p3 = p[max(0, k-1)], p[k], p[k+1], p[min(len(p)-1, k+2)]
            for t in np.arange(0, 1, .2): F.append(tuple(.5*(2*p1[e]+(p2[e]-p0[e])*t+(2*p0[e]-5*p1[e]+4*p2[e]-p3[e])*t*t+(3*p1[e]-p0[e]-3*p2[e]+p3[e])*t**3) for e in (0, 1)))
        self.foco = objeto('Foco ' + nombre, torno([(max(.001, r), y + sube) for r, y in F] + [(.001, p[-1][1] + sube)], 72), self.mfoco); self.foco.visible_diffuse = self.foco.visible_shadow = False; piezas.append(self.foco)
        if f['sube'] > 3: piezas.append(objeto('Poste', torno([(.09, A), (.075, sube + .03)], 28), mat_oscuro()))
        lu = bpy.data.lights.new('Luz ' + nombre, 'POINT'); lu.shadow_soft_size = .16; lu.color = (1, .80, .52); lu.energy = 0
        self.luz = cuelga(bpy.data.objects.new('Luz ' + nombre, lu)); self.luz.visible_camera = self.luz.visible_glossy = False; self.luz.location = (0, 0, l['cy'] - .02); piezas.append(self.luz)
        if cable: hazCable()
        for o in piezas: o.location.x += x
        self.piezas = piezas; self.x = x; self.prende(0)
    def prende(self, v, **k):
        self.luz.data.energy = 150 * v; pon(self.mat, foco=v, **k); pon(self.mfoco, foco=v)

def hazCable():
    pts = [V(*p) for p in E['cable']]; c = bpy.data.curves.new('Cable', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = .021; c.bevel_resolution = 4; c.resolution_u = 24
    s = c.splines.new('NURBS'); s.points.add(len(pts) - 1); s.use_endpoint_u = True; s.order_u = 3
    for q, p in zip(s.points, pts): q.co = (*p, 1)
    cuelga(bpy.data.objects.new('Cable', c)); c.materials.append(mat_oscuro())

def hoja(rotulo=None, x0=-11.0, x1=11.0, frente=9.0, fibra=False):
    """El pliego de papel de la página, tan largo como haga falta."""
    h = E['hoja']; P = np.array(h['P']).reshape(-1, 25, 3)[:, 0]; W = np.array(h['Uv']).reshape(-1, 25, 2)[:, 0, 1]
    P = P.copy(); W = W.copy(); W[0] += (frente - P[0][2]) / 8.4; P[0][2] = frente # hacia ti la mesa sigue
    n = max(2, int((x1 - x0) / .9)); X = np.linspace(x0, x1, n); pts = []; uv = []; C = []
    for (_, y, z), v in zip(P, W):
        for x in X: pts.append((x, -z, y)); uv.append((.52 + x / 8.4, v))
    for j in range(len(P) - 1):
        for i in range(n - 1): a = j * n + i; C.append((a, a + 1, a + n + 1, a + n))
    m = mat_papel(rotulo, fibra); return objeto('Hoja', malla('Hoja', pts, C, uv), m), m

def trazos_sello():
    d = re.search(r' d="([^"]+)"', open(os.path.join(RAIZ, 'public', 'img', 'sello.svg')).read()).group(1)
    return [[tuple(map(float, p.split(' '))) for p in r.rstrip('Z').split('L')] for r in d.split('M')[1:]]

# ── Los planos ──────────────────────────────────────────────────────────────────────────────
class Plano:
    look = dict(florece=1.0, vineta=.55, expo=1.0)
    def __init__(self, toma): self.toma = toma; self.t = E['tomas'][toma]; self.v = toma == 'vertical'; self.asp = self.t['ancho'] / self.t['alto']
    def mueve(self, f): return {}
    def vive(self, f): pass
    def receta(self, f): return self.look

class Sello(Plano):
    """El gato como letrero: una placa roja de plástico impreso, separada de la pared, con la luz atrás."""
    OJO = (1.459, 1.635)
    def arma(self):
        T = trazos_sello(); XY = lambda p: ((p[0] - 200) / 100, (172 - p[1]) / 100, 0, 1)
        def curva_(nombre, trazos, hondo, bisel, mat):
            c = bpy.data.curves.new(nombre, 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = hondo; c.bevel_depth = bisel; c.bevel_resolution = 2
            for t in trazos:
                if t[0] == t[-1]: t = t[:-1]
                s = c.splines.new('POLY'); s.points.add(len(t) - 1); s.use_cyclic_u = True
                for q, p in zip(s.points, t): q.co = XY(p)
            c.materials.append(mat); o = cuelga(bpy.data.objects.new(nombre, c)); o.rotation_euler = (math.pi / 2, 0, 0); return o
        ojo = ((self.OJO[0] * 100 - 200) / 100, 0, (172 - self.OJO[1] * 100) / 100); self.ojo = ojo
        # la placa: plástico rojo del sello, con las líneas de la última capa
        N = Nodos('Placa'); pos = N.n('NewGeometry').outputs['Position']; s = N.n('SeparateXYZ', {0: pos})
        raya = N.mate('SINE', N.por(N.mas(s.outputs[0], s.outputs[2]), 2 * math.pi / .034)); ruido = N.n('TexNoise', {'Vector': pos, 'Scale': 7, 'Detail': 4}).outputs[0]
        b = N.n('Bump', {'Height': N.mas(raya, N.por(ruido, 1.2)), 'Strength': .32, 'Distance': .006})
        N.pon(N.sal.inputs[0], N.n('BsdfPrincipled', {'Base Color': (*lin('#c2222c'), 1), 'Roughness': .34, 'Specular IOR Level': .5, 'Coat Weight': .35, 'Coat Roughness': .18, 'Normal': b.outputs[0]}).outputs[0]); self.placa = curva_('Placa', T, .11, .014, N.m)
        # el acrílico de atrás: la luz corre desde el ojo
        def brilla(nombre, fuerza):
            N = Nodos(nombre); d = N.vec('DISTANCE', N.n('NewGeometry').outputs['Position'], ojo); r = N.valor('radio', 0.0)
            v = N.por(N.rampa(N.mate('SUBTRACT', r, d), 0.0, .55), N.valor('fuerza', 0.0)); punta = N.exp(N.por(N.mate('ABSOLUTE', N.mate('SUBTRACT', N.mate('SUBTRACT', r, d), .12)), -7.0))
            N.pon(N.sal.inputs[0], N.n('Emission', {'Color': (1, .56, .20, 1), 'Strength': N.por(N.mas(v, N.por(punta, N.valor('frente', 0.0))), fuerza)}).outputs[0]); return N.m
        self.mac = brilla('Acrilico', 9.0); ac = curva_('Acrilico', T[:1], .0, 0, self.mac); ac.location.y = .135; ac.scale = (.985, .985, 1); ac.visible_diffuse = ac.visible_shadow = False
        self.mat_ = brilla('Atras', 2.6); at = curva_('Atras', T[:1], .0, 0, self.mat_); at.location.y = .16; at.scale = (.97, .97, 1); at.visible_camera = at.visible_glossy = False
        self.pared = objeto('Muro', malla('Muro', [(-9, .62, -7), (9, .62, -7), (9, .62, 7), (-9, .62, 7)], [(0, 1, 2, 3)], [(.02, .1), (1.6, .1), (1.6, 1.35), (.02, 1.35)], False)); self.pared.data.materials.append(mat_papel()); self.pared.location.y = -.24
        def area(nombre, ancho, alto, color):
            a = bpy.data.lights.new(nombre, 'AREA'); a.shape = 'RECTANGLE'; a.size = ancho; a.size_y = alto; a.color = color; a.energy = 0
            o = cuelga(bpy.data.objects.new(nombre, a)); o.visible_camera = False; o.light_linking.receiver_collection = solo; return o
        solo = bpy.data.collections.new('Solo la placa'); solo.objects.link(self.placa)
        self.barrido = area('Barrido', .5, 5, (1, .80, .62)); self.llena = area('Llena', 5, 3, (1, .62, .45))
        self.llena.location = (-1.5, -5, 4.5); self.llena.rotation_euler = (Vector((0, 0, 0)) - self.llena.location).to_track_quat('-Z', 'Y').to_euler()
    def mueve(self, f):
        x = mezcla(-6.5, 5.5, suave(tramo(f, 8, 46))); p = Vector((x, -3.1, 1.2)); q = (Vector((x * .25, 0, 0)) - p).to_track_quat('-Z', 'Y')
        return {self.barrido: (p, q)}
    def vive(self, f):
        g = f - 4; parpadea = 0 if g < 0 else .8 if g < 1.5 else .12 if g < 3 else 1.0
        r = 0 if g < 0 else mezcla(.42, .74, sale(tramo(f, 4, 12))) + 4.4 * suave(tramo(f, 13, 30))
        sube = 1 + 3.2 * entra(tramo(f, 42, 51), 2)
        for m in (self.mac, self.mat_): pon(m, radio=r, fuerza=parpadea * sube, frente=1.6 * tramo(f, 12, 15) * (1 - tramo(f, 27, 32)))
        self.barrido.data.energy = 210 * suave(tramo(f, 10, 18)) * (1 - .55 * tramo(f, 40, 50)); self.llena.data.energy = 30 * suave(tramo(f, 16, 34))
    def camara(self, f):
        ancho = 5.35 if self.v else 0; alto = ancho / self.asp if self.v else 5.0
        a = alto * mezcla(1.10, .93, suave(tramo(f, 0, 44))); z = entra(tramo(f, 38, 53), 2.6)
        a = math.exp(mezcla(math.log(a), math.log(.55), z)); cx, cy = mezcla(0, self.ojo[0], suave(tramo(f, 34, 47))), mezcla(-.02, self.ojo[2], suave(tramo(f, 34, 47)))
        campo = 30; d = a / 2 / math.tan(math.radians(campo / 2)); az = mezcla(-.20, .06, suave(tramo(f, 0, 44))) * (1 - z)
        return dict(pos=(cx + math.sin(az) * d, cy + .05 * d * (1 - z), math.cos(az) * d), mira=(cx, cy, 0), campo=campo, foco=d - .1, fstop=1.6, roll=.55 * z)
    def receta(self, f): return dict(contraste=0, florece=1.3, vineta=.7, expo=mezcla(1, 1.5, entra(tramo(f, 44, 52), 2)))

class Boca(Plano):
    """Desde el techo: los gajos de la MOD 02 son el iris del ojo por donde entramos."""
    def arma(self): hoja(); self.l = Lampara('dos', 'mod-02', 'purpura'); pon(self.l.mat, capas=.35)
    def vive(self, f): self.l.prende(1.1 - .55 * sale(tramo(f, 0, 6))); pon(self.l.mfoco, foco=.5)
    def camara(self, f):
        # se sale por la boca de la lámpara: los gajos pasan junto a la cámara
        p = sale(tramo(f, 0, 14), 2.0); el = mezcla(1.558, 1.05, suave(tramo(f, 3, 14))); az = mezcla(-.35, .30, p); campo = mezcla(98, 46, suave(p)); d = mezcla(.62, 3.0, p) * (1.2 if self.v else 1)
        m = (0, mezcla(1.42, 1.55, p), 0); return dict(pos=(m[0] + math.sin(az) * math.cos(el) * d, m[1] + math.sin(el) * d, m[2] + math.cos(az) * math.cos(el) * d), mira=m, campo=campo, foco=max(.3, d - mezcla(.1, .45, p)), fstop=2.2, roll=mezcla(2.1, .10, p))

class Anillos(Plano):
    """La MOD 05 de cerca: la luz va subiendo de anillo en anillo."""
    def arma(self): hoja(); self.l = Lampara('cinco', 'mod-05', 'naranja'); pon(self.l.mat, capas=.5)
    def vive(self, f):
        n = .02 if f < 1 else .36 if f < 4 else .68 if f < 7 else 1.3
        self.l.prende(1.15 + .5 * max(math.exp(-abs(f - q) * 1.1) for q in (1, 4, 7)), nivel=n)
    def camara(self, f):
        p = sale(tramo(f, -1, 14), 2); x = mezcla(-2.6, .75, p); y = mezcla(1.25, 2.35, p); d = 3.6 * (1.25 if self.v else 1)
        return dict(pos=(x, y, d), mira=(mezcla(-.75, .10, p), mezcla(1.35, 1.95, p), .5), campo=27 if self.v else 21, foco=d - .95, fstop=.7, roll=mezcla(-.16, .05, p))

class Patas(Plano):
    """Al ras de la mesa, debajo de la MOD 03."""
    def arma(self): hoja(fibra=True); self.l = Lampara('tres', 'mod-03', 'azul'); pon(self.l.mat, capas=.2)
    def vive(self, f): self.l.prende(prendida(f, 1))
    def camara(self, f):
        p = sale(tramo(f, -1, 14), 2.4); az = mezcla(1.55, -.40, p); d = mezcla(2.1, 2.7, p) * (1.2 if self.v else 1)
        return dict(pos=(math.sin(az) * d, .13, math.cos(az) * d), mira=(0, mezcla(.75, 1.30 if self.v else 1.02, p), 0), campo=62 if self.v else 54, foco=d - .6, fstop=1.6, roll=mezcla(.12, -.03, p))

class Boquilla(Plano):
    """Así se hacen: la MOD 02 a medio imprimir."""
    Y = .60
    def arma(self):
        hoja(); self.l = Lampara('dos', 'mod-02', 'purpura'); pon(self.l.mat, capas=.8, corte=self.Y, estela=1.0)
        p = [(0, 0), (.016, 0), (.055, .075), (.055, .13), (.1, .13), (.1, .24), (.04, .24), (.04, .46), (.075, .46), (.075, .9), (0, .9)]
        N = Nodos('Laton'); s = N.n('SeparateXYZ', {0: N.n('TexCoord').outputs['Object']}); cal = N.exp(N.por(s.outputs[2], -22.0))
        N.pon(N.sal.inputs[0], N.n('BsdfPrincipled', {'Base Color': (.83, .52, .20, 1), 'Metallic': 1.0, 'Roughness': .26, 'Emission Color': (1, .30, .05, 1), 'Emission Strength': N.por(cal, 7.0)}).outputs[0])
        self.punta = objeto('Boquilla', torno([(r * 1.5, y * 1.5) for r, y in p], 48), N.m)
        lu = bpy.data.lights.new('Brasa', 'POINT'); lu.shadow_soft_size = .02; lu.color = (1, .36, .08); lu.energy = 5; self.brasa = cuelga(bpy.data.objects.new('Brasa', lu))
        kl = bpy.data.lights.new('Contra', 'AREA'); kl.size = 1.6; kl.color = (1, .78, .60); kl.energy = 60; o = cuelga(bpy.data.objects.new('Contra', kl)); o.location = (3.2, 1.4, 4.4); o.rotation_euler = (Vector((0, -.6, 1.5)) - o.location).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
        G, _ = lee('mod-02'); self.G = G; self.alto = G[..., 1].max(); self.j = int(np.argmin(abs(G[:, 0, 1] / self.alto - self.Y)))
    def ang(self, f): return mezcla(.02, .34, tramo(f, 0, 14))
    def donde(self, f):
        g = self.G[self.j]; k = self.ang(f) * NU; i = int(k) % NU; t = k - int(k); p = g[i] * (1 - t) + g[(i + 1) % NU] * t; return Vector((p[0], -p[2], self.Y * self.alto + self.l.A + .004))
    def mueve(self, f): p = self.donde(f); q = Quaternion(); return {self.punta: (p, q), self.brasa: (p + Vector((0, 0, .03)), q)}
    def vive(self, f): self.l.prende(.5 + .4 * tramo(f, 0, 10), angulo=self.ang(f), capas=.8); pon(self.l.mfoco, foco=.10)
    def camara(self, f):
        p = tramo(f, -1, 14); a = (self.ang(f) + mezcla(-.045, .055, suave(p))) * 2 * math.pi; y = self.Y * self.alto + self.l.A; r = 2.55 * (1.25 if self.v else 1)
        t = self.donde(f); return dict(pos=(math.cos(a) * r, y + mezcla(.85, .42, p), math.sin(a) * r), mira=(t[0] * .93, y + (.13 if self.v else .08), -t[1] * .93), campo=26 if self.v else 21, foco=(Vector((math.cos(a) * r, -math.sin(a) * r, y + .5)) - t).length, fstop=.62, roll=.05)

LETRAS = 'SKULLCAT'
FILA = [('mod-05', 'naranja'), ('mod-02', 'purpura'), ('mod-03', 'azul'), ('mod-04', 'naranja'), ('mod-01', 'rosa'), ('mod-05', 'blanco'), ('mod-02', 'naranja'), ('mod-01', 'purpura')]
D = 2.25 # separación. La última lámpara es el origen de la página
class Fila(Plano):
    """El vuelo por la fila y, sin cortar, la llegada a la página."""
    CAMBIOS = [('mod-05', 'naranja'), ('mod-03', 'azul'), ('mod-02', 'purpura'), ('primera', 'naranja')]
    VUELTAS = [(74, 83), (85, 94), (96, 105)]
    BORRA = (108, 118)
    def __init__(self, toma): super().__init__(toma); self.xt = -3.4 if self.v else -8.2 # dónde queda la T, ya fuera del cuadro de la página
    def arma(self):
        from PIL import Image, ImageDraw, ImageFont
        equis = self.equis; x0, w, y0, h, k = equis(0) - 1.6, 7 * D + 3.2, 2.95, 2.1, 190
        im = Image.new('L', (int(w * k), int(h * k))); d = ImageDraw.Draw(im); fu = ImageFont.truetype(os.path.join(DATOS, 'estencil.ttf'), int(2.42 * k))
        for i, c in enumerate(LETRAS): d.text(((equis(i) - x0) * k, h * k * .5), c, font=fu, fill=255, anchor='mm')
        ruta = os.path.join(DATOS, 'rotulo.png'); im.save(ruta)
        self.papel = hoja(dict(ruta=ruta, x0=x0, w=w, y0=y0, h=h), -34, 11, 24)[1]
        self.L = [Lampara(f'{c}{i}', id, color, equis(i), cada=2) for i, (c, (id, color)) in enumerate(zip(LETRAS, FILA))]
        self.u = Lampara('ultima', 'primera', None, 0, cable=True)
        # la última cambia de forma: todas comparten la cuadrícula, así que una se vuelve otra vértice por vértice
        self.F = []
        for id, color in self.CAMBIOS: G, piel = lee(id); self.F.append(dict(G=G, piel=piel, r0=E['lamparas'][id]['linea'][0][0], t=tonos(E['colores'][color]), cy=self.u.A + min(E['lamparas'][id]['foco']['centro'] / 100, E['lamparas'][id]['alto'] * .72)))
        self.malla = self.u.pantalla.data.copy(); self.u.pantalla.data = self.malla; self.u.pantalla.material_slots[0].link = 'OBJECT'; self.u.pantalla.material_slots[0].material = self.u.mat; self.ya = None
        self.q = np.linspace(0, 1, NV)[:, None, None]
    def equis(self, k): return self.xt - (7 - k) * D
    def forma(self, f):
        """De qué lámpara a cuál va, y cuánto lleva."""
        for i, (a, b) in enumerate(self.VUELTAS):
            if f < a: return i, i, 0.0
            if f < b: return i, i + 1, (f - a) / (b - a)
        return 3, 3, 0.0
    def vive(self, f):
        paso = 4.4
        for k, l in enumerate(self.L):
            on = prendida(f, -2 + k * paso) if k else 1.0
            fuera = 54 + k * 1.5 if not self.v else 40 + k * 3
            v = on * (1 - tramo(f, fuera, fuera + 2)); l.prende(v); l.luz.data.energy = 210 * v # para que la letra se lea
            for o in l.piezas: o.hide_render = f > 74
        i, j, p = self.forma(f); A, B = self.F[i], self.F[j]
        if self.ya != (i, j, p):
            m = np.clip(p * 1.55 - self.q * .55, 0, 1); m = m * m * (3 - 2 * m); G = A['G'] * (1 - m) + B['G'] * m; piel = A['piel'] * (1 - m[..., 0]) + B['piel'] * m[..., 0]
            self.malla.vertices.foreach_set('co', puntos(G, self.u.A).ravel()); self.malla.attributes['piel'].data.foreach_set('value', piel.ravel().astype(np.float32)); self.malla.attributes['altura'].data.foreach_set('value', (G[..., 1] / G[..., 1].max()).ravel().astype(np.float32)); self.malla.update(); self.ya = (i, j, p)
        s = suave(p); t = {k: A['t'][k] * (1 - s) + B['t'][k] * s for k in A['t']}; cy = mezcla(A['cy'], B['cy'], s)
        baja = suave(tramo(f, *self.BORRA)); borra = f >= self.BORRA[0]
        chispa = 1 + .22 * sum(math.exp(-abs(f - b) * .7) for _, b in self.VUELTAS)
        self.u.prende(prendida(f, 50) * chispa, cy=cy, corte=mezcla(1.02, -.02, baja) if borra else 9.0, caliente=1.0 if borra and baja < 1 else 0.0, **t)
        self.u.piso.scale = (mezcla(mezcla(A['r0'], B['r0'], s) / self.u.r0, .7, baja),) * 2 + (1,); self.u.luz.data.color = tuple(np.array((1, .80, .52)) * (1 - baja) + np.array((1, .60, .26)) * baja)
        self.u.luz.data.energy *= mezcla(1, .66, baja) # sin pantalla la luz pega de frente
        self.u.pantalla.hide_render = borra and baja >= 1; self.u.luz.location.z = mezcla(cy, self.F[3]['cy'], baja) - .02
        pon(self.papel, pintura=1 - tramo(f, 62, 72))
    def camara(self, f):
        t = self.t; fin = max(4.25, 3.5 / self.asp) / t['zoom']; xs, xt = self.equis(0), self.equis(7)
        if self.v: # de una en una: cada lámpara con su letra llena el cuadro
            cx = curva(f, [(0, xs + .1), (38, xt - .15), (48, xt + .5), (66, -.03), (74, 0), (126, 0)]); cy = curva(f, [(0, 2.55), (40, 2.5), (68, E['mira']), (126, E['mira'])]); alto = curva(f, [(0, 6.3), (30, 6.9), (52, 6.6), (74, fin * 1.03), (112, fin), (126, fin)])
            llega = suave(tramo(f, 46, 70))
        else: # se va abriendo hasta que se lee completo, y de ahí se avienta a la última
            cx = curva(f, [(0, xs + .7), (34, (xs + xt) / 2 - .15), (46, (xs + xt) / 2 + .15), (66, -.06), (74, 0), (126, 0)]); cy = curva(f, [(0, 2.5), (34, 2.85), (46, 2.9), (68, E['mira']), (126, E['mira'])]); alto = curva(f, [(0, 4.9), (34, 11.0), (46, 11.3), (70, fin * 1.05), (108, fin), (126, fin)])
            llega = suave(tramo(f, 48, 70))
        el = mezcla(.045, E['inclina'], llega); az = curva(f, [(0, -.24), (34, 0), (46, .02), (58, .20), (74, 0), (126, 0)]); d = alto / 2 / math.tan(math.radians(E['campo'] / 2))
        return dict(pos=(cx + math.sin(az) * math.cos(el) * d, cy + math.sin(el) * d, math.cos(az) * math.cos(el) * d), mira=(cx, cy, 0), campo=E['campo'], foco=d, fstop=mezcla(5.6, 40, llega), sx=t['x'] * llega, sy=t['y'] * llega)
    def receta(self, f):
        b = suave(tramo(f, 108, 117)); return dict(florece=1.0, vineta=mezcla(.55, .39, suave(tramo(f, 60, 100))), expo=1.0, contraste=mezcla(.3, 1, b), tinte=[mezcla(1, x, b) for x in (1.916, 1.601, .964)]) # la página revela igual: ver src/escena/revelado.js

CLASES = dict(sello=Sello, boca=Boca, anillos=Anillos, patas=Patas, boquilla=Boquilla, fila=Fila)

# ── Cámara y horno ──────────────────────────────────────────────────────────────────────────
def horno(sc, P, n):
    """Se escribe el movimiento de todo el plano: Blender necesita el cuadro de antes y el de después para barrer lo que corre."""
    cam = bpy.data.cameras.new('Camara'); o = cuelga(bpy.data.objects.new('Camara', cam)); sc.camera = o; cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 24; cam.clip_start = .01; cam.clip_end = 300; cam.dof.use_dof = True
    o.rotation_mode = 'QUATERNION'; antes = {}
    def clava(ob, p, q, f):
        ob.rotation_mode = 'QUATERNION'; q = q.copy()
        if ob.name in antes and antes[ob.name].dot(q) < 0: q.negate()
        antes[ob.name] = q; ob.location = p; ob.rotation_quaternion = q; ob.keyframe_insert('location', frame=f); ob.keyframe_insert('rotation_quaternion', frame=f)
    for f in range(-1, n + 2):
        c = P.camara(f); p = V(*c['pos']); q = (V(*c['mira']) - p).to_track_quat('-Z', 'Y') @ Quaternion((0, 0, 1), c.get('roll', 0)); clava(o, p, q, f)
        cam.lens = 12 / math.tan(math.radians(c['campo'] / 2)); cam.shift_x = -c.get('sx', 0) * P.asp; cam.shift_y = -c.get('sy', 0); cam.dof.focus_distance = max(.05, c['foco']); cam.dof.aperture_fstop = c['fstop']
        for k in ('lens', 'shift_x', 'shift_y'): cam.keyframe_insert(k, frame=f)
        for k in ('focus_distance', 'aperture_fstop'): cam.dof.keyframe_insert(k, frame=f)
        for ob, (p, q) in P.mueve(f).items(): clava(ob, p, q, f)
    for a in bpy.data.actions:
        for capa in getattr(a, 'layers', []):
            for tira in capa.strips:
                for bolsa in tira.channelbags:
                    for c in bolsa.fcurves:
                        for k in c.keyframe_points: k.interpolation = 'LINEAR'

# ── Revelado: de luz a pantalla, igual que la página ────────────────────────────────────────
def borroso(a, r):
    """Tres pasadas de promedio: casi una gaussiana, y no le importa el radio."""
    for eje in (0, 1):
        for _ in range(3):
            k = int(r); b = np.concatenate([np.repeat(a.take([0], eje), k + 1, eje), a, np.repeat(a.take([-1], eje), k, eje)], eje); s = np.cumsum(b, eje, dtype=np.float64); n = a.shape[eje]
            a = ((s.take(range(2 * k + 1, 2 * k + 1 + n), eje) - s.take(range(0, n), eje)) / (2 * k + 1)).astype(np.float32)
    return a
def revela(ruta, f, P, w1, h1):
    from PIL import Image
    im = bpy.data.images.load(ruta); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im)
    c = np.maximum(a.reshape(h, w, 4)[..., :3], 0) # el renglón 0 es el de abajo
    R = P.receta(f); k = min(w, h) / 720
    # El contraste de la página: lejos de la luz se va a negro. Al final también su color, para que el corte no se note
    q = R.get('contraste', .3); Y = c.max(-1, keepdims=True); c = c * ((Y / (Y + .5)) ** (.7 * q) * mezcla(1.0, 1.62, q)) * np.array(R.get('tinte', (1, 1, 1)), np.float32)
    if R['florece'] > .01: # el resplandor de una película: lo muy claro se derrama, y se derrama en rojo
        alto = np.minimum(np.maximum(c - .85, 0), 6); g = R['florece']; chica = alto[::2, ::2]
        halo = borroso(chica, max(1, 3 * k)) * .10 + borroso(chica, max(1, 11 * k)) * np.array([.16, .085, .045], np.float32) + borroso(chica, max(2, 42 * k)) * np.array([.16, .062, .024], np.float32)
        c = c + g * np.repeat(np.repeat(halo, 2, 0), 2, 1)[:h, :w]
    if (w, h) != (w1, h1): w, h = w1, h1; c = np.stack([np.maximum(np.array(Image.fromarray(c[..., i]).resize((w, h), Image.LANCZOS)), 0) for i in range(3)], -1)
    y, x = np.mgrid[0:h, 0:w]; r2 = ((x + .5) / w - .5) ** 2 + ((y + .5) / h - .5) ** 2
    c = c * (1 - R['vineta'] * 1.6 * r2)[..., None]; c = 1 - np.exp(-c * 1.12 * R['expo']); c = c ** (1 / 2.2)
    rng = np.random.default_rng(f); g = rng.normal(0, 1, (h, w)); g = (g + np.roll(g, 1, 0) + np.roll(g, 1, 1)) / 1.9; c = c + (g * (.0035 + .006 * c.mean(-1)))[..., None]
    return (np.clip(c[::-1], 0, 1) * 255 + .5).astype('uint8')

def rinde(toma, plano, lista, O):
    from PIL import Image
    n = dict(PLANOS)[plano]; MALLAS.clear(); sc = limpia(); P = CLASES[plano](toma); P.arma(); horno(sc, P, n); t = P.t
    r = sc.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y, r.resolution_percentage = t['ancho'], t['alto'], O.escala; r.use_persistent_data = True; r.use_motion_blur = True; r.motion_blur_shutter = .42; r.fps = FPS
    if O.hilos: r.threads_mode = 'FIXED'; r.threads = O.hilos
    c = sc.cycles; c.device = 'CPU'; c.samples = O.muestras; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_prefilter = 'FAST'; c.denoising_quality = 'BALANCED'; c.denoising_input_passes = 'RGB_ALBEDO'
    c.max_bounces = 4; c.diffuse_bounces = 2; c.glossy_bounces = 1; c.transmission_bounces = 2; c.transparent_max_bounces = 96; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 3; c.sample_clamp_direct = 0; c.seed = 3; c.use_animated_seed = False; c.use_light_tree = True
    r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '16'; sc.view_settings.view_transform = 'Raw'
    carpeta = os.path.join(O.salida, toma, plano); os.makedirs(carpeta, exist_ok=True)
    for f in lista:
        listo = os.path.join(carpeta, f'{f:04d}.png')
        if os.path.exists(listo) and not O.otra_vez: continue
        quieto = os.path.join(carpeta, '_quieto.exr') # al final ya nada se mueve: el mismo cuadro, con otro grano
        if O.final and plano == 'fila' and 119 <= f <= 124 and os.path.exists(quieto): Image.fromarray(revela(quieto, f, P, t['ancho'], t['alto'])).save(listo); continue
        t0 = time.time(); P.vive(f); sc.frame_set(f); tmp = os.path.join(carpeta, f'_{f:04d}.exr'); r.filepath = tmp
        if O.final: r.resolution_percentage, c.samples = (100, 20) if plano == 'fila' and f >= 106 else (80, 12) if plano in ('anillos', 'boquilla') else (70, 11)
        bpy.ops.render.render(write_still=True)
        w, h = (t['ancho'], t['alto']) if O.final else (int(t['ancho'] * O.escala / 100), int(t['alto'] * O.escala / 100))
        Image.fromarray(revela(tmp, f, P, w, h)).save(listo)
        if O.final and plano == 'fila' and f == 125: os.replace(tmp, quieto)
        else: os.remove(tmp)
        print(f'{toma} {plano} {f}: {time.time() - t0:.1f} s', flush=True)

if __name__ == '__main__':
    q = argparse.ArgumentParser(); q.add_argument('--toma', default='horizontal'); q.add_argument('--plano', default=''); q.add_argument('--cuadros', default=''); q.add_argument('--muestras', type=int, default=12)
    q.add_argument('--escala', type=int, default=100); q.add_argument('--salida', default=os.path.join(AQUI, 'cuadros')); q.add_argument('--paso', type=int, default=1); q.add_argument('--hilos', type=int, default=0); q.add_argument('--final', action='store_true'); q.add_argument('--otra-vez', action='store_true')
    O = q.parse_args()
    for plano, n in PLANOS:
        if O.plano and plano not in O.plano.split(','): continue
        if ',' in O.cuadros: lista = [int(x) for x in O.cuadros.split(',') if int(x) < n]
        else: a, b = (list(map(int, O.cuadros.split('-'))) * 2)[:2] if O.cuadros else (0, n - 1); lista = list(range(a, min(b, n - 1) + 1, O.paso))
        if O.final and plano == 'fila': lista = [f for f in lista if f >= 106][::-1] + [f for f in lista if f < 106] # primero los que empatan con la página
        carpeta = os.path.join(O.salida, O.toma, plano)
        if not O.otra_vez and all(os.path.exists(os.path.join(carpeta, f'{f:04d}.png')) for f in lista): continue
        rinde(O.toma, plano, lista, O)
