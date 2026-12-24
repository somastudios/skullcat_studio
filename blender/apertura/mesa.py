"""La mesa del final de la página: revela los cuadros de dedo.py y hace el video en que la sombra cobra vida.
python mesa.py cuadros carpeta | video carpeta     Necesita lo que dejan dedo.py, quietos.py y son_apertura.py"""
import sys, os, json, shutil, subprocess, numpy as np, cv2
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import mueve as mv
import compone as cm, apertura as ap
S=mv.S; que,SALE=sys.argv[1],sys.argv[2].rstrip('/')+'/'; os.makedirs(SALE,exist_ok=True); W,H=720,1280; T=mv.T_QUIETO
def acaba(x,g,f): # el mismo revelado de la apertura, a la mitad de tamaño
    x=cm.florece(x*g,.75,1.5)*cm.VI[...,None]; y=cm.pantalla(x).astype(np.float32); y=y+(y-cv2.GaussianBlur(y,(0,0),1.3))*.30; y=cv2.resize(y,(W,H),interpolation=cv2.INTER_AREA)
    n=np.random.default_rng(f).normal(0,1,(H,W)).astype(np.float32); return (np.clip(y+n[...,None]*.007*(.45+.75*np.sqrt(np.clip(1-y.mean(-1,keepdims=True),0,1))),0,1)*255+.5).astype(np.uint8)
if que=='cuadros':
    L=[(i,l) for i,l in enumerate(json.load(open(S+'dedo/lugares.json'))) if -.61<l<1.75 and os.path.exists(S+'dedo/%03d.npy'%i) and os.path.getsize(S+'dedo/%03d.npy'%i)]; t=0
    for f in os.listdir(SALE):
        if f.endswith('.webp'): os.remove(SALE+f)
    json.dump([l for _,l in L],open(SALE+'lugares.json','w'))
    for k,(i,_) in enumerate(L):
        x=np.maximum(np.load(S+'dedo/%03d.npy'%i).astype(np.float32),0); x=np.maximum(cv2.resize(x**(1/3),(cm.W,cm.H),interpolation=cv2.INTER_CUBIC),0)**3; r=SALE+'%03d.webp'%k; cv2.imwrite(r,acaba(x,cm.expo(T),7)[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,76]); t+=os.path.getsize(r)
    print(len(L),'cuadros,',t//1024,'KB')
else:
    mv.tiembla_=lambda t:(0,0,0) # aquí nadie trae el celular en la mano: tiene que empatar con el cuadro en que se quedó
    a,z=int(round(T*24)),ap.MESA[1]; p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','24','-i','-','-ss',str((ap.T0+a)/24),'-t',str((z-a)/24),'-i',S+'apertura.wav','-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-preset','veryslow','-profile:v','high','-crf','24','-g','24','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-c:a','aac','-b:a','96k','-movflags','+faststart','-map_metadata','-1',SALE+'vive.mp4'],stdin=subprocess.PIPE)
    for f in range(a,z): p.stdin.write(acaba(cm.quieto(f),cm.expo(f/24),f).tobytes())
    p.stdin.close(); p.wait(); print('vive.mp4',round((z-a)/24,2),'s',os.path.getsize(SALE+'vive.mp4')//1024,'KB')
