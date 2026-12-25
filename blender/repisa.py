"""La repisa donde se ven las lámparas de la gente.
python repisa.py fondo|luz|gato muestras [cuadros]      cuadros: 0,3,12 para probar al gato

Son tres piezas: la pared y la tabla casi a oscuras, lo que alumbra una sola lámpara (la página las suma, cada una de su color) y el gato
sentado, recortado, en 16 posturas a ocho por segundo. Después sigue `herramientas/empaca.py repisa`."""
import math, os, sys
AQUI = os.path.dirname(os.path.abspath(__file__)); SALE = os.path.join(AQUI, 'datos', 'repisa'); os.makedirs(SALE, exist_ok=True)
cual, muestras = sys.argv[1], int(sys.argv[2]); cuadros = sys.argv[3] if len(sys.argv) > 3 else ''
FI = math.radians(9) # se ve tantito desde arriba, igual que los retratos de src/pagina/retrato.js

def de_frente(sc, ancho, en, sube):
    """Sin perspectiva: así un lugar de la tabla es igual a todos y se puede repetir."""
    c = sc.camera; c.data.type = 'ORTHO'; c.data.sensor_fit = 'HORIZONTAL'; c.data.ortho_scale = ancho; c.data.dof.use_dof = False; c.data.shift_x = c.data.shift_y = 0; c.data.clip_end = 100
    f = Vector((0, math.cos(FI), -math.sin(FI))); u = Vector((0, math.sin(FI), math.cos(FI))); c.location = Vector((en, 0, 0)) + u * sube - f * 20; c.rotation_euler = f.to_track_quat('-Z', 'Y').to_euler()

if cual == 'gato':
    sys.argv = ['rinde.py', 'blanca', '200', '220', str(muestras), SALE]
    exec(open(os.path.join(AQUI, 'rinde.py')).read().split('def de_dia():')[0].split("if cual=='pueblo'")[0])
    from utileria import area
    for o in list(O):
        if o.name in O and not o.name.startswith('Gato jala') and o.type != 'CAMERA': O.remove(o)
    PX, W, H = 150, 2.24, 1.76; R = sc.render; R.resolution_x, R.resolution_y = round(W * PX), round(H * PX); R.film_transparent = True
    R.image_settings.file_format = 'PNG'; R.image_settings.color_mode = 'RGBA'; R.image_settings.color_depth = '16'; sc.view_settings.view_transform = 'Raw'; sc.cycles.samples = muestras; sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0
    de_frente(sc, W, -.18, .66); area((-3.2, -3.4, 2.6), 420, (1.2, 1.8), (1, 1, 1), (0, -.9, .8)); area((3.6, -1.0, 2.6), 150, (.8, 1.6), (1, 1, 1), (0, -.9, .8))
    N_ = 16; F = []; foto = os.path.join(SALE, 'cuadro.png')
    for k in [int(q) for q in cuadros.split(',')] if cuadros else range(N_):
        quita('Gato jala'); t = k / N_ * 2 * math.pi
        g = gato('Gato jala', .72, pose='sentado', cola=.30 + k / N_, cabeza=3.2 * math.sin(t + .9) + 1.2 * math.sin(2 * t), hx=.014 * math.sin(t + .4), hy=.018 * math.sin(t + 1.3), oreja={9: -16, 10: -24, 11: -10}.get(k, 0), brio=3.0); de_pie(g, -.86, -.95, 0, 0, 0)
        R.filepath = foto; bpy.ops.render.render(write_still=True); x = cv2.imread(foto, cv2.IMREAD_UNCHANGED).astype(np.float32) / 65535; F.append(x[..., [2, 1, 0, 3]]); print('gato', k, x.shape, flush=True)
    if not cuadros: np.save(os.path.join(SALE, 'gato.npy'), np.stack(F))
else:
    sys.argv = sys.argv[:1]; sys.path.insert(0, os.path.join(AQUI, 'apertura'))
    from utileria import *
    PX = 110; W = dict(fondo=8.2, luz=10.0)[cual]; V0, V1 = -1.15, 4.85 # decímetros. Los mismos de src/pagina/repisa.js
    sc = empieza(round(W * PX), round((V1 - V0) * PX), muestras, rebotes=5, cuanto=.0); de_frente(sc, W, 0, (V0 + V1) / 2)
    pared = yeso('Pared', (.60, .53, .43), (.70, .64, .54), .62); plano('Pared', [(-14, 0, -9), (14, 0, -9), (14, 0, 12), (-14, 0, 12)], pared)
    tabla = madera('Tabla', (.155, .078, .036), (.335, .190, .098), (.34, .55), (.42, 5.6, 5.6)); caja('Tabla', 0, -1.1, -.15, 30, 2.2, .30, tabla, .022)
    fierro = liso('Fierro', (.02, .018, .017), .45, .5)
    if cual == 'fondo':
        for x in (-2.733, 2.733): # sus ménsulas, donde caen entre una lámpara y otra
            curva('Mensula', [[(x, -.02, -1.02), (x, -.02, -.31)], [(x, -.03, -.33), (x, -1.75, -.33)], cat([(x, -.03, -.95), (x, -.55, -.78), (x, -1.35, -.36)], 20)], .036, fierro, 5)
            caja('Placa', x, -.015, -.66, .20, .03, .74, fierro, .01)
        area((-9, -9, 9), 900, (3, 3), (1, 1, 1), (0, 0, 1.5)); area((8, -7, 3), 60, (5, 5), (1, 1, 1), (0, 0, 1))
    else: # alumbra como una lámpara, con su pantalla y su base, pero ella no sale: encima va la de cada quien
        N = Nodos('Pasa'); pasa = N.sale(N.n('MixShader', {0: .35, 1: N.n('BsdfDiffuse', {'Color': (.9, .9, .9, 1)}), 2: N.n('BsdfTranslucent', {'Color': (.95, .95, .95, 1)})}).outputs[0])
        n = 64; a = np.linspace(0, 2 * np.pi, n, endpoint=False); r = .66; y0 = -1.15; P = [(r * math.cos(t), y0 + r * math.sin(t), z) for z in (.5, 2.9) for t in a]; F = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        for o in (objeto('Pantalla', malla('Pantalla', P, F), pasa), caja('Base', 0, y0, .25, .86, .86, .5, fierro, .2)): o.visible_camera = o.visible_glossy = False
        l = bpy.data.lights.new('Foco', 'POINT'); l.energy = 95; l.shadow_soft_size = .28; o = cuelga(bpy.data.objects.new('Foco', l)); o.location = (0, y0, 1.55); o.visible_camera = False
    x = rinde(sc, os.path.join(SALE, cual + '.exr'))[..., :3].astype(np.float32); np.save(os.path.join(SALE, cual + '.npy'), x); print(cual, x.shape, [round(float(np.percentile(x.mean(-1), q)), 3) for q in (1, 50, 90, 99)])
