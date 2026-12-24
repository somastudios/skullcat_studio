# el hilo: la primera capa del sello, hecha de una sola línea que no se corta
import sys; import os as _o; S=_o.environ.get('BOCETOS',_o.path.join(_o.path.dirname(_o.path.abspath(__file__)),'..','datos','bocetos'))+'/'; sys.path.insert(0,_o.path.join(_o.path.dirname(_o.path.abspath(__file__)),'..'))
from papel import *
from shapely.geometry import Polygon
from shapely import affinity
import time
w,h,m,p=[int(x) for x in sys.argv[1:5]]
sc=limpia(); ajusta(sc,w,h,m,p,rebotes=5)
sil=Polygon(contorno_de(os.path.join(DATOS,'gato.png'),mas=9)).buffer(0); b=sil.bounds; sil=affinity.translate(sil,-(b[0]+b[2])/2,-(b[1]+b[3])/2); sil=affinity.scale(sil,3.5,3.5,origin=(0,0))
ojo=affinity.scale(affinity.translate(Polygon(circulo(0,0,1,60)),0,0),.62,.62,origin=(0,0)); ojo=affinity.translate(ojo,-.52,.06)
nar=affinity.translate(affinity.scale(Polygon(circulo(0,0,1,40)),.17,.22,origin=(0,0)),1.12,-.20)
zona=sil.buffer(-.02).difference(ojo).difference(nar)
paso=.052; caminos=[]; q=zona.buffer(-paso/2); k=0
while not q.is_empty and k<60:
    G=[q] if q.geom_type=='Polygon' else list(q.geoms)
    for g in G:
        if g.area<.0006: continue
        for r in [g.exterior]+list(g.interiors): caminos.append((k,list(r.coords)))
    q=q.buffer(-paso); k+=1
G=ojo.buffer(-.06); k0=0
while not G.is_empty and k0<8: caminos.append((99,list(G.exterior.coords))); G=G.buffer(-paso); k0+=1
def mat_hilo(calor=0):
    N=Nodos('Hilo%d'%calor); 
    if calor: return N.sale(N.n('AddShader',{0:N.n('BsdfPrincipled',{'Base Color':(.9,.10,.02,1),'Roughness':.2}),1:N.n('Emission',{'Color':(1,.26,.035,1),'Strength':[0,1.2,5,16][calor]})}).outputs[0])
    n=N.n('TexNoise',{'Vector':N.n('TexCoord').outputs['Object'],'Scale':30,'Detail':4}).outputs[0]
    return N.sale(N.n('BsdfPrincipled',{'Base Color':(.42,.018,.020,1),'Roughness':N.rampa(n,.3,.7,.20,.36),'Specular IOR Level':.6,'Coat Weight':.35,'Coat Roughness':.12,'Subsurface Weight':.25,'Subsurface Radius':(.05,.01,.008),'Subsurface Scale':.6}).outputs[0])
M=[mat_hilo(i) for i in range(4)]
def cuerda(P,mat,cerrado=False,g=.027):
    c=bpy.data.curves.new('c','CURVE'); c.dimensions='3D'; c.bevel_depth=g; c.bevel_resolution=4; s=c.splines.new('POLY'); s.points.add(len(P)-1); s.use_cyclic_u=cerrado
    for a,(x,y) in zip(s.points,P): a.co=(x,y,g*.72,1)
    c.materials.append(mat); o=cuelga(bpy.data.objects.new('c',c)); o.scale=(1,1,.8); return o
caminos.sort(key=lambda c:c[0]); 
ult=[c for c in caminos if c[0]==5][0][1]; fuera=0
for k,P in caminos:
    P=[(x+R.normal(0,.0016),y+R.normal(0,.0016)) for x,y in P]
    if k==5 and not fuera:
        fuera=1; n=len(P); i=int(n*.62); Q=P[:i]; cuerda(Q[:-34],M[0]); cuerda(Q[-35:-16],M[1]); cuerda(Q[-17:-5],M[2]); cuerda(Q[-6:],M[3]); punta=Q[-1]
    elif k<5 or k==99: cuerda(P,M[0],True)
print('punta',punta,len(caminos))
# la cama negra, con su textura de grano
N=Nodos('Cama'); v=N.n('TexNoise',{'Vector':N.n('TexCoord').outputs['Object'],'Scale':46,'Detail':3,'Roughness':.7}).outputs[0]
objeto('Cama',malla('Cama',[(-20,-20,0),(20,-20,0),(20,20,0),(-20,20,0)],[(0,1,2,3)],liso=False),N.sale(N.n('BsdfPrincipled',{'Base Color':(.016,.014,.014,1),'Roughness':.42,'Specular IOR Level':.5,'Normal':N.n('Bump',{'Height':v,'Strength':.55,'Distance':.012}).outputs[0]}).outputs[0]))
laton=mat_simple('Laton',(.62,.36,.11),.24,.5,Metallic=1.0); neg=mat_simple('Negro',(.02,.02,.022),.35,.5)
bo=objeto('Boquilla',torno([(.001,.075),(.030,.075),(.034,.080),(.17,.30),(.17,.46),(.30,.47),(.30,.72),(.24,.75),(.001,.75)],64),laton); bo.location=(punta[0],punta[1],0)
0 and objeto('Bloque',torno([(.001,.75),(.55,.75),(.60,.80),(.60,1.5),(.001,1.5)],4),neg)
pt=bpy.data.lights.new('p','POINT'); pt.energy=26; pt.color=(1,.32,.06); pt.shadow_soft_size=.03; po=cuelga(bpy.data.objects.new('p',pt)); po.location=(punta[0]-.02,punta[1]-.02,.10); po.visible_camera=False
def area(d,e,t,c,a): 
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size,l.size_y=t; l.energy=e; l.color=c; o=cuelga(bpy.data.objects.new('a',l)); o.location=d; o.rotation_euler=(Vector(a)-Vector(d)).to_track_quat('-Z','Y').to_euler()
area((-5.5,5.2,2.0),2100,(.9,6),(.74,.83,1.0),(0,0,0)); area((5.5,3,2.4),620,(.6,4),(1,.50,.24),(0,0,0)); area((0,-5,7),60,(4,4),(.6,.7,1),(0,0,0))
camara(sc,(.9,-4.6,5.4),(.06,.10,.0),50,f=2.0,foco=6.95)
t=time.time(); a=rinde(sc,S+'p3.exr'); print('tardó',round(time.time()-t,1)); guarda(a_pantalla(florece(a,1.2,1.0),1.0),S+'p3.png')
