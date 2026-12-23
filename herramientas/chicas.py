"""Las fotos en chiquito, para la que va recargada en la repisa. Uso: python3 herramientas/chicas.py   (después de agregar una foto a public/fotos)"""
import glob, os
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'fotos')
os.makedirs(os.path.join(D, 'chicas'), exist_ok=True)
total = 0
for f in sorted(glob.glob(os.path.join(D, '*.webp'))):
    i = Image.open(f).convert('RGB'); w, h = i.size; a = min(w, h * 3 / 4); b = a * 4 / 3
    i = i.crop((round((w - a) / 2), round((h - b) / 2), round((w + a) / 2), round((h + b) / 2))).resize((216, 288), Image.LANCZOS)
    o = os.path.join(D, 'chicas', os.path.basename(f)); i.save(o, quality=70, method=6); total += os.path.getsize(o)
print(f'{total / 1024:.0f} KB en total')
