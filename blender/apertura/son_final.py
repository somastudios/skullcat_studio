"""El sonido del video para mandar: la apertura y, al final, la portada que se prende letra por letra. python son_final.py [sale.wav]
Puras cosas que existen: switches, tubos que zumban, y el zumbido que se vuelve ronroneo."""
import os, sys, numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from rutas import S as D_
from suena import *; from scipy.io import wavfile
import apertura as ap
A=ap.N/24; DURA=5.2; r=np.random.default_rng(11); T=lambda d:np.arange(int(d*R))/R; P=Pista(DURA+.6)
def chispazo(d=.09): u=T(d); return banda(ruido(d),1500,9000)*(np.sin(2*np.pi*120*u)>.1)*np.exp(-u/.028)+.4*tono(86,d,.03,.6)
# los mismos tiempos de src/cuaderno/index.js: la chispa, la lámpara titubea y agarra, y las catorce letras
for k in range(9): P.pon(.18+.52*(k/9)**1.2,chispazo(.03),.035+.05*r.random(),.15)
P.pon(.72,relevador(.62,r),.42,.12); P.pon(.72+.10,relevador(.8,r),.16,.12)
L=[.735]+[1.3+i*.075+(.14 if i>7 else 0) for i in range(14)]; H=np.zeros((int((DURA+.6)*R),2))
for i,t in enumerate(L):
    p=.12 if not i else ((i-1)/7 if i<9 else (i-9)/5)*1.5-.75; d=DURA+.4-t; y=tubo(d,r,.05 if i else .09)*(1.5 if not i else 1); a=(p+1)*np.pi/4; k=int(t*R); H[k:k+len(y),0]+=y*np.cos(a); H[k:k+len(y),1]+=y*np.sin(a)
    if i: P.pon(t-.007,relevador((1.0 if i<9 else 1.18)*(.90+.2*r.random()),r),.26*(.8+.4*r.random()),p)
# del zumbido al ronroneo: los tubos se empiezan a cortar cada vez más despacio, de 60 a 26 veces por segundo, hasta que ya es el gato
u=np.arange(len(H))/R; z=np.clip((u-2.62)/.95,0,1); z=z*z*(3-2*z); f=60-33.8*z; c=np.cumsum(f)/R%1; pulso=np.exp(-c/.16)*(1-np.exp(-c/.02))*2.0; corte=1-z+z*pulso; baja=np.interp(u,[0,2.62,3.5,4.1],[1,1,.45,0]); P.x[:len(H)]+=(H*(corte*baja)[:,None]*.120)[:P.n]
P.pon(3.02,ronroneo(DURA-3.0,r,.75),.300,-.35)
n=int((DURA+.3)*R); y=cuarto(P.x[:n],.45,.10,5); y=y-np.stack([bajo(y[:,k],30) for k in (0,1)],1); y=y[:int(DURA*R)]; k=int(.45*R); y[-k:]*=np.linspace(1,0,k)[:,None]**1.4; p=np.percentile(np.abs(y),99.97); y=np.tanh(y/p*1.4)/np.tanh(1.4)*.80
_,w=wavfile.read(D_+'apertura.wav'); w=w.astype(np.float32)/32767; q=np.concatenate([w,y]).astype(np.float32); wavfile.write(sys.argv[1] if len(sys.argv)>1 else D_+'final.wav',R,(np.clip(q,-1,1)*32767).astype(np.int16)); print('dura',round(len(q)/R,3),'la apertura',round(A,3)); e=np.abs(y).max(1); print(' '.join('%.2f'%e[int(i*R/5):int((i+1)*R/5)].max() for i in range(int(DURA*5)))); print('rms',' '.join('%.3f'%np.sqrt((y[int(i*R/5):int((i+1)*R/5)]**2).mean()) for i in range(int(DURA*5))))
