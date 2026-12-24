"""La apertura completa: el ojo se cae, rueda, la sombra muerde el cable, y la luz regresa a tirones por cinco cuartos hasta que se queda a oscuras.
python apertura.py pedazo de_cuantos | --cuadros 10,60,… | --tiempos"""
import sys, os, json, math, subprocess, numpy as np, cv2
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import mueve as mv
import compone as cm
S=mv.S; W,H=1080,1920; FPS=24
# ── El tiempo, en cuadros ──
OJO=(0,75)                      # hasta que el foco se sale de cuadro
MESA=(0,int(round((mv.T_FUERA+.62)*FPS))) # la mesa, hasta un momentito después de que se va la luz
CU=[ # cuarto, cuánto dura prendido, cuánto se queda a oscuras después, y por dónde va la sombra del gato (x al empezar y al acabar)
    ('fonda',17,3),('bano',15,2),('discos',14,2),('recamara',15,4),('lluvia',24,3),('lluviag',17,9)]
T0=OJO[1]-OJO[0]; T1=T0+MESA[1]-MESA[0]; PLAN=[]; t=T1
for n,d,o in CU: PLAN.append((n,t,d,o)); t+=d+o
N=t
def suave(x): x=min(1,max(0,x)); return x*x*(3-2*x)
# ── El ojo ──
def ojo(f):
    r=S+'ojo_f/%04d.npy'%f
    if not os.path.exists(r): return np.zeros((H,W,3),np.float32)
    x=np.maximum(np.load(r).astype(np.float32),0); return np.maximum(cv2.resize(x**(1/3),(W,H),interpolation=cv2.INTER_CUBIC),0)**3
def expo_ojo(t): return 1.0
# ── Los cuartos ──
P={}
def pases(n):
    b=n.replace('lluviag','lluvia')
    if n not in P:
        q=lambda k:np.load(S+'pases/%s_%s.npy'%(b,k)).astype(np.float32) if os.path.exists(S+'pases/%s_%s.npy'%(b,k)) else None
        d=dict(L=q('LG' if n=='lluviag' else 'L'),N=q('NG' if n=='lluviag' else 'N'),P=q('P')); j=json.load(open(S+'pases/%s_camara.json'%b)); h,w=d['L'].shape[:2]; d['tam']=(w,h); X0,X1,Z0,Z1=j['marco']; d['H']=cv2.getPerspectiveTransform(np.float32([[0,0],[GW,0],[GW,GH],[0,GH]]),np.float32([[x*w,(1-y)*h] for x,y in j['esquinas']])); P.clear(); P[n]=d
    return P[n]
try: from gato_sombra import sombra, W_ as GW, H_ as GH
except Exception as e: sombra=None; GW,GH=1024,768; print('sin sombra',e)
def prende(u):
    """El foco agarra a la primera, titubea y se queda."""
    return 0 if u<0 else .75 if u<1 else .10 if u<2 else .55+.45*suave((u-2)/3)
def fino(t,s): return mv.ruido(t,s,1.0)
def cuarto(f):
    for n,a,d,o in PLAN:
        if a<=f<a+d+o: break
    d_=pases(n); u=f-a; t=f/FPS; v=prende(u) if u<d else max(0,.30-.3*(u-d))*(u-d<1); w,h=d_['tam']
    if n=='lluviag' and u<2: v=0 # en ese parpadeo se subió el gato
    I=d_['N'].copy()
    if d_['P'] is not None and sombra is not None:
        # la sombra camina sin detenerse, aunque cambie el cuarto
        p=(f-PLAN[0][1])/(PLAN[3][1]+PLAN[3][2]-PLAN[0][1]); V=0
        for k in (-.25,.25): q=p+k/(PLAN[3][1]+PLAN[3][2]-PLAN[0][1]); m=cv2.GaussianBlur(sombra(-5.2+7.6*q,.10,1.28,q*4.6),(0,0),3.2); V=V+cv2.warpPerspective(1-m,d_['H'],(w,h),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=1)*.5
        I=I+v*(np.maximum(d_['L']-d_['N']-d_['P'],0)*(.90+.10*V[...,None])+d_['P']*V[...,None])
    else: I=I+v*np.maximum(d_['L']-d_['N'],0)
    # la mano: tiembla tantito y se acerca un pelo
    z=1.0+.010*(u/(d+o)); s=1.10*z; x,y=fino(t+7,4)*7+w/2,fino(t+7,5)*7+h/2; an=.35*fino(t+7,8); M=cv2.getRotationMatrix2D((x,y),an,s*W/ (w/1.10)/s*s/1.10); M[:,2]+=np.array((W/2-x,H/2-y))
    I=np.maximum(cv2.warpAffine(np.maximum(I,0)**(1/3),M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE),0)**3; return I*(1.0+.35*math.exp(-u/2.2)*(u>1))
Yv,Xv=np.mgrid[0:H,0:W].astype(np.float32); VI=1-.20*np.clip(((Xv/W-.5)**2*1.3+(Yv/H-.5)**2)*2.2,0,1)
def cuadro(f):
    if f<T0: x=ojo(f); g=expo_ojo(f/FPS)
    elif f<T1: k=f-T0+MESA[0]; x=cm.rendido(k) if k<cm.F0 else cm.quieto(k); g=cm.expo(k/FPS)
    else: x=cuarto(f); g=1.0
    x=cm.florece(x*g,.75,1.5)*VI[...,None]; y=cm.pantalla(x).astype(np.float32); y=y+(y-cv2.GaussianBlur(y,(0,0),1.3))*.30
    r=np.random.default_rng(f*13+5); os_=1+1.6*max(0,g-1); n=cv2.GaussianBlur(r.normal(0,1,(H,W)).astype(np.float32),(0,0),.65)*1.5; c=cv2.resize(r.normal(0,1,(H//3,W//3,3)).astype(np.float32),(W,H),interpolation=cv2.INTER_LINEAR); k=.013*os_*(.45+.75*np.sqrt(np.clip(1-y.mean(-1,keepdims=True),0,1)))
    e=suave((N-f)/7); return np.clip((y+n[...,None]*k+c*k*.55)*e,0,1)
if __name__=='__main__':
    if sys.argv[1]=='--tiempos': print(json.dumps(dict(cuadros=N,dura=round(N/FPS,2),mesa=round(T0/FPS,3),cuartos=round(T1/FPS,3),plan=[(n,round(a/FPS,2),round(d/FPS,2)) for n,a,d,o in PLAN]))); sys.exit()
    if sys.argv[1]=='--cuadros':
        for f in sys.argv[2].split(','): cv2.imwrite(S+'ap_%s.jpg'%f,(cuadro(int(f))[...,::-1]*255+.5).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,90]); print('cuadro',f,flush=True)
        sys.exit()
    yo,de=int(sys.argv[1]),int(sys.argv[2]); a,z=N*yo//de,N*(yo+1)//de; p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','24','-i','-','-c:v','libx264','-preset','fast','-crf','12','-pix_fmt','yuv420p',S+f'a{yo}.mp4'],stdin=subprocess.PIPE)
    for f in range(a,z): p.stdin.write((cuadro(f)*255+.5).astype(np.uint8).tobytes())
    p.stdin.close(); p.wait(); print('listo',yo,a,z)
