"""El revelado: de tres luces sin color a una foto. La misma cuenta que src/cuaderno/tinte.js, para que lo que se ve aquí sea lo que sale allá.

Un cuadro guarda cuánta luz hay (T) y de quién es: qué parte es de la lámpara que llega (u) y qué parte de la luna (v).
Se guarda casi en gris, y así cualquier video lo aguanta sin perder detalle:  R = T·(1 − u/2)   G = T   B = T·(1 − v/2)
"""
import numpy as np

S, P = .28, .80 # la curva: una pared a media luz cae en medio, el plástico prendido casi arriba, y el hilo del foco nunca se quema de golpe
LUNA_G = 1.6
def t_de(l): l = np.maximum(l, 0); return (l / (l + S)) ** P
def l_de(t): q = np.clip(t, 0, .9995) ** (1 / P); return S * q / (1 - q)

PASOS = (0, .15, .35, .60, .80, .93, 1.0)
RAMPAS = { # leídas de las fotos del estudio
    'naranja': ((4, 1, 1), (48, 7, 2), (126, 26, 2), (212, 60, 7), (250, 106, 18), (255, 158, 52), (255, 228, 156)),
    'blanco': ((5, 3, 2), (42, 23, 11), (110, 70, 34), (194, 142, 78), (239, 200, 138), (253, 231, 182), (255, 249, 230)),
    'rosa': ((5, 2, 2), (46, 16, 13), (120, 44, 34), (194, 92, 74), (234, 146, 120), (251, 198, 164), (255, 239, 210)),
    'purpura': ((4, 2, 4), (36, 12, 28), (96, 34, 66), (160, 72, 108), (210, 122, 146), (241, 180, 172), (255, 233, 194)),
    'azul': ((3, 3, 6), (22, 25, 40), (66, 76, 102), (134, 152, 180), (188, 206, 226), (225, 236, 243), (255, 249, 231)),
    'gris': ((4, 3, 2), (38, 21, 8), (100, 62, 24), (170, 118, 52), (217, 168, 94), (243, 210, 148), (255, 241, 208)),
    'sello': ((3, 0, 1), (40, 4, 6), (104, 12, 16), (176, 24, 28), (220, 52, 48), (240, 112, 100), (255, 200, 188)),
    'luna': ((1, 2, 6), (8, 13, 33), (22, 37, 78), (54, 84, 142), (106, 142, 198), (172, 201, 237), (236, 245, 255)),
}
# De día manda el papel: lo que le da el sol y lo que le da el cielo tienen cada uno su color, y al plástico se le pone el de su muestra
RAMPAS |= {
    'dia': ((0, 0, 0), (46, 28, 17), (116, 82, 54), (202, 164, 116), (246, 224, 184), (254, 243, 218), (255, 252, 242)),
    'sombra': ((0, 0, 0), (18, 19, 26), (54, 56, 68), (116, 118, 134), (166, 170, 188), (208, 214, 228), (240, 244, 252)),
}
def plastico(h):
    """La rampa de un plástico apagado, desde el color de su muestra."""
    c = np.array([int(h[i:i+2], 16) for i in (1, 3, 5)], float); b = np.array([255, 250, 240.]); return tuple(tuple(np.minimum(c * k * (1 - m) + b * m, 255)) for k, m in ((0, 0), (.17, 0), (.42, 0), (.80, 0), (1.04, 0), (1, .38), (1, .75)))
def de_dia(a):
    """Del render de día (rojo: sol en el papel, verde: cielo en el papel, azul: todo y además el plástico) a las tres luces de siempre, ya con su exposición."""
    s, c = a[..., 0], a[..., 1]; p = np.maximum(a[..., 2] - s - c - .015 * (s + c), 0); return np.stack([s * 1.7, p * 1.6, c * 1.5 / LUNA_G], -1)
def _lin(c): c = np.asarray(c, float) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def _srgb(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
def rampa(t, cual):
    C = np.asarray(RAMPAS[cual], float) / 255 # se mezcla como se ve, no como se mide: así los pasos quedan parejos
    return _lin(np.stack([np.interp(t, PASOS, C[:, i]) for i in range(3)], -1) * 255)

def empaca(a):
    """De las tres luces del render a lo que se guarda en el video."""
    l = a[..., 0] + a[..., 1] + a[..., 2] * LUNA_G; T = t_de(l); u = a[..., 1] / np.maximum(l, 1e-6); v = a[..., 2] * LUNA_G / np.maximum(l, 1e-6)
    return np.stack([T * (1 - u / 2), T, T * (1 - v / 2)], -1)
def desempaca(e):
    T = np.maximum(e[..., 1], 1e-4); u = np.clip(2 * (1 - e[..., 0] / T), 0, 1); v = np.clip(2 * (1 - e[..., 2] / T), 0, 1); l = l_de(T)
    return l * np.clip(1 - u - v, 0, 1), l * u, l * v
def revela(e, ca, cb='naranja', luna=1.0, prende=(1.0, 1.0)):
    a, b, c = desempaca(e)
    x = 1 - (1 - rampa(t_de(a * prende[0]), ca)) * (1 - rampa(t_de(b * prende[1]), cb)) * (1 - rampa(t_de(c * luna), 'luna'))
    return _srgb(x)
def papel_de(cual):
    """Lo que una lámpara le deja al papel: una parte es de su color y la otra es del foco. Por eso ella se distingue de lo que alumbra."""
    n = 'papel ' + cual
    if n not in RAMPAS: RAMPAS[n] = tuple(tuple(round(v * .58 + b * .42) for v, b in zip(c, w)) for c, w in zip(RAMPAS[cual], RAMPAS['blanco']))
    return n
def revela_hoja(a, color, luna=.12, prende=1.0):
    """Una hoja, de sus tres luces a cómo se ve en la página: rojo lo que la lámpara le da al papel, verde ella misma, azul la luna."""
    p = lambda i, k, c: 1 - rampa(t_de(a[..., i] * k), c)
    return _srgb(1 - p(0, prende, papel_de(color)) * p(1, prende, color) * p(2, LUNA_G * luna, 'luna'))
def guarda(c, ruta, grano=.010, semilla=1, calidad=92):
    from PIL import Image
    r = np.random.default_rng(semilla); c = c + r.normal(0, 1, c.shape[:2])[..., None] * grano * (.3 + c.mean(-1, keepdims=True))
    im = Image.fromarray((np.clip(c, 0, 1) * 255 + .5).astype(np.uint8)); im.save(ruta, quality=calidad) if ruta.endswith('.jpg') else im.save(ruta)
