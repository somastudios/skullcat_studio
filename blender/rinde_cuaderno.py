"""Rinde el cuaderno. Se puede cortar y volver a correr: cada cuadro se guarda aparte y los que ya están se brincan.

  python rinde_cuaderno.py paso portada faro --ancha          un cambio de hoja, 60 cuadros
  python rinde_cuaderno.py quieta portada                     una hoja en reposo, en grande
  python rinde_cuaderno.py pueblo                             el pueblo que se para alrededor de tu lámpara
  … --prueba 0,15,30,45,60,75,90 --pasada 45                  nomás unos ángulos, chiquitos
"""
import argparse, time
from cuaderno import *
import hojas, cv2

ap = argparse.ArgumentParser(); ap.add_argument('que'); ap.add_argument('cuales', nargs='*'); ap.add_argument('--ancha', action='store_true'); ap.add_argument('--cuadros', type=int, default=60)
ap.add_argument('--pasada', type=int, default=100); ap.add_argument('--muestras', type=int, default=8); ap.add_argument('--prueba'); ap.add_argument('--salida', default=os.path.join(DATOS, 'cuadros')); ap.add_argument('--de', type=int, default=0); ap.add_argument('--cada', type=int, default=1)
A = ap.parse_args(); LADO = 'ancha' if A.ancha else 'alta'

def guarda16(a, ruta):
    """Las tres luces, con raíz cuarta para que lo oscuro no pierda escalones."""
    q = (np.clip(a / 40, 0, 1) ** .25 * 65535 + .5).astype(np.uint16); tmp = ruta + '.tmp.png'; cv2.imwrite(tmp, q[..., ::-1]); os.replace(tmp, ruta)
def corre(nombre, lista, pose, libro):
    d = os.path.join(A.salida, LADO, nombre); os.makedirs(d, exist_ok=True); t0 = time.time(); n = 0
    for i, v in lista:
        r = os.path.join(d, '%03d.png' % i)
        if os.path.exists(r) and not A.prueba: continue
        t = time.time(); pose(v); a = rinde(libro.sc, os.path.join(d, 'x%d.exr' % (os.getpid()))); guarda16(a, r); n += 1; print(LADO, nombre, i, round(v, 1), round(time.time() - t, 1), flush=True)
    x = os.path.join(d, 'x%d.exr' % os.getpid())
    if os.path.exists(x): os.remove(x)
    print('listo', LADO, nombre, n, round(time.time() - t0), flush=True)
def libro(w=None, h=None): return Libro(A.ancha, *((w, h) if w else (1152, 648) if A.ancha else (576, 1152)), A.muestras, A.pasada)
def espiral_():
    for o in espiral(ANCHO2 if A.ancha else ANCHO): o['fijo'] = 1

if A.que == 'paso':
    x, y = A.cuales; L = libro(); a = Hoja(x, getattr(hojas, x), A.ancha); b = Hoja(y, getattr(hojas, y), A.ancha); espiral_(); en = pasa(L, a, b, sol_de(a, 0, A.ancha), sol_de(b, 1, A.ancha))
    lista = [(int(float(v)), float(v)) for v in A.prueba.split(',')] if A.prueba else [(i, 90 * i / (A.cuadros - 1)) for i in range(A.de, A.cuadros, A.cada)]
    corre(x + '-' + y, lista, en, L)
elif A.que == 'quieta':
    for x in A.cuales:
        L = libro(*((1728, 972) if A.ancha else (864, 1728))); L.sc.cycles.samples = max(A.muestras, 14); h = Hoja(x, getattr(hojas, x), A.ancha); espiral_(); s = sol_de(h, 0, A.ancha, 1); con_luces(h, s.pose('cierra', 0)); corre('quieta', [(ORDEN.index(x), 0)], lambda v: None, L)
elif A.que == 'pueblo':
    L = libro(); h = Hoja('blanca', hojas.blanca, A.ancha); T = hojas.pueblo(A.ancha); bpy.context.view_layer.update(); espiral_(); s = sol_de(h, 0, A.ancha); s.pose('cierra', 0); M = [o.matrix_world.copy() for o in T]
    eje = cuelga(bpy.data.objects.new('EjeP', None))
    for o in T: o.parent = eje
    def en(t):
        for o, m in zip(T, M):
            u = tramo(t, o['sale'], o['sale'] + .42); f = 90 * (1 - (1 - u) ** 3 * math.cos(u * 7.2)) if u > 0 else 0 # se para, se pasa tantito y se asienta
            f = max(f, 0); c, z = math.cos(math.radians(f)), math.sin(math.radians(f)); o.matrix_parent_inverse = Matrix(((1, 0, 0, 0), (0, 1, -c, 0), (0, 0, z, 0), (0, 0, 0, 1))); o.matrix_basis = m; o.hide_render = u <= 0
    lista = [(int(float(v) * 100), float(v)) for v in A.prueba.split(',')] if A.prueba else [(i, i / (A.cuadros - 1)) for i in range(A.de, A.cuadros, A.cada)]
    corre('pueblo', lista, en, L)
