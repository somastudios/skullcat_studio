"""Trae las letras del periódico (todas de licencia abierta, OFL) y convierte las del sitio para poder dibujar con ellas."""
import glob, os, subprocess
from fontTools.ttLib import TTFont
import os as _o; S=_o.environ.get('BOCETOS',_o.path.join(_o.path.dirname(_o.path.abspath(__file__)),'..','datos','bocetos'))+'/'; L=S+'letras/'; os.makedirs(L,exist_ok=True)
for p,q in (('playfair-display','900 titular'),('old-standard-tt','400 cuerpo'),('old-standard-tt','700 cuerpob'),('unifrakturcook','700 cabeza')):
    n,sale=q.split(); d=L+p; os.makedirs(d,exist_ok=True)
    if not glob.glob(d+'/package'): t=subprocess.run(['npm','pack','--silent','@fontsource/'+p],cwd=d,capture_output=True,text=True,check=True).stdout.split()[-1]; subprocess.run(['tar','xzf',t],cwd=d,check=True)
    f=TTFont(glob.glob(f'{d}/package/files/{p}-latin-{n}-normal.woff')[0]); f.flavor=None; f.save(L+sale+'.ttf')
for a in glob.glob(_o.path.join(_o.path.dirname(_o.path.abspath(__file__)),'..')+'/../public/fuentes/*.woff2'): f=TTFont(a); f.flavor=None; f.save(L+'sk-'+os.path.basename(a)[:-6]+'.ttf')
