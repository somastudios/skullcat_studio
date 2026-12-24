"""Lo plano de los seis cráneos: tinta, periódico, radiografía, linóleo. Todo cae en el mismo lugar: 8 x 12 unidades a 300 por unidad."""
import cv2, numpy as np, math, os
from PIL import Image, ImageDraw, ImageFont
import os as _o; S=_o.environ.get('BOCETOS',_o.path.join(_o.path.dirname(_o.path.abspath(__file__)),'..','datos','bocetos'))+'/'; L=S+'letras/'; G=_o.path.join(_o.path.dirname(_o.path.abspath(__file__)),'..')+'/datos/gato.png'
P=300; W,H=8*P,12*P; K=3.5; LADO=int(K*P); q=np.random.default_rng(11)
def f(n,t): return ImageFont.truetype(L+n+'.ttf',t)
def px(x,y): return ((x+4)*P,(6-y)*P)
def ruido(e,s=1,w=W,h=H):
    r=np.random.default_rng(int(s*10)).normal(0,1,(max(3,int(h/e)+3),max(3,int(w/e)+3))).astype(np.float32); return cv2.resize(r,(w,h),interpolation=cv2.INTER_CUBIC)
g=cv2.imread(G,0); g=cv2.resize(g,(LADO*3,LADO*3),interpolation=cv2.INTER_CUBIC); g=cv2.GaussianBlur(g,(0,0),7); g=(g>128).astype(np.uint8)*255; g=cv2.resize(g,(LADO,LADO),interpolation=cv2.INTER_AREA).astype(np.float32)/255
A=np.zeros((H,W),np.float32); x0,y0=(W-LADO)//2,(H-LADO)//2; A[y0:y0+LADO,x0:x0+LADO]=g
F,_=cv2.findContours(cv2.morphologyEx((A>.5).astype(np.uint8),cv2.MORPH_CLOSE,np.ones((9,9),np.uint8)),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); C=max(F,key=cv2.contourArea)
SIL=np.zeros((H,W),np.uint8); cv2.drawContours(SIL,[C],-1,255,-1); SIL=cv2.GaussianBlur(SIL,(0,0),1).astype(np.float32)/255
LIN=np.clip(SIL-A,0,1); OJO=((.36-.5)*K,(.527-.5)*K,.188*K); NAR=((.845-.5)*K,(.44-.5)*K)
def recorre(m,dx,dy): return cv2.warpAffine(m,np.float32([[1,0,dx],[0,1,dy]]),(W,H))
def tiembla(m,k=2.6,e=46,s=5):
    Y,X=np.mgrid[0:H,0:W].astype(np.float32); return cv2.remap(m,X+ruido(e,s)*k,Y+ruido(e,s+1)*k,cv2.INTER_LINEAR)
def trama(region,ang,paso,g,s=1):
    im=Image.new('L',(W,H),0); d=ImageDraw.Draw(im); r=np.random.default_rng(s); a=math.radians(ang); ux,uy=math.cos(a),math.sin(a); n=int(1.5*H/paso)
    for i in range(-n,n):
        o=i*paso+r.normal(0,paso*.11); cx,cy=W/2-uy*o,H/2+ux*o; d.line([(cx-ux*H,cy-uy*H),(cx+ux*H,cy+uy*H)],fill=int(150+90*r.random()),width=max(1,int(round(g*(1+r.normal(0,.28))))))
    corta=((ruido(30,s+9)*.28+region)>.62)&(region>.4); return np.asarray(im).astype(np.float32)/255*cv2.GaussianBlur(corta.astype(np.float32),(0,0),1.2)
def multiplica(c,alfa,color): return c*(1-alfa[...,None]*(1-np.array(color,np.float32)))
def guarda(c,n): cv2.imwrite(S+n,(np.clip(c[...,::-1] if c.ndim==3 else c,0,1)*255+.5).astype(np.uint8))
D=cv2.distanceTransform((SIL>.5).astype(np.uint8),cv2.DIST_L2,5)
def anillo(x,y,r,s=3,t=1.0):
    X,Y=np.meshgrid((np.arange(W)/P-4).astype(np.float32),(6-np.arange(H)/P).astype(np.float32)); a=np.arctan2(Y-y,X-x); d=np.hypot(X-x,Y-y)-r*(1+.010*np.sin(a*3+s)+.006*np.sin(a*7+1)); k=np.clip(.55+.42*np.sin(a+s)+.16*np.sin(a*5+1)+ruido(60,s)*.10,.05,1)
    return np.clip(np.exp(-(d/.020)**2)*k+.55*np.exp(-((d+.052)/.030)**2)*k+.22*np.exp(-((d-.03)/.016)**2)*k+.13*((d<0)&(d>-r)).astype(np.float32)*(.5+.5*np.clip(-ruido(90,s+4),0,1)),0,1)*t

def pluma():
    c=np.ones((H,W,3),np.float32); im=Image.new('L',(W,H),0); d=ImageDraw.Draw(im)
    for i in range(1,32):
        for j in range(1,48): x,y=px(-4+i*.25,-6+j*.25); d.ellipse((x-2.4,y-2.4,x+2.4,y+2.4),fill=95)
    c=multiplica(c,np.asarray(im).astype(np.float32)/255,(.45,.42,.40))
    c=multiplica(c,anillo(OJO[0],OJO[1],OJO[2]*1.03,2.4),(.50,.29,.15)); c=multiplica(c,anillo(2.55,-3.5,.95,5.1,.55),(.55,.34,.19))
    for (x,y,r) in ((-1.62,.95,.045),(-1.5,1.12,.022),(1.9,1.35,.034),(2.02,1.24,.016),(-2.3,-1.0,.03)): c=multiplica(c,np.clip(1.3-np.hypot(*(np.meshgrid(np.arange(W)/P-4-x,6-np.arange(H)/P-y)))/r,0,.75).astype(np.float32),(.52,.31,.17))
    borde=np.clip(cv2.dilate(SIL,np.ones((9,9)))-cv2.erode(SIL,np.ones((3,3))),0,1); t=np.maximum(borde,LIN*.96)
    sombra=np.clip(SIL-recorre(SIL,46,-60),0,1); t=np.maximum(t,trama(sombra,58,15,3.4,2)*SIL); hondo=np.clip(SIL-recorre(SIL,20,-26),0,1); t=np.maximum(t,trama(hondo,-24,16,3.0,3)*SIL)
    yy,xx=np.mgrid[0:H,0:W]; d1=np.hypot(xx/P-4-OJO[0],6-yy/P-OJO[1]); dentro=((d1<OJO[2]*.93)&(d1>OJO[2]*.50)&(xx/P-4-OJO[0]<.12)).astype(np.float32); t=np.maximum(t,trama(dentro,52,17,2.8,4)*.9)
    cae=np.clip(recorre(SIL,60,95)-cv2.dilate(SIL,np.ones((15,15))),0,1); t=np.maximum(t,trama(cae,8,19,2.6,6)*.8)
    t=cv2.GaussianBlur(tiembla(t),(0,0),.9); t=np.clip(t*(.93+ruido(5,8)*.05),0,1); c=multiplica(c,t,(.075,.065,.075))
    im=Image.new('L',(W,H),0); d=ImageDraw.Draw(im); m=f('sk-reenie-beanie-latin-400-normal',205); d.text(px(-1.95,-1.98),'aquí va el foco',font=m,fill=235)
    from numpy import linspace
    pts=[(-1.62,-1.95),(-1.95,-1.45),(-1.72,-.85),(-1.02,-.42)]; b=[]
    for u in linspace(0,1,60): b.append(px(*[(1-u)**3*pts[0][k]+3*(1-u)**2*u*pts[1][k]+3*(1-u)*u*u*pts[2][k]+u**3*pts[3][k] for k in (0,1)]))
    d.line(b,fill=235,width=8,joint='curve'); x,y=b[-1]; d.line([(x-58,y+4),(x,y),(x-14,y+58)],fill=235,width=8,joint='curve'); t=cv2.GaussianBlur(np.asarray(im).astype(np.float32)/255,(0,0),.8); c=multiplica(c,t,(.10,.08,.09)); guarda(c,'pluma.png')

TEXTO=("Vecinos de la colonia cuentan que anoche se fue la luz de golpe y que lo último que vieron fue un gato negro con un cable en el hocico. "
"Nadie sabe de quién es. Unos dicen que vive en el taller donde hacen lámparas y otros que entra por la ventana cuando huele a plástico caliente. "
"La compañía mandó una cuadrilla y encontró el cable mordido en tres partes, con las marcas de los dos colmillos muy claras. El gato no se quemó ni un bigote. "
"Una señora dejó una lámpara prendida en la azotea para ver si regresaba, y a la medianoche la encontró cambiada de lugar. Los niños ya le pusieron nombre. "
"Se pide a quien lo vea que no lo corretee: si se le habla bonito, suelta el cable y regresa la luz. ")
def periodico():
    w,h=int(4.75*P),int(7.45*P); X0,Y0=-2.375,4.12; papel=np.ones((h,w,3),np.float32)*np.array((.86,.80,.68),np.float32); papel*=(1+.030*ruido(3,1,w,h)+.035*ruido(140,2,w,h))[...,None]; im=Image.new('L',(w,h),0); d=ImageDraw.Draw(im); T=lambda x,y:((x-X0)*P,(Y0-y)*P)
    d.text((w/2,34),'El Apagador',font=f('cabeza',190),fill=240,anchor='mt'); d.line([(40,248),(w-40,248)],fill=235,width=5); d.text((46,258),'NOCTURNO',font=f('cuerpob',38),fill=225); d.text((w/2,258),'Sale cuando hay luz',font=f('cuerpo',40),fill=225,anchor='mt'); d.text((w-46,258),'No. 9',font=f('cuerpob',38),fill=225,anchor='rt'); d.line([(40,310),(w-40,310)],fill=235,width=3)
    t=f('titular',224); d.text((w/2,326),'Se fue la luz',font=t,fill=248,anchor='mt')
    d.text((w/2,596),'Buscan a un gato que muerde cables',font=f('cuerpo',72),fill=235,anchor='mt')
    # la foto, en puntos de imprenta. El cráneo cae donde siempre
    a,b=T(-2.06,1.78),T(2.06,-1.86); fx0,fy0,fx1,fy1=[int(v) for v in (*a,*b)]; ox,oy=int((X0+4)*P),int((6-Y0)*P); sub=lambda m:m[oy+fy0:oy+fy1,ox+fx0:ox+fx1]
    luz=np.clip(.74+.44*np.clip(D/150,0,1)**.7-.26*np.clip(SIL-recorre(SIL,60,-70),0,1),0,1)*SIL+(1-SIL)*np.clip(.09+.06*ruido(260,4),0.02,.2); luz=np.where(LIN>.35,.05,luz); luz=cv2.GaussianBlur(luz.astype(np.float32),(0,0),2.2); y,x=np.mgrid[0:fy1-fy0,0:fx1-fx0].astype(np.float32); c_=13.5; u=x/c_*math.pi; v=y/c_*math.pi; punto=(np.cos(u)*np.cos(v)+1)/2; osc=1-sub(luz); med=np.clip((osc-(1-punto))*5+.5,0,1); arr=np.asarray(im).astype(np.float32)/255; arr=arr.copy(); arr[fy0:fy1,fx0:fx1]=med*.96; im=Image.fromarray((arr*255).astype(np.uint8)); d=ImageDraw.Draw(im); d.rectangle((fx0,fy0,fx1,fy1),outline=235,width=4)
    d.text((fx0,fy1+10),'Así lo vio un testigo. Si lo ve, háblele bonito.',font=f('cuerpo',44),fill=230)
    # columnas
    letra=f('cuerpo',41); pal=(TEXTO*3).split(); n=3; m=46; an=(w-2*m-(n-1)*34)/n; k=0; y1=fy1+84
    for c in range(n):
        x=m+c*(an+34); y=y1
        while y<h-20:
            r=[]; 
            while k<len(pal) and d.textlength(' '.join(r+[pal[k]]),font=letra)<an: r.append(pal[k]); k+=1
            if not r: break
            s=sum(d.textlength(z,font=letra) for z in r); e=(an-s)/max(1,len(r)-1); xx=x
            for z in r: d.text((xx,y),z,font=letra,fill=228); xx+=d.textlength(z,font=letra)+e
            y+=45
        if c: d.line([(x-17,y1),(x-17,h-10)],fill=170,width=2)
    t=cv2.GaussianBlur(np.asarray(im).astype(np.float32)/255,(0,0),1.0); t=np.clip(t*(.90+.10*ruido(4,6,w,h)),0,1); revs=cv2.GaussianBlur(cv2.flip(t,1),(0,0),5)*.10
    c=multiplica(papel,revs,(.5,.46,.42)); c=multiplica(c,t*.93,(.10,.09,.10))
    # recortado a mano: arriba con tijera y a los lados arrancado
    y,x=np.mgrid[0:h,0:w].astype(np.float32); ro=lambda s,k:cv2.resize(np.random.default_rng(s).normal(0,1,(1,k)).astype(np.float32),(max(w,h),1),interpolation=cv2.INTER_CUBIC)[0]
    def orilla(d_,s,pos,ab,am): return d_-(ab+am*ro(s,14)[pos.astype(int)]+am*.42*ro(s+1,60)[pos.astype(int)]+am*.10*ro(s+2,260)[pos.astype(int)])+am*.16*ruido(5,s+3,w,h)
    e=np.minimum.reduce([orilla(x,1,y,16,9),orilla(w-1-x,4,y,18,10),orilla(y,7,x,10,2.0),orilla(h-1-y,10,x,26,16)]); al=np.clip(e*.8+.5,0,1); blanco=np.clip(1-np.abs(e-6)/np.clip(10+4*ruido(40,31,w,h),4,18),0,1)*.8; c=c*(1-blanco[...,None])+np.array((.95,.91,.83),np.float32)*blanco[...,None]
    guarda(c,'periodico.png'); guarda(al,'periodico_a.png'); np.save(S+'periodico_donde.npy',np.array((X0,Y0-7.45,X0+4.75,Y0)))

def radiografia():
    B=(SIL>.5).astype(np.float32); d=D; den=.30+.42*np.exp(-d/16)+.20*np.exp(-d/70); den+=.10*ruido(26,3)*np.clip(d/60,0,1)*.6+.05*ruido(9,4)
    y,x=np.mgrid[0:H,0:W].astype(np.float32); wx,wy=x/P-4,6-y/P; r=np.hypot(wx-OJO[0],wy-OJO[1]); den*=np.where(r<OJO[2]*.96,.42+.30*np.clip((r/OJO[2])**6,0,1),1); den+=.42*np.exp(-((r-OJO[2])/.045)**2)
    den+=.30*np.clip(cv2.GaussianBlur(LIN,(0,0),5)*1.6,0,1)*(r>OJO[2]*1.05); rn=np.hypot((wx-NAR[0])/.24,(wy-NAR[1])/.27); den*=np.where(rn<1,.55,1)
    diente=np.clip((-.62-wy)/.35,0,1)*np.clip((wx+.1)/.4,0,1); den+=.34*diente; den=np.clip(den,0,1.25)*B; den=cv2.GaussianBlur(den.astype(np.float32),(0,0),3.4)
    # alrededor se adivina el gato: la piel y las orejas dejan una sombra
    from shapely.geometry import Polygon; from shapely import affinity; from shapely.ops import unary_union
    pol=Polygon([(px_/P-4,6-py/P) for px_,py in C[::12,0]]).buffer(0); piel=pol.buffer(.26).buffer(.2).buffer(-.2); e=K/.74
    o1=Polygon([(-.30,.20),(-.225,.55),(-.03,.30)]).buffer(.018); o2=Polygon([(-.10,.27),(.055,.56),(.12,.22)]).buffer(.018); cab=unary_union([piel]+[affinity.scale(o,e,e,origin=(0,0)) for o in (o1,o2)]).buffer(.05).buffer(-.05); cue=Polygon([(-1.7,.7),(-2.6,.1),(-4.6,-.9),(-4.6,-6.2),(-.2,-6.2),(-.55,-4.6),(-.95,-3.2),(-.8,-2.2),(-.35,-1.3)]).buffer(-.35).buffer(.75)
    im=Image.new('L',(W,H),0); dr=ImageDraw.Draw(im); [dr.polygon([px(*p) for p in z.exterior.coords],fill=255) for z in (cab,cue)]; pi=cv2.GaussianBlur(np.asarray(im).astype(np.float32)/255,(0,0),13); pi*=.115*(1+.22*ruido(120,8)+.05*ruido(6,9))
    # vértebras del cuello
    im=Image.new('L',(W,H),0); dr=ImageDraw.Draw(im)
    for i in range(6): cx,cy=-1.72-.42*i,-.62-.52*i-.03*i*i; po=[px(cx+a*math.cos(-.9)-b*math.sin(-.9),cy+a*math.sin(-.9)+b*math.cos(-.9)) for a,b in ((-.27,-.17),(.0,-.21),(.27,-.17),(.30,.0),(.27,.17),(0,.21),(-.27,.17),(-.30,0))]; dr.polygon(po,fill=255); dr.line(po[:3],fill=255,width=3)
    v=np.asarray(im).astype(np.float32)/255; dv=cv2.distanceTransform((v>.5).astype(np.uint8),cv2.DIST_L2,5); ver=cv2.GaussianBlur(v*(.24+.42*np.exp(-dv/9)),(0,0),4)*(1-B)
    t=np.clip(.022+pi+ver*.8+den*.92,0,1.15); t*=1+.035*q.normal(0,1,(H,W)); t=cv2.GaussianBlur(t.astype(np.float32),(0,0),1.1); t=np.clip(t/1.08,0,1)
    im=Image.new('L',(W,H),0); d=ImageDraw.Draw(im); d.text(px(1.42,2.52),'IZQ',font=f('sk-alegreya-sans-latin-700-normal',120),fill=255); d.text(px(-1.95,-2.55),'GATO, DE PERFIL',font=f('sk-alegreya-sans-latin-400-normal',78),fill=220); d.text(px(-1.95,-2.86),'No se estuvo quieto',font=f('sk-alegreya-sans-latin-400-normal',62),fill=190); t=np.maximum(t,cv2.GaussianBlur(np.asarray(im).astype(np.float32)/255,(0,0),1.6)*.92)
    c=np.stack([t**1.75*.92,t**1.22*.98,t**.92],-1); guarda(c,'radio.png')

def linoleo():
    im=Image.new('L',(W,H),255); d=ImageDraw.Draw(im); r=np.random.default_rng(4); n=104
    for i in range(n): # rayos que salen del ojo: ahí va la luz
        a=2*math.pi*(i+r.normal(0,.10))/n; r0=1.0; r1=5.6+r.uniform(-.7,.7); R0=[]; 
        u=np.array((math.cos(a),math.sin(a)))
        for s in np.arange(.4,4.2,.02): # empieza donde acaba el cráneo
            x,y=px(OJO[0]+u[0]*s,OJO[1]+u[1]*s); 
            if 0<=x<W and 0<=y<H and SIL[int(y),int(x)]>.3: r0=s
        r0+=.17+r.uniform(0,.10)+(.13 if i%2 else 0); V_=[]
        for t in np.linspace(0,1,15): s=r0+(r1-r0)*t; g_=(.012+.075*t)*min(1,(1-t)*6+.15)*(1+.10*r.normal())*(s/3.4)**.4; V_.append((s,g_))
        nn=np.array((-u[1],u[0])); A_=[OJO[:2]+u*s-nn*g_ for s,g_ in V_]+[OJO[:2]+u*s+nn*g_ for s,g_ in V_[::-1]]; d.polygon([px(*p) for p in A_],fill=0)
    m=np.asarray(im).astype(np.float32)/255; m=np.maximum(m*(1-cv2.dilate(SIL,np.ones((13,13)))),0)+cv2.dilate(SIL,np.ones((13,13)))*1.0; m=np.clip(m,0,1)
    orla=np.clip(cv2.dilate(SIL,np.ones((37,37)))-cv2.dilate(SIL,np.ones((9,9))),0,1); m=m*(1-orla) # un canal alrededor lo despega del fondo
    m=np.where(cv2.dilate(LIN,np.ones((5,5)))>.4,0,m)
    # gubia siguiendo la forma: sombra en la nuca y la quijada
    som=np.clip(SIL-recorre(SIL,58,-74),0,1); im=Image.new('L',(W,H),0); d=ImageDraw.Draw(im)
    ps=C[:,0]; paso=20
    for i in range(0,len(ps),paso):
        a,b=ps[i-14],ps[(i+14)%len(ps)]; t=(b-a)/max(1,np.hypot(*(b-a))); no=np.array((-t[1],t[0])); p0=ps[i]+no*(14 if SIL[int(np.clip(ps[i][1]+no[1]*20,0,H-1)),int(np.clip(ps[i][0]+no[0]*20,0,W-1))]>.5 else -14); s=1 if SIL[int(np.clip(ps[i][1]+no[1]*20,0,H-1)),int(np.clip(ps[i][0]+no[0]*20,0,W-1))]>.5 else -1
        l=r.uniform(46,104); p1=p0+no*s*l; w_=r.uniform(3.2,5.2); d.polygon([tuple(p0-t*w_),tuple(p0+t*w_),tuple(p1)],fill=255)
    m=np.where((np.asarray(im)>128)&(som>.3),0,m); m=cv2.GaussianBlur(m.astype(np.float32),(0,0),1.0); guarda(m,'lino.png')
if __name__=='__main__':
    import sys
    for n in sys.argv[1:] or ('pluma','periodico','radiografia','linoleo'): globals()[n]()
    np.save(S+'sil.npy',(SIL>.5)); np.save(S+'contorno.npy',C[:,0])
