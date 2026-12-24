"""El cuaderno: cómo se dobla, cómo se alumbra y cómo se rinde.

Al pasar de una hoja a la otra el piso se levanta y se vuelve la pared de la que sigue. `phi` va de 0 a 90 grados:
  · el lugar que se va queda entre su pared, que no se mueve, y el piso que sube
  · el que llega se abre entre ese mismo papel, visto por el otro lado, y el piso nuevo
En un libro desplegable todo es paralelo a una de sus dos caras, así que doblarlo es una sola cuenta: una matriz inclinada para todo.

Las luces van en colores puros: la lámpara que se va en rojo, la que llega en verde y la luna en azul, sobre papel sin color.
Cada canal del render es una luz. El color de verdad se le pone después, en la página.
"""
from hojas import *

GRIS = True


def hoja_doble(nombre, piso, cielo, pasa=.44):
    """El papel que se levanta: por un lado es el piso de la hoja que se va y por el otro la pared de la que llega."""
    N = Nodos(nombre); o = N.n('TexCoord').outputs['Object']; atras = N.n('NewGeometry').outputs['Backfacing']
    x0, y0, x1, y1 = piso['caja']; s = N.n('SeparateXYZ', {0: o})
    u = N.n('CombineXYZ', {0: N.mate('DIVIDE', N.mate('SUBTRACT', s.outputs[0], x0), x1 - x0), 1: N.mate('DIVIDE', N.mate('SUBTRACT', s.outputs[1], y0), y1 - y0)}).outputs[0]
    ta = N.img(piso['tinta'], False, u, extension='CLIP').outputs[0]; tb = N.img(cielo['tinta'], False, u, extension='CLIP').outputs[0]
    base, luz, n = papel_base(N, o, giro=.4, corre=(.3, .1))
    t = N.mas(N.por(ta, atras), N.por(tb, N.mate('SUBTRACT', 1.0, atras)))
    color = N.mix(base, (.022, .022, .022), t); luz = N.escala(luz, N.mate('SUBTRACT', 1.0, N.por(N.mate('MAXIMUM', ta, tb), .72)))
    N.sale(N.n('MixShader', {0: pasa, 1: N.n('BsdfDiffuse', {'Color': color, 'Roughness': .6, 'Normal': n}), 2: N.n('BsdfTranslucent', {'Color': luz, 'Normal': n})}).outputs[0])
    return carta(nombre, [piso['figura']], piso['hoyos'], N.m)


class Hoja:
    """Todo lo que está pegado en una hoja del cuaderno, más su lámpara."""
    def __init__(self, nombre, arma, ancha=False, **k):
        antes = set(bpy.data.objects); self.nombre = nombre
        self.info = arma(ancha, **k) or {}
        self.todo = [o for o in bpy.data.objects if o not in antes and o.parent is None and not o.get('fijo')]
        bpy.context.view_layer.update(); self.M = [o.matrix_world.copy() for o in self.todo]
        T = [] # de cada pieza: qué tan al frente está y qué tan alto llega
        for o in self.todo:
            P = [q.matrix_world @ Vector(v) for q in [o] + list(o.children_recursive) if q.type in ('MESH', 'CURVE') for v in q.bound_box]
            if P and not o.name.startswith(('Cielo', 'Piso')): T.append((max(-p.y for p in P), max(p.z for p in P)))
        # doblado, lo más alto se saldría de la hoja: todo se encoge lo justo para caber, y crece conforme se abre
        self.cabe = lambda c: min([1.0] + [max(.05, ALTO - .08 - y) / max(1e-3, c * z) for y, z in T if z > 0])
        self.eje = cuelga(bpy.data.objects.new('Eje ' + nombre, None))
        for o, m in zip(self.todo, self.M): o.parent = self.eje; o.matrix_basis = m
        self.cielo = bpy.data.objects.get('Cielo ' + nombre); self.piso = bpy.data.objects.get('Piso ' + nombre)
        self.lampara = None
    def dobla(self, modo, phi):
        c, s = math.cos(math.radians(phi)), math.sin(math.radians(phi))
        # (x, y, z): −y es qué tan lejos del doblez sobre el piso, z es la altura sobre la pared
        if modo == 'cierra': L = Matrix(((1, 0, 0, 0), (0, c, 0, 0), (0, -s, 1, 0), (0, 0, 0, 1)))
        else: k = self.cabe(c); L = Matrix(((1, 0, 0, 0), (0, 1, -c * k, 0), (0, 0, s * k, 0), (0, 0, 0, 1)))
        for o, m in zip(self.todo, self.M): o.matrix_parent_inverse = L; o.matrix_basis = m
    def ve(self, si):
        for o in self.todo:
            o.hide_render = not si
            for h in o.children_recursive: h.hide_render = not si


def canal(l, k):
    """Le pone a una luz su canal: 0 la que se va, 1 la que llega, 2 la luna."""
    l.color = tuple(1.0 if i == k else 0.0 for i in range(3))


class Libro:
    def __init__(self, ancha=False, w=576, h=1152, muestras=14, pasada=100):
        self.sc = limpia(); ajusta(self.sc, w, h, muestras, pasada, rebotes=3, transparentes=8); self.ancha = ancha
        c = self.sc.cycles; c.denoising_prefilter = 'FAST'; c.adaptive_threshold = .05; c.diffuse_bounces = 2; c.transmission_bounces = 3; c.seed = 7
        self.luna_()
        self.cuarto_()
        if ancha: self.cam = camara(self.sc, (0, -17.0, 5.6), (0, -1.2, 1.95), 39.5, f=2.4, foco=14.6, sy=-.012)
        else: self.cam = camara(self.sc, (0, -17.6, 6.0), (0, -1.55, 1.42), 60, f=3.0, foco=15.0)
    def cuarto_(self):
        """La mesa de encino y la pared con sus brochazos, como en sus fotos."""
        N = Nodos('Encino'); o = N.n('TexCoord').outputs['Object']
        v = N.n('TexNoise', {'Vector': N.n('Mapping', {'Vector': o, 'Scale': (.55, 7, 1)}).outputs[0], 'Scale': 1.0, 'Detail': 7, 'Roughness': .62, 'Distortion': .7}).outputs[0]; q = N.n('TexNoise', {'Vector': N.n('Mapping', {'Vector': o, 'Scale': (1.6, 40, 1)}).outputs[0], 'Scale': 1.0, 'Detail': 4}).outputs[0]
        g = N.por(N.rampa(v, .32, .72, .055, .15), N.rampa(q, .35, .7, .62, 1.05)); c = N.n('CombineXYZ', {0: g, 1: g, 2: g}).outputs[0]
        m = N.sale(N.n('BsdfPrincipled', {'Base Color': c, 'Roughness': N.rampa(v, .3, .7, .34, .52), 'Specular IOR Level': .42, 'Normal': N.n('Bump', {'Height': q, 'Strength': .18, 'Distance': .02}).outputs[0]}).outputs[0])
        objeto('Mesa', malla('Mesa', [(-30, -30, -.05), (30, -30, -.05), (30, 3.4, -.05), (-30, 3.4, -.05)], [(0, 1, 2, 3)], liso=False), m)
        N = Nodos('Muro'); o = N.n('TexCoord').outputs['Object']; v = N.n('TexNoise', {'Vector': N.n('Mapping', {'Vector': o, 'Scale': (3.4, 1, .42)}).outputs[0], 'Scale': 1.0, 'Detail': 6, 'Roughness': .6, 'Distortion': .4}).outputs[0]
        m = N.sale(N.n('BsdfDiffuse', {'Color': (.55, .55, .55, 1), 'Normal': N.n('Bump', {'Height': v, 'Strength': .9, 'Distance': .16}).outputs[0]}).outputs[0])
        objeto('Muro', malla('Muro', [(-30, 3.4, -1), (30, 3.4, -1), (30, 3.4, 24), (-30, 3.4, 24)], [(0, 1, 2, 3)], liso=False), m)
    def luna_(self):
        """La luna entra por una ventana de cuatro vidrios."""
        b = self.sc.world.node_tree.nodes['Background']; b.inputs[0].default_value = (0, 0, 1, 1); b.inputs[1].default_value = .014
        l = bpy.data.lights.new('Luna', 'AREA'); l.shape = 'DISK'; l.size = .5; canal(l, 2); l.energy = 3000; P = Vector((-15, -15.5, 17)); mira = Vector((-.2, -1.6, 1.4))
        o = cuelga(bpy.data.objects.new('Luna', l)); o.location = P; o.rotation_euler = (mira - P).to_track_quat('-Z', 'Y').to_euler(); self.luna = o
        # la ventana, a medio camino. Nomás se nota en la sombra
        q = (mira - P).to_track_quat('-Z', 'Y').to_matrix().to_4x4(); C = P.lerp(mira, .50); neg = mat_simple('Marco', (0, 0, 0), 1, 0); a, h, g = 1.6, 2.4, .13
        def tabla(x0, y0, x1, y1): t = objeto('Marco', malla('Marco', [(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0)], [(0, 1, 2, 3)], liso=False), neg); t.matrix_world = Matrix.Translation(C) @ q; t.visible_camera = t.visible_diffuse = t.visible_glossy = False
        for x in (-.02 * 0,): tabla(-g, -h, g, h)
        for y in (-.35,): tabla(-a, y - g, a, y + g)
        for (x0, y0, x1, y1) in ((-30, -30, -a, 30), (a, -30, 30, 30), (-a, h, a, 30), (-a, -30, a, -h)): tabla(x0, y0, x1, y1)


class Sol:
    """Una lámpara parada en su hoja, con su luz en un canal."""
    def __init__(self, id, k, x=0.0, f=2.28, gira=.3, watts=46, cada=2, escala=1.0):
        self.escala = escala; self.k = k; self.x, self.f, self.gira = x, f, gira; self.id = id
        self.L = Lampara('Sol%d%s' % (k, id), id, 'neutro', (x, -f, 0), cada=cada, luz=watts, sombra=1.35, cuerpo=1.15, gira=gira, tono=(1, 1, 1), baño=(1, 1, 1))
        canal(self.L.luz.data, k); canal(self.L.cuerpo.data, k); pon(self.L.mat, cuerpo=1.05)
        # los hilos del foco van en su canal
        m = mat_filamento().copy(); m.name = 'Filamento%d%s' % (k, id); m.node_tree.nodes['Emission'].inputs[0].default_value = tuple([1.0 if i == k else 0.0 for i in range(3)] + [1]); self.mh = m
        T = m.node_tree; em = T.nodes['Emission']; foco = T.nodes['foco']; tc = T.nodes.new('ShaderNodeTexCoord'); se = T.nodes.new('ShaderNodeSeparateXYZ'); T.links.new(tc.outputs['Object'], se.inputs[0])
        q = T.nodes.new('ShaderNodeMath'); q.operation = 'DIVIDE'; T.links.new(se.outputs[2], q.inputs[0]); q.inputs[1].default_value = .15; q2 = T.nodes.new('ShaderNodeMath'); q2.operation = 'MULTIPLY'; T.links.new(q.outputs[0], q2.inputs[0]); T.links.new(q.outputs[0], q2.inputs[1])
        r = T.nodes.new('ShaderNodeMath'); r.operation = 'SUBTRACT'; r.use_clamp = True; r.inputs[0].default_value = 1; T.links.new(q2.outputs[0], r.inputs[1]); p3 = T.nodes.new('ShaderNodeMath'); p3.operation = 'MULTIPLY'; T.links.new(r.outputs[0], p3.inputs[0]); T.links.new(foco.outputs[0], p3.inputs[1]); T.links.new(p3.outputs[0], em.inputs[1])
        for h in self.L.hilos: h.material_slots[0].material = m
        T = self.L.mat.node_tree.nodes
        for n in T:
            if n.type == 'EMISSION': self.em = n
        # el rojo vivo también, en su canal
        N = self.L.mat.node_tree; quien = self.em.inputs[0].links[0].from_socket; mu = N.nodes.new('ShaderNodeVectorMath'); mu.operation = 'MULTIPLY'; bw = N.nodes.new('ShaderNodeRGBToBW'); N.links.new(quien, bw.inputs[0]); cx = N.nodes.new('ShaderNodeCombineXYZ')
        N.links.new(bw.outputs[0], cx.inputs[k]); N.links.new(cx.outputs[0], self.em.inputs[0])
        self.cuerpo_ = [o for o in self.L.piezas if o.type == 'MESH']; self.M0 = {o.name: o.matrix_basis.copy() for o in self.L.piezas if o.type in ('MESH', 'CURVE')}; self.A = self.L.A; self.alto = self.L.l['alto']; self.h0 = tope((self.L.cy - self.A + .17) / self.alto, .2, .85) # hasta dónde tiene que ir impresa para que el hilo del foco no se asome
        p = self.L.luz.location.copy(); self.p_luz = p; self.p_cuerpo = self.L.cuerpo.location.copy()
    def corta(self, h):
        """La pared hasta donde va impresa. Se corta la malla, no el material: con muchas capas transparentes de canto salían rayas negras."""
        o = self.L.pantalla; vieja = o.data
        if not hasattr(self, 'llena'): self.llena = vieja
        if h >= .999 or h <= .002: o.data = self.llena
        else:
            G, piel = lee(self.id); alt = G[:, 0, 1] / G[..., 1].max(); j = int(np.searchsorted(alt, h)); j = max(1, min(j, len(alt) - 1)); f = (h - alt[j - 1]) / max(alt[j] - alt[j - 1], 1e-6)
            G = np.concatenate([G[:j], (G[j - 1] + (G[j] - G[j - 1]) * f)[None]]); piel = np.concatenate([piel[:j], (piel[j - 1] + (piel[j] - piel[j - 1]) * f)[None]]); nv, m = piel.shape
            a, b = np.meshgrid(np.arange(m - 1), np.arange(nv - 1)); k = (b * m + a).ravel(); U, H = np.meshgrid(np.arange(m) / (m - 1), np.arange(nv) / (len(alt) - 1)); A = self.A
            P = np.stack([G[..., 0], -G[..., 2], G[..., 1] + A], -1).reshape(-1, 3); top = lee(self.id)[0][..., 1].max()
            me = malla('Cortada', P, np.stack([k, k + m, k + m + 1, k + 1], 1), np.stack([U.ravel(), H.ravel()], 1), attrs={'piel': piel.ravel(), 'altura': (G[..., 1] / top).ravel()}); me.materials.append(None); o.data = me; o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = self.L.mat
        if vieja is not self.llena and vieja is not o.data: bpy.data.meshes.remove(vieja)
    def pose(self, modo, phi):
        r = self.L.raiz; a = math.radians(phi); c, s = math.cos(a), math.sin(a); L = self.L
        if modo == 'cierra':
            # se va con el piso; cuando el papel la tapa, ya nomás queda su luz atrapada
            un = 1 - suave(tramo(phi, 1.5, 17)); prende = 1.0
            r.matrix_world = Matrix.Translation((self.x, -self.f * c, self.f * s)) @ Matrix.Rotation(-a, 4, 'X') @ Matrix.Rotation(self.gira, 4, 'Z')
            ve = phi < 18.5; h = un
            if phi > 6:
                t = suave(tramo(phi, 6, 30)); m = math.radians(phi + (90 - phi) * .5); rad = mezcla(3.1, 2.1, tramo(phi, 20, 80))
                d = Vector((self.x, -rad * math.cos(m), rad * math.sin(m))); q = r.matrix_world.inverted()
                L.luz.location = (self.p_luz).lerp(q @ d, t); L.cuerpo.location = (self.p_cuerpo).lerp(q @ d, t)
            luz = (1 - suave(tramo(phi, 66, 87))) * mezcla(1, .55, tramo(phi, 30, 66)); hilo_ = suave(tramo(h, self.h0, self.h0 + .25)) # se apaga antes de quedar al aire: si no, parece una vela
        else:
            r.matrix_world = Matrix.Translation((self.x, -self.f, 0)) @ Matrix.Rotation(self.gira, 4, 'Z')
            L.luz.location = self.p_luz; L.cuerpo.location = self.p_cuerpo
            techo = max(0.0, (self.f - 1.15) * math.tan(a)) if phi < 89 else 99 # hasta dónde la deja crecer el papel que se abre
            h = tope((min(techo / self.escala, 1.02 * (self.A + self.alto) * suave(tramo(phi, 14, 84))) - self.A) / self.alto)
            ve = phi > 9; g = phi - 47 # prende como prende un foco: un golpe, casi se va, y se queda
            luz = 0.0 if g < 0 else .55 if g < 3 else .12 if g < 6 else mezcla(.45, 1.0, suave(tramo(g, 6, 38))); hilo_ = luz * suave(tramo(h, self.h0, self.h0 + .12))
        self.corta(h); pon(L.mat, corte=9.0 if h >= .999 else h + .006, caliente=(0.0 if h >= .999 or h <= 0 else 1.0) * (1 if modo != 'cierra' else .8))
        L.luz.data.energy = L.watts * luz * (1 if h > .3 or modo == 'cierra' else .6); L.cuerpo.data.energy = L.watts2 * luz * (mezcla(.25, 1, h) if modo != 'cierra' or phi < 6 else .8)
        self.mh.node_tree.nodes['foco'].outputs[0].default_value = 60 * hilo_
        A0 = max(.02, tope(tan_(phi) * (self.f - .7) / max(self.A, self.L.cy - .24) / self.escala)) if modo != 'cierra' else 1.0 # con todo y rosca, que es lo más alto
        baja = 1 - suave(tramo(phi, 8, 17.5)) if modo == 'cierra' else 1 # la base se guarda en el papel, como todo lo demás
        for o in self.cuerpo_: o.hide_render = not ve or (o in L.hilos and h < self.h0); o.matrix_basis = Matrix.Diagonal((1, 1, max(.01, baja), 1)) @ self.M0[o.name]
        if h <= .002: L.pantalla.hide_render = True # sin imprimir todavía no hay pared: transparente de canto dejaba rayas negras
        r.scale = (self.escala, self.escala, self.escala * (A0 if A0 < 1 else 1))
        return luz
def tan_(g): return math.tan(math.radians(min(g, 89.5)))


class Foco:
    """El foco pelón de la hoja en blanco: su base, su rosca y su luz. La lámpara de verdad la pone la página encima."""
    def __init__(self, k, x=0.0, f=2.28, watts=46, escala=1.0):
        e = self.escala = escala; self.k, self.x, self.f, self.watts = k, x, f, watts; A = self.A = .34; o = mat_simple('Oscuro', (.012, .012, .012), .48, .35)
        self.raiz = cuelga(bpy.data.objects.new('Foco%d' % k, None)); P = base('disco', .62, A, o)
        P.append(objeto('Rosca', torno([(.001, A), (.13, A), (.13, A + .22), (.10, A + .27), (.001, A + .27)], 40), o))
        N = Nodos('Vidrio%d' % k); col = tuple([1.0 if i == k else 0.0 for i in range(3)] + [1]); fr = N.n('LayerWeight', {'Blend': .35}).outputs['Facing']
        self.brilla = N.n('Emission', {'Color': col, 'Strength': N.valor('foco', 6.0)}); vid = N.n('MixShader', {0: N.rampa(fr, .2, 1.0, .10, .60), 1: N.n('BsdfTransparent'), 2: self.brilla}); N.sale(vid.outputs[0]); N.m.cycles.emission_sampling = 'NONE'; self.mv = N.m
        g = objeto('Bombilla', torno([(.10, A + .27), (.13, A + .36), (.22, A + .50), (.27, A + .64), (.27, A + .76), (.22, A + .88), (.12, A + .96), (.001, A + .985)], 48), N.m); g.visible_shadow = g.visible_diffuse = False; P.append(g)
        N = Nodos('FilamentoF%d' % k); N.sale(N.n('Emission', {'Color': col, 'Strength': N.valor('foco', 60.0)}).outputs[0]); N.m.cycles.emission_sampling = 'NONE'; self.mh = N.m
        self.hilos = []
        for q in range(4): a = q * math.pi / 2 + .3; h = objeto('HiloF', torno([(.001, -.14), (.008, -.14), (.008, .14), (.001, .14)], 8), N.m); h.location = (.05 * math.cos(a), .05 * math.sin(a), A + .64); h.visible_diffuse = h.visible_shadow = False; self.hilos.append(h); P.append(h)
        l = bpy.data.lights.new('Pelón%d' % k, 'POINT'); l.shadow_soft_size = .20; canal(l, k); self.luz = cuelga(bpy.data.objects.new('Pelón%d' % k, l)); self.luz.visible_camera = self.luz.visible_glossy = False; self.p = Vector((0, 0, A + .95)); self.luz.location = self.p; P.append(self.luz)
        for o_ in P: o_.parent = self.raiz
        self.piezas = P; self.luces_ = [self.luz]
    def pose(self, modo, phi):
        r = self.raiz; a = math.radians(phi); c, s = math.cos(a), math.sin(a)
        if modo == 'cierra':
            un = 1 - suave(tramo(phi, 2, 20)); r.matrix_world = Matrix.Translation((self.x, -self.f * c, self.f * s)) @ Matrix.Rotation(-a, 4, 'X'); r.scale = (self.escala, self.escala, self.escala * max(un, .02)); ve = phi < 21; luz = (1 - suave(tramo(phi, 66, 87))) * mezcla(1, .55, tramo(phi, 30, 66)); self.luz.location = self.p
            if phi > 6: t = suave(tramo(phi, 6, 30)); m = math.radians(phi + (90 - phi) * .5); rad = mezcla(3.1, 2.1, tramo(phi, 20, 80)); self.luz.parent = None; self.luz.location = Vector((self.x, -self.f * c, self.f * s + .9 * self.escala)).lerp(Vector((self.x, -rad * math.cos(m), rad * math.sin(m))), t)
            else: self.luz.parent = r
        else:
            self.luz.parent = r; self.luz.location = self.p; r.matrix_world = Matrix.Translation((self.x, -self.f, 0)); r.scale = (self.escala, self.escala, self.escala * max(.02, suave(tramo(phi, 22, 80)))); ve = phi > 12; g = phi - 58; luz = 0.0 if g < 0 else .6 if g < 3 else .10 if g < 6 else mezcla(.45, 1.0, suave(tramo(g, 6, 30)))
        for o_ in self.piezas:
            if o_ is not self.luz: o_.hide_render = not ve
        self.luz.data.energy = self.watts * 1.8 * luz; self.mv.node_tree.nodes['foco'].outputs[0].default_value = 6 * luz; self.mh.node_tree.nodes['foco'].outputs[0].default_value = 60 * luz
        return luz


ESCALA2 = 1.22 # en la hoja apaisada la lámpara va más grande: en compu se ve de lejos. La misma cuenta que src/pagina/encuadres.js
# qué lámpara vive en cada hoja, y de qué color nace
HOJAS = {
    'portada': ('mod-05', 'naranja'), 'faro': ('mod-01', 'rosa'), 'globos': ('mod-02', 'purpura'), 'fondo': ('mod-03', 'azul'), 'volcan': ('mod-04', 'naranja'),
    'azotea': ('mod-05', 'blanco'), 'blanca': (None, 'blanco'), 'caja': ('mod-05', 'naranja'),
}
ORDEN = list(HOJAS)
def sol_de(h, k, ancha, cada=1):
    id = HOJAS[h.nombre][0]; w = 74 if ancha else 46; x, f = h.info.get('x', 0), h.info.get('f', 2.28); e = h.info.get('escala', ESCALA2 if ancha else 1)
    s = Sol(id, k, x=x, f=f, cada=cada, watts=w, escala=e, gira=h.info.get('gira', .3)) if id else Foco(k, x, f, w, e)
    for l in h.info.get('luces', []): canal(l.data, 2 if l.get('luna') else k)
    return s
def con_luces(h, luz):
    for l in h.info.get('luces', []): l.data.energy = l['e'] * luz; l.hide_render = luz <= 0


def pasa(libro, a, b, sa, sb):
    """Prepara el cambio de la hoja `a` a la `b`. Devuelve la función que lo pone en un ángulo."""
    doble = hoja_doble('Doble', a.info['piso'], b.info['cielo'])
    def en(phi):
        a.dobla('cierra', phi); b.dobla('abre', phi)
        c, s = math.cos(math.radians(phi)), math.sin(math.radians(phi))
        doble.matrix_world = Matrix(((1, 0, 0, 0), (0, -c, -s, 0), (0, s, -c, 0), (0, 0, 0, 1)))
        a.ve(phi < 89.9); b.ve(phi > .1); doble.hide_render = False; a.piso.hide_render = True; b.cielo.hide_render = True
        con_luces(a, sa.pose('cierra', phi)); con_luces(b, sb.pose('abre', phi))
        if phi >= 89.9:
            for o in sa.piezas if isinstance(sa, Foco) else sa.L.piezas: o.hide_render = True
    return en


# ── Color, para ver cómo queda sin salir de aquí. La misma cuenta que src/escena/tinte.js ───
RAMPAS = {
    # luz baja, media, alta y el hilo del foco
    'naranja': ((.30, .030, .006), (1.0, .235, .034), (1.0, .34, .050), (1.0, .80, .42)),
    'blanco': ((.30, .120, .030), (1.0, .52, .17), (1.0, .72, .34), (1.0, .90, .66)),
    'rosa': ((.26, .070, .050), (1.0, .33, .20), (1.0, .52, .42), (1.0, .84, .60)),
    'purpura': ((.15, .040, .060), (.86, .25, .26), (.90, .44, .50), (1.0, .80, .58)),
    'azul': ((.07, .090, .130), (.62, .66, .74), (.84, .92, 1.0), (1.0, .95, .80)),
    'gris': ((.20, .100, .034), (.90, .47, .17), (1.0, .68, .34), (1.0, .86, .55)),
}
LUNA = np.array((.10, .19, .42))
def rampa(l, color):
    """De cuánta luz llega a de qué color se ve."""
    P = [np.array(c) for c in (RAMPAS[color] if isinstance(color, str) else color)]; x = np.log2(np.maximum(l, 1e-5)); X = (-6.0, -2.2, .4, 3.2)
    c = np.stack([np.interp(x, X, [p[i] for p in P]) for i in range(3)], -1); return c * l[..., None]
def tine(a, ca='naranja', cb='purpura', luna=1.0, expo=1.0):
    return (rampa(a[..., 0], ca) + rampa(a[..., 1], cb) + a[..., 2:3] * LUNA * luna) * expo
def revela(a, ca, cb, ruta, expo=1.0, luna=1.0):
    c = florece(tine(a, ca, cb, luna, expo).astype(np.float32), .8, 1.1); guarda(a_pantalla(c), ruta)
