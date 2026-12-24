"""Lo que se usa en todos los cuartos: cámara, lámpara fina con sus rayitas, luces por separado y las cosas de siempre."""
import os
import sys, os, math, time, json; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from papel import *
from PIL import ImageFont
from rutas import S, LETRAS; os.makedirs(S+'tex',exist_ok=True)
LX,LY,KL=.46,-3.10,1.28 # dónde se para la lámpara y qué tan grande. Es el mismo lugar en todos lados
CAM=((0,-15.2,5.3),(0,-1.95,1.62),59)
def area(d,e,t,c,a,nombre='Area'):
    l=bpy.data.lights.new(nombre,'AREA'); l.shape='RECTANGLE'; l.size,l.size_y=t; l.energy=e; l.color=c; o=cuelga(bpy.data.objects.new(nombre,l)); o.location=d; o.rotation_euler=(Vector(a)-Vector(d)).to_track_quat('-Z','Y').to_euler(); return o
def curva(nombre,PP,g,mat,res=3,cierra=False):
    c=bpy.data.curves.new(nombre,'CURVE'); c.dimensions='3D'; c.bevel_depth=g; c.bevel_resolution=res; c.use_fill_caps=True
    for P in PP: s=c.splines.new('POLY'); s.points.add(len(P)-1); s.points.foreach_set('co',np.c_[np.asarray(P,float),np.ones(len(P))].astype(np.float32).ravel()); s.use_cyclic_u=cierra
    c.materials.append(mat); return cuelga(bpy.data.objects.new(nombre,c))
def cat(P,n=24):
    P=[np.array(x,float) for x in P]; P=[2*P[0]-P[1]]+P+[2*P[-1]-P[-2]]; r=[]
    for i in range(1,len(P)-2):
        for t in np.linspace(0,1,n,endpoint=False): a,b,c,d=P[i-1:i+3]; r.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(r+[P[-2]])
def caja(nombre,cx,cy,cz,sx,sy,sz,mat,bisel=.01,giro=0,seg=3):
    Q=[(a*sx/2,b*sy/2,c*sz/2) for a in (-1,1) for b in (-1,1) for c in (-1,1)]; o=objeto(nombre,malla(nombre,Q,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],liso=False),mat); o.location=(cx,cy,cz); o.rotation_euler[2]=giro
    if bisel: b=o.modifiers.new('b','BEVEL'); b.width=bisel; b.segments=seg
    return o
def plano(nombre,P,mat,uv=((0,0),(1,0),(1,1),(0,1))): return objeto(nombre,malla(nombre,P,[(0,1,2,3)],list(uv),liso=False),mat)
def liso(nombre,color,rug=.5,bri=.45,**k): return mat_simple(nombre,color,rug,bri,**k)
def foto_(nombre,w,h,pinta,fondo=(240,232,214)):
    r=S+'tex/'+nombre+'.png'
    if not os.path.exists(r): im=Image.new('RGB',(w,h),fondo); pinta(im,ImageDraw.Draw(im)); im.save(r)
    return r
def impreso(nombre,ruta,rug=.5,gasto=.12,repite=False):
    N=Nodos(nombre); uv=N.n('UVMap',uv_map='uv').outputs[0]; no=N.n('TexNoise',{'Vector':N.n('TexCoord').outputs['Object'],'Scale':4,'Detail':7,'Roughness':.7}).outputs[0]
    return N.sale(N.n('BsdfPrincipled',{'Base Color':N.escala(N.img(ruta,True,uv,extension='REPEAT' if repite else 'EXTEND').outputs[0],N.rampa(no,.3,.75,1-gasto,1+gasto*.4)),'Roughness':N.rampa(no,.3,.7,rug-.08,rug+.10),'Specular IOR Level':.4}).outputs[0])
def madera(nombre,a,b,rug=(.30,.50),largo=(.42,5.6,1),giro=0):
    N=Nodos(nombre); o=N.n('TexCoord').outputs['Object']; o=N.n('Mapping',{'Vector':o,'Rotation':(0,0,giro)}).outputs[0]; ve=N.n('TexNoise',{'Vector':N.n('Mapping',{'Vector':o,'Scale':largo}).outputs[0],'Scale':1.0,'Detail':10,'Roughness':.64,'Distortion':.9}).outputs[0]; fi=N.n('TexNoise',{'Vector':N.n('Mapping',{'Vector':o,'Scale':tuple(v*k for v,k in zip(largo,(5,11,1)))}).outputs[0],'Scale':1.0,'Detail':5,'Roughness':.6}).outputs[0]; hu=N.n('TexNoise',{'Vector':o,'Scale':1.7,'Detail':6,'Roughness':.6}).outputs[0]
    return N.sale(N.n('BsdfPrincipled',{'Base Color':N.escala(N.mix(a,b,N.rampa(ve,.30,.72)),N.rampa(fi,.30,.72,.70,1.10)),'Roughness':N.rampa(hu,.35,.68,*rug),'Specular IOR Level':.45,'Normal':N.n('Bump',{'Height':fi,'Strength':.16,'Distance':.012}).outputs[0]}).outputs[0])
def yeso(nombre,a,b,fuerza=.6,rug=.86):
    N=Nodos(nombre); o=N.n('TexCoord').outputs['Object']; br=N.n('TexNoise',{'Vector':N.n('Mapping',{'Vector':o,'Scale':(5.2,1,.55)}).outputs[0],'Scale':1.0,'Detail':9,'Roughness':.66,'Distortion':.5}).outputs[0]; gr=N.n('TexNoise',{'Vector':o,'Scale':38,'Detail':6,'Roughness':.7}).outputs[0]; ma=N.n('TexNoise',{'Vector':o,'Scale':.8,'Detail':5,'Roughness':.6}).outputs[0]
    return N.sale(N.n('BsdfPrincipled',{'Base Color':N.escala(N.mix(a,b,N.rampa(ma,.3,.7)),N.rampa(gr,.2,.8,.92,1.06)),'Roughness':rug,'Specular IOR Level':.25,'Normal':N.n('Bump',{'Height':N.mas(br,N.por(gr,.12)),'Strength':fuerza,'Distance':.06}).outputs[0]}).outputs[0])
def vidrio(nombre,color=(1,1,1),rug=0.0,ior=1.45,delgado=True):
    """De cristal delgado: se ve su orilla y su brillo, y no le estorba a la luz."""
    N=Nodos(nombre); lp=N.n('LightPath'); g=N.n('BsdfGlass',{'Color':(*color,1),'Roughness':rug,'IOR':ior}) if not delgado else N.n('MixShader',{0:N.mate('MINIMUM',N.por(N.n('Fresnel',{'IOR':1.5}).outputs[0],1.3),1.0),1:N.n('BsdfTransparent',{'Color':(*color,1)}),2:N.n('BsdfGlossy',{'Color':(1,1,1,1),'Roughness':max(rug,.01)})})
    return N.sale(N.n('MixShader',{0:N.mate('MAXIMUM',lp.outputs['Is Shadow Ray'],lp.outputs['Is Diffuse Ray']),1:g,2:N.n('BsdfTransparent',{'Color':(*[.5+.5*c for c in color],1)})}).outputs[0])
def tela(nombre,color,V,F,uv=None,grano=60,pasa=0.0):
    N=Nodos(nombre); o=N.n('TexCoord').outputs['Object']; n=N.n('TexNoise',{'Vector':o,'Scale':grano,'Detail':2}).outputs[0]; b=N.n('Bump',{'Height':n,'Strength':.25,'Distance':.01}).outputs[0]; d=N.n('BsdfPrincipled',{'Base Color':(*color,1),'Roughness':.9,'Specular IOR Level':.15,'Sheen Weight':.25,'Normal':b})
    m=N.sale(d.outputs[0] if not pasa else N.n('MixShader',{0:pasa,1:d,2:N.n('BsdfTranslucent',{'Color':(*color,1),'Normal':b})}).outputs[0]); return objeto(nombre,malla(nombre,V,F,uv),m)
def reja(f,nu,nv):
    """Una superficie de f(u,v) con u y v de 0 a 1."""
    u,v=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv)); P=np.stack(f(u,v),-1).reshape(-1,3); i,j=np.meshgrid(np.arange(nu-1),np.arange(nv-1)); a=(j*nu+i).ravel(); return P,np.stack([a,a+1,a+nu+1,a+nu],1),np.stack([u,v],-1).reshape(-1,2)
# ── La lámpara, con las rayitas que avienta de verdad ──
def rayitas(mat,minimo=.02,maximo=2.9):
    T=mat.node_tree; N=T.nodes
    def nodo(tipo,op=None):
        x=N.new(tipo)
        if op: x.operation=op
        return x
    for n in [x for x in N if x.type=='BSDF_TRANSPARENT' and x.inputs[0].links]:
        de=n.inputs[0].links[0].from_socket; g=nodo('ShaderNodeNewGeometry'); d=nodo('ShaderNodeVectorMath','DOT_PRODUCT')
        for k_,cual in enumerate(('Normal','Incoming')): # nomás importa hacia dónde da la pared, no qué tan alto pega
            pl=nodo('ShaderNodeVectorMath','MULTIPLY'); pl.inputs[1].default_value=(1,1,0); no_=nodo('ShaderNodeVectorMath','NORMALIZE'); T.links.new(g.outputs[cual],pl.inputs[0]); T.links.new(pl.outputs[0],no_.inputs[0]); T.links.new(no_.outputs[0],d.inputs[k_])
        a=nodo('ShaderNodeMath','ABSOLUTE'); T.links.new(d.outputs['Value'],a.inputs[0]); r=nodo('ShaderNodeMapRange'); r.interpolation_type='SMOOTHSTEP'; r.clamp=True; T.links.new(a.outputs[0],r.inputs['Value'])
        for k_,v_ in (('From Min',.90),('From Max',.997),('To Min',minimo),('To Max',maximo)): r.inputs[k_].default_value=v_
        e=nodo('ShaderNodeVectorMath','SCALE'); T.links.new(de,e.inputs[0]); T.links.new(r.outputs[0],e.inputs['Scale']); T.links.new(e.outputs[0],n.inputs[0])
def lampara(id,color,luz=178,gira=.5,tono=(1,.80,.54),baño=(1,.62,.50),cuerpo=1.25,rayas=(.02,2.9),x=LX,y=LY,z=0,k=KL,suave_=.030):
    L=Lampara(id,id,color,(x,y,z),luz=luz,sombra=1.0,cuerpo=.10,gira=gira,tono=tono,baño=baño); pon(L.mat,cuerpo=cuerpo); L.raiz.scale=(k,)*3; L.luz.data.shadow_soft_size=suave_; rayitas(L.mat,*rayas); return L
def forro(nombre='Forro',a=(.008,.007,.008),b=(.055,.048,.046)):
    N=Nodos(nombre); s_=N.n('SeparateXYZ',{0:N.n('TexCoord').outputs['UV']}); u=N.por(s_.outputs[0],420); v=N.por(s_.outputs[1],10.0); tr=N.mate('MAXIMUM',N.mate('SINE',N.por(N.mas(u,v),math.pi)),N.mate('SINE',N.por(N.mate('SUBTRACT',u,v),math.pi)))
    return N.sale(N.n('BsdfPrincipled',{'Base Color':N.mix(a,b,N.rampa(tr,.2,1)),'Roughness':.55,'Specular IOR Level':.5,'Normal':N.n('Bump',{'Height':tr,'Strength':.8,'Distance':.010}).outputs[0]}).outputs[0])
def cable_(P,g=.034,mat=None):
    Q=cat(P,28); 
    for _ in range(6): Q[1:-1]=(Q[:-2]+2*Q[1:-1]+Q[2:])/4
    return curva('Cable',[Q],g,mat or forro(),6)
def empieza(w,h,m,rebotes=6,fondo=(.20,.33,.72),cuanto=.010,f=2.2):
    sc=limpia(); ajusta(sc,w,h,m,100,rebotes=rebotes); c=sc.cycles; c.diffuse_bounces=3; c.glossy_bounces=4; c.transmission_bounces=6; c.sample_clamp_indirect=4; c.denoising_prefilter='FAST'; c.adaptive_threshold=.03
    b=sc.world.node_tree.nodes['Background']; b.inputs[0].default_value=(*fondo,1); b.inputs[1].default_value=cuanto
    camara(sc,CAM[0],CAM[1],CAM[2],f=f,foco=12.45); return sc
