"""Un cuadro por cada lugar donde el dedo puede poner el foco. python dedo.py ancho alto muestras"""
import os, sys; w_,h_,m_=sys.argv[1:4]; sys.argv=['toma.py','0',w_,h_,m_,'100','dedo']
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'toma.py')).read().split("if __name__=='__main__':")[0])
D=np.r_[np.linspace(-.60,-.06,10),0,np.linspace(.06,1.74,29)]; # más allá el foco se sale de la pantalla
 f=mv.T_QUIETO*24-.4; json.dump([round(float(d),4) for d in D],open(SALE+'lugares.json','w')); orden=sorted(range(len(D)),key=lambda i:(i%4,i))
for i in orden:
    r=SALE+'%03d.npy'%i
    if os.path.exists(r): continue
    try: os.close(os.open(r+'.mio',os.O_CREAT|os.O_EXCL))
    except FileExistsError: continue
    mv.corre=lambda t,d=float(D[i]): d
    t=time.time(); e=pon_cuadro(f,tiembla=(0,0,0)); x=rinde(sc,SALE+'x%d.exr'%os.getpid()); np.save(r,x.astype(np.float16)); os.remove(r+'.mio'); print('lugar',i,round(float(D[i]),2),round(time.time()-t,1),'s',flush=True)
