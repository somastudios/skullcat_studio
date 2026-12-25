"""Los cuartos: la misma lámpara prendida en el mismo punto, y cada vez es otro lugar.
python cuartos.py cual ancho alto muestras [carpeta]     cual: recamara, discos, bano, fonda, ventana"""
import os
import sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from utileria import *
cual=sys.argv[1]; w,h,m=[int(x) for x in sys.argv[2:5]]; SALE=S+(sys.argv[5] if len(sys.argv)>5 else 'cu_p')+'/'; os.makedirs(SALE,exist_ok=True); r_=np.random.default_rng(4)
RELLENO=26; FOTOS=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','public','fotos',''); sc=empieza(w,h,m); O=bpy.data.objects; PARED=[]; YM=.75
def pared_(mat,x0=-9,x1=9,z0=-3,z1=12): o=plano('Muro',[(x0,YM,z0),(x1,YM,z0),(x1,YM,z1),(x0,YM,z1)],mat); PARED.append(o); return o
def libro_(x,y,z,sx,sy,sz,giro,col,hoja=(.74,.68,.56)):
    T=[]; pa=liso('Pasta',col,.55,.35); ho=liso('Hojas',hoja,.9,.1)
    e=cuelga(bpy.data.objects.new('Libro',None)); T.append(caja('Hojas',0.02,0,sz/2,sx-.05,sy-.06,sz-.05,ho,.004)); T.append(caja('Pasta',0,0,.0125,sx,sy,.025,pa,.008)); T.append(caja('Pasta',0,0,sz-.0125,sx,sy,.025,pa,.008)); T.append(caja('Lomo',-sx/2+.012,0,sz/2,.026,sy,sz,pa,.010))
    for t in T: t.parent=e
    e.location=(x,y,z); e.rotation_euler[2]=giro; return e

def recamara():
    """El buró: el libro que nunca acabas, los lentes encima y el vaso de agua."""
    pared_(yeso('Yeso',(.46,.40,.44),(.54,.48,.52),.45))
    ma=madera('Nogal',(.10,.045,.022),(.24,.115,.055)); caja('Buro',.55,-2.55,-.14,4.7,4.9,.28,ma,.06); caja('Cajon',.55,-2.45,-1.5,4.4,4.6,2.4,ma,.03)
    # la cama a la izquierda: la sábana arrugada, tal como la dejaste
    n=170
    def f(u,v):
        x=-6.6+u*4.75; y=-6.4+v*7.0; z=np.zeros_like(x)+.05
        for k in range(26): a=r_.uniform(-.7,.9); p=r_.uniform(0,6.28); q=r_.uniform(1.2,5.5); z+=.055/np.sqrt(q)*np.sin((x*np.cos(a)+y*np.sin(a))*q+p+.9*np.sin(y*1.3+k))
        z+=.32*np.exp(-((x+3.7)**2/1.1+(y+1.7)**2/1.9)); z-=1.6*np.clip((x+2.05)/.35,0,1)**2; return x,y,z
    P,F,uv=reja(f,n,n); tela('Sabana',(.70,.64,.62),P,F,uv,90)
    def g(u,v): a=(u-.5)*2; b=(v-.5)*2; e=(np.clip(1-np.abs(a)**2.6,0,1)*np.clip(1-np.abs(b)**2.6,0,1))**.42; return -3.75+a*1.75,-.55+b*.55-.10*e,.75+b*1.05*(1-.10*a*a)+.06*np.sin(a*7+b*3)*e-.0*a,
    P,F,uv=reja(g,90,70); P2=P.copy(); P[:,1]-=.62*((np.clip(1-np.abs((P[:,0]+3.75)/1.75)**2.6,0,1)*np.clip(1-np.abs((P[:,2]-.75)/1.05)**2.6,0,1))**.45); tela('Almohada',(.74,.68,.66),P,F,uv,80)
    libro_(-1.02,-3.55,0,1.42,2.05,.26,.22,(.16,.05,.06)); libro_(-.98,-3.50,.26,1.30,1.90,.20,.10,(.55,.42,.20)); libro_(-1.05,-3.56,.46,1.22,1.80,.16,.34,(.05,.09,.16))
    # los lentes
    al=liso('Pasta negra',(.012,.010,.012),.25,.5); e=cuelga(bpy.data.objects.new('Lentes',None)); L=[]
    for s in (-1,1):
        aro=[(s*.33+.245*math.cos(a)*(1+.06*math.cos(2*a)),0,.21+.205*math.sin(a)) for a in np.linspace(0,2*math.pi,48,endpoint=False)]; L.append(curva('Aro',[aro],.021,al,4,True)); L.append(curva('Pata',[cat([(s*.57,.0,.27),(s*.585,.10,.27),(s*.57,.80,.27),(s*.54,1.02,.16)],10)],.017,al,4)); d=objeto('Mica',malla('Mica',[(s*.33,0,.21)]+aro,[(0,i+1,(i+1)%48+1) for i in range(48)]),vidrio('Mica',(.96,.98,1))); L.append(d)
    L.append(curva('Puente',[cat([(-.10,0,.27),(0,-.02,.31),(.10,0,.27)],8)],.019,al,4))
    for t in L: t.parent=e
    e.location=(-1.05,-4.02,.625); e.rotation_euler=(math.radians(-7),0,.30)
    # el vaso
    vi=vidrio('Vaso',(.97,.985,.98)); t=objeto('Vaso',torno([(.001,.03),(.27,.03),(.30,.06),(.345,.86),(.36,.88),(.375,.86),(.325,.03),(.30,0),(.001,0)],96),vi); t.location=(1.86,-4.05,0); a=objeto('Agua',torno([(.001,.062),(.295,.062),(.328,.55),(.001,.553)],96),vidrio('Agua',(.95,.985,1),0,1.33)); a.location=t.location
    # lo que hay pegado en la pared
    # las polaroids son fotos de verdad: las que tomó el estudio
    from PIL import ImageOps
    def pol(cual_): return lambda im,d: im.paste(ImageOps.fit(Image.open(FOTOS+cual_+'.webp').convert('RGB'),(524,470),centering=(.5,.62)),(38,38))
    RE=('mod05-naranja-completa-1','mod03-azul-completa','mod04-naranja-completa')
    for i,(x,z,a) in enumerate(((-1.72,3.75,-6),(-.98,4.12,4),(-1.42,2.86,3))): q=plano('Polaroid',[(-.36,0,-.42),(.36,0,-.42),(.36,0,.42),(-.36,0,.42)],impreso('Pol%d'%i,foto_('deveras%d'%i,600,700,pol(RE[i])),.35)); q.location=(x,YM-.02,z); q.rotation_euler=(math.radians(-3),math.radians(a),0)
    PARED.extend(o for o in O if o.name.startswith('Polaroid'))
    # el cajón: su jaladera y la rendija
    la=liso('Laton viejo',(.55,.36,.14),.30,.5,Metallic=1.0); objeto('Jaladera',torno([(.001,-.02),(.10,-.02),(.07,.10),(.15,.17),(.16,.24),(.10,.30),(.001,.31)],40),la).location=(.55,-4.77,-.95); O['Jaladera'].rotation_euler=(math.radians(90),0,0); caja('Rendija',.55,-4.758,-.42,3.9,.02,.03,liso('Negro',(.004,.003,.003),.9,.1),.0); caja('Rendija',.55,-4.758,-1.62,3.9,.02,.03,liso('Negro2',(.004,.003,.003),.9,.1),.0)
    return lampara('mod-02','purpura',luz=200,tono=(1,.76,.62),baño=(.95,.56,.66),gira=.12,cuerpo=.72)

def discos():
    """Donde se oye música: la tornamesa, los discos recargados y la sombra de la planta."""
    N=Nodos('Tabique'); o=N.n('TexCoord').outputs['Object']; q=N.n('Mapping',{'Vector':o,'Rotation':(math.pi/2,0,0)}).outputs[0]; br=N.n('TexBrick',{'Vector':q,'Color1':(1,1,1,1),'Color2':(.52,.52,.52,1),'Mortar':(0,0,0,1),'Scale':1.0,'Mortar Size':.018,'Mortar Smooth':.35,'Brick Width':1.55,'Row Height':.52},offset=.5); gr=N.n('TexNoise',{'Vector':o,'Scale':7,'Detail':9,'Roughness':.72}).outputs[0]
    pared_(N.sale(N.n('BsdfPrincipled',{'Base Color':N.escala(N.mix((.30,.24,.18),(.60,.53,.43),br.outputs[0]),N.rampa(gr,.25,.8,.78,1.12)),'Roughness':.72,'Specular IOR Level':.3,'Normal':N.n('Bump',{'Height':N.mas(N.por(N.n('RGBToBW',{0:br.outputs[0]}).outputs[0],1.0),N.por(gr,.45)),'Strength':.9,'Distance':.06}).outputs[0]}).outputs[0]))
    ma=madera('Teca',(.17,.075,.030),(.38,.185,.085)); caja('Mueble',0,-2.3,-.15,13,5.4,.30,ma,.04)
    # abajo, la colección
    caja('Fondo',0,-1.6,-2.2,13,3.6,3.8,liso('Negro',(.004,.003,.003),.9,.1),.0); x=-3.4; k=0
    while x<3.4: g=r_.uniform(.030,.055); a=r_.uniform(0,1); co=[(.42,.10,.05),(.62,.50,.30),(.05,.12,.15),(.60,.28,.06),(.10,.08,.08),(.55,.55,.48),(.12,.20,.10),(.28,.05,.10)][r_.integers(8)]; caja('Disco',x+g/2,-3.35+r_.uniform(-.10,.10),-1.98+r_.uniform(-.05,.05),g*.9,3.0,3.1,liso('Lomo%d'%k,co,.55,.35),.004); x+=g+(.0 if a>.06 else .22); k+=1
    # tornamesa
    ne=liso('Chasis',(.030,.028,.027),.32,.5); al=liso('Aluminio',(.62,.61,.59),.24,.5,Metallic=1.0); x0,y0=-1.42,-3.05; caja('Tornamesa',x0,y0,.16,2.55,2.25,.26,ne,.05); N=Nodos('Vinil'); o=N.n('TexCoord').outputs['Object']; d=N.vec('LENGTH',N.vec('MULTIPLY',o,(1,1,0))); su=N.mate('SINE',N.por(d,620)); pi=N.n('TexNoise',{'Vector':N.n('CombineXYZ',{0:N.por(d,30)}).outputs[0],'Scale':1,'Detail':3}).outputs[0]
    vin=N.sale(N.n('BsdfPrincipled',{'Base Color':(.010,.009,.009,1),'Roughness':N.rampa(pi,.3,.7,.20,.34),'Specular IOR Level':.6,'Anisotropic':.0,'Normal':N.n('Bump',{'Height':su,'Strength':.35,'Distance':.0022}).outputs[0]}).outputs[0]); v=objeto('Vinil',torno([(.001,.325),(.98,.325),(.985,.332),(.98,.338),(.36,.338),(.355,.335),(.001,.335)],160),vin); v.location=(x0-.16,y0,0); objeto('Plato',torno([(.001,.29),(1.02,.29),(1.03,.30),(1.02,.324),(.001,.324)],128),al).location=(x0-.16,y0,0)
    def et(im,d): d.ellipse([0,0,599,599],fill=(196,62,40)); d.ellipse([60,60,539,539],outline=(240,214,170),width=6); f=ImageFont.truetype(LETRAS+'sk-alegreya-sans-latin-700-normal.ttf',60); d.text((300,190),'LADO B',font=f,fill=(240,214,170),anchor='mm'); d.ellipse([285,285,315,315],fill=(20,10,8))
    r=foto_('etiqueta',600,600,et,(196,62,40)); c=[(.345*math.cos(a),.345*math.sin(a),0) for a in np.linspace(0,2*math.pi,64,endpoint=False)]; e=objeto('Etiqueta',malla('Etiqueta',[(0,0,0)]+c,[(0,i+1,(i+1)%64+1) for i in range(64)],[(.5,.5)]+[(.5+x/.69,.5+y/.69) for x,y,_ in c]),impreso('Etiqueta',r,.5)); e.location=(x0-.16,y0,.340); e.rotation_euler[2]=.7
    objeto('Perno',torno([(.001,.33),(.022,.33),(.022,.40),(.012,.42),(.001,.42)],20),al).location=(x0-.16,y0,0); objeto('Pivote',torno([(.001,.28),(.16,.28),(.16,.42),(.10,.44),(.10,.56),(.001,.56)],48),al).location=(x0+.98,y0+.68,0); curva('Brazo',[cat([(x0+1.02,y0+.92,.52),(x0+.98,y0+.55,.52),(x0+.86,y0-.15,.47),(x0+.52,y0-.52,.40)],14)],.026,al,5); caja('Capsula',x0+.47,y0-.56,.375,.12,.22,.07,ne,.012,-.75)
    # las portadas, recargadas en la pared
    P_=[lambda im,d:(d.rectangle([0,0,900,900],fill=(214,92,44)),[d.ellipse([450-r,520-r,450+r,520+r],outline=(250,226,180),width=16) for r in range(60,420,52)]),
        lambda im,d:(d.rectangle([0,0,900,900],fill=(24,58,62)),[d.polygon([(0,i*110),(900,i*110-160),(900,i*110-100),(0,i*110+60)],fill=(228,196,130)) for i in range(0,11,2)]),
        lambda im,d:(d.rectangle([0,0,900,900],fill=(236,216,178)),d.ellipse([190,150,710,670],fill=(190,40,38)),d.rectangle([0,700,900,900],fill=(26,20,20)))]
    for i,(x,y,a,b) in enumerate(((-2.35,.16,12,4),(-1.35,.30,10,-3),(-1.95,.42,7,2))): q=plano('Portada',[(-.80,0,0),(.80,0,0),(.80,0,1.6),(-.80,0,1.6)],impreso('Por%d'%i,foto_('portada%d'%i,900,900,P_[i]),.36)); q.modifiers.new('g','SOLIDIFY').thickness=.02; q.location=(x,y-.35,0); q.rotation_euler=(math.radians(-a),0,math.radians(b))
    # la planta, a la derecha: lo que más se nota es su sombra
    N=Nodos('Hoja'); o=N.n('TexCoord').outputs['Object']; n=N.n('TexNoise',{'Vector':o,'Scale':3,'Detail':4}).outputs[0]; ho=N.sale(N.n('MixShader',{0:.22,1:N.n('BsdfPrincipled',{'Base Color':N.mix((.020,.070,.022),(.050,.135,.040),n),'Roughness':.34,'Specular IOR Level':.5}).outputs[0],2:N.n('BsdfTranslucent',{'Color':(.16,.30,.05,1)})}).outputs[0]); ba=liso('Barro',(.36,.15,.080),.75,.3); objeto('Maceta',torno([(.001,.0),(.42,.0),(.56,.74),(.61,.75),(.61,.92),(.55,.92),(.53,.78),(.001,.76)],72),ba).location=(2.45,-1.25,0); T=[]
    for k in range(13):
        a=r_.uniform(0,6.28); el=r_.uniform(.35,1.25); R_=r_.uniform(1.1,2.3); b=Vector((2.45,-1.25,.85)); p=b+Vector((math.cos(a)*math.cos(el),math.sin(a)*math.cos(el)*.7,math.sin(el)))*R_; me=b.lerp(p,.5)+Vector((0,0,.28)); T.append(cat([tuple(b),tuple(me),tuple(p)],10)); L_=r_.uniform(.62,1.05)
        def f(u,v,L_=L_): s=v; an=np.sin(np.clip(s,0,1)**.75*math.pi)*.42*L_*(1-.25*s)+.01; c=(u-.5)*2; cort=1-.38*(np.abs(np.sin(s*17))**8)*(np.abs(c)>.35); return c*an*cort,s*L_*1.15,-.20*s**2*L_-.10*c*c*L_
        Q,F,uv=reja(f,15,46); q=objeto('Hoja',malla('Hoja',Q,F,uv),ho); di=(p-me).normalized(); q.location=p; q.rotation_euler=(Vector((di.x,di.y,di.z*.35))).to_track_quat('Y','Z').to_euler()
    curva('Tallo',T,.018,liso('Tallo',(.10,.16,.05),.5),4)
    return lampara('mod-05','naranja',luz=250,tono=(1,.90,.68),baño=(1,.90,.72),gira=.16,rayas=(.02,1.25),cuerpo=1.05)

def bano():
    """El baño: azulejo blanco, y cada uno trae su propio reflejo de la lámpara."""
    N=Nodos('Azulejo'); o=N.n('TexCoord').outputs['Object']; s=N.n('SeparateXYZ',{0:o}); L=.98; fx=N.mate('FLOOR',N.mate('DIVIDE',s.outputs[0],L)); fz=N.mate('FLOOR',N.mate('DIVIDE',s.outputs[2],L)); u=N.mate('FRACT',N.mate('DIVIDE',s.outputs[0],L)); v=N.mate('FRACT',N.mate('DIVIDE',s.outputs[2],L)); az=N.n('TexWhiteNoise',{'Vector':N.n('CombineXYZ',{0:fx,1:fz}).outputs[0]},noise_dimensions='2D').outputs[1]
    dx=N.mate('MINIMUM',u,N.mate('SUBTRACT',1,u)); dz=N.mate('MINIMUM',v,N.mate('SUBTRACT',1,v)); d=N.mate('MINIMUM',dx,dz); jun=N.rampa(d,.012,.022); al=N.rampa(d,.012,.075); on=N.n('TexNoise',{'Vector':o,'Scale':1.6,'Detail':2}).outputs[0]
    # cada azulejo quedó pegado un poquito chueco
    sa=N.n('SeparateXYZ',{0:az}); inc=N.mas(N.por(N.mate('SUBTRACT',sa.outputs[0],.5),u,.14),N.por(N.mate('SUBTRACT',sa.outputs[1],.5),v,.14)); bu=N.n('Bump',{'Height':N.mas(N.por(al,.05),inc,N.por(on,.035)),'Strength':1.0,'Distance':.5}).outputs[0]
    pared_(N.sale(N.n('BsdfPrincipled',{'Base Color':N.mix((.20,.19,.17),(.66,.68,.66),jun),'Roughness':N.mix((.8,.8,.8),(.07,.07,.07),jun),'Specular IOR Level':.55,'Normal':bu}).outputs[0]))
    N=Nodos('Terrazo'); o=N.n('TexCoord').outputs['Object']; vo=N.n('TexVoronoi',{'Vector':o,'Scale':7.5,'Randomness':1.0}); co=vo.outputs['Color']; di=vo.outputs['Distance']; k=N.rampa(di,.30,.36,1,0); caja('Cubierta',0,-2.3,-.18,13,5.6,.36,N.sale(N.n('BsdfPrincipled',{'Base Color':N.mix((.60,.58,.54),N.mix((.16,.15,.15),(.50,.30,.24),N.n('RGBToBW',{0:co}).outputs[0]),k),'Roughness':.12,'Specular IOR Level':.5}).outputs[0]),.05)
    # el espejo redondo: se ve la lámpara por atrás
    es=objeto('Espejo',torno([(.001,0),(1.18,0)],128),liso('Azogue',(.90,.92,.92),.015,.5,Metallic=1.0)); es.location=(-1.18,YM-.10,3.05); es.rotation_euler=(math.radians(90),0,0); ar=objeto('Marco espejo',torno([(1.16,-.05),(1.24,-.05),(1.25,.03),(1.22,.05),(1.17,.03)],128),liso('Laton',(.62,.42,.17),.28,.5,Metallic=1.0)); ar.location=es.location; ar.rotation_euler=es.rotation_euler
    N=Nodos('Pasillo'); q=N.n('SeparateXYZ',{0:N.n('TexCoord').outputs['Object']}); pu=N.por(N.rampa(q.outputs[0],-5.9,-4.9),N.rampa(q.outputs[0],-3.3,-2.3,1,0)); PASILLO=N.n('Emission',{'Color':N.mix(N.mix((.016,.022,.038),(.050,.056,.066),N.rampa(q.outputs[0],-9,6)),(.150,.105,.066),pu),'Strength':1.0}); globals()['PASILLO']=PASILLO; N.sale(PASILLO.outputs[0]); q=plano('Pasillo',[(-16,-26,-9),(14,-26,-9),(14,-26,14),(-16,-26,14)],N.m); q.visible_diffuse=q.visible_shadow=q.visible_transmission=False
    caja('Gabinete',0,-2.3,-2.1,13,5.2,3.4,madera('Fresno',(.30,.22,.14),(.46,.35,.23)),.02); [caja('Rendija',x,-4.912,-2.1,.03,.02,3.0,liso('Negro%d'%i,(.004,.003,.003),.9,.1),.0) for i,x in enumerate((-2.1,1.5))]
    # el pato, el jabón, las toallas y el cepillo en su vaso
    am=liso('Hule',(.86,.56,.030),.30,.5,**{'Subsurface Weight':.3,'Subsurface Radius':(.2,.12,.02)}); T=[]; e=cuelga(bpy.data.objects.new('Pato',None))
    bm=bpy.data.metaballs.new('Pato'); bm.resolution=bm.render_resolution=.035; om=cuelga(bpy.data.objects.new('PatoM',bm)); om.data.materials.append(am)
    for (x,y,z,r,sx,sy,sz) in ((0,0,.30,.50,1.25,.92,.78),(-.30,0,.74,.36,1,.95,1),(.50,0,.44,.24,1.2,.7,.8),(.05,.26,.36,.24,1.5,.5,.9),(.05,-.26,.36,.24,1.5,.5,.9)): b=bm.elements.new(type='ELLIPSOID'); b.co=(x,y,z); b.radius=r*1.5; b.size_x,b.size_y,b.size_z=sx*.62,sy*.62,sz*.62
    bm.threshold=.35; om.parent=e; pi=objeto('Pico',torno([(.001,.0),(.10,.02),(.125,.08),(.06,.22),(.001,.26)],32),liso('Pico',(.80,.20,.03),.35,.5)); pi.scale=(1,.5,1); pi.rotation_euler=(0,math.radians(-95),0); pi.location=(-.52,0,.70); pi.parent=e
    for s in (-1,1): q=objeto('Ojo',torno([(.045*math.sin(a),-.045*math.cos(a)) for a in np.linspace(.001,math.pi-.001,12)],20),liso('Ojo',(.008,.008,.008),.1,.6)); q.location=(-.47,s*.155,.735); q.parent=e
    e.location=(-.72,-4.15,.0); e.rotation_euler[2]=math.radians(38); e.scale=(.80,)*3
    ro=[(.70,.68,.62),(.32,.42,.44),(.70,.68,.62)]
    for i in range(3):
        def f(u,v): a=u*2*math.pi*3.2; r=.10+.055*a/(2*math.pi)*1.9; return r*np.cos(a),(v-.5)*1.9,r*np.sin(a)
        P,F,uv=reja(f,220,30); P+=np.random.default_rng(i).normal(0,.004,P.shape); q=tela('Toalla',ro[i],P,F,uv,46); q.location=((2.05,-1.35,.42),(2.95,-1.35,.42),(2.48,-1.35,1.13))[i]; q.rotation_euler[2]=.05*i; q.modifiers.new('g','SOLIDIFY').thickness=.05
    va=objeto('Vaso',torno([(.001,.03),(.24,.03),(.26,.06),(.285,.80),(.305,.80),(.285,.02),(.001,0)],72),liso('Porcelana',(.62,.60,.55),.16,.5)); va.location=(-2.05,-2.75,0)
    for i,(a,c) in enumerate(((.22,(.70,.12,.10)),(-.25,(.10,.35,.42)))): q=curva('Cepillo',[cat([(-2.05-a*.3,-2.75,.06),(-2.05+a*.5,-2.75+.05*i,.9),(-2.05+a*.95,-2.75+.08*i,1.55)],10)],.036,liso('Mango%d'%i,c,.25,.5),5); caja('Cerdas',-2.05+a*.98,-2.80+.08*i,1.52,.09,.13,.30,liso('Cerdas',(.80,.80,.76),.8),.02)
    ja=caja('Jabon',1.75,-4.35,.11,.78,.50,.20,liso('Jabon',(.62,.66,.50),.35,.5,**{'Subsurface Weight':.6,'Subsurface Radius':(.3,.3,.2)}),.09,.3,6)
    return lampara('mod-03','azul',luz=205,tono=(.88,.93,1),baño=(.55,.72,1),gira=.25,rayas=(.02,2.2),cuerpo=.78)

def fonda():
    """La fonda de la esquina, ya cerrada: mantel de hule, servilletero y los refrescos en su repisa."""
    N=Nodos('Verde'); o=N.n('TexCoord').outputs['Object']; s=N.n('SeparateXYZ',{0:o}); br=N.n('TexNoise',{'Vector':N.n('Mapping',{'Vector':o,'Scale':(5,1,.6)}).outputs[0],'Scale':1.0,'Detail':9,'Roughness':.66}).outputs[0]; gr=N.n('TexNoise',{'Vector':o,'Scale':3,'Detail':10,'Roughness':.75}).outputs[0]; ab=N.rampa(s.outputs[2],2.38,2.40); li=N.por(N.rampa(s.outputs[2],2.36,2.375),N.rampa(s.outputs[2],2.475,2.46)); c=N.mix((.050,.20,.17),(.62,.55,.40),ab); c=N.mix(c,(.42,.10,.06),li)
    pared_(N.sale(N.n('BsdfPrincipled',{'Base Color':N.escala(c,N.rampa(gr,.3,.75,.80,1.10)),'Roughness':N.mix((.32,.32,.32),(.75,.75,.75),ab),'Specular IOR Level':.4,'Normal':N.n('Bump',{'Height':N.mas(br,N.por(gr,.3)),'Strength':.45,'Distance':.05}).outputs[0]}).outputs[0]))
    def hule(im,d):
        r=np.random.default_rng(3)
        for i in range(16):
            for j in range(12):
                if (i+j)%2: d.rectangle([i*100,j*100,i*100+99,j*100+99],fill=(196,44,40))
        for i in range(16):
            for j in range(12):
                x,y=i*100+50,j*100+50
                if (i+j)%2==0 and (i//2+j)%3==0: [d.ellipse([x+22*math.cos(a)-15,y+22*math.sin(a)-15,x+22*math.cos(a)+15,y+22*math.sin(a)+15],fill=(238,168,60)) for a in np.linspace(0,6.28,6)[:-1]]; d.ellipse([x-12,y-12,x+12,y+12],fill=(120,50,20))
    ma=impreso('Hule',foto_('hule',1600,1200,hule,(238,226,200)),.24,.06,True)
    def f(u,v): x=-6.5+13*u; y=-5.15+5.9*v; fr=np.clip((-4.72-y)/.43,0,1); return x,np.where(y<-4.72,-4.72-.10*np.sin(fr*1.57)-.03*np.sin(x*3.1)*fr,y),.004*np.sin(x*2.3+y)-1.35*fr**1.15*1.0
    P,F,uv=reja(f,140,110); uv=np.stack([P[:,0]/7.2,(P[:,1]+np.where(P[:,1]<-4.6,P[:,2],0))/5.4],-1); o=objeto('Mantel',malla('Mantel',P,F,uv),ma)
    me=liso('Lamina',(.62,.61,.58),.16,.5,Metallic=1.0)
    # servilletero, salero y la salsa
    e=caja('Servilletero',-1.42,-3.72,.50,1.12,.62,1.0,me,.07,.28); 
    for k in range(9): q=caja('Servilleta',-1.42+(k-4)*.004,-3.72,.62,.98,.030,1.02,liso('Servilleta',(.74,.72,.66),.95,.05),.0,.28); q.location=(-1.42+math.sin(.28)*-(k-4)*.045,-3.72+math.cos(.28)*(k-4)*.045,.62)
    vi=vidrio('Vidrio sal',(.96,.98,.96)); s_=objeto('Salero',torno([(.001,.02),(.17,.02),(.19,.05),(.17,.40),(.15,.44),(.165,.44),(.21,.05),(.18,0),(.001,0)],10),vi); s_.location=(-.42,-4.25,0); objeto('Sal',torno([(.001,.03),(.165,.03),(.158,.24),(.001,.27)],24),liso('Sal',(.80,.78,.74),.9)).location=s_.location; objeto('Tapa',torno([(.17,.42),(.175,.50),(.12,.56),(.001,.575)],32),me).location=s_.location
    bo=objeto('Salsa',torno([(.001,0),(.20,0),(.215,.03),(.215,.78),(.17,.92),(.085,1.05),(.075,1.24),(.09,1.25),(.09,1.33),(.001,1.34)],64),liso('Salsa',(.34,.035,.012),.14,.55,**{'Coat Weight':.6})); bo.location=(-2.05,-2.55,0); objeto('Tapon',torno([(.095,1.24),(.10,1.26),(.10,1.42),(.001,1.43)],32),liso('Tapon',(.02,.12,.06),.4)).location=bo.location
    # la repisa con los envases
    caja('Repisa',.2,.42,3.55,8.2,.62,.09,madera('Pino',(.30,.17,.07),(.50,.32,.15)),.01); per=[(.001,0),(.27,0),(.285,.03),(.285,.62),(.255,.78),(.27,.95),(.20,1.25),(.105,1.55),(.10,1.80),(.125,1.81),(.125,1.88),(.001,1.88)]
    for i,(x,c) in enumerate(((-2.35,(.10,.42,.20)),(-1.72,(.60,.20,.04)),(-1.05,(.55,.62,.60)),(-.40,(.60,.09,.05)),(1.75,(.10,.42,.20)),(2.4,(.62,.36,.05)))): q=objeto('Envase',torno(per,64),vidrio('Env%d'%i,tuple(.55+.45*v for v in c),.02)); q.location=(x,.40,3.60); l=objeto('Refresco',torno([(.001,.03),(.262,.03),(.262,.62),(.235,.78),(.248,.95),(.19,1.22),(.13,1.42),(.001,1.42)],48),vidrio('Ref%d'%i,tuple(min(1,.28+.95*v) for v in c),.0)); l.location=q.location; objeto('Corcholata',torno([(.135,1.86),(.14,1.93),(.11,1.95),(.001,1.95)],21),me).location=q.location
    # el calendario de la carnicería
    def cal(im,d):
        f=ImageFont.truetype(LETRAS+'sk-alegreya-sans-latin-700-normal.ttf',74); d.rectangle([0,0,800,420],fill=(196,120,60)); d.polygon([(0,420),(180,200),(330,330),(520,130),(800,420)],fill=(70,60,80)); d.ellipse([560,60,680,180],fill=(250,220,150)); d.text((400,480),'DICIEMBRE',font=f,fill=(170,30,30),anchor='mm'); g=ImageFont.truetype(LETRAS+'sk-alegreya-sans-latin-700-normal.ttf',48)
        for k in range(31): d.text((75+((k+1)%7)*108,570+((k+1)//7)*84),str(k+1),font=g,fill=(40,34,34) if (k+1)%7 else (190,40,40),anchor='mm')
    q=plano('Calendario',[(-.52,0,-.68),(.52,0,-.68),(.52,0,.68),(-.52,0,.68)],impreso('Calendario',foto_('calendario',800,1040,cal),.6)); q.location=(-1.75,YM-.03,2.45); q.rotation_euler=(math.radians(-2),math.radians(-2),0)
    PARED.extend(o for o in O if o.name.startswith('Calendario')); area((.4,.62,4.6),13,(7.5,1.2),(1,.80,.55),(.4,-1,4.4),'Atras envases'); return lampara('mod-04','blanco',luz=165,tono=(1,.84,.62),baño=(1,.80,.56),gira=.95,cuerpo=.85)

def ventana():
    """La ventana que da al valle. El pueblo también se quedó a oscuras, y sus luces van aparte para que regresen de una por una."""
    ma=yeso('MuroV',(.40,.33,.30),(.48,.40,.36),.4); WX0,WX1,WZ0,WZ1=-3.6,3.3,1.05,7.5
    for P in ([(-9,YM,-3),(9,YM,-3),(9,YM,WZ0),(-9,YM,WZ0)],[(-9,YM,WZ0),(WX0,YM,WZ0),(WX0,YM,12),(-9,YM,12)],[(WX1,YM,WZ0),(9,YM,WZ0),(9,YM,12),(WX1,YM,12)]): PARED.append(plano('Muro',P,ma))
    pi=liso('Pintura',(.56,.50,.42),.42,.45)
    for x in (WX0,-.15,WX1): caja('Montante',x,YM+.02,(WZ0+WZ1)/2,.16,.22,WZ1-WZ0,pi,.02)
    for z in (WZ0,4.55): caja('Travesano',(WX0+WX1)/2,YM+.02,z,WX1-WX0,.22,.16,pi,.02)
    caja('Bajo',0,-2.2,-2.0,13,4.9,3.4,madera('Encino oscuro',(.12,.062,.030),(.24,.14,.070)),.02); caja('Alfeizar',0,-2.2,-.12,13,5.2,.24,madera('Encino claro',(.24,.13,.06),(.44,.27,.14)),.05); caja('Repison',(WX0+WX1)/2,.30,WZ0-.09,WX1-WX0+.6,.9,.10,pi,.02)
    import pueblo_noche as pn; kn,kl=pn.pinta(S+'tex/pn_'); N=Nodos('Valle'); uv=N.n('UVMap',uv_map='uv').outputs[0]; e=[N.n('Emission',{'Color':N.img(S+'tex/pn_%s.png'%n,True,uv,extension='EXTEND').outputs[0],'Strength':k}) for n,k in (('noche',kn*1.9),('luces',0.0))]; globals().update(NOCHE=e[0].inputs['Strength'],LUCES=e[1].inputs['Strength'],KLUZ=kl)
    N.sale(N.n('AddShader',{0:e[0],1:e[1]}).outputs[0]); q=plano('Valle',[(pn.X0,4.2,pn.Z0),(pn.X1,4.2,pn.Z0),(pn.X1,4.2,pn.Z1),(pn.X0,4.2,pn.Z1)],N.m); q.visible_diffuse=False
    q=plano('Vidrio',[(WX0,YM,WZ0),(WX1,YM,WZ0),(WX1,YM,WZ1),(WX0,YM,WZ1)],vidrio('VidrioM',(.97,.98,1))); q.visible_shadow=False
    # la cortina
    def f(u,v): x=-4.5+2.55*u; z=-.1+7.7*v; return x+.05*np.sin(z*1.3),.42+.13*np.sin(u*2*math.pi*8.5+.5*np.sin(z*.8))+.05*np.sin(u*31+z),z
    P,F,uv=reja(f,260,40); tela('Cortina',(.66,.58,.50),P,F,uv,70,.42)
    # la taza, el cactus y el gato de barro no: solo la taza y dos libros
    ba=liso('Peltre',(.045,.090,.24),.18,.55); T=objeto('Taza',torno([(.001,.03),(.33,.03),(.40,.10),(.42,.62),(.445,.64),(.445,.66),(.40,.65),(.37,.12),(.001,.10)],96),ba); T.location=(-1.45,-4.0,0); q=objeto('Cafe',torno([(.001,.52),(.405,.52)],64),liso('Cafe',(.022,.010,.005),.05,.55)); q.location=T.location; curva('Asa',[cat([(-1.45-.40,-4.0,.52),(-1.45-.68,-4.0,.50),(-1.45-.70,-4.0,.24),(-1.45-.39,-4.0,.16)],14)],.036,ba,6)
    libro_(2.15,-1.8,0,1.5,2.0,.30,-.14,(.42,.11,.07)); libro_(2.10,-1.75,.30,1.35,1.85,.22,.05,(.10,.16,.13)); ma2=liso('Barro',(.46,.22,.13),.8,.25); objeto('Macetita',torno([(.001,0),(.26,0),(.34,.46),(.37,.46),(.37,.56),(.32,.56),(.30,.48),(.001,.47)],64),ma2).location=(2.1,-1.8,.52)
    ca=[(.001,0)]+[(.22*math.sin(a)**.8,.40-.40*math.cos(a)) for a in np.linspace(.35,math.pi-.02,26)]; me=torno(ca,64); V_=np.array([v.co[:] for v in me.vertices]); a=np.arctan2(V_[:,1],V_[:,0]); V_[:,:2]*=(1+.13*np.cos(a*12))[:,None]; me.vertices.foreach_set('co',V_.astype(np.float32).ravel()); objeto('Cactus',me,liso('Cactus',(.055,.16,.060),.6,.3)).location=(2.1,-1.8,.98)
    return lampara('mod-01','rosa',luz=178,gira=.5)

L=globals()[cual]()
# el cable de siempre, que sale por enfrente
cable_([(LX-.45,LY+.62,.034),(LX-1.15,LY+.45,.034),(LX-1.2,LY-.55,.034),(LX-.35,LY-1.12,.034),(LX+.60,LY-1.35,.034),(1.70,-5.05,.034),(1.66,-6.4,-.02),(1.35,-8.2,-.02)])
VE=area((-8.5,-7,9.5),60,(1.6,1.6),(.36,.55,1.0),(0,-1.6,1.2),'Luna'); area((-3.5,-11.5,.2),RELLENO,(7,1.2),(.50,.62,1.0),(0,-4.9,-1.4),'Relleno').visible_glossy=False # lo de abajo de la mesa también existe
if __name__=='__main__':
    t=time.time(); x=rinde(sc,SALE+cual+'.exr'); np.save(SALE+cual+'.npy',x.astype(np.float32)); print('cuarto',cual,round(time.time()-t,1),'s p50/p99',np.percentile(x,50).round(3),np.percentile(x,99).round(2),flush=True)
