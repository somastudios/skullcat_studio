"""La hoja del faro con la lámpara hasta enfrente y completa.  python frente.py ancho alto muestras pasada"""
import sys, time; import os as _o; S=_o.environ.get('BOCETOS',_o.path.join(_o.path.dirname(_o.path.abspath(__file__)),'..','datos','bocetos'))+'/'; sys.path.insert(0,_o.path.join(_o.path.dirname(_o.path.abspath(__file__)),'..'))
from hojas import *
w,h,m,p=[int(x) for x in sys.argv[1:5]]
sc=limpia(); ajusta(sc,w,h,m,p,rebotes=6); sc.cycles.sample_clamp_indirect=6
faro(False)
fuera=[o.name for o in bpy.data.objects if any(o.name.startswith(n) for n in ('Ola4','Ola5','Piedra','Barco3','Vela3','Barco9','Vela9','Caña','Sedal','Gato faro'))] # lo que estorbaba: las olas de enfrente, la piedra y el barco del gato
fuera+=[c.name for n in fuera for c in bpy.data.objects[n].children_recursive]
for n in dict.fromkeys(fuera):
    if n in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[n])
K=1.30; LX,LY=.62,-3.10
L=Lampara('Uno','mod-01','rosa',(LX,LY,0),luz=178,sombra=1.0,cuerpo=.10,gira=.5,tono=(1,.80,.54),baño=(1,.62,.50)); pon(L.mat,cuerpo=1.25); L.raiz.scale=(K,)*3; L.luz.data.shadow_soft_size=.030
# las rayitas: donde la pared le da la cara al foco la luz pasa de lleno, y donde se dobla, casi nada
T=L.mat.node_tree; N=T.nodes
def nodo(tipo,op=None):
    x=N.new(tipo)
    if op: x.operation=op
    return x
for n in [x for x in N if x.type=='BSDF_TRANSPARENT' and x.inputs[0].links]:
    de=n.inputs[0].links[0].from_socket; g=nodo('ShaderNodeNewGeometry'); d=nodo('ShaderNodeVectorMath','DOT_PRODUCT')
    for k_,cual in enumerate(('Normal','Incoming')): # nomás importa hacia dónde da la pared, no qué tan alto pega
        pl=nodo('ShaderNodeVectorMath','MULTIPLY'); pl.inputs[1].default_value=(1,1,0); no_=nodo('ShaderNodeVectorMath','NORMALIZE'); T.links.new(g.outputs[cual],pl.inputs[0]); T.links.new(pl.outputs[0],no_.inputs[0]); T.links.new(no_.outputs[0],d.inputs[k_])
    a=nodo('ShaderNodeMath','ABSOLUTE'); T.links.new(d.outputs['Value'],a.inputs[0]); r=nodo('ShaderNodeMapRange'); r.interpolation_type='SMOOTHSTEP'; r.clamp=True; T.links.new(a.outputs[0],r.inputs['Value'])
    for k_,v_ in (('From Min',.90),('From Max',.997),('To Min',.02),('To Max',2.9)): r.inputs[k_].default_value=v_
    e=nodo('ShaderNodeVectorMath','SCALE'); T.links.new(de,e.inputs[0]); T.links.new(r.outputs[0],e.inputs['Scale']); T.links.new(e.outputs[0],n.inputs[0])
# el gato jala el cable
E_=.60; gx,gy=-2.34,-3.28; ga=gato('Gato jala',E_,pose='anda',paso=.14,cola=.22,cabeza=-4); de_pie(ga,gx,gy,.0,0,0)
boca=(gx+2.13*E_,gy-.03,1.02*E_)
N=Nodos('Forro'); uv=N.n('TexCoord').outputs['UV']; s_=N.n('SeparateXYZ',{0:uv}); u=N.por(s_.outputs[0],420); v=N.por(s_.outputs[1],10.0); tr=N.mate('MAXIMUM',N.mate('SINE',N.por(N.mas(u,v),math.pi)),N.mate('SINE',N.por(N.mate('SUBTRACT',u,v),math.pi)))
forro=N.sale(N.n('BsdfPrincipled',{'Base Color':N.mix((.008,.007,.008),(.055,.048,.046),N.rampa(tr,.2,1)),'Roughness':.55,'Specular IOR Level':.5,'Normal':N.n('Bump',{'Height':tr,'Strength':.8,'Distance':.010}).outputs[0]}).outputs[0])
def suave3(P,n=260,veces=0):
    P=[np.array(p,float) for p in P]; P=[2*P[0]-P[1]]+P+[2*P[-1]-P[-2]]; r=[]
    for i in range(1,len(P)-2):
        for t in np.linspace(0,1,28,endpoint=False): a,b,c_,d=P[i-1:i+3]; r.append(.5*(2*b+(c_-a)*t+(2*a-5*b+4*c_-d)*t*t+(3*b-a-3*c_+d)*t**3))
    Q=np.array(r+[P[-2]]); Q[:,2]=np.maximum(Q[:,2],.03)
    for _ in range(6): Q[1:-1]=(Q[:-2]+2*Q[1:-1]+Q[2:])/4
    return Q
G_=.034; A=suave3([(LX-.55,LY+.70,G_),(LX-1.25,LY+.62,G_),(LX-1.45,LY+.20,.10),(boca[0]+.06,gy-.02,boca[2]+.01),(boca[0],boca[1],boca[2])],160,3); B=suave3([(boca[0],boca[1],boca[2]),(boca[0]-.03,gy-.06,.42),(boca[0]-.10,gy-.20,G_),(boca[0]-.30,gy-.62,G_),(-1.35,-4.55,G_),(-.55,-4.72,G_),(.35,-4.42,G_),(1.25,-4.55,G_),(1.75,-5.10,G_),(1.62,-6.4,G_-.05),(1.30,-8.2,G_-.05),(.9,-11.5,G_-.05)],420,5)
for q_ in (A,B):
    c=bpy.data.curves.new('Cable','CURVE'); c.dimensions='3D'; c.bevel_depth=G_; c.bevel_resolution=6; c.use_fill_caps=True; s=c.splines.new('POLY'); s.points.add(len(q_)-1); [setattr(a,'co',(*pt,1)) for a,pt in zip(s.points,q_)]; c.materials.append(forro); cuelga(bpy.data.objects.new('Cable',c))
# la mesa y la noche
mesa=Nodos('Encino'); o=mesa.n('TexCoord').outputs['Object']; vt=mesa.n('TexNoise',{'Vector':mesa.n('Mapping',{'Vector':o,'Scale':(.55,7,1)}).outputs[0],'Scale':1.0,'Detail':7,'Roughness':.62,'Distortion':.7}).outputs[0]
objeto('Mesa',malla('Mesa',[(-30,-30,-.05),(30,-30,-.05),(30,9,-.05),(-30,9,-.05)],[(0,1,2,3)],liso=False),mesa.sale(mesa.n('BsdfPrincipled',{'Base Color':mesa.mix((.050,.024,.012),(.155,.080,.040),mesa.rampa(vt,.32,.72)),'Roughness':.44}).outputs[0]))
b=sc.world.node_tree.nodes['Background']; b.inputs[0].default_value=(.16,.27,.70,1); b.inputs[1].default_value=.006
lu=bpy.data.lights.new('Luna','AREA'); lu.size=1.6; lu.color=(.36,.55,1.0); lu.energy=95; ol=cuelga(bpy.data.objects.new('Luna',lu)); ol.location=(-7.5,-6.0,9.0); ol.rotation_euler=(Vector((0,-1.8,1.4))-ol.location).to_track_quat('-Z','Y').to_euler()
for o in bpy.data.objects: # la tinta del cielo, a media voz: el que manda es el foco
    if o.name.startswith('Cielo') and o.type in ('CURVE','MESH'):
        for mt in o.data.materials:
            for n in [x for x in mt.node_tree.nodes if x.type=='MIX' and x.inputs[0].links]:
                de=n.inputs[0].links[0].from_socket; k=mt.node_tree.nodes.new('ShaderNodeMath'); k.operation='MULTIPLY'; k.inputs[1].default_value=.42; mt.node_tree.links.new(de,k.inputs[0]); mt.node_tree.links.new(k.outputs[0],n.inputs[0])
camara(sc,(0,-15.2,5.3),(.02,-1.95,1.62),59,f=2.2,foco=12.4)
t=time.time(); a=rinde(sc,S+'frente_g.exr'); np.save(S+'frente_g.npy',a.astype(np.float16)); print('tardó',round(time.time()-t,1),'p50/p99',np.percentile(a,50).round(3),np.percentile(a,99).round(2)); guarda(a_pantalla(florece(a,.9,1.2),1.0),S+'frente_g.png',grano=.010)
