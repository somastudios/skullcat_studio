"""Los pases de un cuarto, en grande y con orilla de sobra para la mano: L prendida, N apagada, P la pura luz que le cae a la pared.
python pases.py cual [muestras]"""
import os, sys; cual_=sys.argv[1]; m_=sys.argv[2] if len(sys.argv)>2 else '40'; AN,AL=(int(v) for v in (sys.argv[3:5] if len(sys.argv)>4 else (1188,2112))); sys.argv=['cuartos.py',cual_,str(AN),str(AL),m_,'pases']
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'cuartos.py')).read().split("if __name__=='__main__':")[0])
from bpy_extras.object_utils import world_to_camera_view as wc
sc.camera.data.lens=CAM[2]/1.10; bpy.context.view_layer.update(); mm=int(m_); d=SALE+cual+'_'
json.dump(dict(orig=[list(wc(sc,sc.camera,Vector((0,YM,0))))[:2]],esquinas=[list(wc(sc,sc.camera,Vector((x,YM,z))))[:2] for x,z in ((-4,6),(4,6),(4,0),(-4,0))],marco=[-4,4,0,6]),open(d+'camara.json','w'))
def saca(n,mu):
    r=d+n+'.npy'
    if os.path.exists(r): return
    sc.cycles.samples=mu; t=time.time(); x=rinde(sc,d+n+'.exr'); np.save(r,x.astype(np.float16)); os.path.exists(d+n+'.exr') and os.remove(d+n+'.exr'); print('pase',cual,n,round(time.time()-t),'s',flush=True)
def luz_(v): 'PASILLO' in globals() and setattr(PASILLO.inputs['Strength'],'default_value',.05+.95*v); L.luz.data.energy=L.watts*v; L.cuerpo.data.energy=L.watts2*v; pon(mat_filamento(),foco=60*v)
def nomas_pueblo(si):
    """Las puras luces de afuera, con todo lo demás apagado."""
    global ERA
    if si: ERA=[(o.data,o.data.energy) for o in O if o.type=='LIGHT']+[(NOCHE,NOCHE.default_value)]
    for d_,e in ERA: setattr(d_,'energy' if hasattr(d_,'energy') else 'default_value',0 if si else e)
    LUCES.default_value=KLUZ*1.25 if si else 0; b=sc.world.node_tree.nodes['Background'].inputs[1]; ERA_M.setdefault('m',b.default_value); b.default_value=0 if si else ERA_M['m']
ERA=[]; ERA_M={}
saca('L',mm)
if cual=='ventana':
    G=gato('Gato ventana',.98,pose='sentado',cola=.2); de_pie(G,-2.62,.06,1.01,.0,0); saca('LG',mm); luz_(0); saca('NG',max(16,mm//2)); nomas_pueblo(True); saca('CG',16); nomas_pueblo(False); [bpy.data.objects.remove(o) for o in list(G.children)+[G]]
luz_(0); saca('N',max(16,mm//2))
if cual=='ventana': nomas_pueblo(True); saca('C',16); nomas_pueblo(False)
luz_(1)
if cual!='ventana':
    c=bpy.data.collections.new('Nomas pared'); [c.objects.link(o) for o in PARED]
    for l in (L.luz,L.cuerpo): l.light_linking.receiver_collection=c
    for o in O:
        if o.type=='LIGHT' and o not in (L.luz,L.cuerpo): o.data.energy=0
    pon(mat_filamento(),foco=0); pon(L.mat,cuerpo=0); sc.world.node_tree.nodes['Background'].inputs[1].default_value=0; sc.cycles.max_bounces=0; saca('P',max(16,mm//2))
