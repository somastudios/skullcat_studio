"""Dónde vive lo que se va haciendo. No se sube: con estos programas se vuelve a hacer."""
import glob, os
AQUI = os.path.dirname(os.path.abspath(__file__))
S = os.environ.get('APERTURA', os.path.join(AQUI, '..', 'datos', 'apertura')).rstrip('/') + '/'
LETRAS = S + 'letras/'; os.makedirs(LETRAS, exist_ok=True)
for a in glob.glob(os.path.join(AQUI, '..', '..', 'public', 'fuentes', '*.woff2')): # las letras del sitio, en un formato con el que se puede dibujar
    b = LETRAS + 'sk-' + os.path.basename(a)[:-6] + '.ttf'
    if not os.path.exists(b):
        from fontTools.ttLib import TTFont
        f = TTFont(a); f.flavor = None; f.save(b)
