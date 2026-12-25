"""Las hojas con la lámpara hasta enfrente. Tres luces: rojo, lo que alumbra al papel; verde, la lámpara misma; azul, la luna.
python rinde.py cual ancho alto muestras [carpeta]"""
import sys, os, time; sys.path[:0]=[os.path.dirname(os.path.abspath(__file__)),os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]
from cuaderno import *
import hojas as H1, revelado as rv, cv2
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'apertura')); from utileria import rayitas, cat, curva, forro, KL, LX, LY, CAM
S=os.path.join(DATOS,'')
cual=sys.argv[1]; w,h,m=[int(x) for x in sys.argv[2:5]]; SALE=S+(sys.argv[5] if len(sys.argv)>5 else 'ho_p')+'/'; os.makedirs(SALE,exist_ok=True); AN=w>h # la de compu va acostada: la lámpara a la derecha y lo demás se abre
if AN: LX=1.35
DX=LX-.46
L_=Libro(AN,w,h,m,100); O=bpy.data.objects; sc=L_.sc; c=sc.cycles; c.diffuse_bounces=3; c.max_bounces=5; c.adaptive_threshold=.03; c.sample_clamp_indirect=4
camara(sc,CAM[0],CAM[1],CAM[2] if not AN else 38,f=2.6,foco=12.45,sy=0 if not AN else .0225)
def quita(*pre):
    bpy.context.view_layer.update(); f=[o.name for o in O if any(o.name.startswith(p) for p in pre)]; f+=[c.name for n in f for c in O[n].children_recursive]
    for n in dict.fromkeys(f):
        if n in O: O.remove(O[n])
def lampara2(id,watts=270,gira=.5,cuerpo=1.0,rayas=(.02,2.4),ella_=1.0):
    """Alumbra en rojo y se ve en verde: así la página le pone un color a ella y otro, más parecido al papel, a lo que la rodea."""
    L=Lampara('Dos'+id,id,((1.0,1.0,1.0),(.13,.13,.13)),(LX,LY,0),luz=watts,sombra=1.0,cuerpo=.10,gira=gira,tono=(1,0,0),baño=(1,0,0)); pon(L.mat,cuerpo=cuerpo); L.raiz.scale=(KL,)*3; L.luz.data.shadow_soft_size=.030; rayitas(L.mat,*rayas)
    ella=bpy.data.collections.new('Ella'); ella.objects.link(L.pantalla); no=bpy.data.collections.new('Lo demas'); no.objects.link(L.pantalla); no.collection_objects[0].light_linking.link_state='EXCLUDE'; L.luz.light_linking.receiver_collection=no
    v=L.luz.data.copy(); v.color=(0,1,0); v.energy=watts*ella_; o=cuelga(bpy.data.objects.new('Luz verde',v)); o.visible_camera=False; o.parent=L.raiz; o.location=L.luz.location; o.light_linking.receiver_collection=ella; L.verde=o
    k=mat_filamento().node_tree.nodes['Emission']; k.inputs[0].default_value=(0,1,0,1); return L
def gato2(escala=.60,x=-1.83,y=-3.28,**k):
    x+=DX; z=k.pop('z',0.0); k={**dict(pose='anda',paso=.14,cola=.22,cabeza=-4),**k}; g=gato('Gato jala',escala,**k); de_pie(g,x,y,z,0,0); bx,bz=dict(anda=(2.13,1.02),sentado=(1.44,1.20),colgado=(1.53,.95),asoma=(1.22,.42))[k['pose']]; return g,(x+bx*escala,y-.03,z+bz*escala)
def bajo_ella():
    """Las que tienen patas dejan ver por dónde sale el cable: de abajo del plato. Las demás lo traen escondido en la base."""
    bpy.context.view_layer.update(); z=[(o.matrix_world@Vector(c)).z for o in L.raiz.children_recursive if o.name.startswith('Plato') for c in o.bound_box] if hasattr(L,'raiz') else []
    return [(LX,LY,min(z)+.01),(LX-.02,LY-.05,min(z)*.62),(LX-.12,LY-.13,min(z)*.20)] if z else []
def cable2(boca,cae=None):
    """Sale de la lámpara, pasa por el hocico del gato y se va por enfrente, siempre por el mismo lugar: ahí empata con la hoja que sigue."""
    g=.034; def3=lambda P:np.array(P,float); gy=boca[1]+.03; sale=bajo_ella(); A=cat((sale+[(LX-.30,LY-.30,g),(boca[0]+.44,gy-.46,g),(boca[0]+.22,gy-.34,g+.05)] if sale else [(LX-.40,LY-.10,g),(LX-.74,LY-.36,g),(boca[0]+.36,gy-.34,g)])+[(boca[0]+(.10 if sale else .17),gy-.16,min(.30 if sale else .20,boca[2]*(.45 if sale else .33))),(boca[0]+.05,gy-.04,boca[2]-.16),boca],28); fr=[] if cae is None else [(boca[0]+.02,cae+.30,boca[2]+.02),(boca[0]+.03,cae,boca[2]*.72)]; gy=cae or gy; B=cat([boca]+fr+[(boca[0]-.03,gy-.06,min(.42,boca[2]*.62)),(boca[0]-.10,gy-.20,g),(boca[0]-.26,gy-.60,g),(min(-.95+DX,boca[0]-.25),-4.42,g),(-.35+DX,-4.68,g),(.40+DX,-4.42,g),(1.10+DX,-4.52,g),(1.48+DX,-5.05,g),(1.42+DX,-6.4,g-.05),(1.15+DX,-8.2,g-.05),(.8+DX,-11.5,g-.05)],28); fo=forro(); P=[]
    for Q in (A,B):
        Q[:,2]=np.maximum(Q[:,2],-.02)
        for _ in range(6): Q[1:-1]=(Q[:-2]+2*Q[1:-1]+Q[2:])/4
        curva('Cable',[Q],g,fo,6); P.append(Q)
    return P
FAROL=82; LETREROS=[]; FAROLES=[] # dónde quedó cada letra y la luz que la prende: en la página se prenden de una por una
def portada():
    """SKULLCAT STUDIO, colgado de hilos sobre el pueblo. Abajo el gato ya trae el cable."""
    W=(ANCHO2 if AN else ANCHO)/2
    def cielo(t): H1.estrellas(t,15 if not AN else 34,-W+.3,W-.3,1.8,3.3 if not AN else 4.8,5); H1.nubes(t,[(-1.5,2.55,5,.7),(1.7,2.9,5,.6)] if not AN else [(-4.4,2.2,6,.9),(4.2,3.6,7,1.0),(3.4,2.2,5,.7)],6)
    H1.arma('portada',cielo,None,AN)
    H1.loma('Loma1',-.25,(-W+.05,W-.05),lambda x:.95+.35*math.sin(x*1.3+1)+.22*math.sin(x*2.9),66); H1.loma('Loma2',-.60,(-W+.05,W-.05),lambda x:.62+.24*math.sin(x*1.9+3)+.10*math.sin(x*4.7),118,.034)
    for i,x in enumerate(np.arange(-W+.35,W-.2,.74 if not AN else .82)): H1.casa(f'CasaP{i}',x,-1.05-.25*azar(i),.40+.22*azar(i+4),.42+.5*azar(i*3),.22,2,2 if azar(i*3)>.5 else 1,sem=i+20,a=.085,b=.12)
    for t,z,al,an,ap in ((('SKULLCAT',4.10,.98,4.02,.555),('STUDIO',3.42,.56,3.96,1.05)) if not AN else (('SKULLCAT',3.66,1.17,4.95,.585),('STUDIO',2.76,.72,4.86,1.02))):
        antes={o.name for o in O}; R=H1.letras(t,-1.05,al,an,.040,z=z,aprieta=ap); LETREROS.extend((a+(-2.50 if AN else 0),b+(-2.50 if AN else 0),z,z+al) for a,b in R)
        for i,(a,b) in enumerate(R):
            for x in (a+.05,b-.05): hilo('HiloT',[(x,-1.05,z+al+.02),(x+.01,-1.02,6.4)],.0045)
        if AN: bpy.context.view_layer.update(); [setattr(O[n_],'matrix_world',Matrix.Translation((-2.50,0,0))@O[n_].matrix_world) for n_ in [o.name for o in O if o.name not in antes and o.parent is None]]
        # atrás traen su luz: el papel de china se prende como farol
        bpy.context.view_layer.update(); re=bpy.data.collections.new('Farol '+t)
        for n_ in [o.name for o in O if o.name not in antes and o.name.startswith('HojaLetra')]: re.objects.link(O[n_])
        l=bpy.data.lights.new('Farol','AREA'); l.shape='RECTANGLE'; l.size=4.6 if not AN else 6.4; l.size_y=al*1.5; l.color=(1,0,0); l.energy=FAROL*al*(1 if not AN else 1.9); o=cuelga(bpy.data.objects.new('Farol',l)); o.location=(0 if not AN else -2.50,-.25,z+al*.42); o.rotation_euler=(math.radians(-90),0,0); o.visible_camera=False; o.light_linking.receiver_collection=re; FAROLES.append(o)
    return dict(lampara='mod-05',color='naranja',gira=.16,rayas=(.02,1.5),watts=460,ella=.59)
def mueve(dx,dy=0,dz=0,*pre):
    for o in [o for o in O if o.parent is None and any(o.name.startswith(p) for p in pre)]: o.matrix_world=Matrix.Translation((dx,dy,dz))@o.matrix_world
def faro():
    """El gato va en su barquito y pescó el cable."""
    H1.faro(AN); quita('Ola4','Ola5','Piedra','Barco3','Vela3','Caña','Sedal','Gato faro','Barco7','Vela7'); mueve(.42+(.72 if AN else 0),.02,-.10,'Barco9','Vela9'); return dict(lampara='mod-01',color='rosa',gira=.5,rayas=(.02,2.9),watts=350,ella=.66,gato=dict(escala=.56,x=-1.72,y=-3.28,z=.16,pose='sentado',cola=.1,cabeza=-3),cola=(-1.94+DX,-3.28,.36))
def globos():
    """El gato se iba en un globo y no quiso soltar el cable."""
    H1.globos(AN); quita('Gato globos','Globo30','Hilo30','Arbol3','Tronco3','Arbol4','Tronco4','Arbol2','Tronco2',*(('Globo5','Globo6') if not AN else ('Arbol8','Tronco8','Arbol10','Tronco10','Globo14'))); k=.52; x,y,z=-1.74,-3.05,1.30; lu=dict(luces=[]); H1.globo(x+DX+.50,y+.02,z+1.02,.98,30,2.0,lu)
    return dict(lampara='mod-02',color='purpura',gira=.12,rayas=(.02,2.6),luces=[o for o in O if o.name.startswith('Foquito')],gato=dict(escala=k,x=x,y=y,z=z,pose='colgado',cola=.2),cola=(-1.52+DX,-3.05,1.0))
def fondo():
    """De buzo, con todo y manguera."""
    H1.fondo(AN); quita('Gato fondo','Coral3','Coral4','Alga6',*(('Coral7','Coral8','Coral9','Alga17') if AN else ())); mueve(.40+(.57 if AN else 0),0 if not AN else .05,0,'Casco','Perno','Manguera'); return dict(lampara='mod-03',color='azul',gira=.25,rayas=(.02,2.4),watts=460,ella=.59,gato=dict(escala=.60,x=-1.82,y=-3.35,paso=.62,cola=.22,cabeza=0))
def volcan():
    H1.volcan(AN); quita('VolcanC','CasaV','Pino9','Pino10','Palito','Bombon','Gato volcan','Pino6',*(('Pino17','Pino24') if AN else ())); return dict(lampara='mod-04',color='naranja',gira=.95,rayas=(.02,2.4),watts=350,ella=.77,luces=[o for o in O if o.name.startswith('Foquito')],gato=dict(escala=.60,x=-1.62,y=-3.22,pose='sentado',cola=.4,cabeza=-3),cola=(-1.86+DX,-3.22,.22))
def azotea():
    H1.azotea(AN); quita('Gato azotea','CasaC1','Prenda7','Palo'); mueve(DX,0,0,'CasaC0'); quita(*[o.name for o in O if o.name.startswith(('Tendedero','Pinza')) and min((o.matrix_world@Vector(v)).y for v in o.bound_box)<-3.0 and max((o.matrix_world@Vector(v)).x for v in o.bound_box)>.5]); return dict(lampara='mod-05',color='blanco',gira=.16,rayas=(.02,1.5),watts=460,ella=.59,gato=dict(escala=.56,x=-1.94,y=-3.33,z=.60,paso=.18,cola=.1))
def blanca():
    H1.blanca(AN,LX*15.2/(15.2+LY)); quita('Gato blanca','Bolita'); return dict(lampara=None,color='blanco',gato=dict(escala=.60,x=-1.66,y=-3.10,pose='sentado',cola=.15,cabeza=-3),cola=(-1.90+DX,-3.10,.22))
def pueblo():
    I=blanca(); H1.pueblo(AN); quita('Arbol82','Arbol83','Poste'); return I
def caja():
    """La caja en que llega es un farol: trae el sello calado y la lámpara la prende desde adentro. El gato ya se metió, obvio."""
    I=H1.caja(AN); quita('Gato caja','Arbol71','Tronco71'); K_=KL/(1.22 if AN else 1); bpy.context.view_layer.update(); M=Matrix.Translation((LX,LY,0))@Matrix.Scale(K_,4)@Matrix.Translation((-I['x'],I['f'],0))
    for o in [o for o in O if o.parent is None and o.name.startswith(('Frente','Costado','Atras','Tapa','Foquito'))]: o.matrix_world=M@o.matrix_world
    return dict(lampara='mod-05',color='naranja',gira=.0,rayas=(.02,1.5),watts=430,ella=.63,luces=[o for o in O if o.name.startswith('Foquito')],gato=dict(escala=1.02,x=-2.36,y=-3.62,z=1.92,pose='asoma',cabeza=2),cola=None,cae=-4.52)
I=globals()[cual](); espiral(ANCHO2 if AN else ANCHO); [canal(l.data,2 if l.get('luna') else 0) for l in I.get('luces',[])]
class Pelon:
    """El foco pelón de la hoja en blanco. Encima va la lámpara de cada quien, en vivo."""
    def __init__(self):
        F=Foco(0,LX,-LY,260,KL); F.raiz.matrix_world=Matrix.Translation((LX,LY,0)); F.raiz.scale=(KL,)*3; F.luz.data.energy=260; self.luz=F.luz; F.brilla.inputs[0].default_value=(0,1,0,1); F.mh.node_tree.nodes['Emission'].inputs[0].default_value=(0,1,0,1)
L=Pelon() if not I['lampara'] else lampara2(I['lampara'],ella_=I.get('ella',1.0),gira=I.get('gira',.5),rayas=I.get('rayas',(.02,2.4)),watts=I.get('watts',270)); g_,boca=gato2(**I.get('gato',{})); CA=cable2(boca,I.get('cae'))
if cual=='pueblo': # alumbra, pero no sale en la foto: si no, se asoma detrás de una lámpara delgada
    for o in O:
        if o.name.startswith(('Rosca','Bombilla','HiloF')): o.visible_camera=False
def de_dia():
    """La misma hoja con su lámpara apagada. También son tres luces sin color, pero dicen otra cosa: rojo es lo que el sol le da al papel, verde lo que
    le da el cielo, y azul los dos juntos con lo que pasa por el plástico. Al restar queda la lámpara sola, y la página la pinta de su color."""
    for l in [o for o in O if o.type=='LIGHT']: l.data.energy=0
    mat_filamento().node_tree.nodes['foco'].outputs[0].default_value=0
    for n in [o.name for o in O if o.name.startswith('Marco')]: O.remove(O[n])
    if isinstance(L,Pelon): # en el pueblo solo queda la base: la lámpara, con todo y su sombra, la pone la página
        for o in O: o.hide_render=o.hide_render or o.name.startswith(('Rosca','Bombilla','HiloF'))
    else: pon(L.mat,fino=(0,0,.92),grueso=(0,0,.34),cuerpo=.95,lechoso=.92,sombra=.8)
    b=sc.world.node_tree.nodes['Background']; b.inputs[0].default_value=(0,1,1,1); b.inputs[1].default_value=.10; mira=Vector((0,-1.7,1.3)); fin=Vector((-.74,-.56,.60)).normalized()
    l=bpy.data.lights.new('Cielo','AREA'); l.shape='DISK'; l.size=9; l.color=(0,1,1); l.energy=900; o=cuelga(bpy.data.objects.new('CieloLuz',l)); o.location=mira+fin*12; o.rotation_euler=(-fin).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False
    l=bpy.data.lights.new('Sol','SUN'); l.color=(1,0,1); l.energy=4.2; l.angle=math.radians(1.1); o=cuelga(bpy.data.objects.new('SolLuz',l)); o.rotation_euler=(-fin).to_track_quat('-Z','Y').to_euler()
    q=(-fin).to_track_quat('-Z','Y').to_matrix().to_4x4(); C=mira+fin*9.5; neg=mat_simple('MarcoD',(0,0,0),1,0); a,h_,g=(2.75,3.4,.10) if not AN else (5.0,3.6,.11) # la ventana del cuarto. Los mismos números de src/escena/index.js
    def tabla(x0,y0,x1,y1): t=objeto('MarcoD',malla('MarcoD',[(x0,y0,0),(x1,y0,0),(x1,y1,0),(x0,y1,0)],[(0,1,2,3)],liso=False),neg); t.matrix_world=Matrix.Translation(C)@q; t.visible_camera=t.visible_diffuse=t.visible_glossy=False
    [tabla(x-g,-h_,x+g,h_) for x in ((0,) if not AN else (-1.7,1.7))]; tabla(-a,.75-g,a,.75+g); [tabla(*v) for v in ((-60,-60,-a,60),(a,-60,60,60),(-a,h_,a,60),(-a,-60,a,-h_))]
def lejos_():
    N=Nodos('Lejos'); z=N.n('CameraData').outputs['View Z Depth']; v=N.n('MapRange',{'Value':N.mate('DIVIDE',1.0,z),'From Min':1/18.5,'From Max':1/9.4,'To Min':0.0,'To Max':1.0},clamp=True).outputs[0]; return N.sale(N.n('Emission',{'Color':N.n('CombineXYZ',{0:v,1:v,2:v}).outputs[0]}).outputs[0])
# ── Por dónde va el cable en la foto, para que la página le corra la luz; dónde está el foco y dónde la cola del gato ──
def en_foto(p):
    from bpy_extras.object_utils import world_to_camera_view as wc
    q=wc(sc,sc.camera,Vector([float(v) for v in p])); return [round(q.x,4),round(1-q.y,4)]
def datos():
    bpy.context.view_layer.update(); Q=np.concatenate([CA[0],CA[1][1:]]); F=np.array([en_foto(p) for p in Q[::3]]); k=np.where((F[:,1]>1.02)|(F[:,0]<-.05)|(F[:,0]>1.05))[0]; n=k[0]+1 if len(k) else len(F); boca_=min(len(CA[0])/3,n-1); F=F[:n]
    a=w/h; d=np.r_[0,np.cumsum(np.hypot(np.diff(F[:,0])*a,np.diff(F[:,1])))]; u=np.linspace(0,d[-1],44); P=np.stack([np.interp(u,d,F[:,0]),np.interp(u,d,F[:,1])],1); return dict(cable=np.round(P,4).tolist(),boca=round(float(np.interp(boca_,np.arange(n),d)/d[-1]),3),foco=en_foto(L.luz.matrix_world.translation),cola=en_foto(I['cola']) if I.get('cola') else en_foto((g_.location.x-.02,g_.location.y,g_.location.z+1.02)) if 'cola' not in I else None,**(dict(letras=[en_foto((a,-1.05,z1))+en_foto((b,-1.05,z0)) for a,b,z0,z1 in LETREROS]) if LETREROS else {}))
# ── Revelado: la lámpara con la rampa de su plástico, y el papel con una más cercana a la del foco ──
def rampa2(t,cual,mezcla_=.42): return rv._lin(rv._srgb(rv.rampa(t,cual))*255*(1-mezcla_)+rv._srgb(rv.rampa(t,'blanco'))*255*mezcla_)
def revela2(a,color,luna=.12,prende=1.0,mezcla_=.42):
    r,g,b=a[...,0]*prende,a[...,1]*prende,a[...,2]*rv.LUNA_G*luna; return rv._srgb(1-(1-rampa2(rv.t_de(r),color,mezcla_))*(1-rv.rampa(rv.t_de(g),color))*(1-rv.rampa(rv.t_de(b),'luna')))
def saca(n,mu,quitar=True):
    r=SALE+cual+n+'.npy'
    if os.path.exists(r) and SALE.endswith('hojas_f/'): return None
    sc.cycles.samples=mu; sc.cycles.use_denoising=quitar; t=time.time(); x=rinde(sc,SALE+cual+n+'.exr'); os.path.exists(SALE+cual+n+'.exr') and os.remove(SALE+cual+n+'.exr'); print('hoja',cual+n,round(time.time()-t),'s',[np.percentile(x[...,i],(50,99)).round(3).tolist() for i in range(3)],flush=True); return x
if __name__=='__main__':
    json.dump(datos(),open(SALE+cual+'.json','w')); x=saca('',m)
    if x is not None: np.save(SALE+cual+'.npy',x.astype(np.float32)); y=rv.revela_hoja(florece(x,.8,1.2),I['color']); cv2.imwrite(SALE+cual+'.png',(np.clip(y,0,1)[...,::-1]*255+.5).astype(np.uint8))
    if FAROLES: # la misma, con el letrero apagado
        for o in FAROLES: o.data.energy=0
        x=saca('.sin',m)
        if x is not None: np.save(SALE+cual+'.sin.npy',x.astype(np.float32))
    if len(sys.argv)>6:
        # lo de cerca se engorda un poquito: así la orilla que se estira es la del fondo y no la del gato
        ma=lejos_(); VL=sc.view_layers[0]; VL.material_override=ma; f=sc.camera.data.dof.use_dof; sc.camera.data.dof.use_dof=False; x=saca('.fondo',6,False)
        if x is not None: a=cv2.medianBlur((np.clip(x[...,0],0,1)*255).astype(np.uint8),3); np.save(SALE+cual+'.fondo.npy',cv2.GaussianBlur(cv2.dilate(a,np.ones((7,7),np.uint8)),(0,0),2.2).astype(np.float32)/255)
        VL.material_override=None; sc.camera.data.dof.use_dof=f
        if cual in ('faro','globos','fondo','volcan','azotea','pueblo'):
            de_dia(); x=saca('.dia',m)
            if x is not None: np.save(SALE+cual+'.dia.npy',x.astype(np.float32))
