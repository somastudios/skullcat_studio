"""El gato que se mueve: puros recortes de la hoja, uno por postura, con su luz y su sombra de verdad.
python anima.py cual ancho alto muestras carpeta [cuadros]      cuadros: 0,3,12 para probar"""
import os, sys
_a=sys.argv[:]; sys.argv=['rinde.py',*_a[1:6]]
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'rinde.py')).read().split("if __name__=='__main__':")[0])
import math
BASE=dict(I.get('gato',{})); POSE=BASE.get('pose','anda'); C0=BASE.get('cabeza',-4 if POSE=='anda' else 0); K0=BASE.get('cola',.22); P0=BASE.get('paso',.14); BRIO=dict(anda=1.9,sentado=3.0,colgado=1.8,asoma=1.0)[POSE]; ESC=BASE.get('escala',.60)
QUIETO=20; N=32 # veinte de estar, y doce de jalar el cable: a doce por segundo, como la sombra de la apertura
JALA=[(-4,.015,-.012,0,.01),(-9,.034,-.030,-6,.02),(6,-.030,.018,14,-.03),(17,-.078,.052,20,-.08),(21,-.092,.064,22,-.11),(16,-.078,.054,14,-.10),(20,-.090,.062,18,-.11),(15,-.074,.050,10,-.09),(18,-.084,.056,8,-.09),(8,-.040,.026,0,-.05),(-3,.012,-.010,-8,-.01),(1,0,.004,-3,0)] # giro de la cabeza, a dónde la estira, la oreja y el paso
def postura(k):
    t=k/QUIETO*2*math.pi
    if k<QUIETO: g=dict(cabeza=C0+3.4*math.sin(t+.9)+1.2*math.sin(2*t),hx=.014*math.sin(t+.4),hy=.018*math.sin(t+1.3),oreja={12:-16,13:-24,14:-10}.get(k,0),cola=K0+k/QUIETO,brio=BRIO); r=3.6*math.sin(t); dz=.030*math.sin(t+.6); pa=0
    else: a,hx,hy,o,pa=JALA[k-QUIETO]; g=dict(cabeza=C0+a,hx=hx,hy=hy,oreja=o,cola=K0+(k-QUIETO)/12*2,brio=BRIO*1.35); r=(-a)*.42; dz=hy*1.6
    if POSE=='anda': g['paso']=P0+pa
    return g,(r if POSE=='colgado' else 0),(dz if POSE=='asoma' else 0)
MED=dict(anda=((1.86,1.235),(2.13,1.02)),sentado=((1.16,1.42),(1.44,1.20)),colgado=((1.26,1.17),(1.53,.95)),asoma=((.95,.62),(1.22,.42)))[POSE]
def pon_gato(k):
    global g_,CA
    quita('Gato jala','Cable'); p,roll,dz=postura(k); B={**BASE,**p}; B['z']=B.get('z',0.0)+dz; g,b0=gato2(**B)
    # el hocico va con la cabeza
    (cx,cz),(bx,bz)=MED; a=math.radians(p['cabeza']-C0); vx,vz=bx-cx,bz-cz; nx=cx+p['hx']+vx*math.cos(a)-vz*math.sin(a); nz=cz+p['hy']+vx*math.sin(a)+vz*math.cos(a); x0=b0[0]-bx*ESC; z0=b0[2]-bz*ESC; boca=[x0+nx*ESC,b0[1],z0+nz*ESC]
    if roll: # colgado se mece de las manos
        bpy.context.view_layer.update(); piv=Vector((x0+.92*ESC,b0[1]+.03,z0+1.86*ESC)); R_=Matrix.Translation(piv)@Matrix.Rotation(math.radians(roll),4,'Y')@Matrix.Translation(-piv); g.matrix_world=R_@g.matrix_world; q=R_@Vector(boca); boca=[q.x,q.y,q.z]
    g_=g; CA=cable2(tuple(boca),I.get('cae')); return boca
def marco():
    """La caja donde se mueve todo: el gato en todas sus posturas, lo de arriba del cable y su sombra."""
    X=[];Y=[]
    for k in (0,5,10,15,21,24,26):
        b=pon_gato(k); bpy.context.view_layer.update()
        for v in g_.bound_box: p=en_foto(g_.matrix_world@Vector(v)); X.append(p[0]); Y.append(p[1])
        p=en_foto(b); X.append(p[0]+.012)
    ax=1.0 if not AN else w/h/ .6806/ (w/h) # nada: la misma holgura en las dos
    return [max(0,min(X)-(.075 if not AN else .035)),max(0,min(Y)-.012),min(1,max(X)+(.030 if not AN else .016)),min(1,max(Y)+.030)]
caja_=marco(); x0,y0,x1,y1=caja_; x0=math.floor(x0*w/2)*2; x1=math.ceil(x1*w/2)*2; y0=math.floor(y0*h/2)*2; y1=math.ceil(y1*h/2)*2; W_,H_=x1-x0,y1-y0
R=sc.render; R.use_border=True; R.use_crop_to_border=True; R.border_min_x=x0/w; R.border_max_x=x1/w; R.border_min_y=1-y1/h; R.border_max_y=1-y0/h; R.use_persistent_data=True; sc.cycles.samples=m; sc.cycles.use_denoising=True
json.dump(dict(caja=[x0,y0,W_,H_],de=[w,h],n=N,quieto=QUIETO),open(SALE+cual+'.gato.json','w')); print('caja',cual,x0,y0,W_,H_,'de',w,h,flush=True)
for k in ([int(q) for q in _a[6].split(',')] if len(_a)>6 else range(N)):
    r=SALE+cual+'.g%02d.npy'%k
    if os.path.exists(r): continue
    t=time.time(); pon_gato(k); x=rinde(sc,SALE+cual+'.g%d.exr'%os.getpid()); os.path.exists(SALE+cual+'.g%d.exr'%os.getpid()) and os.remove(SALE+cual+'.g%d.exr'%os.getpid()); np.save(r,x[...,:3].astype(np.float16)); print('gato',cual,k,x.shape,round(time.time()-t,1),'s',flush=True)
