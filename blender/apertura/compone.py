"""Junta la toma: hasta que el foco se queda quieto van los cuadros rendidos; de ahí en adelante la mesa es una sola foto por capas y la sombra se mueve encima.
python compone.py pedazo de_cuantos | --cuadros 74,90,118 (los deja en PNG)"""
import sys, json, math, os, subprocess, numpy as np, cv2
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import mueve as mv
S=mv.S; W,H=1080,1920; FPS=24; F0=int(math.ceil(mv.T_QUIETO*FPS)); N=mv.ULTIMO; fp=46/36*1920
def florece(c,k=.8,u=1.6):
    m=720/720*1.5; al=np.minimum(np.maximum(c-u,0),6); s=np.zeros_like(c)
    for r,q in ((5,.16),(18,.09),(60,.055),(150,.03)):
        e=max(1,int(r*m/5)); x=cv2.resize(al,(W//e,H//e),interpolation=cv2.INTER_AREA) if e>1 else al; x=cv2.GaussianBlur(x,(0,0),r*m/e); s+=q*(cv2.resize(x,(W,H)) if e>1 else x)
    return c+k*s
def pantalla(c):
    x=np.maximum(c,0); y=np.clip((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1); return np.where(y<=.0031308,y*12.92,1.055*np.power(np.maximum(y,1e-8),1/2.4)-.055)
def suave(x): x=min(1,max(0,x)); return x*x*(3-2*x)
CAPAS=None
def capas():
    global CAPAS
    if CAPAS is None:
        d=S+'quieto/'; q={k:np.load(d+k+'.npy').astype(np.float32) for k in ('A','B','C','D','E','C2')}; j=json.load(open(d+'camara.json')); h,w=q['A'].shape[:2]; P=np.float32([[x*w,(1-y)*h] for x,y in j['esquinas']]); q['Hw']=cv2.getPerspectiveTransform(np.float32([[0,0],[mv.R,0],[mv.R,mv.R],[0,mv.R]]),P); q['rebote']=q['A']-q['B']-q['E']; q['tam']=(w,h); CAPAS=q
    return CAPAS
def encuadra(t):
    x,y,z=mv.tiembla_(t); cx,sx,cy,sy,cz,sz=math.cos(y),math.sin(y),math.cos(x),math.sin(x),math.cos(z),math.sin(z)
    R=np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])@np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]]); w,h=capas()['tam']
    A=np.array([[1/fp,0,-W/2/fp],[0,-1/fp,H/2/fp],[0,0,-1]]); B=np.array([[-fp,0,w/2],[0,fp,h/2],[0,0,1]]); return B@R@A # de la pantalla a la foto quieta
def luz_en(t):
    e=mv.estado(t*FPS); return e['luz'],e['brasa']
def quieto(f):
    q=capas(); t=f/FPS; w,h=q['tam']; V=0; L=0; n=11 if mv.T_MUERDE-.42<t<mv.T_FUERA+.05 else 5 if t<mv.T_QUIETO+.3 else 3 # la mordida va rapidísimo: con pocas tomas se le veían las copias
    for k in range(n):
        u=f+(.5*(k+.5)/n-.25); m=cv2.GaussianBlur(mv.mascara(u,True).astype(np.float32)/255,(0,0),4.5); V=V+cv2.warpPerspective(1-m,q['Hw'],(w,h),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=1)/n; L+=luz_en(u/FPS)[0]/n
    br=luz_en(t)[1]; C=q['C2'] if t>mv.T_FUERA+.16 else q['C']; I=C+L*(q['B']-q['C'])+L*(q['rebote']*.86+q['E']*V[...,None])+br*np.maximum(q['D']-q['C'],0); M=encuadra(t); M=M/M[2,2]
    return np.maximum(cv2.warpPerspective(np.maximum(I,0)**(1/3),M.astype(np.float64),(W,H),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE),0)**3
def rendido(f): x=np.maximum(np.load(S+'final/%04d.npy'%f).astype(np.float32),0); return np.maximum(cv2.resize(x**(1/3),(W,H),interpolation=cv2.INTER_CUBIC),0)**3
def expo(t): # el celular se tarda en acostumbrarse a la luz, y a lo oscuro
    u=t-mv.ANTES; g=1.55-.62*suave((u-.02)/.42)+.07*suave((u-.55)/.6); d=t-mv.T_FUERA; return g*(1+11*suave((d-.26)/.62) if d>0 else 1)
Yv,Xv=np.mgrid[0:H,0:W].astype(np.float32); VI=1-.20*np.clip(((Xv/W-.5)**2*1.3+(Yv/H-.5)**2)*2.2,0,1)
def cuadro(f):
    t=f/FPS; x=rendido(f) if f<F0 else quieto(f); g=expo(t); x=florece(x*g,.75,1.5)*VI[...,None]; y=pantalla(x).astype(np.float32); y=y+(y-cv2.GaussianBlur(y,(0,0),1.3))*.30
    r=np.random.default_rng(f*13+5); os_=1+min(1.3,.22*max(0,g-1)); n=r.normal(0,1,(H,W)).astype(np.float32); n=cv2.GaussianBlur(n,(0,0),.65)*1.5; c=cv2.resize(r.normal(0,1,(H//3,W//3,3)).astype(np.float32),(W,H),interpolation=cv2.INTER_LINEAR); k=.013*os_*(.45+.75*np.sqrt(np.clip(1-y.mean(-1,keepdims=True),0,1)))
    y=y+n[...,None]*k+c*k*.55; e=suave((N-1-f)/7); return np.clip(y*e,0,1)
if __name__=='__main__':
    if sys.argv[1]=='--cuadros':
        for f in sys.argv[2].split(','): cv2.imwrite(S+'c_%s.png'%f,(cuadro(int(f))[...,::-1]*255+.5).astype(np.uint8)); print('cuadro',f)
        sys.exit()
    yo,de=int(sys.argv[1]),int(sys.argv[2]); a,z=N*yo//de,N*(yo+1)//de; P=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','24','-i','-','-c:v','libx264','-preset','fast','-crf','13','-pix_fmt','yuv420p',S+f'v{yo}.mp4'],stdin=subprocess.PIPE)
    for f in range(a,z): P.stdin.write((cuadro(f)*255+.5).astype(np.uint8).tobytes())
    P.stdin.close(); P.wait(); print('listo',yo,a,z)
