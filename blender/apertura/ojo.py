"""El arranque: se prende el ojo, la luz corre por las líneas del gato, la cámara se acerca, y el ojo es un foco. Se afloja y se le cae.
python ojo.py cuadros ancho alto muestras [carpeta]      cuadros: 3,9,20 o 0-75"""
import os
import sys, time, os, math, re; sys.path[:0]=[os.path.dirname(os.path.abspath(__file__)),os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]
from papel import *
from shapely.geometry import Polygon
import mueve as mv
from rutas import S, LETRAS; w,h,m=[int(x) for x in sys.argv[2:5]]; SALE=S+(sys.argv[5] if len(sys.argv)>5 else 'ojo_p')+'/'; os.makedirs(SALE,exist_ok=True); PIE=w<h; FPS=24
ULTIMO=80; T_CHISPA=.20; T_CORRE=(.66,1.34); T_ENTRA=(1.60,2.42); T_AFLOJA=2.60; T_CAE=3.00
def alinea(f): return f/FPS
sc=limpia(); ajusta(sc,w,h,m,100,rebotes=5); cy=sc.cycles; cy.diffuse_bounces=2; cy.glossy_bounces=3; cy.transmission_bounces=6; cy.sample_clamp_indirect=3; cy.denoising_prefilter='FAST'; cy.adaptive_threshold=.03
r_=sc.render; r_.use_motion_blur=True; r_.motion_blur_shutter=.5; r_.fps=FPS
d=re.search(r' d="([^"]+)"',open(os.path.join(RAIZ,'public','img','sello.svg')).read()).group(1); T=[[tuple(map(float,p.split(' '))) for p in r.rstrip('Z').split('L')] for r in d.split('M')[1:]]
XY=lambda p:((p[0]-200)/100,(172-p[1])/100); OJO=np.array(XY((150.5,175.0))); C0=Vector((OJO[0],0,OJO[1]))
def sin_repetir(t):
    """El sello viene en rectas. De cerca se le notan: se redondea sin moverlo de su lugar."""
    p=np.array(t[:-1] if t[0]==t[-1] else t,float)
    if len(p)<8: return [tuple(x) for x in p]
    for _ in range(2): q=np.roll(p,-1,0); p=np.stack([p*.75+q*.25,p*.25+q*.75],1).reshape(-1,2)
    return [tuple(x) for x in p]
def curva2(nombre,trazos,hondo,bisel,mat,hoyo=None):
    c=bpy.data.curves.new(nombre,'CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=hondo; c.bevel_depth=bisel; c.bevel_resolution=3; L=[[XY(p) for p in sin_repetir(t)] for t in trazos]
    if hoyo: L.append([(OJO[0]+hoyo*math.cos(a),OJO[1]+hoyo*math.sin(a)) for a in np.linspace(0,2*math.pi,72,endpoint=False)])
    for t in L: s=c.splines.new('POLY'); s.points.add(len(t)-1); s.use_cyclic_u=True; s.points.foreach_set('co',np.array([(x,y,0,1) for x,y in t],np.float32).ravel())
    c.materials.append(mat); o=cuelga(bpy.data.objects.new(nombre,c)); o.rotation_euler=(math.pi/2,0,0); return o
# la placa: plástico rojo impreso acostado. Las líneas de la última capa se ven en diagonal, y no es perfecta
N=Nodos('Placa'); pos=N.n('NewGeometry').outputs['Position']; s=N.n('SeparateXYZ',{0:pos}); ru=N.n('TexNoise',{'Vector':pos,'Scale':6,'Detail':5,'Roughness':.6}).outputs[0]; fi=N.n('TexNoise',{'Vector':pos,'Scale':90,'Detail':3}).outputs[0]
raya=N.mate('SINE',N.por(N.mas(s.outputs[0],s.outputs[2],N.por(ru,.012)),2*math.pi/.030)); ray2=N.n('TexNoise',{'Vector':N.n('Mapping',{'Vector':pos,'Scale':(38,1,1.4),'Rotation':(0,math.radians(38),0)}).outputs[0],'Scale':1,'Detail':4}).outputs[0]
placa=N.sale(N.n('BsdfPrincipled',{'Base Color':N.escala((.62,.020,.026),N.rampa(ru,.25,.8,.82,1.10)),'Roughness':N.mas(N.rampa(ru,.3,.7,.26,.40),N.rampa(ray2,.60,.74,0,.12)),'Specular IOR Level':.5,'Coat Weight':.25,'Coat Roughness':.16,'Subsurface Weight':.25,'Subsurface Radius':(.10,.014,.010),'Subsurface Scale':.6,'Normal':N.n('Bump',{'Height':N.mas(raya,N.por(ru,1.2),N.por(fi,.35)),'Strength':.20,'Distance':.006}).outputs[0]}).outputs[0])
fuera=[t for i,t in enumerate(T) if i!=19]; PL=curva2('Placa',fuera,.10,.012,placa,hoyo=.205)
# atrás, el acrílico por donde corre la luz desde el ojo
ojo=(OJO[0],0,OJO[1]); VAL=[]
def brilla(nombre,fuerza,color):
    N=Nodos(nombre); d=N.vec('DISTANCE',N.vec('MULTIPLY',N.n('NewGeometry').outputs['Position'],(1,0,1)),ojo); r=N.valor('radio',0.0); v=N.por(N.rampa(N.mate('SUBTRACT',r,d),0.0,.55),N.valor('fuerza',0.0)); punta=N.exp(N.por(N.mate('ABSOLUTE',N.mate('SUBTRACT',N.mate('SUBTRACT',r,d),.12)),-7.0)); des=N.n('TexNoise',{'Vector':N.n('NewGeometry').outputs['Position'],'Scale':1.6,'Detail':2}).outputs[0]
    N.sale(N.n('Emission',{'Color':color,'Strength':N.por(N.mas(v,N.por(punta,N.valor('frente',0.0))),N.rampa(des,.3,.7,.72,1.15),fuerza)}).outputs[0]); VAL.append(N); return N.m
ac=curva2('Acrilico',T[:1],0,0,brilla('Acrilico',9.0,(1,.60,.24,1)),hoyo=.205); ac.location.y=.125; ac.scale=(.985,.985,1); ac.visible_diffuse=ac.visible_shadow=False
at=curva2('Atras',T[:1],0,0,brilla('Atras',8.0,(1,.58,.22,1))); at.location.y=.16; at.scale=(.97,.97,1); at.visible_camera=at.visible_glossy=False
# la pared del taller, con los mismos brochazos
N=Nodos('Yeso'); o=N.n('TexCoord').outputs['Object']; br=N.n('TexNoise',{'Vector':N.n('Mapping',{'Vector':o,'Scale':(5.2,1,.55)}).outputs[0],'Scale':1.0,'Detail':9,'Roughness':.66,'Distortion':.5}).outputs[0]; gr=N.n('TexNoise',{'Vector':o,'Scale':38,'Detail':6,'Roughness':.7}).outputs[0]; ma=N.n('TexNoise',{'Vector':o,'Scale':.8,'Detail':5,'Roughness':.6}).outputs[0]
c=N.escala(N.mix((.60,.48,.34),(.72,.60,.45),N.rampa(ma,.3,.7)),N.rampa(gr,.2,.8,.90,1.08)); muro=N.sale(N.n('BsdfPrincipled',{'Base Color':c,'Roughness':.86,'Specular IOR Level':.18,'Normal':N.n('Bump',{'Height':N.mas(br,N.por(gr,.14)),'Strength':.85,'Distance':.10}).outputs[0]}).outputs[0])
objeto('Muro',malla('Muro',[(-12,.36,-9),(12,.36,-9),(12,.36,9),(-12,.36,9)],[(0,1,2,3)],liso=False),muro)
# el ojo: el mismo foco que después rueda por la mesa. Su hilo está doblado como la pupila del sello
FO=cuelga(bpy.data.objects.new('Foco',None)); FO.rotation_mode='QUATERNION'; P_=[]
N=Nodos('Vidrio'); lp=N.n('LightPath'); hue=N.n('TexNoise',{'Vector':N.n('TexCoord').outputs['Object'],'Scale':9,'Detail':5}).outputs[0]; vid=N.n('MixShader',{0:N.mate('MINIMUM',N.por(N.n('Fresnel',{'IOR':1.52}).outputs[0],1.35),1.0),1:N.n('BsdfTransparent',{'Color':(.985,.965,.93,1)}),2:N.n('BsdfGlossy',{'Color':(1,1,1,1),'Roughness':N.rampa(hue,.55,.75,.01,.09)})}); N.sale(N.n('MixShader',{0:N.mate('MAXIMUM',lp.outputs['Is Shadow Ray'],lp.outputs['Is Diffuse Ray']),1:vid,2:N.n('BsdfTransparent')}).outputs[0])
VI=objeto('Vidrio',torno([(.105,-.52),(.115,-.44),(.150,-.34),(.215,-.21),(.272,-.09),(.298,.02),(.298,.12),(.272,.21),(.215,.285),(.12,.33),(.001,.343)],96),N.m); P_.append(VI)
hiloM=Nodos('Hilo'); hiloM.sale(hiloM.n('Emission',{'Color':(1,.44,.110,1),'Strength':hiloM.valor('foco',0.0)}).outputs[0]); hiloM.m.cycles.emission_sampling='NONE'
pu=Polygon([(XY(p)[0]-OJO[0],XY(p)[1]-OJO[1]) for p in sin_repetir(T[19])]).buffer(0); LI=[]
for k in range(5): # de lejos se ve maciza, de cerca es un alambre que da vueltas adentro de la pupila
    q=pu.buffer(-.012-.026*k,join_style=1).simplify(.0006)
    for g in ([q] if q.geom_type=='Polygon' else list(q.geoms)):
        if not g.is_empty and g.area>1e-4: L_=np.array(g.exterior.coords)[:-1]; L_=np.array(suaviza([tuple(x) for x in L_],1)); LI.append(np.c_[L_,np.full(len(L_),.02+.006*k)])
c=bpy.data.curves.new('Hilo','CURVE'); c.dimensions='3D'; c.bevel_depth=.0062; c.bevel_resolution=3
for L_ in LI: s=c.splines.new('POLY'); s.points.add(len(L_)-1); s.use_cyclic_u=True; s.points.foreach_set('co',np.c_[L_,np.ones(len(L_))].astype(np.float32).ravel())
c.materials.append(hiloM.m); HI=cuelga(bpy.data.objects.new('Hilo',c)); P_.append(HI)
met=mat_simple('Acero',(.56,.55,.53),.27,.5,Metallic=1.0); neg=mat_simple('Negro',(.014,.014,.015),.42,.45); vp=mat_simple('Vidriop',(.7,.7,.7),.1,.5)
def alambre(nombre,PP,g,mat):
    c=bpy.data.curves.new(nombre,'CURVE'); c.dimensions='3D'; c.bevel_depth=g; c.bevel_resolution=3; c.use_fill_caps=True
    for P in PP: s=c.splines.new('POLY'); s.points.add(len(P)-1); s.points.foreach_set('co',np.c_[np.asarray(P,float),np.ones(len(P))].astype(np.float32).ravel())
    c.materials.append(mat); return cuelga(bpy.data.objects.new(nombre,c))
P_.append(alambre('Poste',[[(0,0,-.50),(0,0,-.24)],[(0,0,-.24),(-.10,-.06,.0)],[(0,0,-.24),(.05,.13,.0)],[(0,0,-.24),(.09,-.09,.0)]],.008,vp))
P_.append(objeto('Rosca',torno([(.115,-.52)]+[(.128+.010*(1 if k%2 else -1),-.53-.022*k) for k in range(12)]+[(.10,-.80),(.001,-.82)],64),met))
for x in P_: x.parent=FO; x.visible_diffuse=False
objeto('Nicho',torno([(.204,-.10),(.204,.20),(.150,.21),(.150,.24),(.001,.245)],72),neg).matrix_world=Matrix.Translation((OJO[0],0,OJO[1]))@Matrix.Rotation(-math.pi/2,4,'X') # el portalámparas, vacío cuando se cae
l=bpy.data.lights.new('Luz','POINT'); l.color=(1,.655,.355); l.shadow_soft_size=.10; LZ=cuelga(bpy.data.objects.new('Luz',l)); LZ.visible_camera=False; LZ.parent=FO; LZ.location=(0,0,.06)
# una luz de tira que le pasa por encima al plástico, y la ventana del taller
def area(nombre,ancho,alto,color,solo=None):
    a=bpy.data.lights.new(nombre,'AREA'); a.shape='RECTANGLE'; a.size=ancho; a.size_y=alto; a.color=color; a.energy=0; o=cuelga(bpy.data.objects.new(nombre,a)); o.visible_camera=False; o.rotation_mode='QUATERNION'
    if solo: o.light_linking.receiver_collection=solo
    return o
so=bpy.data.collections.new('Solo la placa'); so.objects.link(PL); so.objects.link(VI); BA=area('Barrido',.5,5,(1,.80,.62),so); LL=area('Llena',5,3,(1,.62,.45),so); LL.location=(-1.5,-5,4.5); LL.rotation_quaternion=(Vector((0,0,0))-LL.location).to_track_quat('-Z','Y')
b=sc.world.node_tree.nodes['Background']; b.inputs[0].default_value=(.20,.33,.72,1); b.inputs[1].default_value=.004
cam=bpy.data.cameras.new('Cam'); CA=cuelga(bpy.data.objects.new('Cam',cam)); sc.camera=CA; CA.rotation_mode='QUATERNION'; cam.sensor_fit='VERTICAL'; cam.sensor_height=36; cam.dof.use_dof=True; ASP=w/h
def camara_(f):
    t=f/FPS; a0=(5.35/ASP if PIE else 5.0); z=tramo(t,T_ENTRA[0],T_ENTRA[1]); z=z*z*z*(z*(z*6-15)+10); a=a0*mezcla(1.12,.95,suave(tramo(t,0,1.9))); fin=2.05 if PIE else 1.62; a=math.exp(mezcla(math.log(a),math.log(fin),z)); a*=1-.05*suave(tramo(t,T_ENTRA[1]-.1,T_CAE+.2))
    cx,cz=mezcla(0,OJO[0],z**.8),mezcla(-.02,OJO[1]-(.0 if t<T_CAE else .32*suave(tramo(t,T_CAE+.03,T_CAE+.28))),z**.8); campo=30; d=a/2/math.tan(math.radians(campo/2)); az=mezcla(-.20,.10,suave(tramo(t,0,1.9)))*(1-z)+.16*z
    p=Vector((cx+math.sin(az)*d,-math.cos(az)*d,cz+.05*d*(1-z)+.02*z)); q=(Vector((cx,0,cz))-p).to_track_quat('-Z','Y')@Quaternion((0,0,1),-.10*z+math.radians(.5*mv.ruido(t+3,8,.8)))@Quaternion((0,1,0),mv.ruido(t+3,4,1.0)*.0050)@Quaternion((1,0,0),mv.ruido(t+3,5,1.1)*.0046)
    return p,q,18/math.tan(math.radians(campo/2)),(d-.30 if z>.5 else d-.1),mezcla(1.6,1.1,z)
def foco_(f):
    """Primero se mueve tantito, como cuando algo se está aflojando, y luego lo jala la gravedad: un segundo al cuadrado, 98 decímetros."""
    t=f/FPS; s=t-T_AFLOJA; tic=0 if s<0 else 6.5*(1-math.exp(-s*34)*math.cos(s*46)); u=tramo(t,T_CAE-.16,T_CAE); an=math.radians(tic+15*u*u); c=max(0,t-T_CAE); y=-.22-.012*(s>0)-.03*u-.9*c; z=-.012*min(1,max(0,s)*20)-.055*u*u-49*c*c; an+=7.8*c
    q=Vector((0,-math.cos(an),-math.sin(an))).to_track_quat('Z','Y'); return Vector((OJO[0],y+.02,OJO[1]+z)),q
ant={}
def clava(o,p,q,f):
    if o.name in ant and ant[o.name].dot(q)<0: q.negate()
    ant[o.name]=q.copy(); o.location=p; o.rotation_quaternion=q; o.keyframe_insert('location',frame=f); o.keyframe_insert('rotation_quaternion',frame=f)
for f in range(-1,ULTIMO+2):
    p,q,le,fo,fs=camara_(f); clava(CA,p,q,f); cam.lens=le; cam.dof.focus_distance=fo; cam.dof.aperture_fstop=fs; cam.keyframe_insert('lens',frame=f); cam.dof.keyframe_insert('focus_distance',frame=f); p,q=foco_(f); clava(FO,p,q,f); t=f/FPS
    x=mezcla(-6.5,5.5,suave(tramo(t,.55,2.1))); p=Vector((x,-3.1,1.2)); clava(BA,p,(Vector((x*.25,0,0))-p).to_track_quat('-Z','Y'),f)
for a in bpy.data.actions:
    for ca in getattr(a,'layers',[]):
        for ti in ca.strips:
            for bo in ti.channelbags:
                for c in bo.fcurves:
                    for k in c.keyframe_points: k.interpolation='LINEAR'
def luz_(t):
    """El foco: golpe, casi se va, y se queda. Cuando se afloja, falla."""
    g=t-T_CHISPA; v=0 if g<0 else .8 if g<.045 else .10 if g<.12 else mezcla(.45,1.0,suave(tramo(g,.12,.42)))
    if t>T_AFLOJA: v*=(.35 if t-T_AFLOJA<.05 else 1.0 if t<T_CAE-.17 else .55 if math.sin(t*70)>0 else 1.0)
    return v
def vive(f):
    t=f/FPS; v=luz_(t); r=0 if t<T_CHISPA else mezcla(.10,.62,sale(tramo(t,T_CHISPA,T_CORRE[0])))+4.6*suave(tramo(t,*T_CORRE)); apaga=1-suave(tramo(t,T_CAE-.02,T_CAE+.11)); sube=1+.6*suave(tramo(t,*T_ENTRA)); cerca=suave(tramo(t,T_ENTRA[0]+.30,T_ENTRA[1]+.1))
    for N in VAL: pon(N.m,radio=r,fuerza=v*sube*apaga*mezcla(1,.24,cerca)*(t>T_CORRE[0]-.08),frente=1.6*tramo(t,T_CORRE[0]-.02,T_CORRE[0]+.08)*(1-tramo(t,1.2,1.4)))
    hiloM.t.nodes['foco'].outputs[0].default_value=mezcla(40,9.5,cerca)*v; l.energy=mezcla(3.0,12.0,cerca)*v; BA.data.energy=210*suave(tramo(t,.62,1.0))*(1-.93*cerca)*apaga; LL.data.energy=30*suave(tramo(t,.85,1.5))*(1-.70*cerca)*apaga
if __name__=='__main__':
    a=sys.argv[1]; L_=list(range(int(a.split('-')[0]),int(a.split('-')[1])+1)) if '-' in a else [int(x) for x in a.split(',')]; fin='ojo_f' in SALE
    for f in L_:
        r=SALE+'%04d.npy'%f
        if fin and os.path.exists(r): continue
        if fin:
            try: os.close(os.open(r+'.mio',os.O_CREAT|os.O_EXCL))
            except FileExistsError: continue
        t=time.time(); vive(f); sc.frame_set(f); vive(f); x=rinde(sc,SALE+'x%d.exr'%os.getpid()); np.save(r,x.astype(np.float16)); print('cuadro',f,round(time.time()-t,1),'s p50/p99',np.percentile(x,50).round(4),np.percentile(x,99).round(2),flush=True)
        if fin: os.remove(r+'.mio')
