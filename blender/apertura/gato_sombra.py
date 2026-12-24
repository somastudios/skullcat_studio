"""La sombra del gato que cruza los cuartos: el mismo cráneo de la mesa, ya con cuerpo. sombra(p, alto) da una máscara de la pared: 1 donde tapa."""
import os
import os, sys, math, numpy as np, cv2; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from PIL import Image
import os, types
if 'bpy' not in sys.modules: import bpy
from papel import figura_gato, DATOS
R=1024; MX0,MX1,MZ0,MZ1=-4,4,0,6 # la pared que ve la máscara, en decímetros
W_,H_=R,int(R*(MZ1-MZ0)/(MX1-MX0)); SELLO=np.asarray(Image.open(os.path.join(DATOS,'gato.png')).convert('L')).astype(np.uint8); SELLO=cv2.erode(SELLO,np.ones((7,7),np.uint8)) # las rayitas claras, más gordas: a este tamaño se perdían
def sombra(x,z,escala,paso,cola=.2,cabeza=-4,SS=3):
    """El gato con la punta de atrás en `x`, parado en `z`. Lo claro del cráneo deja pasar la luz."""
    sil,hoy,cal,q,_=figura_gato(pose='anda',paso=paso%1,cola=cola,cabeza=cabeza,escala=escala); k=R/(MX1-MX0)*SS; w,h=W_*SS,H_*SS; a=lambda P:np.array([((px+x-MX0)*k,h-(py+z-MZ0)*k) for px,py in P])
    m=np.zeros((h,w),np.uint8); f=lambda P,v:cv2.fillPoly(m,[np.round(a(P)).astype(np.int32)],v,cv2.LINE_AA); f(sil,255); [f(o,0) for o in hoy]; f(cal,0)
    # el dibujo del sello, girado igual que la cabeza
    g=math.radians(q['giro']); s=q['k']/1024; bx=(q['b'][0]+q['b'][2])/2/.86*1024; by=(1-(q['b'][1]+q['b'][3])/2/.86)*1024; cx,cy=a([(q['cx'],q['cy'])])[0]; c_,s_=math.cos(-g)*s*k,math.sin(-g)*s*k
    M=np.float32([[c_,-s_,cx-(c_*bx-s_*by)],[s_,c_,cy-(s_*bx+c_*by)]]); c=np.zeros((h,w),np.uint8); cv2.fillPoly(c,[np.round(a(cal)).astype(np.int32)],255,cv2.LINE_AA); d=cv2.warpAffine(SELLO,M,(w,h),flags=cv2.INTER_AREA); m=np.maximum(m,np.minimum(c,d)); return cv2.resize(m,(W_,H_),interpolation=cv2.INTER_AREA).astype(np.float32)/255
if __name__=='__main__': cv2.imwrite('sombra.png',(1-np.concatenate([sombra(-3+i*2.2,.2,1.35,i*.21) for i in range(3)],1))*255)
