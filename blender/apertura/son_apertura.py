"""Todo el sonido de la apertura, en los mismos segundos que la imagen. python son_apertura.py [sale.wav]"""
import os, sys, math, json, subprocess, numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from rutas import S as D_
from suena import *; from scipy.io import wavfile; from scipy.signal import fftconvolve
import apertura as ap
PL={n:(a/24,d/24,o/24) for n,a,d,o in ap.PLAN}; TM=ap.T0/24; TC=ap.T1/24; D=ap.N/24; P=Pista(D+.6); r=np.random.default_rng(3); T=lambda d:np.arange(int(d*R))/R
def vidrio(d=.28,h=2350): u=T(d); return sum(np.sin(2*np.pi*h*k*u+k)*np.exp(-u/(.045/k**.6))*a for k,a in ((1,1),(1.53,.55),(2.27,.35),(3.1,.18)))
def corta(y,d,at=.004,de=.012): n=min(len(y),int(d*R)); y=y[:n].copy(); a,b=int(at*R),int(de*R); y[:a]*=np.linspace(0,1,a); y[-b:]*=np.linspace(1,0,b); return y
def balastra(d,hz=120,g=(1,.55,.30,.22,.12,.09)): # el letrero: zumba con todo y armónicos, y truena cuando titubea
    u=T(d); y=sum(a*np.sin(2*np.pi*hz*(k+1)*u+k*.7) for k,a in enumerate(g)); return y*(1+.10*np.sin(2*np.pi*9.3*u))+banda(ruido(d),2400,7600)*.10*(np.sin(2*np.pi*hz*u)>.55)
def chispazo(d=.09): u=T(d); return banda(ruido(d),1500,9000)*(np.sin(2*np.pi*120*u)>.1)*np.exp(-u/.028)+.4*tono(86,d,.03,.6)
# ── el ojo ──
CH,(C0,C1),(E0,E1),AF,CA=.20,(.66,1.34),(1.60,2.42),2.60,3.00
P.pon(0,corta(bajo(ruido(TM+.4),240),TM+.4,.12,.3),.020); P.pon(CH,chispazo(),.30); P.pon(CH+.12,chispazo(.06),.18)
u=T(CA-CH); e=np.interp(u+CH,[CH,CH+.05,CH+.12,CH+.42,C0,C1,E1,AF,AF+.05,AF+.06,CA-.17,CA],[.5,.8,.05,.35,.40,1.0,1.0,.95,.95,.35,.95,.55]); P.pon(CH,balastra(CA-CH)*e,.026)
z=barrido(C1-C0+.16,420,5200,.55,.12,.45)*(1+.6*np.sign(np.sin(2*np.pi*31*T(C1-C0+.16)))); P.pon(C0-.02,z,.22) # la luz corre por las líneas
for k in range(16): P.pon(C0+(C1-C0)*(k/16)**.9,chispazo(.03),.05+.05*r.random(),-.6+1.2*r.random())
P.pon(E0+.10,barrido(E1-E0+.12,90,520,.66,.12),.42); P.pon(E1-.02,tono(58,.5,.12,.7),.16)
P.pon(AF,vidrio(.12,3100),.10); P.pon(AF,tono(1450,.05,.007),.12); P.pon(AF+.045,vidrio(.08,3500),.04) # tic
for k in range(5): P.pon(CA-.17+k*.032,tono(1900+260*r.random(),.03,.004)+.5*vidrio(.03,3300),.05+.012*k)
P.pon(CA-.005,chispazo(.07),.26); P.pon(CA+.01,barrido(.22,1500,320,.03,.08),.10) # se zafa y se va para abajo
for t_,g_ in ((TM+.13,.24),(TM+.285,.11),(TM+.365,.055)): P.pon(t_,vidrio(.30,2050)+.0,g_*.6,-.85); P.pon(t_,tono(168,.12,.022,.7),g_*1.6,-.85) # pega en la mesa, afuera de cuadro
# ── la mesa ──
_,w=wavfile.read(D_+'son.wav'); w=w.astype(np.float32)/32767; n=int((TC-TM)*R); w=w[:n]; k=int(.10*R); w[-k:]*=np.linspace(1,0,k)[:,None]; i=int(TM*R); P.x[i:i+len(w)]+=w*.92
# ── los cuartos: cada quien suena a lo suyo, y se calla cuando se va la luz ──
def eco(y,d=.9,g=.5,s=4): q=np.random.default_rng(s); n=int(d*R); ir=q.standard_normal(n)*np.exp(-np.arange(n)/R/(d/5)); ir=banda(ir,300,4200); ir/=np.sqrt((ir**2).sum()); z=np.concatenate([y,np.zeros(n)]); c=fftconvolve(y,ir); z[:len(c)]+=g*c; return z
for n,(a,d,o) in PL.items(): P.pon(a,clic(1.0),.40); P.pon(a+.004,tono(74,.16,.035,.6),.22); P.pon(a+.05,zumba(min(.5,d)),.050); P.pon(a+d,clic(.78),.20) if n!='ventana' else P.pon(a+d,chispazo(.06),.18)
a,d,_=PL['fonda']; u=T(d); P.pon(a,corta((np.sin(2*np.pi*100*u)+.5*np.sin(2*np.pi*200*u)+.35*banda(ruido(d),300,1100))*(1+.2*np.sin(2*np.pi*7*u)),d),.036); P.pon(a+.22,corta(vidrio(.3,1750)+.6*vidrio(.3,2630),d-.24),.045,.5)
a,d,_=PL['bano']; g_=np.concatenate([tono(620,.07,.016,1.9),np.zeros(200)]); P.pon(a+.15,corta(eco(g_,.8,1.4),d-.16),.30,.3); P.pon(a+.41,corta(eco(g_*.7,.8,1.4),d-.42),.24,.3); P.pon(a,corta(bajo(ruido(d),500),d),.05)
a,d,_=PL['discos']; u=T(d); ac=sum(np.sin(2*np.pi*h*(1+.0022*np.sin(2*np.pi*1.1*u+k))*u)*np.exp(-u/.9)*(1/(1+.35*k))+.25*np.sin(4*np.pi*h*u)*np.exp(-u/.25) for k,h in enumerate((146.8,220.0,277.2,329.6,493.9))); P.pon(a+.05,corta(ac*(1-np.exp(-u/.006)),d-.05,.004,.02),.050)
cr=np.zeros(int(d*R)); [cr.__setitem__(slice(q,q+90),cr[q:q+90]+(banda(ruido(.01),1200,8000)[:90]*np.exp(-np.arange(90)/16))*r.exponential(.6)) for q in r.integers(0,len(cr)-100,26)]; P.pon(a,cr,.16)
a,d,_=PL['recamara']; [P.pon(a+q,tono(2350,.03,.0035)+.6*tono(940,.03,.006),.13*(1 if i%2 else .75),-.45) for i,q in enumerate((.10,.35,.60)) if q<d]; P.pon(a,corta(bajo(ruido(d),300),d),.03)
a0,d0,o0=PL['ventana']; a1,d1,o1=PL['ventanag']; dl=a1+d1+o1-a0+.3
# la noche en el valle: grillos, un perro lejos, y las luces del pueblo que van agarrando una por una
def grillo(d,hz,cada,fase): u=T(d); v=(u+fase)%cada; e=sum(np.exp(-((v-.012-k*.021)/.0052)**2) for k in range(4)); return np.sin(2*np.pi*hz*u+.4*np.sin(2*np.pi*31*u))*e
e=np.interp(T(dl),[0,.16,dl-.7,dl],[0,1,1,0]); P.pon(a0,(grillo(dl,4310,.43,.0)+.7*grillo(dl,4620,.51,.2))*e,.034,.35); P.pon(a0,.8*grillo(dl,4105,.47,.11)*e,.030,-.55); P.pon(a0,bajo(ruido(dl),260)*e,.045)
def ladra(d=.13,h=430): u=T(d); f=h*(1+.55*np.exp(-((u-.035)/.03)**2)); ph=np.cumsum(f)/R; return banda(sum(np.sin(2*np.pi*ph*k)/k**.8 for k in range(1,8))+.5*ruido(d),380,1900)*np.exp(-((u-.045)/.032)**2)
P.pon(a0+.62,eco(ladra(),.7,1.2),.050,-.7); P.pon(a0+.84,eco(ladra(.12,455),.7,1.2),.040,-.7)
# las cuadras van agarrando: switches lejos, cada uno en su calle, y el zumbido del pueblo que crece. Nada de música
for k in range(24): q=(k/24)**.8; y=bajo(relevador(.8+.5*r.random(),r),900+1500*r.random()); P.pon(a0+4/24+q*.80,eco(y,.35,.5),.022+.030*r.random(),float(np.clip((-1 if r.random()<.5 else 1)*(.15+q*.8),-.9,.9)))
u=T(d0); P.pon(a0,bajo(sum(tubo(d0,r) for _ in range(4)),1100)*np.clip((u-.12)/.75,0,1)**1.4*np.minimum(1,(d0-u)/.02),.045); u=T(d1); P.pon(a1,bajo(sum(tubo(d1,r) for _ in range(4)),1100)*np.minimum(1,(d1-u)/.02),.050)
for t_,g_ in ((a0+.10,.20),(a1+.05,.26)): P.pon(t_,bajo(tono(62,.7,.16,.86)+.5*tono(118,.7,.07,.9)+.25*bajo(ruido(.7),240)*env(int(.7*R),.004,.12),420),g_,.1) # el transformador de la esquina
def mrr(d=.30,a=300,b_=520): u=T(d); f=a+(b_-a)*(u/d)**1.4; ph=np.cumsum(f)/R; y=sum(np.sin(2*np.pi*ph*k)/k**1.25 for k in range(1,9))*(.55+.45*np.sin(2*np.pi*27*u))*np.sin(np.pi*np.clip(u/d,0,1))**.7; return banda(y,350,2600)
P.pon(a1+.22,mrr(),.24,-.5)
n=int((D+.3)*R); y=cuarto(P.x[:n],.5,.10,5); y=y-np.stack([bajo(y[:,k],28) for k in (0,1)],1); k=int(.25*R); y[-k:]*=np.linspace(1,0,k)[:,None]; y=y[:int(D*R)]; k=int(.05*R); y[-k:]*=np.linspace(1,0,k)[:,None]; p=np.percentile(np.abs(y),99.97); y=np.tanh(y/p*1.5)/np.tanh(1.5)*.86
wavfile.write(sys.argv[1] if len(sys.argv)>1 else D_+'apertura.wav',R,(y*32767).astype(np.int16)); e=np.abs(y).max(1); print('dura',round(D,2)); print(' '.join('%.2f'%e[int(i*R/4):int((i+1)*R/4)].max() for i in range(int(D*4))))
