"""El sonido del borrador: cada toma suena a lo que es, y la mordida deja todo en silencio."""
import sys, json, numpy as np; import os as _o; S=_o.environ.get('BOCETOS',_o.path.join(_o.path.dirname(_o.path.abspath(__file__)),'..','datos','bocetos'))+'/'
from suena import *
from scipy.io import wavfile
Q=S; G=json.load(open(Q+'guion.json')); D=G[-1][0]+G[-1][2]; P=Pista(D); r=np.random.default_rng(4)
def chispa(d=.5):
    n=int(d*R); y=np.zeros(n)
    for _ in range(26): i=int(r.random()**1.6*n*.8); m=int(.006*R); y[i:i+m]+=(banda(ruido(.006),2500,14000)*env(m,.0002,.0013))[:max(0,n-i)]*(.3+.9*r.random())
    return y
def crujido():
    y=np.zeros(int(.5*R)); 
    for t,g,h in ((0,1.3,900),(.018,1.0,1500),(.034,.8,2300),(.061,.5,1700)): b=banda(ruido(.05),h*.6,h*2.4)*env(int(.05*R),.0004,.006); i=int(t*R); y[i:i+len(b)]+=b*g
    a=tono(84,.4,.06,.5); y[:len(a)]+=a*1.7; return y
def lapiz(d): n=int(d*R); return banda(ruido(d),1500,5200)*(.35+.65*np.abs(np.sin(2*np.pi*9*np.arange(n)/R)))*np.sin(np.pi*np.linspace(0,1,n))**.4
def motor(d,h=520): n=int(d*R); t=np.arange(n)/R; return bajo(np.sign(np.sin(2*np.pi*(h+120*np.sign(np.sin(2*np.pi*22*t)))*t)),2600)*env(n,.004,d*.6)*.5
def rayos(d): n=int(d*R); t=np.arange(n)/R; return (np.sign(np.sin(2*np.pi*120*t))*.4+np.sin(2*np.pi*240*t)*.3+banda(ruido(d),3000,9000)*.25)*env(n,.006,d*.7)
def papelazo(d=.3): return barrido(d,900,4200,.03,.06)+.5*barrido(d,2500,7000,.02,.03)
def hondo(t,d,f=46): return np.sin(2*np.pi*f*np.arange(int(d*R))/R)
zu=zumba(1.7); n=len(zu); t=np.arange(n)/R; zu=(np.sin(2*np.pi*120*t)+.4*np.sin(2*np.pi*240*t)+.15*np.sin(2*np.pi*480*t))*np.clip((t-.15)/.55,0,1)**1.5
P.pon(.18,chispa(.6),.16,-.2); P.pon(.0,zu*np.clip((1.62-t)/.06,0,1),.075,-.15); P.pon(.62,clic(.8),.30,-.1)
sube=barrido(.72,180,3400,.62,.05); P.pon(.96,sube,.62); P.pon(1.53,golpe_sello(),.55)
corte=0
for a,q,d,o in G:
    if q in ('peli','entra','negro','hoja'): continue
    lado=(-1)**corte*.35; corte+=1; P.pon(a,banda(ruido(.02),1800,9000)*env(int(.02*R),.0003,.0025),.20,lado) # el diafragma de cada toma
    P.pon(a,tono(196*2**([0,0,7,0,3,0,10,7][corte%8]/12)*.5,.13,.045,.92),.17,0) # y un pulso abajo, que las amarra
    if q=='lino' and o.get('golpe'): P.pon(a,golpe_sello(),.80)
    elif q in ('lino','linolampara'): P.pon(a,golpe_sello()[:int(.22*R)],.32,lado)
    elif q=='periodico': P.pon(a,papelazo(.34 if d>.2 else .1),.42,lado)
    elif q=='pluma': P.pon(a,lapiz(max(.07,d)),.50,lado)
    elif q in('hilo','hilocerca'): P.pon(a,motor(max(.06,d),430+90*(corte%4)),.12,lado)
    elif q=='radio': P.pon(a,rayos(max(.06,d)),.16,lado)
    elif q.startswith('f:'): P.pon(a,clic(1+.09*(corte%5)),.26,lado)
    elif q=='cable' and d<.4: P.pon(a,zumba(.25),.10)
c=[x for x in G if x[1]=='cable'][-1][0]; f=int(.57*R); tt=np.arange(f)/R; P.pon(c,(np.sin(2*np.pi*120*tt)+.5*np.sin(2*np.pi*240*tt))*np.where((tt>.30)&(tt<.366),.3,np.where((tt>.466)&(tt<.516),.2,1)),.085); P.pon(c+.30,chispa(.12),.14); P.pon(c+.466,chispa(.12),.16)
ng=[x for x in G if x[1]=='negro'][0][0]; P.x[int(ng*R):]=0; P.pon(ng,crujido(),1.0)
h=G[-1][0]; P.pon(h-.02,clic(.95),1.0); P.pon(h+.03,zumba(1.4),.26); y=cama(2.6,(110,164.8,220,277.2,329.6),.9); i=int(h*R); m=min(len(y),P.n-i); P.x[i:i+m]+=y[:m]*.115; P.pon(h+.2,grillo(2.3),.034,.5); P.pon(h+.35,barrido(.5,300,900,.2,.1),.05,-.4)
y=cuarto(P.x[:int(D*R)],.6,.10); a0=int(ng*R); y[a0+int(.36*R):int(h*R)-int(.02*R)]*=.12; f=np.ones(len(y)); k=int(.5*R); f[-k:]=np.linspace(1,0,k); y=y*f[:,None]; p=np.abs(y).max(); y=np.tanh(y/p*1.5)/np.tanh(1.5)*.84; wavfile.write(Q+'son.wav',R,(y*32767).astype(np.int16)); print('sonido',round(D,2),'s, pico',round(float(np.abs(y).max()),2),'rms',round(float(np.sqrt((y**2).mean())),3))
