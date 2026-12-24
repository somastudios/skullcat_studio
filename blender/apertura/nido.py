"""El nido de filamento: vueltas y vueltas de plástico que nunca se salen de la silueta, vistas desde el foco. Desde cualquier otro lado es basura.
También sus pedazos macizos, que solo dan sombra, para que en el punto exacto no se cuele luz."""
import os
import os, sys, numpy as np, cv2, math, json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rutas import S, LETRAS; q=np.random.default_rng(21)
P0=np.array((-.20,-3.05,.33)); MURO=3.60; ESC=3.6; CX,CZ=-.42,2.16 # el cráneo en la pared: ancho y centro, en decímetros
g=cv2.imread(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','datos','gato.png'),0); N=1400; g=cv2.resize(g,(N,N),interpolation=cv2.INTER_CUBIC); A=(cv2.GaussianBlur(g,(0,0),3)>128).astype(np.uint8)
F,_=cv2.findContours(cv2.morphologyEx(A,cv2.MORPH_CLOSE,np.ones((9,9),np.uint8)),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); SIL=np.zeros((N,N),np.uint8); cv2.drawContours(SIL,[max(F,key=cv2.contourArea)],-1,1,-1)
LIN=cv2.morphologyEx(((SIL>0)&(A==0)).astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8)); LIN=cv2.dilate(LIN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9))) # las grietas del dibujo dejan pasar la luz
OSC=((SIL>0)&(LIN==0)).astype(np.uint8); cv2.imwrite(S+'oscuro.png',OSC*255); cv2.imwrite(S+'silueta.png',SIL*255)
n_,cu_=cv2.connectedComponents(LIN); cv2.imwrite(S+'pupila.png',(cu_==cu_[int(.507*N),int(.373*N)]).astype(np.uint8)*255) # la pupila sola: es lo que se mueve cuando ve el cable
def pared(u,v): return np.array((CX+(u-.5)*ESC,MURO,CZ+(.5-v)*ESC))
def en(u,v,s): # s: qué tan lejos del foco va; 1 es el centro de la cama
    w=pared(u,v); k=(0-P0[1])/(MURO-P0[1]); return P0+(w-P0)*k*s
if __name__=='__main__':
    dt=cv2.distanceTransform(OSC,cv2.DIST_L2,5); gy,gx=np.gradient(cv2.GaussianBlur(dt,(0,0),4)); libre=dt>5; ys,xs=np.nonzero(dt>16); C=[]; largo=0
    paso=6.5 # en pixeles del dibujo
    while largo<8200:
        i=q.integers(len(xs)); x,y=float(xs[i]),float(ys[i]); a=q.uniform(0,6.28); kap=q.choice([-1,1])*q.uniform(.006,.030); s=q.uniform(.74,1.26); vs=0; P=[]; n=int(q.uniform(120,520))
        for t in range(n):
            kap+=q.normal(0,.0016); kap=np.clip(kap*.998,-.045,.045); a+=kap*paso*.55; nx,ny=x+math.cos(a)*paso,y+math.sin(a)*paso
            if not (0<=nx<N and 0<=ny<N and libre[int(ny),int(nx)]):
                b=math.atan2(gy[int(np.clip(y,0,N-1)),int(np.clip(x,0,N-1))],gx[int(np.clip(y,0,N-1)),int(np.clip(x,0,N-1))]); d=(b-a+math.pi)%(2*math.pi)-math.pi; a+=np.clip(d,-1.0,1.0)*.9; kap=abs(kap)*np.sign(d); nx,ny=x+math.cos(a)*paso,y+math.sin(a)*paso
                if not (0<=nx<N and 0<=ny<N and libre[int(ny),int(nx)]):
                    if q.random()<.93: # se da la vuelta; una de cada tantas cruza la grieta: por ahí se sostiene
                        a=b+q.normal(0,.3); nx,ny=x+math.cos(a)*paso,y+math.sin(a)*paso
                        if not (0<=nx<N and 0<=ny<N and OSC[int(ny),int(nx)]): break
                    elif not (0<=nx<N and 0<=ny<N and SIL[int(ny),int(nx)]): break
            x,y=nx,ny; vs+=q.normal(0,.0016)-.05*vs-.004*(s-1); s=np.clip(s+vs,.66,1.34); p=en(x/N,y/N,s)
            if p[2]<.05: break
            P.append(p)
        if len(P)>24:
            P=np.array(P); 
            for _ in range(3): P[1:-1]=(P[:-2]+2*P[1:-1]+P[2:])/4
            C.append(P.astype(np.float32)); largo+=len(P)*.5*.6
    # lo macizo: la silueta en 170 pedazos, cada uno a su distancia
    M=170; i=q.integers(len(xs),size=M); se=np.stack([xs[i],ys[i]],1).astype(np.float32); yy,xx=np.mgrid[0:N,0:N].astype(np.float32); jx=xx+cv2.GaussianBlur(q.normal(0,1,(N,N)).astype(np.float32),(0,0),14)*330; jy=yy+cv2.GaussianBlur(q.normal(0,1,(N,N)).astype(np.float32),(0,0),14)*330; mejor=np.full((N,N),1e9,np.float32); cual=np.zeros((N,N),np.int32)
    for k in range(M): d=(jx-se[k,0])**2+(jy-se[k,1])**2; m=d<mejor; mejor[m]=d[m]; cual[m]=k
    PZ=[]
    for k in range(M):
        m=cv2.dilate(((cual==k)&(OSC>0)).astype(np.uint8),np.ones((5,5),np.uint8))&OSC; F,J=cv2.findContours(m,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_TC89_L1); s=float(np.clip(q.normal(1,.17),.70,1.30))
        if J is None: continue
        for c,f in enumerate(F):
            if J[0][c][3]>=0 or len(f)<4 or cv2.contourArea(f)<30: continue
            h=[]; z=J[0][c][2]
            while z>=0:
                if len(F[z])>=4 and cv2.contourArea(F[z])>12: h.append(F[z][:,0].tolist())
                z=J[0][z][0]
            PZ.append(dict(s=s,fuera=f[:,0].tolist(),hoyos=h))
    np.save(S+'hebras.npy',np.array(C,dtype=object),allow_pickle=True); json.dump(PZ,open(S+'pedazos.json','w')); T=np.concatenate(C); print('hebras',len(C),'puntos',len(T),'metros',round(sum(np.linalg.norm(np.diff(c,axis=0),axis=1).sum() for c in C)/10,1),'| caja',T.min(0).round(2),T.max(0).round(2),'| pedazos',len(PZ))
