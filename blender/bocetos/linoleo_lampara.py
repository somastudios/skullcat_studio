# el linóleo: la luz es lo que se quita con la gubia
import sys; import os as _o; S=_o.environ.get('BOCETOS',_o.path.join(_o.path.dirname(_o.path.abspath(__file__)),'..','datos','bocetos'))+'/'; sys.path.insert(0,_o.path.join(_o.path.dirname(_o.path.abspath(__file__)),'..'))
from papel import *
from shapely.geometry import Polygon
from shapely import affinity
import time
w,h,m,p=[int(x) for x in sys.argv[1:5]]
sc=limpia(); ajusta(sc,w,h,m,p,rebotes=4)
# el dibujo: 1 = se queda con tinta, 0 = tallado
import cv2
W,H=1200,1700; im=Image.new('L',(W*2,H*2),255); d=ImageDraw.Draw(im); K=2; cx,cy=W/2,720
q=np.random.default_rng(4)
for i in range(96): # rayos: cada uno es una pasada de gubia que se adelgaza
    a=2*math.pi*(i+q.normal(0,.12))/96; r0=430+q.uniform(-14,26)+(40 if i%2 else 0); r1=1180+q.uniform(-160,120); P=[]
    for t in np.linspace(0,1,14):
        r=r0+(r1-r0)*t; g=(3+17*t)*(1-.35*t)*min(1,(1-t)*6+.15)*(1+.12*q.normal()); P.append((r,g))
    A=[(cx+r*math.cos(a)-g*math.sin(a),cy+r*math.sin(a)+g*math.cos(a)) for r,g in P]+[(cx+r*math.cos(a)+g*math.sin(a),cy+r*math.sin(a)-g*math.cos(a)) for r,g in P[::-1]]
    d.polygon([(x*K,y*K) for x,y in A],fill=0)
sil=lambda pts:[(x*K,y*K) for x,y in pts]
# la lámpara de tres anillos: su cuerpo es puro tallado
an=[]
for j in range(3): an.append((cx-330,cy-300+j*196,cx+330,cy-300+j*196+190))
for (a0,b0,a1,b1) in an:
    d.rounded_rectangle([a0*K-22,b0*K-22,a1*K+22,b1*K+22],radius=118*K,fill=255); d.rounded_rectangle([a0*K,b0*K,a1*K,b1*K],radius=95*K,fill=0)
    for u in np.arange(a0+20,a1-10,21):
        for k,v in enumerate(np.arange(b0+16,b1-10,19)):
            x=u+(k%2)*10.5; e=((x-cx)/330)**2
            if x<a1-18: r=3.0+4.6*e; d.ellipse([(x-r)*K,(v-r)*K,(x+r)*K,(v+r)*K],fill=255)
base=[(cx-150,cy+300),(cx+150,cy+300),(cx+176,cy+560),(cx-176,cy+560)]; d.polygon(sil(base),fill=255)
for i in range(9): d.line(sil([(cx-120+i*30,cy+320),(cx-140+i*35,cy+545)]),fill=0,width=5)
d.rectangle([0,(cy+560)*K,W*K,(cy+578)*K],fill=0)
for i in range(26): y=cy+600+i*17+q.normal(0,2); d.line(sil([(40+q.uniform(0,160),y),(W-40-q.uniform(0,160),y)]),fill=0,width=int(5+q.uniform(0,9)))
g=Image.open(os.path.join(DATOS,'gato.png')).convert('L').resize((820,820)); d.bitmap((int(cx*K-1080),int((cy+560)*K-560)),g.point(lambda v:0),fill=0) if False else None
sil_g,hoy,cal,qq,_=figura_gato(paso=.2); T=lambda P:[((90+x*235)*K,(cy+575-y*235)*K) for x,y in P]
d.polygon(T(sil_g),fill=0); d.polygon(T(list(Polygon(sil_g).buffer(-.022).exterior.coords)),fill=255)
t=Image.open(os.path.join(TEX,'Gato azotea-calavera.png')).convert('L') if os.path.exists(os.path.join(TEX,'Gato azotea-calavera.png')) else None
if t:
    x0,y0=np.min(cal,0); x1,y1=np.max(cal,0); bx=(int((90+x0*235)*K),int((cy+575-y1*235)*K),int((90+x1*235)*K),int((cy+575-y0*235)*K)); tt=t.resize((bx[2]-bx[0],bx[3]-bx[1])); mk=Image.new('L',im.size,0); ImageDraw.Draw(mk).polygon(T(cal),fill=255); ent=Image.new('L',im.size,0); ent.paste(tt,bx[:2]); im.paste(ent.point(lambda v:255 if v>120 else 0),(0,0),mk)
im=im.resize((W,H),Image.LANCZOS); im.save(S+'lino.png')
A=np.asarray(im).astype(np.float32)/255; hondo=1-cv2.GaussianBlur(A,(0,0),2.2); mk=(1-A)
# la gubia no deja plano: canaletas
dist=cv2.distanceTransform((A<.5).astype(np.uint8),cv2.DIST_L2,5); canal=np.clip(dist/16,0,1)**.7; ruido=cv2.GaussianBlur(q.normal(0,1,(H,W)).astype(np.float32),(0,0),3)*3
Z=-(.10*canal+.018*(A<.5)+.012*ruido*canal); Z=cv2.GaussianBlur(Z,(0,0),1.0)
n=2; Zs=Z[::n,::n]; hh,ww=Zs.shape; X,Y=np.meshgrid(np.linspace(-2.4,2.4,ww),np.linspace(3.4,-3.4,hh)); P=np.stack([X,Y,Zs+.32],-1).reshape(-1,3); i,j=np.meshgrid(np.arange(ww-1),np.arange(hh-1)); a=(j*ww+i).ravel(); C=np.stack([a,a+ww,a+ww+1,a+1],1); U=np.stack([(X/4.8+.5).ravel(),(Y/6.8+.5).ravel()],1)
N=Nodos('Lino'); uv=N.n('UVMap',uv_map='uv').outputs[0]; tin=N.img(S+'lino.png',False,uv,extension='EXTEND').outputs[0]; no=N.n('TexNoise',{'Vector':N.n('TexCoord').outputs['Object'],'Scale':22,'Detail':5,'Roughness':.7}).outputs[0]; no2=N.n('TexNoise',{'Vector':N.n('TexCoord').outputs['Object'],'Scale':2.2,'Detail':4}).outputs[0]
hay=N.rampa(N.mas(tin,N.por(N.mate('SUBTRACT',no,.5),.5),N.por(N.mate('SUBTRACT',no2,.5),.35)),.42,.60)
lino=N.n('BsdfPrincipled',{'Base Color':N.mix((.62,.26,.22),(.74,.40,.33),no),'Roughness':.72,'Specular IOR Level':.25}); tinta=N.n('BsdfPrincipled',{'Base Color':(.50,.012,.018,1),'Roughness':N.rampa(no,.3,.7,.12,.34),'Specular IOR Level':.6,'Coat Weight':.4,'Coat Roughness':.1,'Normal':N.n('Bump',{'Height':no,'Strength':.35,'Distance':.012}).outputs[0]})
objeto('Lino',malla('Lino',P,C,U),N.sale(N.n('MixShader',{0:hay,1:lino,2:tinta}).outputs[0]))
gris=mat_simple('Canto',(.36,.20,.16),.8,.2)
def caja(x0,x1,y0,y1,z0,z1,mat):
    Q=[(x,y,z) for x in (x0,x1) for y in (y0,y1) for z in (z0,z1)]; return objeto('Caja',malla('Caja',Q,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4)],liso=False),mat)
caja(-2.4,2.4,-3.4,3.4,0,.315,gris)
# virutas: lo que se fue
vir=mat_simple('Viruta',(.72,.36,.30),.7,.2)
for k in range(46):
    x,y=(q.uniform(-2.9,2.9),q.uniform(-4.4,-2.3)) if k<30 else (q.choice([-1,1])*q.uniform(2.5,3.0),q.uniform(-2.4,3.6)); L=q.uniform(.18,.62); r=q.uniform(.035,.085); v=q.uniform(1.2,3.4)*math.pi; a=q.uniform(0,6.28); z=.36 if (abs(x)<2.4 and y>-3.4) else .05; P=[]; C=[]; n=26
    for i in range(n):
        t=i/(n-1); rr=r*(1+t*.8); px=rr*math.sin(v*t); pz=rr*(1-math.cos(v*t)); g=.022*math.sin(math.pi*min(1,t*1.1+.05))+.004
        for e in (-g,g): P.append((x+math.cos(a)*(px+t*L*.4)-math.sin(a)*e,y+math.sin(a)*(px+t*L*.4)+math.cos(a)*e,z+pz))
    for i in range(n-1): C.append((2*i,2*i+1,2*i+3,2*i+2))
    objeto('Viruta',malla('Viruta',P,C),vir)
N=Nodos('Mesa'); g=N.n('TexCoord').outputs['Object']; v=N.n('TexNoise',{'Vector':N.n('Mapping',{'Vector':g,'Scale':(1,13,1)}).outputs[0],'Scale':1.0,'Detail':8,'Roughness':.62,'Distortion':.6}).outputs[0]
objeto('Mesa',malla('Mesa',[(-20,-20,0),(20,-20,0),(20,20,0),(-20,20,0)],[(0,1,2,3)],liso=False),N.sale(N.n('BsdfPrincipled',{'Base Color':N.mix((.028,.014,.008),(.11,.055,.026),N.rampa(v,.35,.7)),'Roughness':.5}).outputs[0]))
def area(d,e,t,c,a): 
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size,l.size_y=t; l.energy=e; l.color=c; o=cuelga(bpy.data.objects.new('a',l)); o.location=d; o.rotation_euler=(Vector(a)-Vector(d)).to_track_quat('-Z','Y').to_euler()
area((-7,3.5,2.4),1500,(1.2,3),(1,.80,.56),(0,0,0)); area((6,7,5),260,(4,2),(.55,.68,1),(0,0,0))
camara(sc,(.6,-6.6,8.6),(.0,-.30,.1),50,f=3.2,foco=10.6)
t=time.time(); a=rinde(sc,S+'p2.exr'); print('tardó',round(time.time()-t,1)); guarda(a_pantalla(florece(a,.5,1.4),1.0),S+'p2.png')
