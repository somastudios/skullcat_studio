"""El mismo cráneo, seis materiales, una sola cámara.  python escena.py <cual> ancho alto muestras pasada"""
import sys, time; import os as _o; S=_o.environ.get('BOCETOS',_o.path.join(_o.path.dirname(_o.path.abspath(__file__)),'..','datos','bocetos'))+'/'; sys.path.insert(0,_o.path.join(_o.path.dirname(_o.path.abspath(__file__)),'..'))
from papel import *
from shapely.geometry import Polygon, LineString, Point
from shapely import affinity
import cv2
cual=sys.argv[1]; w,h,m,p=[int(x) for x in sys.argv[2:6]]; P=300
sc=limpia(); ajusta(sc,w,h,m,p,rebotes=6); q=np.random.default_rng(5)
OJO=((.36-.5)*3.5,(.527-.5)*3.5); RO=.188*3.5; EXPO=1.0; FLOR=(.5,1.3)
C=np.load(S+'contorno.npy').astype(float); C=np.stack([C[:,0]/P-4,6-C[:,1]/P],1)
def cam(f=4.0): camara(sc,(0,-3.35,10.4),(0,.02,0),45.5,f=f,foco=10.92)
def area(d,e,t,c,a=(0,0,0)):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size,l.size_y=t; l.energy=e; l.color=c; o=cuelga(bpy.data.objects.new('a',l)); o.location=d; o.rotation_euler=(Vector(a)-Vector(d)).to_track_quat('-Z','Y').to_euler(); return o
def mundo(c,e): b=sc.world.node_tree.nodes['Background']; b.inputs[0].default_value=(*c,1); b.inputs[1].default_value=e
def plano(nombre,x0,y0,x1,y1,z,mat,n=2,alto=None):
    X,Y=np.meshgrid(np.linspace(x0,x1,n),np.linspace(y0,y1,n)); Z=np.full_like(X,z)+(alto(X,Y) if alto else 0); V_=np.stack([X,Y,Z],-1).reshape(-1,3); i,j=np.meshgrid(np.arange(n-1),np.arange(n-1)); a=(j*n+i).ravel(); return objeto(nombre,malla(nombre,V_,np.stack([a,a+1,a+n+1,a+n],1)),mat)
def lugar(N,x0,y0,x1,y1):
    s=N.n('SeparateXYZ',{0:N.n('TexCoord').outputs['Object']}); return N.n('CombineXYZ',{0:N.mate('DIVIDE',N.mate('SUBTRACT',s.outputs[0],x0),x1-x0),1:N.mate('DIVIDE',N.mate('SUBTRACT',s.outputs[1],y0),y1-y0)}).outputs[0]
def papel_vivo(nombre,tinte=None,giro=.4,corre=(.13,.41),tono=1.0):
    """El papel viejo con su color de verdad, y encima lo que se le haya dibujado."""
    N=Nodos(nombre); o=N.n('TexCoord').outputs['Object']; uv=N.n('Mapping',{'Vector':o,'Scale':(.15,)*3,'Location':(*corre,0),'Rotation':(0,0,giro)}).outputs[0]
    foto=N.img(papel_limpio(),True,uv,extension='MIRROR').outputs[0]; arr=N.img(os.path.join(RAIZ,'public','img','arrugas.webp'),False,uv,extension='MIRROR').outputs[0]
    fib=N.n('TexNoise',{'Vector':N.n('Mapping',{'Vector':o,'Scale':(34,)*3}).outputs[0],'Scale':1.6,'Detail':5,'Roughness':.68}).outputs[0]
    c=N.escala(N.mix(foto,(.80,.66,.47),.35),N.por(N.rampa(fib,.25,.75,.93,1.05),1.12*tono))
    if tinte: c=N.vec('MULTIPLY',c,N.img(tinte,True,lugar(N,-4,-6,4,6),extension='EXTEND').outputs[0])
    n=N.n('Bump',{'Height':N.mas(N.por(arr,1.2),N.por(fib,.13)),'Strength':.62,'Distance':.05}).outputs[0]
    return N.sale(N.n('BsdfPrincipled',{'Base Color':c,'Roughness':.74,'Specular IOR Level':.22,'Normal':n}).outputs[0])
def luz_de_taller(k=1.0): # la misma para todos: entra por arriba a la izquierda y raspa
    area((-6.2,4.6,3.1),1500*k,(1.2,4.4),(1,.84,.64)); area((6.5,5,5.5),240*k,(4,3),(.58,.70,1)); area((0,-6.5,7),90*k,(5,4),(.8,.84,1))
def cable(nombre,pts,g,mat,cierra=False):
    c=bpy.data.curves.new(nombre,'CURVE'); c.dimensions='3D'; c.bevel_depth=g; c.bevel_resolution=8; c.use_fill_caps=True; s=c.splines.new('POLY'); s.points.add(len(pts)-1); s.use_cyclic_u=cierra
    for a,pt in zip(s.points,pts): a.co=(*pt,1)
    c.materials.append(mat); o=cuelga(bpy.data.objects.new(nombre,c)); return o

if cual=='pluma':
    plano('Hoja',-7,-9,7,9,0,papel_vivo('Hoja',S+'pluma.png')); luz_de_taller(1.0)
    # la pluma con que se dibujó, dejada ahí
    neg=mat_simple('Pluma',(.012,.012,.014),.28,.5,**{'Coat Weight':.5}); met=mat_simple('Metal',(.62,.58,.50),.24,.5,Metallic=1.0); bla=mat_simple('Franja',(.55,.04,.035),.4,.5)
    L_=[(neg,[(.001,0),(.115,0),(.125,.04),(.125,2.55),(.118,2.60)]),(bla,[(.1265,2.2),(.1275,2.21),(.1275,2.36),(.1265,2.37)]),(met,[(.118,2.60),(.100,2.62),(.062,3.02),(.040,3.05)]),(met,[(.040,3.05),(.017,3.06),(.015,3.20),(.001,3.205)])]
    for mt,pf in L_: o=objeto('Pluma',torno(pf,64),mt); o.matrix_world=Matrix.Translation((3.05,-5.35,.128))@Matrix.Rotation(math.radians(24),4,'Z')@Matrix.Rotation(math.radians(-90),4,'X')@Matrix.Rotation(.0,4,'Z')
    cam()
elif cual=='periodico':
    plano('Hoja',-7,-9,7,9,0,papel_vivo('Hoja',None,giro=1.9,corre=(.5,.2),tono=.86)); X0,Y0,X1,Y1=np.load(S+'periodico_donde.npy')
    N=Nodos('Periodico'); uv=lugar(N,X0,Y0,X1,Y1); c=N.img(S+'periodico.png',True,uv,extension='EXTEND').outputs[0]; al=N.img(S+'periodico_a.png',False,uv,extension='CLIP').outputs[0]; o=N.n('TexCoord').outputs['Object']
    fib=N.n('TexNoise',{'Vector':o,'Scale':60,'Detail':4}).outputs[0]; arr=N.img(os.path.join(RAIZ,'public','img','arrugas.webp'),False,N.n('Mapping',{'Vector':o,'Scale':(.23,)*3,'Rotation':(0,0,.8)}).outputs[0],extension='MIRROR').outputs[0]
    d=N.n('BsdfPrincipled',{'Base Color':N.escala(c,1.04),'Roughness':.8,'Specular IOR Level':.15,'Normal':N.n('Bump',{'Height':N.mas(N.por(arr,1.6),N.por(fib,.10)),'Strength':.75,'Distance':.06}).outputs[0]}); N.sale(N.n('MixShader',{0:N.mate('GREATER_THAN',al,.5),1:N.n('BsdfTransparent'),2:d}).outputs[0])
    def dobla(X,Y): u=(X-X0)/(X1-X0); v=(Y-Y0)/(Y1-Y0); return .035+.030*np.sin(u*5.2+v*2.1)*np.sin(v*6+.5)+.34*np.clip((u-.80)/.2,0,1)**2*np.clip((.22-v)/.22,0,1)**1.4+.20*np.clip((.12-u)/.12,0,1)**2*np.clip((v-.35)/.65,0,1)*.6+.05*np.exp(-((v-.47)/.012)**2)
    plano('Recorte',X0,Y0,X1,Y1,0,N.m,160,dobla); luz_de_taller(1.05)
    N=Nodos('Cinta'); o=N.n('TexCoord').outputs['Object']; cr=N.n('TexNoise',{'Vector':N.n('Mapping',{'Vector':o,'Scale':(2,90,1)}).outputs[0],'Scale':1.0,'Detail':2}).outputs[0]
    ci=N.n('MixShader',{0:.40,1:N.n('BsdfPrincipled',{'Base Color':N.mix((.72,.57,.33),(.76,.61,.37),cr),'Roughness':.55,'Normal':N.n('Bump',{'Height':cr,'Strength':.22,'Distance':.012}).outputs[0]}),2:N.n('BsdfTransparent')}); N.sale(ci.outputs[0])
    for x,y,g,l in ((-2.05,3.72,.72,1.25),(2.0,3.86,-.62,1.15)):
        dn=[(-l/2,-.24)]+[(l/2+.03*q.normal(),-.24+.48*k/9) for k in range(10)]+[(-l/2+.03*q.normal(),.24-.48*k/9) for k in range(10)]; o=carta('Cinta',[dn],(),N.m,.008); acostada(o,x,y,.115,g)
    cam()
elif cual=='radio':
    mundo((.10,.14,.22),.05); N=Nodos('Caja de luz'); N.sale(N.n('Emission',{'Color':(.80,.92,1.0,1),'Strength':1.35}).outputs[0]); plano('Caja',-7,-9,7,9,-.02,N.m)
    N=Nodos('Placa'); im=N.img(S+'radio.png',True,lugar(N,-4,-6,4,6),extension='EXTEND').outputs[0]; g=N.n('BsdfGlossy',{'Color':(.5,.55,.6,1),'Roughness':.16}); e=N.n('Emission',{'Color':im,'Strength':2.0}); N.sale(N.n('AddShader',{0:e,1:N.n('MixShader',{0:.045,1:N.n('BsdfTransparent',{'Color':(0,0,0,1)}),2:g})}).outputs[0])
    b=Polygon(rect(-2.32,-3.95,4.64,8.1)).buffer(-.22).buffer(.22); o=carta('Placa',[list(b.exterior.coords)[:-1]],(),N.m,.012); o.location=(0,0,.05)
    met=mat_simple('Pinza',(.50,.50,.52),.22,.5,Metallic=1.0)
    for x in (-1.25,1.25): o=carta('Pinza',[list(Polygon(rect(-.42,-.20,.84,.42)).buffer(-.05).buffer(.05).exterior.coords)[:-1]],(),met,.12); o.location=(x,4.06,.16)
    area((-6,5,4),260,(1.2,5),(1,.86,.7)); FLOR=(1.3,.75); EXPO=.92; cam(6)
elif cual=='lino':
    im=cv2.imread(S+'lino.png',0).astype(np.float32)/255; H_,W_=im.shape; dist=cv2.distanceTransform((im<.5).astype(np.uint8),cv2.DIST_L2,5); canal=np.clip(dist/15,0,1)**.7; ru=cv2.GaussianBlur(q.normal(0,1,(H_,W_)).astype(np.float32),(0,0),3)*3
    Z=-(.085*canal+.020*(im<.5)+.010*ru*canal); Z=cv2.GaussianBlur(Z,(0,0),1.1); n=3; Zs=Z[::n,::n]; hh,ww=Zs.shape; X,Y=np.meshgrid(np.linspace(-4,4,ww),np.linspace(6,-6,hh)); V_=np.stack([X,Y,Zs+.02],-1).reshape(-1,3); i,j=np.meshgrid(np.arange(ww-1),np.arange(hh-1)); a=(j*ww+i).ravel(); cv2.imwrite(S+'lino_c.png',(im*255).astype(np.uint8))
    N=Nodos('Lino'); uv=lugar(N,-4,-6,4,6); tin=N.img(S+'lino_c.png',False,uv,extension='EXTEND').outputs[0]; o=N.n('TexCoord').outputs['Object']; no=N.n('TexNoise',{'Vector':o,'Scale':22,'Detail':5,'Roughness':.7}).outputs[0]; no2=N.n('TexNoise',{'Vector':o,'Scale':2.2,'Detail':4}).outputs[0]
    hay=N.rampa(N.mas(tin,N.por(N.mate('SUBTRACT',no,.5),.5),N.por(N.mate('SUBTRACT',no2,.5),.35)),.42,.60); lino=N.n('BsdfPrincipled',{'Base Color':N.mix((.60,.27,.21),(.72,.40,.31),no),'Roughness':.72,'Specular IOR Level':.25}); tinta=N.n('BsdfPrincipled',{'Base Color':(.50,.012,.018,1),'Roughness':N.rampa(no,.3,.7,.14,.36),'Specular IOR Level':.6,'Coat Weight':.4,'Coat Roughness':.1,'Normal':N.n('Bump',{'Height':no,'Strength':.35,'Distance':.012}).outputs[0]})
    objeto('Lino',malla('Lino',V_,np.stack([a,a+ww,a+ww+1,a+1],1)),N.sale(N.n('MixShader',{0:hay,1:lino,2:tinta}).outputs[0])); luz_de_taller(1.1)
    vir=mat_simple('Viruta',(.72,.36,.28),.7,.2)
    for k in range(30):
        x,y=q.uniform(-2.3,2.3),q.uniform(-4.1,4.2)
        if Polygon(C[::40]).buffer(.25).contains(Point(x,y)): continue
        L_=q.uniform(.16,.5); r=q.uniform(.03,.07); v=q.uniform(1.2,3.2)*math.pi; ang=q.uniform(0,6.28); V2=[]; F2=[]; n_=26
        for i_ in range(n_):
            t=i_/(n_-1); rr=r*(1+t*.8); pxx=rr*math.sin(v*t); pz=rr*(1-math.cos(v*t)); g=.020*math.sin(math.pi*min(1,t*1.1+.05))+.004
            for e in (-g,g): V2.append((x+math.cos(ang)*(pxx+t*L_*.4)-math.sin(ang)*e,y+math.sin(ang)*(pxx+t*L_*.4)+math.cos(ang)*e,.04+pz))
        for i_ in range(n_-1): F2.append((2*i_,2*i_+1,2*i_+3,2*i_+2))
        objeto('Viruta',malla('Viruta',V2,F2),vir)
    cam()
elif cual=='hilo':
    from shapely.ops import unary_union, linemerge
    paso=.070; cam_=[]
    sil=Polygon(C[::5]).buffer(0).simplify(.004).buffer(.035).buffer(-.035).buffer(-.012).buffer(.012); ojo=Point(*OJO).buffer(RO*1.10,96); nariz=affinity.rotate(affinity.scale(Point(1.20,-.165).buffer(1,60),.19,.235),-14)
    zona=sil.difference(ojo).difference(nariz)
    g=zona.buffer(-paso/2); k=0 # cuatro vueltas por la orilla, como cualquier primera capa
    while not g.is_empty and k<4:
        for e in ([g] if g.geom_type=='Polygon' else list(g.geoms)):
            if e.area>.0016: cam_+=[(k,False,list(r_.coords)) for r_ in [e.exterior]+list(e.interiors)]
        g=g.buffer(-paso); k+=1
    r_=RO*.985; k=0
    while r_>.20: cam_.append((k,True,list(Point(*OJO).buffer(r_,72).exterior.coords))); r_-=paso; k+=1
    def mat_hilo(calor=0):
        N=Nodos('Hilo%d'%calor)
        if calor: return N.sale(N.n('AddShader',{0:N.n('BsdfPrincipled',{'Base Color':(.9,.10,.02,1),'Roughness':.2}),1:N.n('Emission',{'Color':(1,.26,.035,1),'Strength':[0,1.2,5,16][calor]})}).outputs[0])
        n=N.n('TexNoise',{'Vector':N.n('TexCoord').outputs['Object'],'Scale':30,'Detail':4}).outputs[0]
        return N.sale(N.n('BsdfPrincipled',{'Base Color':(.44,.018,.020,1),'Roughness':N.rampa(n,.3,.7,.20,.36),'Specular IOR Level':.6,'Coat Weight':.35,'Coat Roughness':.12,'Subsurface Weight':.2,'Subsurface Radius':(.05,.01,.008),'Subsurface Scale':.6}).outputs[0])
    M=[mat_hilo(i) for i in range(4)]
    def cuerda(P_,mat,cerrado=False,g=.0365): o=cable('c',[(x,y,g*.72) for x,y in P_],g,mat,cerrado); o.scale=(1,1,.8); return o
    # falta por imprimir un pedazo de adentro: ahí va la boquilla, y se ve la cama
    fin=(1.04,-1.30); falta=Polygon([(.6,-1.27),(1.42,-1.27),(1.42,-2),(.6,-2)]); punta=None
    for k,ir,P_ in cam_:
        P_=[(x+q.normal(0,.0016),y+q.normal(0,.0016)) for x,y in P_]
        if ir: cuerda(P_,M[0],True); continue
        ln=LineString(P_).difference(falta); G=[ln] if ln.geom_type=='LineString' else [e for e in ln.geoms if e.geom_type=='LineString']
        mm=linemerge(G) if len(G)>1 else (G[0] if G else None); G=[] if mm is None else [mm] if mm.geom_type=='LineString' else list(mm.geoms)
        for e in G:
            Q=list(e.coords)
            if len(Q)<3: continue
            if punta is None and k==0 and falta.boundary.distance(Point(Q[-1]))<.05 and len(Q)>80: cuerda(Q[:-40],M[0]); cuerda(Q[-41:-20],M[1]); cuerda(Q[-21:-7],M[2]); cuerda(Q[-8:],M[3]); punta=Q[-1]
            else: cuerda(Q,M[0],Point(Q[0]).distance(Point(Q[-1]))<1e-6)
    punta=punta or fin; print('punta',punta,len(cam_))
    N=Nodos('Cama'); v=N.n('TexNoise',{'Vector':N.n('TexCoord').outputs['Object'],'Scale':46,'Detail':3,'Roughness':.7}).outputs[0]; plano('Cama',-20,-20,20,20,0,N.sale(N.n('BsdfPrincipled',{'Base Color':(.018,.016,.016,1),'Roughness':.42,'Specular IOR Level':.5,'Normal':N.n('Bump',{'Height':v,'Strength':.55,'Distance':.012}).outputs[0]}).outputs[0]))
    laton=mat_simple('Laton',(.62,.36,.11),.24,.5,Metallic=1.0); bo=objeto('Boquilla',torno([(.001,.075),(.030,.075),(.034,.080),(.17,.30),(.17,.46),(.30,.47),(.30,.72),(.24,.75),(.001,.75)],64),laton); bo.location=(punta[0],punta[1],0); bo.scale=(1.15,1.15,1.15)
    pt=bpy.data.lights.new('p','POINT'); pt.energy=30; pt.color=(1,.32,.06); pt.shadow_soft_size=.03; po=cuelga(bpy.data.objects.new('p',pt)); po.location=(punta[0]-.02,punta[1]-.05,.10); po.visible_camera=False
    area((-6.2,5.4,2.4),2300,(.9,6),(.86,.90,1.0)); area((5.5,3,2.6),560,(.6,4),(1,.50,.24)); area((0,-5,7),80,(4,4),(.6,.7,1)); FLOR=(1.0,1.0); cam(3.2)
elif cual=='cable':
    mundo((.10,.17,.42),.035); plano('Hoja',-7,-9,7,9,0,papel_vivo('Hoja',None,giro=.4,corre=(.13,.41)))
    # una sola línea: entra por abajo, dibuja el cráneo, da la vuelta al ojo y acaba en el foco
    liso=Polygon(C[::5]).buffer(0).buffer(-.026).buffer(.026).buffer(.034).buffer(-.034); B=np.array(liso.exterior.coords)[:-1]; k=np.r_[0,np.cumsum(np.hypot(*np.diff(np.r_[B,B[:1]],axis=0).T))]; n=900; t=np.linspace(0,k[-1],n,endpoint=False); BB=np.r_[B,B[:1]]; B=np.stack([np.interp(t,k,BB[:,i]) for i in (0,1)],1)
    for _ in range(3): B=(np.roll(B,1,0)+2*B+np.roll(B,-1,0))/4
    a=np.argmin(np.hypot(B[:,0]+1.36,B[:,1]+.72)); B=np.roll(B,-a,0);
    if B[60,1]<B[0,1]: B=np.roll(B[::-1],1,0) # sube por la nuca
    r=np.random.default_rng(3); vi=cv2.GaussianBlur(r.normal(0,1,(n,2)).astype(np.float32),(1,0),sigmaX=.1,sigmaY=16) if False else np.stack([np.convolve(r.normal(0,1,n+80),np.hanning(81)/np.hanning(81).sum(),'valid') for _ in (0,1)],1)*.05; B=B+vi
    G_=.050; z=G_*1.02; entra_=curva_([(-2.75,-5.6),(-2.35,-4.2),(-2.62,-2.9),(-2.05,-1.75),(-1.62,-1.02),tuple(B[2]),tuple(B[6])],150); R1=RO*.98; a0=math.radians(-112); fin=B[-14]
    pasa=curva_([tuple(B[-20]),tuple(fin+np.array((.02,.05))),(-1.02,-.46),(OJO[0]+R1*math.cos(a0),OJO[1]+R1*math.sin(a0)),(OJO[0]+R1*math.cos(a0+.5),OJO[1]+R1*math.sin(a0+.5))],80)
    vu=[(OJO[0]+(R1-.012*(x/6.28))*math.cos(a0+.5+x),OJO[1]+(R1-.012*(x/6.28))*math.sin(a0+.5+x)) for x in np.linspace(0,5.35,150)]; e_=vu[-1]; adentro=curva_([vu[-6],e_,(OJO[0]-.36,OJO[1]-.30),(OJO[0]-.10,OJO[1]-.17),(OJO[0],OJO[1]-.02)],50)
    linea=[(x,y,z) for x,y in entra_[:-4]]+[(x,y,z) for x,y in B[4:-20]]; m0=len(linea); linea+=[(x,y,z) for x,y in pasa]+[(x,y,z) for x,y in vu]+[(x,y,z) for x,y in adentro]
    Q=np.array(linea); L2=np.r_[0,np.cumsum(np.hypot(*np.diff(Q[:,:2],axis=0).T))]; N_=int(L2[-1]/.022); t=np.linspace(0,L2[-1],N_); Q=np.stack([np.interp(t,L2,Q[:,i]) for i in range(3)],1)
    for _ in range(10): Q[1:-1]=(Q[:-2]+2*Q[1:-1]+Q[2:])/4
    # donde se cruza con ella misma, pasa por arriba
    from scipy.spatial import cKDTree
    T_=cKDTree(Q[:,:2]); sube=np.zeros(N_)
    for i in range(N_):
        if any(j<i-24 for j in T_.query_ball_point(Q[i,:2],G_*1.9)): sube[i]=1
    ke=np.hanning(33); ke/=ke.max(); sube=np.array([np.max(sube[max(0,i-16):i+17]*ke[16-min(16,i):16+min(17,N_-i)]) for i in range(N_)]); Q[:,2]+=sube*G_*2.05
    # forro de tela trenzada
    N=Nodos('Forro'); uv=N.n('TexCoord').outputs['UV']; s_=N.n('SeparateXYZ',{0:uv}); largo=L2[-1]; u=N.por(s_.outputs[0],largo/.034); v=N.por(s_.outputs[1],10.0); tr=N.mate('MAXIMUM',N.mate('SINE',N.por(N.mas(u,v),math.pi)),N.mate('SINE',N.por(N.mate('SUBTRACT',u,v),math.pi)))
    forro=N.sale(N.n('BsdfPrincipled',{'Base Color':N.mix((.008,.007,.008),(.060,.052,.050),N.rampa(tr,.2,1)),'Roughness':.55,'Specular IOR Level':.5,'Normal':N.n('Bump',{'Height':tr,'Strength':.9,'Distance':.012}).outputs[0]}).outputs[0])
    cable('Cable',[tuple(x) for x in Q],G_,forro)
    neg=mat_simple('Socket',(.012,.011,.011),.36,.5); so=objeto('Socket',torno([(.001,.0),(.27,.0),(.285,.02),(.285,.15),(.24,.20),(.20,.21),(.001,.21)],72),neg); so.location=(*OJO,0)
    N=Nodos('Vidrio'); lw=N.n('LayerWeight',{'Blend':.35}).outputs['Facing']; em=N.n('Emission',{'Color':N.mix((1,.70,.36),(1,.44,.13),lw),'Strength':N.rampa(lw,.02,.80,8.5,1.15)}); N.sale(em.outputs[0]); N.m.cycles.emission_sampling='NONE'
    fo=objeto('Foco',torno([(.10,.20),(.13,.26),(.20,.34),(.255,.46),(.265,.56),(.245,.67),(.19,.76),(.11,.815),(.001,.832)],72),N.m); fo.location=(*OJO,0); fo.visible_shadow=fo.visible_diffuse=False
    pt=bpy.data.lights.new('p','POINT'); pt.energy=118; pt.color=(1,.60,.27); pt.shadow_soft_size=.055; po=cuelga(bpy.data.objects.new('p',pt)); po.location=(*OJO,.52); po.visible_camera=False
    area((-6.2,4.6,3.4),70,(1.6,4.4),(.42,.58,1)); FLOR=(1.1,1.0); cam()
t=time.time(); a=rinde(sc,S+'g_%s.exr'%cual); np.save(S+'g_%s.npy'%cual,a.astype(np.float16)); print(cual,'tardó',round(time.time()-t,1),'p50/p99',np.percentile(a,50).round(3),np.percentile(a,99).round(2)); guarda(a_pantalla(florece(a,*FLOR),EXPO),S+'g_%s.png'%cual,grano=.010)
