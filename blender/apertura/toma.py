"""La mesa del taller, de noche.  python toma.py cuadro[,cuadro…|de-a] ancho alto muestras pasada [carpeta]"""
import os
import sys, time, json, os; sys.path[:0]=[os.path.dirname(os.path.abspath(__file__)),os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]
from papel import *
import bmesh, cv2
from nido import P0, MURO, en, N as NP, pared as pared_
import mueve as mv
from rutas import S, LETRAS; w,h,m,p=[int(x) for x in sys.argv[2:6]]; SALE=S+(sys.argv[6] if len(sys.argv)>6 else 'prueba')+'/'; os.makedirs(SALE,exist_ok=True)
sc=limpia(); ajusta(sc,w,h,m,p,rebotes=5); cy=sc.cycles; cy.diffuse_bounces=3; cy.glossy_bounces=3; cy.transmission_bounces=6; cy.sample_clamp_indirect=1.6; cy.denoising_prefilter='FAST'; cy.adaptive_threshold=.03; r_=np.random.default_rng(8); O=bpy.data.objects
W2=lambda x,y,z:(x,y,z)
def area(d,e,t,c,a):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size,l.size_y=t; l.energy=e; l.color=c; o=cuelga(bpy.data.objects.new('a',l)); o.location=d; o.rotation_euler=(Vector(a)-Vector(d)).to_track_quat('-Z','Y').to_euler(); return o
def curva(nombre,PP,g,mat,res=3,cierra=False):
    c=bpy.data.curves.new(nombre,'CURVE'); c.dimensions='3D'; c.bevel_depth=g; c.bevel_resolution=res; c.use_fill_caps=True
    for P in PP: s=c.splines.new('POLY'); s.points.add(len(P)-1); s.points.foreach_set('co',np.c_[np.asarray(P,float),np.ones(len(P))].ravel()); s.use_cyclic_u=cierra
    c.materials.append(mat); return cuelga(bpy.data.objects.new(nombre,c))
def cat(P,n=24):
    P=[np.array(x,float) for x in P]; P=[2*P[0]-P[1]]+P+[2*P[-1]-P[-2]]; r=[]
    for i in range(1,len(P)-2):
        for t in np.linspace(0,1,n,endpoint=False): a,b,c,d=P[i-1:i+3]; r.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(r+[P[-2]])
def caja(nombre,cx,cy,cz,sx,sy,sz,mat,bisel=.01,giro=0):
    Q=[(a*sx/2,b*sy/2,c*sz/2) for a in (-1,1) for b in (-1,1) for c in (-1,1)]; o=objeto(nombre,malla(nombre,Q,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],liso=False),mat); o.location=(cx,cy,cz); o.rotation_euler[2]=giro; b=o.modifiers.new('b','BEVEL'); b.width=bisel; b.segments=3; return o
# ── Pared: yeso con sus brochazos, como la de sus fotos ──
N=Nodos('Yeso'); o=N.n('TexCoord').outputs['Object']; br=N.n('TexNoise',{'Vector':N.n('Mapping',{'Vector':o,'Scale':(5.2,1,.55)}).outputs[0],'Scale':1.0,'Detail':9,'Roughness':.66,'Distortion':.5}).outputs[0]; gr=N.n('TexNoise',{'Vector':o,'Scale':38,'Detail':6,'Roughness':.7}).outputs[0]; ma=N.n('TexNoise',{'Vector':o,'Scale':.8,'Detail':5,'Roughness':.6}).outputs[0]
c=N.escala(N.mix((.60,.53,.43),(.70,.64,.54),N.rampa(ma,.3,.7)),N.rampa(gr,.2,.8,.94,1.05)); muro=N.sale(N.n('BsdfPrincipled',{'Base Color':c,'Roughness':.86,'Specular IOR Level':.18,'Normal':N.n('Bump',{'Height':N.mas(N.por(br,1.0),N.por(gr,.10)),'Strength':.62,'Distance':.075}).outputs[0]}).outputs[0])
MU=objeto('Muro',malla('Muro',[(-14,MURO,-2),(14,MURO,-2),(14,MURO,16),(-14,MURO,16)],[(0,1,2,3)],liso=False),muro)
# ── Mesa de encino, ya usada ──
N=Nodos('Mesa'); o=N.n('TexCoord').outputs['Object']; ve=N.n('TexNoise',{'Vector':N.n('Mapping',{'Vector':o,'Scale':(.42,5.6,1)}).outputs[0],'Scale':1.0,'Detail':10,'Roughness':.64,'Distortion':.9}).outputs[0]; fi=N.n('TexNoise',{'Vector':N.n('Mapping',{'Vector':o,'Scale':(2.2,64,1)}).outputs[0],'Scale':1.0,'Detail':5,'Roughness':.6}).outputs[0]; ra=N.n('TexNoise',{'Vector':N.n('Mapping',{'Vector':o,'Scale':(9,1.1,1),'Rotation':(0,0,.6)}).outputs[0],'Scale':2.4,'Detail':8,'Roughness':.75}).outputs[0]; hu=N.n('TexNoise',{'Vector':o,'Scale':1.7,'Detail':6,'Roughness':.6}).outputs[0]
c=N.escala(N.mix((.155,.078,.036),(.335,.190,.098),N.rampa(ve,.30,.72)),N.por(N.rampa(fi,.30,.72,.70,1.10),N.rampa(ra,.62,.70,1.0,.80)))
mesa=N.sale(N.n('BsdfPrincipled',{'Base Color':c,'Roughness':N.mas(N.rampa(hu,.35,.68,.30,.50),N.rampa(ra,.60,.70,0,.14)),'Specular IOR Level':.45,'Normal':N.n('Bump',{'Height':N.mas(N.por(fi,.5),N.por(ra,.35)),'Strength':.20,'Distance':.012}).outputs[0]}).outputs[0])
objeto('Mesa',malla('Mesa',[(-14,-14,0),(14,-14,0),(14,MURO,0),(-14,MURO,0)],[(0,1,2,3)],liso=False),mesa)
# ── Tapete de corte ──
if not os.path.exists(S+'tapete.png'):
    im=Image.new('RGB',(2700,1900),(20,62,52)); d=ImageDraw.Draw(im); f=ImageFont.truetype(LETRAS+'sk-alegreya-sans-latin-700-normal.ttf',44) if 'ImageFont' in globals() else None
    from PIL import ImageFont; f=ImageFont.truetype(LETRAS+'sk-alegreya-sans-latin-700-normal.ttf',44); u=88; x0,y0=75,70; nx,ny=29,20
    for i in range(nx+1): d.line([(x0+i*u,y0),(x0+i*u,y0+ny*u)],fill=(118,150,118) if i%5==0 else (52,96,82),width=6 if i%5==0 else 3)
    for j in range(ny+1): d.line([(x0,y0+j*u),(x0+nx*u,y0+j*u)],fill=(118,150,118) if j%5==0 else (52,96,82),width=6 if j%5==0 else 3)
    d.line([(x0,y0+ny*u),(x0+ny*u,y0)],fill=(118,150,118),width=4); d.line([(x0,y0+ny*u),(x0+int(ny*u*1.732),y0)],fill=(118,150,118),width=4)
    for i in range(0,nx+1): d.text((x0+i*u,y0+ny*u+8),str(i),font=f,fill=(150,178,142),anchor='mt')
    for k in range(260): a=r_.uniform(0,3.14); x,y=r_.uniform(0,2700),r_.uniform(0,1900); l=r_.exponential(150); d.line([(x,y),(x+math.cos(a)*l,y+math.sin(a)*l)],fill=tuple(int(v) for v in np.array((44,84,72))+r_.normal(0,9)),width=int(r_.choice([1,2,2,3])))
    im.save(S+'tapete.png')
N=Nodos('Tapete'); s_=N.n('SeparateXYZ',{0:N.n('TexCoord').outputs['Object']}); TW,TH=4.5,3.17; uv=N.n('CombineXYZ',{0:N.mas(N.por(s_.outputs[0],1/TW),.5),1:N.mas(N.por(s_.outputs[1],1/TH),.5)}).outputs[0]; no=N.n('TexNoise',{'Vector':N.n('TexCoord').outputs['Object'],'Scale':3.2,'Detail':7,'Roughness':.65}).outputs[0]; gi=N.n('TexNoise',{'Vector':N.n('TexCoord').outputs['Object'],'Scale':70,'Detail':2}).outputs[0]
tap=N.sale(N.n('BsdfPrincipled',{'Base Color':N.escala(N.img(S+'tapete.png',True,uv,extension='EXTEND').outputs[0],N.rampa(no,.25,.8,.82,1.22)),'Roughness':N.rampa(no,.3,.7,.46,.66),'Specular IOR Level':.35,'Normal':N.n('Bump',{'Height':gi,'Strength':.22,'Distance':.006}).outputs[0]}).outputs[0])
from shapely.geometry import Polygon, Point
o=carta('Tapete',[list(Polygon(rect(-TW/2,-TH/2,TW,TH)).buffer(-.12).buffer(.12).exterior.coords)[:-1]],(),tap,.03); o.location=(-.35,-.55,.015); o.rotation_euler[2]=math.radians(-5)
# ── La cama de la impresora, afuera de la máquina, con su primera línea de purga ──
N=Nodos('Cama'); o=N.n('TexCoord').outputs['Object']; v=N.n('TexVoronoi',{'Vector':o,'Scale':62}).outputs['Distance']; ma=N.n('TexNoise',{'Vector':o,'Scale':2.6,'Detail':6}).outputs[0]
cam_=N.sale(N.n('BsdfPrincipled',{'Base Color':N.mix((.30,.175,.050),(.46,.29,.095),ma),'Metallic':.55,'Roughness':N.rampa(ma,.3,.7,.40,.56),'Normal':N.n('Bump',{'Height':v,'Strength':.55,'Distance':.010}).outputs[0]}).outputs[0])
b=Polygon(rect(-1.17,-1.17,2.34,2.34)).buffer(-.08).buffer(.08).union(Polygon(rect(-.34,-1.33,.68,.22)).buffer(-.05).buffer(.05)); o=carta('Cama',[list(b.exterior.coords)[:-1]],(),cam_,.012); o.location=(-.06,-.02,.04); o.rotation_euler[2]=math.radians(4)
ZC=.047
# ── El plástico: rojo, de una sola bobina ──
N=Nodos('PLA'); n=N.n('TexNoise',{'Vector':N.n('TexCoord').outputs['Object'],'Scale':22,'Detail':3}).outputs[0]
pla=N.sale(N.n('BsdfPrincipled',{'Base Color':N.mix((.60,.030,.016),(.70,.050,.022),n),'Roughness':N.rampa(n,.3,.7,.24,.40),'Specular IOR Level':.5,'Subsurface Weight':.35,'Subsurface Radius':(.08,.016,.008),'Subsurface Scale':.5}).outputs[0])
H=np.load(S+'hebras.npy',allow_pickle=True); NIDO=curva('Nido',list(H),.0078,pla,2)
# abajo está lo que sí le salió: los primeros centímetros de una lámpara
A_=.05; me=pared('mod-01',A_,1); bm=bmesh.new(); bm.from_mesh(me); borde=lambda a:.355+.035*math.sin(a*2+1)+.018*math.sin(a*7+2); bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z>borde(math.atan2(v.co.y,v.co.x))],context='VERTS'); bm.to_mesh(me); bm.free(); BA=objeto('Empezada',me,pla); BA.location=(-.26,.0,ZC-.05); BA.scale=(.92,.92,.92)
so=BA.modifiers.new('g','SOLIDIFY'); so.thickness=.014
R2=[] # los hilos que suben de ahí al nido, y los que se cayeron
for k in range(34):
    a=r_.uniform(0,6.28); hh=H[r_.integers(len(H))]; c=hh[r_.integers(len(hh))].astype(float); 
    if c[2]>1.0: continue
    p0=np.array((-.26+.58*math.cos(a),.58*math.sin(a),.36)); mid=(p0+c)/2+r_.normal(0,.10,3); mid[2]=max(.3,mid[2]); R2.append(cat([p0,mid,c],16))
for k in range(16):
    x,y=-.2+r_.normal(0,.55),r_.normal(-.2,.42); a=r_.uniform(0,6.28); ka=r_.choice([-1,1])*r_.uniform(1.6,4.5); P=[]
    for t in range(int(r_.uniform(40,150))): ka+=r_.normal(0,.10); a+=ka*.03; x+=math.cos(a)*.03; y+=math.sin(a)*.03; P.append((x,y,ZC+.012+.02*abs(math.sin(t*.21+k))*(r_.random()<.98)))
    P=np.array(P); [P.__setitem__(slice(1,-1),(P[:-2]+2*P[1:-1]+P[2:])/4) for _ in range(3)]; R2.append(P)
curva('Hilos',R2,.0075,pla,2)
R3=[] # lo que junta el nido con lo que sí salió
for k in range(60):
    a=r_.uniform(0,6.28); rr=.56*math.sqrt(r_.random()); x,y,z=-.26+rr*math.cos(a),rr*math.sin(a),r_.uniform(.10,.62); a=r_.uniform(0,6.28); ka=r_.choice([-1,1])*r_.uniform(2.2,5.5); P=[]; vz=0
    for t in range(int(r_.uniform(50,150))):
        ka+=r_.normal(0,.12); a+=ka*.028; x+=math.cos(a)*.028; y+=math.sin(a)*.028; vz+=r_.normal(0,.0035)-.06*vz-.012*(z-.42); z=min(.74,max(.06,z+vz))
        if (x+.26)**2+y*y>(.60 if z<.36 else .74)**2: a+=1.0
        P.append((x,y,z))
    P=np.array(P); [P.__setitem__(slice(1,-1),(P[:-2]+2*P[1:-1]+P[2:])/4) for _ in range(3)]; R3.append(P)
curva('Relleno',R3,.0078,pla,2)
fa=[[(-.26+rr*math.cos(t),rr*math.sin(t),ZC+.003) for t in np.linspace(0,6.283,90,endpoint=False)] for rr in (.80,.816)]; o=curva('Falda',fa,.0055,pla,2,True); curva('Purga',[[(-1.05,-.95,ZC+.003),(-1.05,.75,ZC+.003)],[(-1.035,.75,ZC+.003),(-1.035,-.95,ZC+.003)]],.0065,pla,2)
# ── Lo que siempre hay en una mesa así ──
neg=mat_simple('Negro',(.014,.014,.015),.42,.45); met=mat_simple('Acero',(.56,.55,.53),.27,.5,Metallic=1.0); lat=mat_simple('Laton',(.66,.40,.13),.26,.5,Metallic=1.0)
def bobina(x,y,z,gira=0,ladea=0):
    e=cuelga(bpy.data.objects.new('Bobina',None)); T=[]
    N=Nodos('Bob'); pl=N.sale(N.n('BsdfPrincipled',{'Base Color':(.022,.022,.024,1),'Roughness':.38,'Specular IOR Level':.5}).outputs[0])
    for z0 in (0,.60): T.append(objeto('Tapa',torno([(.27,z0),(.985,z0),(1.0,z0+.012),(1.0,z0+.028),(.985,z0+.04),(.27,z0+.04)],128),pl))
    T.append(objeto('Centro',torno([(.27,0),(.27,.64),(.30,.64),(.30,0)],96),pl)); V_=[]
    for c in range(3): rr=.86-.0*c; V_.append(np.array([((rr+.012*math.sin(t*3.1+c)+.0005*t)*math.cos(t),(rr+.012*math.sin(t*3.1+c)+.0005*t)*math.sin(t),.06+.0168*(t/6.283)%.52) for t in np.linspace(0,6.283*10.2,900)])+np.array((0,0,.175*c)))
    T.append(objeto('Vueltas',torno([(.30,.04),(.850,.04),(.850,.60),(.30,.60)],128),pla)); T.append(curva('Vuelta',[v[v[:,2]<.59] for v in V_],.0088,pla,3))
    for t in T: t.parent=e
    e.location=(x,y,z); e.rotation_euler=(ladea,0,gira); return e
bobina(2.38,.28,.02,.4)
curva('Suelto',[cat([(1.62,-.10,.35),(1.30,-.42,.06),(1.22,-.05,.05),(1.05,-.10,.045),(1.30,-.42,.05),(1.16,-.86,.05),(.86,-.95,.055)],20)],.0088,pla,3)
# taza con lo que queda de café
N=Nodos('Barro'); n=N.n('TexNoise',{'Vector':N.n('TexCoord').outputs['Object'],'Scale':5,'Detail':6}).outputs[0]; ba=N.sale(N.n('BsdfPrincipled',{'Base Color':N.mix((.62,.57,.48),(.72,.67,.58),n),'Roughness':.24,'Coat Weight':.5,'Coat Roughness':.08}).outputs[0]); caf=mat_simple('Cafe',(.020,.009,.004),.06,.5)
t_=objeto('Taza',torno([(.001,.03),(.30,.03),(.33,0),(.36,.02),(.395,.12),(.41,.40),(.415,.90),(.405,.93),(.385,.93),(.375,.90),(.370,.40),(.35,.12),(.001,.08)],96),ba); t_.location=(-1.95,.95,0); k_=objeto('Cafe',torno([(.001,.52),(.372,.52)],64),caf); k_.location=t_.location; curva('Asa',[cat([(-1.95-.40,.95,.74),(-1.95-.66,.95,.70),(-1.95-.70,.95,.42),(-1.95-.41,.95,.24)],14)],.045,ba,6)
# cinta, tornillos, boquilla, recortes y el lápiz
ci=mat_simple('Cinta',(.60,.47,.27),.62,.3); cr=mat_simple('Carton',(.36,.25,.15),.85,.2); o=objeto('Cinta',torno([(.385,0),(.52,0),(.525,.02),(.525,.22),(.52,.24),(.385,.24)],96),ci); o.location=(-1.62,-1.05,.03); o=objeto('Tubo',torno([(.37,0),(.387,0),(.387,.24),(.37,.24)],96),cr); o.location=(-1.62,-1.05,.03)
for x,y,a in ((.98,-1.32,.3),(1.12,-1.20,1.9),(1.05,-1.46,4.0),(-1.02,-1.55,2.2)):
    o=objeto('Tornillo',torno([(.001,-.02),(.018,0),(.018,.13),(.036,.135),(.040,.15),(.036,.172),(.001,.175)],24),met); o.rotation_euler=(math.pi/2,0,a); o.location=(x,y,.068)
o=objeto('Boquilla',torno([(.005,0),(.010,0),(.045,.05),(.045,.07),(.030,.072),(.030,.13),(.005,.13)],6),lat); o.location=(.70,-1.38,.032)
RE=[]
for k in range(70): x,y=r_.normal(-.1,1.15),r_.normal(-1.15,.42); a=r_.uniform(0,6.28); l=r_.uniform(.03,.16); c_=r_.uniform(-3,3); RE.append([(x+math.cos(a+c_*t)*t*l,y+math.sin(a+c_*t)*t*l,.036+.010*math.sin(3.1*t)) for t in np.linspace(0,1,6)])
curva('Recortes',RE,.0085,pla,2)
ma_=mat_simple('LapizA',(.74,.42,.03),.35,.5); o=objeto('Lapiz',torno([(.001,0),(.012,.03),(.036,.13),(.0361,1.62),(.034,1.63)],6),ma_); o.rotation_euler=(math.pi/2,0,math.radians(118)); o.location=(-1.28,-1.92,.066); o=objeto('Goma',torno([(.034,1.62),(.036,1.70),(.030,1.74),(.001,1.745)],24),mat_simple('Goma',(.62,.25,.22),.7,.2)); o.rotation_euler=(math.pi/2,0,math.radians(118)); o.location=(-1.28,-1.92,.066); o=objeto('Punta',torno([(.001,0),(.0125,.031)],12),neg); o.rotation_euler=(math.pi/2,0,math.radians(118)); o.location=(-1.28,-1.92,.066)
# pinzas de corte
az=mat_simple('Mango',(.02,.07,.22),.45,.4); 
def pinza(x,y,g):
    e=cuelga(bpy.data.objects.new('Pinza',None)); T=[]
    for s in (-1,1):
        c=curva('Mango',[cat([(s*.03,.02,.05),(s*.13,-.22,.05),(s*.20,-.55,.05),(s*.15,-.92,.05),(s*.10,-1.04,.05)],12)],.052,az,6); c.scale=(1,1,.8); T.append(c); b=caja('Quijada',s*.045,.20,.045,.075,.36,.055,met,.014,-s*.10); T.append(b)
    T.append(objeto('Eje',torno([(.001,.0),(.055,.0),(.055,.085),(.045,.095),(.001,.095)],32),met)); T[-1].location=(0,.03,0)
    for t in T: t.parent=e
    e.location=(x,y,.03); e.rotation_euler[2]=g; return e
pinza(-1.05,-.98,math.radians(-52))
# un papelito pegado en la pared
if not os.path.exists(S+'nota.png'):
    from PIL import ImageFont; im=Image.new('RGB',(700,700),(238,206,92)); d=ImageDraw.Draw(im); f=ImageFont.truetype(LETRAS+'sk-reenie-beanie-latin-400-normal.ttf',250); d.text((56,120),'NO',font=f,fill=(26,28,60)); d.text((56,300),'TIRAR',font=f,fill=(26,28,60)); d.line([(60,545),(560,520)],fill=(26,28,60),width=10); d.line([(90,580),(520,560)],fill=(26,28,60),width=8); im.filter(ImageFilter.GaussianBlur(.8)).save(S+'nota.png')
N=Nodos('Nota'); s_=N.n('SeparateXYZ',{0:N.n('TexCoord').outputs['Object']}); uv=N.n('CombineXYZ',{0:N.mas(N.por(s_.outputs[0],1/.76),.5),1:N.mas(N.por(s_.outputs[1],1/.76),.5)}).outputs[0]; nota=N.sale(N.n('MixShader',{0:.12,1:N.n('BsdfDiffuse',{'Color':N.img(S+'nota.png',True,uv,extension='EXTEND').outputs[0]}),2:N.n('BsdfTranslucent',{'Color':(.8,.6,.2,1)})}).outputs[0])
n=14; X,Y=np.meshgrid(np.linspace(-.38,.38,n),np.linspace(-.38,.38,n)); Z=.012+.17*np.clip((.10-Y)/.48,0,1)**2.2*(1+.35*X); V_=np.stack([X,Y,Z],-1).reshape(-1,3); i,j=np.meshgrid(np.arange(n-1),np.arange(n-1)); a=(j*n+i).ravel(); o=objeto('Nota',malla('Nota',V_,np.stack([a,a+1,a+n+1,a+n],1)),nota); o.matrix_world=Matrix.Translation((-1.62,MURO-.002,4.62))@Matrix.Rotation(math.radians(5),4,'Y')@Matrix.Rotation(math.pi/2,4,'X')
# ── El foco ──
FO=cuelga(bpy.data.objects.new('Foco',None)); T=[]
N=Nodos('Vidrio'); lp=N.n('LightPath'); vid=N.n('BsdfGlass',{'Color':(1,.97,.92,1),'Roughness':0.0,'IOR':1.12}); N.sale(N.n('MixShader',{0:N.mate('MAXIMUM',lp.outputs['Is Shadow Ray'],lp.outputs['Is Diffuse Ray']),1:vid,2:N.n('BsdfTransparent')}).outputs[0])
T.append(objeto('Vidrio',torno([(.105,-.52),(.115,-.44),(.150,-.34),(.215,-.21),(.272,-.09),(.298,.02),(.298,.12),(.272,.21),(.215,.285),(.12,.33),(.001,.343)],80),N.m)); VI=T[-1]
fil=Nodos('Hilo de luz'); fil.sale(fil.n('Emission',{'Color':(1,.55,.20,1),'Strength':fil.valor('foco',300.0)}).outputs[0]); fil.m.cycles.emission_sampling='NONE'; FI=[]
for k in range(4): a=k*math.pi/2+.4; FI.append([(.045*math.cos(a),.045*math.sin(a),-.26),(.115*math.cos(a+.25),.115*math.sin(a+.25),-.02),(.050*math.cos(a+.5),.050*math.sin(a+.5),.16)])
hi=curva('Hilos de luz',FI,.0085,fil.m,3); T.append(hi); T.append(curva('Poste',[[(0,0,-.50),(0,0,-.20)],[(0,0,-.20),(0,0,.17)]],.012,mat_simple('Vidriop',(.7,.7,.7),.1,.5),4))
ro=[(.115,-.52)]+[(.128+.010*(1 if k%2 else -1),-.53-.022*k) for k in range(12)]+[(.10,-.80)]; T.append(objeto('Rosca',torno(ro,64),met)); T.append(objeto('Socket',torno([(.001,-1.30),(.075,-1.29),(.10,-1.24),(.165,-1.17),(.180,-1.10),(.180,-.66),(.172,-.63),(.150,-.63),(.150,-.80),(.001,-.80)],64),neg))
for t in T: t.parent=FO; t.visible_diffuse=False
LU=[]
for nm in ('Pared','Resto','Madera'):
    l=bpy.data.lights.new(nm,'POINT'); l.color=(1,.655,.355); l.shadow_soft_size=.030; o=cuelga(bpy.data.objects.new(nm,l)); o.visible_camera=False; LU.append(o)
def grupo(n,objs):
    c=bpy.data.collections.new(n)
    for o in objs: c.objects.link(o)
    return c
# ── Lo macizo y la máscara: nomás dan sombra ──
nomas=lambda o:[setattr(o,a,False) for a in ('visible_camera','visible_diffuse','visible_glossy','visible_transmission','visible_volume_scatter')]
opaco=mat_simple('Opaco',(0,0,0),1,0); PZ=json.load(open(S+'pedazos.json')); V_=[]; F_=[]
from mathutils.geometry import tessellate_polygon
for z in PZ:
    lz=[[Vector(en(u/NP,v/NP,z['s'])) for u,v in L_] for L_ in [z['fuera']]+z['hoyos']]; pl=[x for L_ in lz for x in L_]; d2=[[Vector((x.x,x.z,0)) for x in L_] for L_ in lz]; b0=len(V_); V_+= [tuple(x) for x in pl]; F_+=[tuple(b0+i for i in t) for t in tessellate_polygon(d2)]
PED=objeto('Pedazos',malla('Pedazos',V_,F_,liso=False),opaco); nomas(PED)
N=Nodos('Mascara'); s_=N.n('UVMap',uv_map='uv').outputs[0]; IMA=N.img(S+'mascara0.png' if os.path.exists(S+'mascara0.png') else S+'oscuro.png',False,s_,extension='CLIP'); N.sale(N.n('MixShader',{0:IMA.outputs[0],1:N.n('BsdfTransparent'),2:N.n('BsdfDiffuse',{'Color':(0,0,0,1)})}).outputs[0]); X0,X1,Z0,Z1=mv.MARCO; k_=.60
es=[P0+(np.array((x,MURO,z))-P0)*k_ for x,z in ((X0,Z0),(X1,Z0),(X1,Z1),(X0,Z1))]; MA=objeto('Mascara',malla('Mascara',[tuple(e) for e in es],[(0,1,2,3)],[(0,0),(1,0),(1,1),(0,1)],liso=False),N.m); nomas(MA)
FORRO=Nodos('Forro'); uv=FORRO.n('TexCoord').outputs['UV']; s_=FORRO.n('SeparateXYZ',{0:uv}); u=FORRO.por(s_.outputs[0],330); v=FORRO.por(s_.outputs[1],10.0); tr=FORRO.mate('MAXIMUM',FORRO.mate('SINE',FORRO.por(FORRO.mas(u,v),math.pi)),FORRO.mate('SINE',FORRO.por(FORRO.mate('SUBTRACT',u,v),math.pi))); FORRO.sale(FORRO.n('BsdfPrincipled',{'Base Color':FORRO.mix((.008,.007,.008),(.050,.044,.042),FORRO.rampa(tr,.2,1)),'Roughness':.6,'Specular IOR Level':.4,'Normal':FORRO.n('Bump',{'Height':tr,'Strength':.8,'Distance':.010}).outputs[0]}).outputs[0])
CAB=curva('Cable',[mv.cable(0)],.034,FORRO.m,6)
# luces: la de la pared nomás ve la pared, y la tapan los pedazos o la máscara; la otra alumbra todo lo demás
TODO=[o for o in O if o.type in('MESH','CURVE')]; paredes=[MU,O['Nota']]; dentro=[VI,hi,O['Poste']]
LU[0].light_linking.receiver_collection=grupo('Recibe pared',paredes); GA=grupo('Tapa pared',[o for o in TODO if o not in dentro+[MU,O['Mesa'],O['Relleno'],O['Hilos']]]); LU[0].light_linking.blocker_collection=GA
LU[1].light_linking.receiver_collection=grupo('Recibe resto',[o for o in TODO if o not in paredes+[PED,MA,O['Mesa'],O['Tapete']]]); LU[1].light_linking.blocker_collection=grupo('Tapa resto',[o for o in TODO if o not in dentro+[PED,MA]])
LU[2].light_linking.receiver_collection=grupo('Recibe madera',[O['Mesa'],O['Tapete']]); LU[2].light_linking.blocker_collection=LU[1].light_linking.blocker_collection
b=sc.world.node_tree.nodes['Background']; b.inputs[0].default_value=(.20,.33,.72,1); b.inputs[1].default_value=.010
VE=area((9,-3,7),34,(3,4),(.34,.50,1.0),(0,1,1)); REC=grupo('nada',[]) # la ventana
cam=bpy.data.cameras.new('Cam'); CA=cuelga(bpy.data.objects.new('Cam',cam)); sc.camera=CA; cam.sensor_width=36; cam.dof.use_dof=True
def pon_cuadro(f,**mas):
    e=mv.estado(f); e.update(mas); L=Vector(e['foco']); eje=Vector(e['eje']).normalized() # el foco acostado; `rueda` es cuánto ha girado sobre sí mismo
    q=eje.to_track_quat('Z','Y')@Quaternion((0,0,1),e['rueda']); FO.matrix_world=Matrix.Translation(L)@q.to_matrix().to_4x4()
    for l in LU: l.location=L; l.data.energy=(1150*e.get('pared',1) if l is LU[0] else 430 if l is LU[1] else 190)*e['luz']
    fil.t.nodes['foco'].outputs[0].default_value=300*e['luz']+e['brasa']*40; fil.t.nodes['Emission'].inputs[0].default_value=(1,.55,.20,1) if e['luz']>.05 else (1,.16,.02,1)
    P=mv.cable(f); s=CAB.data.splines[0]; s.points.foreach_set('co',np.c_[P,np.ones(len(P))].ravel()); CAB.data.update_tag()
    magia=e['mascara'] is not None; MA.hide_render=not magia; PED.hide_render=magia
    if magia: IMA.image=bpy.data.images.load(mv.mascara(f),check_existing=False); IMA.image.colorspace_settings.name='Non-Color'
    for o in (NIDO,CAB):
        ya=o.name in [x.name for x in GA.objects]
        if magia and ya: GA.objects.unlink(o)
        elif not magia and not ya: GA.objects.link(o)
    CA.location=e['cam']; d=Vector(e['mira'])-Vector(e['cam']); tx,ty,tz=e['tiembla']; CA.rotation_euler=(d.to_track_quat('-Z','Y')@Quaternion((0,1,0),tx)@Quaternion((1,0,0),ty)@Quaternion((0,0,1),tz)).to_euler(); cam.lens=e['lente']; cam.dof.focus_distance=e['foca']; cam.dof.aperture_fstop=e['f']; return e
if __name__=='__main__':
    a=sys.argv[1]; L_=list(range(int(a.split('-')[0]),int(a.split('-')[1])+1)) if '-' in a else [int(x) for x in a.split(',')]
    for f in L_:
        r=SALE+'%04d.npy'%f
        if os.path.exists(r) and SALE.endswith('final/'): continue
        try: os.close(os.open(r+'.mio',os.O_CREAT|os.O_EXCL)) if SALE.endswith('final/') else None
        except FileExistsError: continue
        t=time.time(); v=abs(mv.corre((f+.25)/24)-mv.corre((f-.25)/24)); n=1 if v<.012 else int(min(5,max(2,round(v/.045)))) # con el obturador abierto medio cuadro, lo que corre deja estela
        sc.cycles.samples=max(6,int(round(m/n**.75))); x=0
        for k in range(n): e=pon_cuadro(f+(.5*(k+.5)/n-.25 if n>1 else 0)); sc.cycles.seed=k; x=x+rinde(sc,SALE+'x%d.exr'%os.getpid())/n
        np.save(r,x.astype(np.float16)); print('cuadro',f,round(time.time()-t,1),'s p50/p99',np.percentile(x,50).round(3),np.percentile(x,99).round(2),flush=True)
        if SALE.endswith('final/'): os.remove(r+'.mio')
        else: guarda(a_pantalla(florece(x,.8,1.6),e['expo']),SALE+'%04d.png'%f,grano=.012)
