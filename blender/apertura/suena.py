"""La pista de sonido de los videos: los mismos ruidos que hace la página (sonido.js), pero calculados aquí, puestos en su segundo exacto.
python suena.py guion.json salida.wav duracion"""
import sys, json, numpy as np
from scipy.signal import butter, sosfilt, lfilter
from scipy.io import wavfile
R=48000; rng=np.random.default_rng(7)
class Pista:
    def __init__(s,d): s.n=int(d*R)+R; s.x=np.zeros((s.n,2),np.float32)
    def pon(s,t,y,g=1.0,pan=0.0):
        i=int(t*R)
        if i<0: y=y[-i:]; i=0
        y=y[:max(0,s.n-i)]; a=(pan+1)*np.pi/4; s.x[i:i+len(y),0]+=y*g*np.cos(a)*1.414; s.x[i:i+len(y),1]+=y*g*np.sin(a)*1.414
def ruido(d): return rng.standard_normal(int(d*R)).astype(np.float32)
def banda(y,a,b,o=2): return sosfilt(butter(o,[a/(R/2),min(.99,b/(R/2))],'band',output='sos'),y)
def bajo(y,a,o=2): return sosfilt(butter(o,a/(R/2),output='sos'),y)
def env(n,at,de,p=1.0): t=np.arange(n)/R; return np.minimum(1,t/max(at,1e-4))*np.exp(-np.maximum(0,t-at)/de)**p
def tono(hz,d,de,baja=1.0,at=.002): n=int(d*R); t=np.arange(n)/R; f=hz*baja**np.minimum(1,t/d); return np.sin(2*np.pi*np.cumsum(f)/R)*env(n,at,de)
def cuarto(y,d=.9,g=.18,seed=3):
    """El eco corto de un cuarto con madera."""
    r=np.random.default_rng(seed); n=int(d*R); ir=np.stack([r.standard_normal(n),r.standard_normal(n)],1)*np.exp(-np.arange(n)/R/(d/5.5))[:,None]; ir=np.stack([bajo(ir[:,k],3800) for k in (0,1)],1); ir/=np.sqrt((ir**2).sum(0))
    from scipy.signal import fftconvolve; return y+g*np.stack([fftconvolve(y[:,k],ir[:,k])[:len(y)] for k in (0,1)],1)
def barrido(d,a,b,at,de,q=.55):
    """Papel que pasa: ruido por una rendija que se va abriendo."""
    n=int(d*R); y=ruido(d); out=np.zeros(n); N=24; h=n//N
    for k in range(N+1):
        c=a*(b/a)**(k/N); w=np.zeros(n); i0,i1=max(0,(k-1)*h),min(n,(k+1)*h); w[i0:i1]=np.hanning(i1-i0) if i1-i0>1 else 0; out+=banda(y,c*(1-q*.6),c*(1+q),1)*w
    return out*env(n,at,de)
def golpe_sello(): 
    y=np.zeros(int(1.0*R)); a=tono(118,.5,.085,.42); y[:len(a)]+=a*1.5; b=bajo(ruido(.18),900)*env(int(.18*R),.001,.022); y[:len(b)]+=b*1.6; c=tono(212,.3,.04,.8); y[:len(c)]+=c*.35; k=banda(ruido(.05),1400,5200)*env(int(.05*R),.0005,.006); y[:len(k)]+=k*.5; return y
def despega(): y=barrido(.34,900,2600,.14,.07); return y
def clic(alto=1.0): 
    y=np.zeros(int(.16*R)); 
    for t,h,g in ((0,2100,1.0),(.0045,3300,.6),(.031,1250,.7)): a=tono(h*alto,.03,.0035)+.5*banda(ruido(.03),2000,7000)*env(int(.03*R),.0003,.003); i=int(t*R); y[i:i+len(a)]+=a*g
    return y
def zumba(d,g=1.0): # el foco se prende: un zumbido que se asoma y se va
    n=int(d*R); t=np.arange(n)/R; y=np.sin(2*np.pi*120*t)+.35*np.sin(2*np.pi*240*t)+.12*np.sin(2*np.pi*360*t); return y*env(n,.03,d/3.2)*g
def hoja(x=1.0): # la hoja gruesa se levanta, cruje y se asienta
    y=np.zeros(int(1.4*R)); a=barrido(.62,420*x,1750*x,.24,.13); y[:len(a)]+=a*1.05; b=barrido(.5,2600*x,5200*x,.16,.10,.4); i=int(.05*R); y[i:i+len(b)]+=b*.22
    for _ in range(9): i=int((.08+.5*rng.random())*R); c=banda(ruido(.012),1500,6500)*env(int(.012*R),.0004,.0022); y[i:i+len(c)]+=c*(.10+.25*rng.random())
    i=int(.60*R); g=tono(92*x,.22,.035,.6)+.5*bajo(ruido(.22),600)*env(int(.22*R),.001,.02); y[i:i+len(g)]+=g*.55; return y
def imprime(d,x=1.0): # la impresora: motorcitos que cantan mientras crece
    n=int(d*R); t=np.arange(n)/R; y=np.zeros(n); pasos=[0,3,7,5,10,7,12,14]; m=int(.072*R)
    for k in range(n//m): h=310*x*2**(pasos[k%8]/12); s=slice(k*m,min(n,(k+1)*m)); u=t[s]-t[k*m]; y[s]+=np.sign(np.sin(2*np.pi*h*u))*.35*np.minimum(1,np.minimum(u/.006,(m/R-u)/.006)); 
    return bajo(y,1500)*np.sin(np.pi*np.clip(t/d,0,1))**.7
def grillo(d): 
    n=int(d*R); t=np.arange(n)/R; y=np.zeros(n); k=0.0
    while k<d:
        for q in range(3): i=int((k+q*.047)*R); m=int(.034*R); u=np.arange(m)/R; s=np.sin(2*np.pi*4350*u)*np.hanning(m)*np.sin(2*np.pi*55*u)**2; y[i:i+m]+=s[:max(0,n-i)]
        k+=.62+.25*rng.random()
    return y
def pajaros(d):
    y=np.zeros(int(d*R))
    for t,h,b,g in ((.25,3300,1.32,1),(.36,4100,.8,.9),(.46,3500,1.28,1),(.95,2700,1.4,.45),(1.06,3500,.78,.45),(1.36,3400,1.3,.8),(1.46,4200,.76,.8),(1.95,3700,1.2,.5),(2.05,3000,1.35,.5)):
        if t+.12<d: a=tono(h,.11,.035,b,.012); i=int(t*R); y[i:i+len(a)]+=a*g
    return y
def cama(d,hz=(55,82.4,110,164.8),sube=3.0):
    """Un colchón muy bajito, para que el silencio no sea un hueco."""
    n=int(d*R); t=np.arange(n)/R; y=np.zeros((n,2))
    for k,h in enumerate(hz):
        for c in (0,1): f=h*(1+(.0016 if c else -.0016)*(1+k%2)); y[:,c]+=np.sin(2*np.pi*f*t+k)*(1/(1+k*.9))*(.8+.2*np.sin(2*np.pi*(.07+.031*k)*t+k*1.7+c))
    e=np.clip(t/sube,0,1)*np.clip((d-t)/1.6,0,1); return y*e[:,None]
def arma(G,dur):
    P=Pista(dur); vueltas=0; pasos_pel=[]
    noche=grillo(dur); amb=bajo(ruido(dur),320)
    P.pon(0,noche[:int(dur*R)],.010,-.55); P.pon(0,amb*np.clip(np.arange(len(amb))/R/1.2,0,1),.020)
    c=cama(dur); P.x[:len(c)]+=c*.021
    for t,que,d,x in G:
        if que=='peli':
            k=d/267
            P.pon(t+.02,barrido(.26,300,900,.2,.05),.25); P.pon(t+14*k,golpe_sello(),.62); P.pon(t+22*k,despega(),.34)
            for i in range(5): u=t+(52+i*20)*k; P.pon(u,clic(1+.06*i),.30,(-1)**i*.25); P.pon(u+.03,zumba(.42),.07,(-1)**i*.25); P.pon(u,barrido(.16,500,1500,.02,.05),.12)
            P.pon(t+(152+16)*k,hoja(.82),.62); P.pon(t+(152+48)*k,imprime(.85),.035); P.pon(t+(152+72)*k,zumba(1.2),.05)
        elif que=='vuelta': vueltas+=1; s=.92+.04*((vueltas*3)%5); P.pon(t-.03,hoja(s),.55,.0); P.pon(t+.30,imprime(.62,2**(((vueltas*5)%7)/12)),.034)
        elif que=='apaga': P.pon(t,clic(.92),.42); P.pon(t+.12,pajaros(d-.1),.045,.45); P.pon(t+.15,bajo(ruido(d),700)*env(int(d*R),.8,1.4),.030)
        elif que=='prende': P.pon(t,clic(1.05),.42); P.pon(t+.02,zumba(.6),.09)
        elif que=='pueblo':
            for i in range(13): P.pon(t+.07+i*.075+.02*rng.random(),(tono(170+38*(i%5),.09,.014,.7)+.7*banda(ruido(.09),600,2600)*env(int(.09*R),.0006,.008)),.17,-.7+1.4*((i*5)%13)/12)
        elif que=='color': P.pon(t,clic(1.2),.2); P.pon(t+.02,barrido(.5,500,2400,.2,.12),.14)
        elif que=='lapiz': y=banda(ruido(d),1700,4200)*(.55+.45*np.abs(np.sin(2*np.pi*5.3*np.arange(int(d*R))/R)))*np.sin(np.pi*np.clip(np.arange(int(d*R))/R/d,0,1))**.4; P.pon(t,y,.16)
        elif que=='sello': P.pon(t,golpe_sello(),.5)
        elif que=='toque': P.pon(t,clic(1.35),.14)
        elif que=='imprime': P.pon(t,imprime(d),.05)
    y=cuarto(P.x[:int(dur*R)]); f=np.ones(len(y)); m=int(.7*R); f[-m:]=np.linspace(1,0,m)**1.5; y=y*f[:,None]; p=np.abs(y).max(); y=np.tanh(y/p*1.25)/np.tanh(1.25)*.80; return y
# ── Lo eléctrico y el gato: nada de música, puras cosas que existen ──
def relevador(alto=1.0,rr=None):
    """Un switch viejo de los que truenan: jala la bobina, pega el fierro y rebota dos veces."""
    q=rr or rng; y=np.zeros(int(.20*R))
    def pega(t,g):
        i=int(t*R); n=int(.09*R); u=np.arange(n)/R; z=np.zeros(n)
        for h,d,k in ((610,.013,.9),(1090,.009,.8),(1840,.0065,.6),(2900,.0045,.45)): z+=k*np.sin(2*np.pi*h*alto*(1+.08*(q.random()-.5))*u+q.random()*6)*np.exp(-u/d)
        z+=1.1*banda(q.standard_normal(n),700,5200)*np.exp(-u/.0026)+1.5*np.sin(2*np.pi*152*alto*u)*np.exp(-u/.024); y[i:i+n]+=z*g
    n=int(.03*R); y[:n]+=.35*banda(q.standard_normal(n),1200,6500)*np.exp(-np.arange(n)/R/.0013); pega(.0072,1.0); pega(.0072+.0125+.004*q.random(),.30); pega(.0072+.0215+.004*q.random(),.12); return y
def tubo(d,rr=None,arranca=.06):
    """Un tubo que agarra: chisporrotea tantito y se queda zumbando a 120. Cada uno trae su propio tono de fierro."""
    q=rr or rng; n=int(d*R); u=np.arange(n)/R; f=60*(1+.0009*(q.random()-.5)); o=np.abs(np.sin(2*np.pi*f*u+q.random()*3))**.45; o-=o.mean(); a=300+900*q.random(); y=.8*bajo(o,420)+.75*banda(o,a,a*2.1)+.10*banda(o,2200,5200)
    ch=banda(q.standard_normal(n),2600,8200)*(np.sin(2*np.pi*120*u)>.25)*np.exp(-u/arranca); return (y*np.minimum(1,u/.012)*(1+1.4*np.exp(-u/.05))+.55*ch)
def ronroneo(d,rr=None,entra=.35):
    """Pulsos cortos a unos 26 por segundo; al sacar el aire suena más grave y más fuerte que al meterlo."""
    q=rr or rng; n=int(d*R)+R; y=np.zeros(n); t=0.0
    while t<d:
        c=(t+.05)%1.52; saca=c<.86; g=np.sin(np.pi*np.clip(c/.86 if saca else (c-.93)/.59,0,1))**.45*(1.0 if saca else .55) if saca or c>.93 else 0.0; h=1.0 if saca else 1.22
        if g>0:
            m=int(.055*R); u=np.arange(m)/R; z=sum(k*np.sin(2*np.pi*f*h*(1+.03*q.standard_normal())*u+q.random()*.7)*np.exp(-u/dd) for f,dd,k in ((88,.016,1.0),(176,.013,.95),(292,.010,.8),(455,.0075,.55),(730,.005,.30)))+.55*banda(q.standard_normal(m),240,1500)*np.exp(-u/.006); i=int(t*R); y[i:i+m]+=z*np.minimum(1,u/.0022)*g*(.86+.28*q.random())
        t+=1/(26.2 if saca else 24.3)*(1+.035*q.standard_normal())
    y=y[:int(d*R)]; u=np.arange(len(y))/R; return bajo(y,1500)*np.minimum(1,u/entra)
if __name__=='__main__':
    G=json.load(open(sys.argv[1])); D=float(sys.argv[3]); y=arma(G,D); wavfile.write(sys.argv[2],R,(y*32767).astype(np.int16)); print(len(y)/R,'s, pico',round(float(np.abs(y).max()),2),'rms',round(float(np.sqrt((y**2).mean())),3))
