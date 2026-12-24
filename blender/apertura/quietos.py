"""Cuando el foco ya no se mueve, la mesa tampoco: se rinde una vez en grande y la sombra se le pone encima. Cinco capas."""
import os, sys; sys.argv=['toma.py','0','1160','2062',sys.argv[1],sys.argv[2],'quieto']
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'toma.py')).read().split("if __name__=='__main__':")[0])
from bpy_extras.object_utils import world_to_camera_view as wc
f=mv.T_QUIETO*24+3; K=dict(tiembla=(0,0,0),lente=46/36*1920*36/2062)
def saca(n,mm,**k):
    r=SALE+n+'.npy'
    if os.path.exists(r): return
    e=pon_cuadro(f,**{**K,**k}); MA.hide_render=True; PED.hide_render=True; sc.cycles.samples=mm; t=time.time(); x=rinde(sc,SALE+n+'.exr'); np.save(r,x.astype(np.float32)); print('capa',n,round(time.time()-t),'s',x.shape,flush=True)
e=pon_cuadro(f,**K); bpy.context.view_layer.update(); X0,X1,Z0,Z1=mv.MARCO; json.dump(dict(esquinas=[list(wc(sc,CA,Vector((x,MURO,z))))[:2] for x,z in ((X0,Z1),(X1,Z1),(X1,Z0),(X0,Z0))],foco=list(wc(sc,CA,Vector(P0)))[:2],pasada=p),open(SALE+'camara.json','w'))
saca('A',m); saca('B',m,pared=0); saca('C',max(24,m//2),luz=0); saca('D',max(24,m//2),luz=0,brasa=1)
for n_ in bpy.data.materials['Nota'].node_tree.nodes:
    if n_.type=='TEX_IMAGE': n_.image=bpy.data.images.load(S+'nota2.png'); n_.image.colorspace_settings.name='sRGB'
saca('C2',max(24,m//2),luz=0)
b=sc.world.node_tree.nodes['Background']; b.inputs[1].default_value=0; VE.data.energy=0; sc.cycles.max_bounces=0; sc.cycles.transparent_max_bounces=8
e=pon_cuadro(f,**K); LU[1].data.energy=LU[2].data.energy=0; fil.t.nodes['foco'].outputs[0].default_value=0; MA.hide_render=True; PED.hide_render=True; sc.cycles.samples=32
if not os.path.exists(SALE+'E.npy'): x=rinde(sc,SALE+'E.exr'); np.save(SALE+'E.npy',x.astype(np.float32)); print('capa E',x.shape,flush=True)
