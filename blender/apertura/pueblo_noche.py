"""Lo que se ve por la ventana: el valle de noche con sus dos volcanes. Son dos dibujos del mismo tamaño: a oscuras, y nomás las luces.
La hoja mide 19 × 12.5 decímetros a 110 puntos cada uno, con el cero de la mesa a 1.5 de la orilla de abajo."""
import numpy as np, cv2, os
K=110; X0,X1,Z0,Z1=-9.5,9.5,-1.5,11; W,H=int((X1-X0)*K),int((Z1-Z0)*K)
def pinta(sale):
    r=np.random.default_rng(12); xs=np.linspace(X0,X1,W); Y,X=np.mgrid[0:H,0:W]; Z=Z1-Y/K; X=X/K+X0
    ruido=lambda n,e,s: sum(np.sin(xs*(1.7**k)*e+r.uniform(0,6.28))*s/(1.62**k) for k in range(n))
    # el cielo: azul de luna, más claro donde acaba el cerro
    q=np.clip((Z-2.4)/6,0,1)[...,None]; C=(1-q)*np.array((.024,.040,.092))+q*np.array((.0045,.0085,.028)); C=C.astype(np.float32)
    es=np.zeros((H,W),np.float32)
    for _ in range(420): es[int(r.uniform(0,H*.68)),int(r.uniform(0,W))]=r.uniform(.2,1)**2
    C+=(cv2.GaussianBlur(es,(0,0),1.3)*9*np.clip((Z-4)/2.5,0,1))[...,None]*np.array((.30,.34,.42),np.float32)*.35
    # el Nevado, ancho, y junto el de Fuego, con su hilito de humo
    nev=2.35+3.15*np.exp(-np.abs((xs+3.1)/2.55)**1.35)+.35*np.exp(-((xs+4.2)/.5)**2)+ruido(8,1.9,.075); fue=2.35+3.75*np.maximum(0,1-np.abs(xs-.35)/2.55)**1.28+ruido(8,2.3,.045); fue=np.minimum(fue,5.60+.05*np.sin(xs*9))
    hu=np.zeros((H,W),np.float32)
    for k in range(60): u=k/60; cx=.35+1.9*u**1.4+.10*np.sin(u*9); cz=5.72+1.15*u**.8; R=.07+.34*u; hu+=np.exp(-(((X-cx)/R)**2+((Z-cz)/(R*.72))**2))*(1-u)**1.3*.16
    hu=np.clip(hu,0,1)[...,None]; C=C*(1-hu*.8)+hu*np.array((.075,.090,.135),np.float32)*.9
    for f,c,lz in ((fue,(.0085,.0125,.027),(.020,.030,.058)),(nev,(.0065,.0098,.022),(.018,.027,.052))):
        m=np.clip((f[None]-Z)*K/1.6+.5,0,1)[...,None]; g=cv2.GaussianBlur(np.gradient(f,xs)[None].astype(np.float32),(0,0),34)[0]; l=np.clip(-g*.55+.25,0,1)[None,:,None]*np.clip(1-(f[None]-Z)/2.2,0,1)[...,None]; C=C*(1-m)+m*(np.array(c,np.float32)+l*np.array(lz,np.float32))
    # las lomas del pueblo, una encima de otra, y sus techos
    L=np.zeros_like(C); capas=[(2.62,.16,1.1,.055,(.0075,.0100,.0190)),(2.18,.16,1.5,.085,(.0060,.0082,.0155)),(1.62,.12,1.2,.13,(.0048,.0066,.0125)),(.95,.10,1.0,.20,(.0036,.0050,.0095))]
    for i,(z,a,e,t,c) in enumerate(capas):
        lo=z+ruido(4,e,a); te=lo.copy(); x=X0
        while x<X1: # casas: anchas, bajitas, y una que otra más alta
            w=t*r.uniform(1.3,3.4); h=t*r.uniform(.3,1.5)*(1.7 if r.random()<.07 else 1); m=(xs>=x)&(xs<x+w); 
            if m.any(): te[m]=np.maximum(te[m],lo[m].mean()+h)
            x+=w*r.uniform(1.0,1.25)
        if i==2: # las dos torres de catedral
            for d in (-1.02,-.62): m=np.abs(xs-d)<.085; te[m]=np.maximum(te[m],z+.62); u=np.clip(1-np.abs(xs-d)/.10,0,1); te=np.maximum(te,np.where(u>0,z+.62+.20*u,0))
            u=np.clip(1-((xs+.82)/.17)**2,0,1); te=np.maximum(te,np.where(u>0,z+.30+.20*np.sqrt(u),0))
        m=np.clip((te[None]-Z)*K/1.4+.5,0,1)[...,None]; C=C*(1-m)+m*np.array(c,np.float32); L*=1-m
        # sus luces: calles en hilera y ventanas sueltas. Entre más lejos, más juntas y más chicas
        n=int(150/(1+i*.75)); P=[]
        for _ in range(7-i): # una calle
            x=r.uniform(-6,6); z_=r.uniform(-.05,.75)*(1+i*.2); d=r.uniform(-.10,.10); s=t*r.uniform(1.5,2.6); P+=[(x+k*s,z_-d*k*s,1.0,0) for k in range(int(r.uniform(6,15)))]
        P+=[(r.uniform(-6.5,6.5),r.exponential(.28)*(1+i*.25),r.uniform(.35,.95),1) for _ in range(n)]
        for x,b,f,que in P:
            zc=np.interp(x,xs,te)-.05-b; col=np.array([(1,.50,.14),(1,.62,.28),(1,.78,.50),(.72,.86,1),(1,.34,.10)][r.choice(5,p=[.42,.28,.16,.07,.07])],np.float32); R=(.024,.033,.050,.080)[i]*(1.0 if que==0 else .8); y,x_=int((Z1-zc)*K),int((x-X0)*K); a=int(R*K*7)+3
            if y-a<0 or y+a>=H or x_-a<0 or x_+a>=W: continue
            yy,xx=np.mgrid[-a:a+1,-a:a+1]; d=np.hypot(xx,yy)/(R*K); L[y-a:y+a+1,x_-a:x_+a+1]+=(np.clip((1-d)*R*K/1.2+.5,0,1)*1.25+.16*np.exp(-(d/2.6)**2))[...,None]*col*f*(.55+.30*i)
    os.makedirs(sale,exist_ok=True)
    for n,x,e in (('noche',C,8.0),('luces',L,.36)): cv2.imwrite(sale+n+'.png',(np.clip(x*e,0,1)[...,::-1]**(1/2.2)*65535).astype(np.uint16))
    return 1/8.0,1/.36
if __name__=='__main__': # python pueblo_noche.py carpeta/ para verlo en grande
    import sys; pinta(sys.argv[1]); a=cv2.imread(sys.argv[1]+'noche.png',-1).astype(np.float32)/65535; b=cv2.imread(sys.argv[1]+'luces.png',-1).astype(np.float32)/65535; x=a**2.2/8*3+b**2.2/.36; x=x[int(3.2*K):int(11.6*K),int(5.2*K):int(13.8*K)]; y=np.clip(x/(x+.35)*1.35,0,1)**(1/2.2); cv2.imwrite('pueblo.png',(cv2.resize(y,None,fx=1.2,fy=1.2)*255).astype(np.uint8))
