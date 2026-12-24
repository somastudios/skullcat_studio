"""El borrador de la apertura: la luz siempre está en el mismo lugar y el mundo cambia a su alrededor.
python borrador.py pedazo de_cuantos   (con --mide revisa que no destelle)"""
import cv2, numpy as np, sys, os, json, subprocess, glob, math
import os as _o; S=_o.environ.get('BOCETOS',_o.path.join(_o.path.dirname(_o.path.abspath(__file__)),'..','datos','bocetos'))+'/'; Q=S; ESC=int(os.environ.get('ESC','1')); W,H=1080//ESC,1920//ESC; FPS=60; EX,EY=.402*W,.485*H; r0=np.random.default_rng(12)
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4); srgb=lambda x:np.where(x<=.0031308,x*12.92,1.055*np.maximum(x,1e-8)**(1/2.4)-.055)
Y,X=np.mgrid[0:H,0:W].astype(np.float32); RR=np.hypot(X-EX,(Y-EY))/H
def lee(p): return lin(cv2.imread(p)[...,::-1].astype(np.float32)/255).astype(np.float32)
G=lambda n:Q+'g_%s.png'%n
# de cada imagen: dónde está su luz (en fracción), a qué tamaño entra y cuánta luz del ojo le pega
def reales(): return {os.path.basename(f)[:-4]:f for f in glob.glob(Q+'real/*completa*.png')}
FOTO=reales(); DET=sorted(glob.glob(_o.path.join(_o.path.dirname(_o.path.abspath(__file__)),'..')+'/../public/fotos/*detalle*.webp'))
FTE={}
for n in ('pluma','periodico','radio','lino','hilo','cable'): FTE[n]=(G(n),(.402,.485),1.0,1.0)
for n,f in FOTO.items(): FTE['f:'+n]=(f,(.402,.485),1.0,1.0)
for i,f in enumerate(DET): FTE['d%d'%i]=(f,(.42,.50),1.35,1.0)
FTE['linolampara']=(S+'p2.png',(.50,.345),1.12,.95); FTE['hilocerca']=(S+'p3.png',(.30,.49),1.15,1.0)
C={}
def base(n):
    if n not in C:
        f,(ex,ey),k,_=FTE[n]; a=lee(f); h,w=a.shape[:2]; e=max(W/w,H/h) if n[0]!='d' or n=='d' else H/h; e=max(W/w,H/h); C[n]=(a,ex*w,ey*h,e*k)
        if len(C)>34: C.pop(next(iter(C)))
    return C[n]
def pon(n,k=1.0,g=0.0,dx=0.0,dy=0.0):
    a,ex,ey,e=base(n); e=e*k; c,s=math.cos(math.radians(g))*e,math.sin(math.radians(g))*e; M=np.float32([[c,-s,EX+dx-(c*ex-s*ey)],[s,c,EY+dy-(s*ex+c*ey)]]); return cv2.warpAffine(a,M,(W,H),flags=cv2.INTER_AREA if e<1 else cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT)
TOPE=float(os.environ.get('TOPE','.60')); PICO=float(os.environ.get('PICO','.31')); EXP=float(os.environ.get('EXP','.94')); META=(PICO*np.exp(-(RR/.17)**2)+.17*np.exp(-(RR/.40)**2)+.030).astype(np.float32)
def ojo(a,f,**k):
    """Todas las tomas las alumbra el mismo foco: cerca del ojo hay luz y lejos es de noche. Así la ráfaga cambia de cosa pero no destella."""
    l=a@np.array((.2126,.7152,.0722),np.float32); m=np.maximum(l,a.max(-1)*.42); c_=cv2.resize(m,(W*ESC//8,H*ESC//8),interpolation=cv2.INTER_AREA); c_=cv2.resize(cv2.GaussianBlur(c_,(0,0),13),(W,H),interpolation=cv2.INTER_LINEAR); g=np.clip((META*f/(c_+.012))**EXP,.10,2.3); a=a*g[...,None]*np.array(k.get('tinte',(1,.95,.86)),np.float32); l=a@np.array((.2126,.7152,.0722),np.float32); t=k.get('tope',TOPE); x=np.maximum(l-t*.6,0); return a*((np.minimum(l,t*.6)+t*.4*(1-np.exp(-x/(t*.4))))/np.maximum(l,1e-5))[...,None]
# ── La película de antes ──
def pelicula():
    if os.path.exists(Q+'peli.npy'): return np.load(Q+'peli.npy',mmap_mode='r')
    d=subprocess.run(['ffmpeg','-loglevel','error','-i',S+'vertical.mp4','-frames:v','52','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True,check=True).stdout; F=np.frombuffer(d,np.uint8).reshape(-1,1280,720,3)
    np.save(Q+'peli.npy',F); return F
PEL=pelicula()
def pupila(i):
    g=cv2.GaussianBlur(PEL[i][...,2].astype(np.float32),(0,0),6); m=np.zeros_like(g); x0,y0=(297,640) if i<44 else (330,690); yy,xx=np.mgrid[0:1280,0:720]; g=g*np.exp(-(((xx-x0)**2+(yy-y0)**2)/(2*(70 if i<44 else 150)**2))); t=g>g.max()*.72; return xx[t].mean(),yy[t].mean()
if not os.path.exists(Q+'pupila.json'): json.dump([pupila(i) if i>8 else (0,0) for i in range(52)],open(Q+'pupila.json','w'))
PU=json.load(open(Q+'pupila.json')); fijo=np.median(np.array(PU[18:40]),0)
def de_peli(t): # t en cuadros de 30
    i=min(50,int(t)); f=min(1,t-i); a=PEL[i].astype(np.float32)/255
    if f>.05:
        b=PEL[i+1].astype(np.float32)/255; ga,gb=[cv2.cvtColor((z*255).astype(np.uint8),cv2.COLOR_RGB2GRAY) for z in (a,b)]; fl=cv2.DISOpticalFlow_create(1).calc(ga,gb,None); yy,xx=np.mgrid[0:1280,0:720].astype(np.float32); a1=cv2.remap(a,xx-fl[...,0]*f,yy-fl[...,1]*f,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); b1=cv2.remap(b,xx+fl[...,0]*(1-f),yy+fl[...,1]*(1-f),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); a=a1*(1-f)+b1*f
    z=min(1,max(0,(t-40)/6)); p=(1-z)*np.array(fijo)+z*(np.array(PU[i])*(1-f)+np.array(PU[min(51,i+1)])*f if t>40 else np.array(fijo)); ke=max(1.5/ESC,EX/max(1,p[0]),(W-EX)/max(1,720-p[0]),EY/max(1,p[1]),(H-EY)/max(1,1280-p[1])); M=np.float32([[ke,0,EX-ke*p[0]],[0,ke,EY-ke*p[1]]]); return lin(cv2.warpAffine(a,M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).clip(0,1)).astype(np.float32)
# ── El guion: qué, cuántos cuadros de 60, y cómo entra ──
R=['f:'+n for n in sorted(FOTO)]; f=lambda k:next(n for n in R if k in n)
GUION=[('peli',92,{}),('entra',9,{}),('cable',15,dict(de=2.7,a=1.0)),
 (f('mod05-naranja-completa-1'),5,{}),('hilo',8,dict(g=-3)),('linolampara',9,{}),('lino',14,dict(g=-1.5,golpe=1)),(f('mod04'),5,{}),('hilocerca',6,{}),(f('mod01-rosa'),5,{}),
 ('periodico',22,dict(g=.6)),('pluma',12,dict(g=-1.4)),(f('mod02'),5,{}),('radio',11,dict(g=1.2)),(f('mod03-azul'),5,{}),('cable',5,dict(de=2.1,a=2.05)),('lino',6,dict(k=2.0,g=3)),
 ('d5',4,{}),('d1',4,{}),(f('mod05-naranja-completa-2'),4,{}),('hilo',4,dict(k=1.7,g=-4)),('d8',4,{}),('periodico',5,dict(k=1.9,g=-2)),('pluma',4,dict(k=2.1,g=2)),(f('mod03-gris'),3,{}),('radio',4,dict(k=1.8,g=-3)),('d3',3,{}),(f('mod01-gris'),3,{}),('linolampara',4,dict(k=1.5,g=2)),(f('mod04'),3,{}),('hilocerca',3,dict(k=1.3)),(f('mod05-naranja-completa-1'),3,{}),('lino',3,dict(g=2)),
 ('cable',34,dict(de=1.08,a=1.0,titila=1)),('negro',22,{}),('hoja',150,{})]
T=[]; t=0
for g in GUION: T.append((t,g)); t+=g[1]
N=t
def suave(x): x=min(1,max(0,x)); return x*x*(3-2*x)
HJ=None
def cuadro(j):
    global HJ
    de,(n,d,o)=[x for x in T if x[0]<=j][-1]; q=j-de; u=q/max(1,d-1)
    if n=='peli': return de_peli(6+q*.5)
    if n=='entra': # la cámara se mete por el ojo hasta que todo es luz
        k=1.25**(q*1.35); a=de_peli(51); a=cv2.warpAffine(a,np.float32([[k,0,EX*(1-k)],[0,k,EY*(1-k)]]),(W,H),flags=cv2.INTER_LINEAR); l=suave(u)**1.4; return a*(1-l)+np.array((1.0,.80,.50),np.float32)*l*1.0
    if n=='negro': 
        a=np.zeros((H,W,3),np.float32)
        if q<5: a+=np.exp(-(np.hypot(X-EX,Y-EY)/((30-4*q)/ESC))**2)[...,None]*np.array((1,.45,.12),np.float32)*(1-q/5)**2*.8
        return a
    if n=='hoja':
        if HJ is None: HJ=lee(Q+'frente_g.png')
        h,w=HJ.shape[:2]; k=max(W/w,H/h)*(1.055-.05*(1-(1-u)**2.2)); a=cv2.warpAffine(HJ,np.float32([[k,0,W*.56-k*w*.56],[0,k,H*.60-k*h*.60]]),(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); s=q/60; pr=s*9 if s<.05 else .07 if s<.12 else .34+.72*suave((s-.12)/.42); return a*pr
    paso=q//5; rr=np.random.default_rng(j//5*7+3); k=o.get('k',1.0)*(o['de']+(o['a']-o['de'])*(1-(1-u)**3) if 'de' in o else 1.0+.012*u); g=o.get('g',0)+rr.normal(0,.35); dx,dy=rr.normal(0,2.6,2)/ESC
    if o.get('golpe'): k*=1+.05*math.exp(-q*.75)
    late=1.0
    if o.get('titila'): late=1.0 if q<18 else .45 if q<22 else 1.0 if q<28 else .30 if q<31 else 1.05
    tinte=(1.10,.86,.56) if n in ('pluma','periodico') else (1.08,.90,.66) if n=='cable' else (1,.95,.86)
    a=ojo(pon(n,k,g,dx,dy),FTE[n][3]*late,tinte=tinte,tope=9. if o.get('titila') or de<116 else .24 if de>=242 else TOPE)
    return a
def sale(j):
    a=cuadro(j); a=np.clip(a,0,None); yy=np.linspace(-1,1,H,dtype=np.float32)[:,None]; a=a*(1-.13*yy**2)[...,None]; b=srgb(np.clip(a,0,1)).astype(np.float32); rr=np.random.default_rng(j//2); gr=rr.normal(0,1,(H//2,W//2)).astype(np.float32); gr=cv2.resize(gr,(W,H),interpolation=cv2.INTER_LINEAR); return np.clip(b+gr[...,None]*.017*(.35+b.mean(-1,keepdims=True)),0,1)
def mide():
    """¿Cuántas veces por segundo destella cada pedazo de la pantalla? Un destello: sube y baja más de 10 % de luz."""
    L=[]
    for j in range(84,N-140): b=cv2.resize(sale(j),(12,21),interpolation=cv2.INTER_AREA); L.append(lin(b)@np.array((.2126,.7152,.0722)))
    L=np.array(L); n,hh,ww=L.shape; peor=np.zeros((hh,ww),int); cu=np.zeros((n,hh,ww),int)
    for y in range(hh):
        for x in range(ww):
            v=L[:,y,x]; lo=hi=ext=v[0]; d_=0; ev=[]
            for i in range(1,n):
                if d_==0:
                    lo,hi=min(lo,v[i]),max(hi,v[i])
                    if v[i]-lo>=.10: d_,ext=1,v[i]; ev.append(i)
                    elif hi-v[i]>=.10: d_,ext=-1,v[i]; ev.append(i)
                elif (v[i]-ext)*d_>0: ext=v[i]
                elif abs(v[i]-ext)>=.10 and min(v[i],ext)<.8: d_=-d_; ext=v[i]; ev.append(i)
            ev=np.array(ev); cu[ev.astype(int),y,x]=1 if len(ev) else 0; peor[y,x]=max([((ev>=e)&(ev<e+60)).sum() for e in ev] or [0])//2
    ac=np.cumsum(np.r_[np.zeros((1,hh,ww),int),cu],0); vent=[((ac[min(n,i+60)]-ac[i])//2>3).mean() for i in range(n)]; print('área por ventana:',' '.join('%d:%.0f'%(84+i,vent[i]*100) for i in range(0,n,12) if vent[i]>.005))
    # se prueba solo: un foco que parpadea 6 veces por segundo tiene que salir
    print('pico',PICO,'exp',EXP,'tope',TOPE); print('luz de cada pedazo, de',L.min().round(3),'a',L.max().round(3)); print('destellos por segundo, el peor pedazo:',peor.max(),'| pantalla con más de 3:',round((peor>3).mean()*100,1),'%')
if __name__=='__main__':
    if '--mide' in sys.argv: mide(); sys.exit()
    json.dump([(a/FPS,g[0],g[1]/FPS,g[2]) for a,g in T],open(Q+'guion.json','w')); print(N,'cuadros',round(N/60,2),'s',len(GUION),'tomas')
    if '--hoja' in sys.argv:
        I=[cv2.resize(sale(min(N-1,a+min(g[1]-1,max(2,g[1]//2)))),(135,240),interpolation=cv2.INTER_AREA) for a,g in T]; I=I[:len(I)//2*2]; c=len(I)//2; M=np.concatenate([np.concatenate(I[:c],1),np.concatenate(I[c:],1)],0); cv2.imwrite(S+'tomas.png',(M[...,::-1]*255).astype(np.uint8)); print(M.shape); sys.exit()
    yo,de=int(sys.argv[1]),int(sys.argv[2]); a,z=N*yo//de,N*(yo+1)//de
    P=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','60','-i','-','-c:v','libx264','-preset','veryfast','-crf','14','-pix_fmt','yuv420p',Q+f'b{yo}.mp4'],stdin=subprocess.PIPE)
    for j in range(a,z): P.stdin.write((sale(j)*255+.5).astype(np.uint8).tobytes())
    P.stdin.close(); P.wait(); print('listo',yo)
