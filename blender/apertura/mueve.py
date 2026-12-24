"""Qué hace cada cosa en cada cuadro. 24 por segundo."""
import numpy as np, math, os, cv2
from nido import P0, MURO, CX, CZ, ESC, OSC, N as NP
from rutas import S, LETRAS; FPS=24; MARCO=(-3.5,3.5,-.2,6.8); ULTIMO=182; ANTES=.45 # medio segundo casi a oscuras: primero se oye venir
T_QUIETO=ANTES+2.62; T_VE=T_QUIETO+.62; T_ATRAS=T_VE+.62; T_MUERDE=T_ATRAS+.74; T_FUERA=T_MUERDE+.17 # se asienta, ve el cable, se echa para atrás, muerde y se va la luz
def suave(x): x=min(1,max(0,x)); return x*x*(3-2*x)
def corre(t):
    """Cuánto le falta al foco para llegar a su lugar. Entra rodando por la izquierda, se pasa, regresa y se va quedando."""
    t=t-ANTES
    if t<0: return -6.4+9.0*t
    w,z=4.9,.30; wd=w*math.sqrt(1-z*z); x0,v0=-6.4,9.0; A=x0; B=(v0+z*w*x0)/wd; return math.exp(-z*w*t)*(A*math.cos(wd*t)+B*math.sin(wd*t))*(1-suave((t-1.9)/.70))
def ruido(t,s,f=1.0): return sum(math.sin(t*f*a+s*b)*c for a,b,c in ((1.9,1.7,.5),(3.7,2.9,.28),(7.3,4.1,.12),(13.1,5.3,.05)))
def eje_(d): g=max(-.62,min(.62,.17*d)); return np.array((math.sin(g),math.cos(g),.105)) # de la rosca al vidrio: rueda de lado, y como es de pera, dando la vuelta
def foco(t): d=corre(t); return P0+np.array((d,-.05*min(d*d,9),0)),d
def cable(f):
    t=f/FPS; p,d=foco(t); e=eje_(d); s=p-e*1.26; s[2]=.20
    Q=[s,s-e*.34+np.array((.02,0,-.13)),(p[0]*.72+.62,p[1]-2.05,.034),(1.55+.10*d*(d>-3),-3.9,.034),(1.98,-2.45,.034),(1.34,-1.15,.034),(1.13,.30,.034),(1.38,1.62,.045),(1.60+.006*d,2.42,.62),(1.62+.012*d,2.58,1.8),(1.62+.008*d,2.60,3.6),(1.60,2.62,8.0)]
    P=[np.array(x,float) for x in Q]; P=[2*P[0]-P[1]]+P+[2*P[-1]-P[-2]]; r=[]
    for i in range(1,len(P)-2):
        for u in np.linspace(0,1,26,endpoint=False): a,b,c,g=P[i-1:i+3]; r.append(.5*(2*b+(c-a)*u+(2*a-5*b+4*c-g)*u*u+(3*b-a-3*c+g)*u**3))
    r=np.array(r+[P[-2]]); r[:,2]=np.maximum(r[:,2],.034); return r
BASE=np.array((1.85,-9.25,4.05)),np.array((-.12,.55,.02)),np.array((-.02,.9,1.24)),np.array((.02,.8,.18))
def tiembla_(t): # la mano nomás gira la cámara: así lo quieto se puede volver a encuadrar después
    g=.35 if T_MUERDE<t<T_MUERDE+.35 else 0; return (ruido(t,4,1.0)*.0062+ruido(t*9,6)*.006*g,ruido(t,5,1.1)*.0056+ruido(t*9,7)*.006*g,math.radians(.5*ruido(t,8,.8)))
def estado(f):
    t=f/FPS; p,d=foco(t); m=t>=T_QUIETO; luz=1.0; brasa=0.0
    if t>T_MUERDE: luz=.42 if t<T_MUERDE+.05 else 1.12 if t<T_MUERDE+.10 else .25 if t<T_FUERA else 0.0
    if t>=T_FUERA: brasa=max(0,math.exp(-(t-T_FUERA)/.22)-.02)
    a=suave((t-ANTES-.7)/(T_QUIETO-ANTES-.7)); cam=BASE[0]+BASE[1]*a; mira=BASE[2]+BASE[3]*a
    cerca,lejos=np.linalg.norm(np.array((-.2,-.1,1.0))-cam),np.linalg.norm(np.array((-.2,MURO,2.0))-cam); u=t-ANTES-1.45; fo=suave(u/.50); foca=cerca+(lejos-cerca)*fo+.12*math.sin((u-.5)*9)*math.exp(-max(0,u-.5)*6)*(u>.5)
    e=eje_(d); return dict(foco=p,eje=tuple(e),rueda=d/.30,luz=luz,brasa=brasa,mascara=1 if m else None,cam=tuple(cam),mira=tuple(mira),tiembla=tiembla_(t),lente=46,foca=float(foca),f=.42,expo=1.0,d=d)
# ── La sombra viva ──
R=2048
def a_px(x,z): return (x-MARCO[0])/(MARCO[1]-MARCO[0])*R,(MARCO[3]-z)/(MARCO[3]-MARCO[2])*R
def mascara(f,suelta=False):
    t=f/FPS; r=S+'mascaras/%04d.png'%f; os.makedirs(S+'mascaras',exist_ok=True)
    sil=cv2.imread(S+'silueta.png',0); osc=cv2.imread(S+'oscuro.png',0)
    k=ESC/(MARCO[1]-MARCO[0])*R/NP; ox,oy=a_px(CX-ESC/2,CZ+ESC/2)
    at=suave((t-T_ATRAS)/.42); mu=suave((t-(T_MUERDE-.115))/.115); ti=math.exp(-((t-T_VE)/.05)**2)*1.2-math.exp(-((t-T_VE-.13)/.05)**2)*.7
    ang=ti+13.5*at*(1-mu)-9.5*mu*(1 if t<T_FUERA+9 else 0)+(.5*math.sin(t*2.1) if t>T_VE else 0)*(1-at); dx=(-.20*at*(1-mu)+.50*mu); dz=(.10*at*(1-mu)-.20*mu); es=1+.03*at*(1-mu)
    px,py=.20*NP,.62*NP; c,s=math.cos(math.radians(ang))*k*es,math.sin(math.radians(ang))*k*es; X,Y=ox+px*k+dx/(MARCO[1]-MARCO[0])*R,oy+py*k-dz/(MARCO[3]-MARCO[2])*R
    M=np.float32([[c,s,X-(c*px+s*py)],[-s,c,Y-(-s*px+c*py)]]); o=osc.copy()
    ve=suave((t-T_VE-.10)/.10) # la pupila se le va hacia el cable
    if ve>0: pu=cv2.imread(S+'pupila.png',0); o=cv2.max(o,pu); q=cv2.warpAffine(pu,np.float32([[1,0,ve*.062*NP],[0,1,ve*.004*NP]]),(NP,NP)); o=cv2.subtract(o,q)
    m=cv2.warpAffine(o,M,(R,R),flags=cv2.INTER_AREA if k<1 else cv2.INTER_LINEAR)
    # la sombra del cable: la misma del cable de verdad, hasta que la jalan
    P=cable((T_QUIETO+.1)*FPS); w=P0+(P-P0)*((MURO-P0[1])/np.maximum(P[:,1]-P0[1],.2))[:,None]; g=.034*(MURO-P0[1])/np.maximum(P[:,1]-P0[1],.2); ok=(P[:,1]>-.6)&(w[:,2]>.0)&(w[:,2]<7.6); w=w[ok]; g=g[ok]
    ja=suave((t-(T_MUERDE-.03))/.06); zb=1.20; w=w.copy(); w[:,0]-=ja*.34*np.exp(-((w[:,2]-zb)/.42)**2)*(1+.25*math.sin((t-T_MUERDE)*70)*(t>T_MUERDE))
    L=[a_px(x,z) for x,_,z in w]
    for i in range(len(L)-1): cv2.line(m,tuple(int(v*16) for v in L[i]),tuple(int(v*16) for v in L[i+1]),255,max(1,int(round(2*g[i]/(MARCO[1]-MARCO[0])*R))),cv2.LINE_AA,4)
    if suelta: return m
    cv2.imwrite(r,m); return r
