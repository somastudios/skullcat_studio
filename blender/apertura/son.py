"""El sonido de la toma, como lo agarraría un celular en ese cuarto: sin música."""
import os, sys, math, numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from suena import *; import mueve as mv
from scipy.io import wavfile
D=mv.ULTIMO/24; P=Pista(D); r=np.random.default_rng(9); n=int(D*R); t=np.arange(n)/R
# ── el foco rodando: su velocidad de verdad, sacada del mismo movimiento ──
g=np.linspace(0,D,int(D*400)); x=np.array([mv.corre(u) for u in g]); v=np.interp(t,g,np.abs(np.gradient(x,g))); X=np.interp(t,g,x); giro=np.cumsum(v)/R/.30
b=banda(ruido(D)[:n],170,1050)*(.62+.38*np.sin(giro)+.22*np.sin(giro*2+1)); grano=banda(ruido(D)[:n],1800,5200)*(.5+.5*np.abs(np.sin(giro*3.0))); amp=np.clip(v/9,0,1.1)**.75
cerca=1/(1+np.abs(X)/2.6)*1.5; ro=(b*.85+grano*.16)*amp*cerca; pan=np.clip(X/6.5,-1,1)
for c,s in ((0,-1),(1,1)): P.x[:n,c]+=(ro*np.cos((pan*s*-1+1)*np.pi/4)*1.414*.66).astype(np.float32)
def vidrio(d=.28,h=2350): # el vidrio delgado cuando pega con una veta
    m=int(d*R); u=np.arange(m)/R; return sum(np.sin(2*np.pi*h*k*u+k)*np.exp(-u/(.045/k**.6))*a for k,a in ((1,1),(1.53,.55),(2.27,.35),(3.1,.18)))
paso=np.floor(giro/math.pi).astype(int)
for i in np.nonzero(np.diff(paso))[0]: # dos golpecitos por vuelta
    if v[i]>.12: P.pon(i/R,vidrio(.2,2100+500*r.random())*(.4+.6*r.random()),.030*min(1.6,v[i]/3+.25)*cerca[i],float(pan[i])); P.pon(i/R,tono(190+60*r.random(),.05,.010,.8),.05*min(1.4,v[i]/3+.2)*cerca[i],float(pan[i]))
al=mv.T_QUIETO
for k,u in enumerate((al-.30,al-.12,al-.03)): P.pon(u,vidrio(.14,2500),.012/(k+1),-.05) # se asienta
# el cable arrastrándose, y el cuarto
P.pon(.35,banda(ruido(1.6),500,2600)*np.interp(np.arange(int(1.6*R))/R,[0,.3,.8,1.6],[0,1,.5,0]),.018,.35)
am=bajo(ruido(D)[:n],240)*.8+banda(ruido(D)[:n],240,1400)*.10; P.pon(0,am,.030); P.pon(0,grillo(D)[:n],.0060,.6)
zu=(np.sin(2*np.pi*120*t)+.35*np.sin(2*np.pi*240*t)+.12*np.sin(2*np.pi*600*t))*cerca*(t<mv.T_MUERDE); P.pon(0,zu,.0085,-.1)
# la sombra: casi no suena, se siente. Un hondo que crece y se corta antes de la mordida
u=np.clip((t-(al-.35))/2.0,0,1); h=np.sin(2*np.pi*np.cumsum(41+9*u)/R)*(u**2)*(t<mv.T_MUERDE-.09); P.pon(0,h+.5*np.sin(2*np.pi*np.cumsum(82+19*u)/R)*(u**3)*(t<mv.T_MUERDE-.09),.17)
def mrr(d=.24,a=330,b_=560): # voltea a ver el cable: un gorjeo cortito, de gato
    m=int(d*R); u=np.arange(m)/R; f=a+(b_-a)*(u/d)**1.4; ph=np.cumsum(f)/R; y=sum(np.sin(2*np.pi*ph*k)/k**1.25 for k in range(1,9))*(.55+.45*np.sin(2*np.pi*27*u))*np.sin(np.pi*np.clip(u/d,0,1))**.7; return banda(y,350,2600)
P.pon(mv.T_VE+.06,mrr(),.19,.05)
P.pon(mv.T_ATRAS,barrido(.55,160,620,.40,.10),.12,.1); P.pon(mv.T_MUERDE-.13,barrido(.15,400,2400,.12,.03),.26,.25)
def mordida():
    y=np.zeros(int(.5*R))
    for u_,k,f in ((0,1.4,1000),(.013,1.0,1700),(.031,.75,2600),(.055,.45,1500)): q=banda(ruido(.045),f*.55,f*2.3)*env(int(.045*R),.0003,.0055); i=int(u_*R); y[i:i+len(q)]+=q*k
    q=tono(96,.35,.05,.5); y[:len(q)]+=q*1.5; return y
P.pon(mv.T_MUERDE,mordida(),.95,.28)
def corto(d=.18): m=int(d*R); u=np.arange(m)/R; return (np.sign(np.sin(2*np.pi*120*u))*.5+banda(ruido(d),1800,9000)*1.3)*(np.sin(2*np.pi*31*u)>-.2)*np.exp(-u/.10)
P.pon(mv.T_MUERDE+.02,corto(),.22,.1); P.pon(mv.T_FUERA,tono(70,.4,.06,.5)*1.2+0,.34); P.pon(mv.T_FUERA,banda(ruido(.03),2500,11000)*env(int(.03*R),.0002,.004),.35,-.1)
for u_,a in ((.34,1),(.71,.6),(1.30,.45)): P.pon(mv.T_FUERA+u_,vidrio(.12,3900+400*r.random()),.016*a,-.1) # el vidrio enfriándose
# y a oscuras, ronronea
d=D-mv.T_FUERA-.55; m=int(d*R); u=np.arange(m)/R; resp=np.where(np.sin(2*np.pi*u/1.05-.6)>0,1.0,.72); f=np.where(resp>.9,26.5,23.5); ph=np.cumsum(f)/R; pul=np.maximum(0,np.sin(2*np.pi*ph))**3; y=(banda(ruido(d)[:m],70,420)*1.2+.35*banda(ruido(d)[:m],420,1500))*pul*resp; P.pon(mv.T_FUERA+.55,y*np.clip(u/.7,0,1)**1.3,.95,.22)
y=cuarto(P.x[:n],.45,.13,5); y=y-np.stack([bajo(y[:,k],28) for k in (0,1)],1); y[:int(.02*R)]*=np.linspace(0,1,int(.02*R))[:,None]; k=int(.30*R); y[-k:]*=np.linspace(1,0,k)[:,None]; p=np.abs(y).max(); y=np.tanh(y/p*1.7)/np.tanh(1.7)*.86; wavfile.write(mv.S+'son.wav',R,(y*32767).astype(np.int16)); e=np.abs(y).max(1)
print('dura',round(D,2),'| momentos: quieto %.2f, ve %.2f, atrás %.2f, muerde %.2f, fuera %.2f'%(mv.T_QUIETO,mv.T_VE,mv.T_ATRAS,mv.T_MUERDE,mv.T_FUERA)); print(' '.join('%.2f'%e[int(i*R/4):int((i+1)*R/4)].max() for i in range(int(D*4))))
