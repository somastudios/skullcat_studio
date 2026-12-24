"""Las fotos de verdad de las lámparas, acomodadas para que su foco caiga donde cae el ojo del gato."""
import cv2, numpy as np, glob, os
import os as _o; S=_o.environ.get('BOCETOS',_o.path.join(_o.path.dirname(_o.path.abspath(__file__)),'..','datos','bocetos'))+'/'; R=_o.path.join(_o.path.dirname(_o.path.abspath(__file__)),'..')+'/../public/fotos/'; W,H=1080,1920; EX,EY=.402*W,.485*H
os.makedirs(S+'real',exist_ok=True); L=[]
for f in sorted(glob.glob(R+'mod*.webp')):
    a=cv2.imread(f); g=cv2.GaussianBlur(cv2.cvtColor(a,cv2.COLOR_BGR2GRAY).astype(np.float32),(0,0),a.shape[1]*.022); y,x=np.unravel_index(np.argmax(g),g.shape); h,w=a.shape[:2]
    k=max(EX/x,(W-EX)/(w-x),EY/y,(H-EY)/(h-y))*1.01; k=max(k,1080/w*(1.0 if 'completa' in f else 1.0)); M=np.float32([[k,0,EX-x*k],[0,k,EY-y*k]]); b=cv2.warpAffine(a,M,(W,H),flags=cv2.INTER_CUBIC); n=os.path.basename(f)[:-5]; cv2.imwrite(S+'real/'+n+'.png',b); L.append((n,round(k,2),(int(x),int(y)),(w,h)))
print(L)
I=[cv2.resize(cv2.imread(S+'real/'+n[0]+'.png'),(150,267),interpolation=cv2.INTER_AREA) for n in L]; cv2.imwrite(S+'fotos.png',np.concatenate(I,1))
