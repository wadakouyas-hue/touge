# 道をまっすぐに伸ばした航空写真。横=道に沿って、縦=横位置
import sys,math,numpy as np,io,os,subprocess
from PIL import Image,ImageDraw
from concurrent.futures import ThreadPoolExecutor
D=np.load(os.environ.get('SRC','sides.npz'));O=(138.0555,36.4560);kx=111320*math.cos(math.radians(O[1]));ky=110950
def tile(t):
    f='ph/%d_%d.jpg'%t
    if not os.path.exists(f):subprocess.run(['curl','-s','-f','-o',f,'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/18/%d/%d.jpg'%t])
    try:return np.asarray(Image.open(f).convert('RGB'))
    except Exception:return np.zeros((256,256,3),np.uint8)
def strip(a,b,W=50,px=4,line=True):
    S=np.arange(a,b,1/px*1.0);o=np.arange(-W,W,1/px);f=lambda v:np.interp(S,D['s'],v)
    x=f(D['X'])[None]+f(D['rx'])[None]*o[:,None];z=f(D['Z'])[None]+f(D['rz'])[None]*o[:,None]
    lo=O[0]+x/kx;la=O[1]-z/ky;N=2**18*256;u=((lo+180)/360*N).astype(int);v=((1-np.arcsinh(np.tan(np.radians(la)))/math.pi)/2*N).astype(int)
    T=set(map(tuple,np.unique(np.stack([(u>>8).ravel(),(v>>8).ravel()],1),axis=0)));T=[(int(p),int(q)) for p,q in T]
    im=np.zeros(u.shape+(3,),np.uint8)
    with ThreadPoolExecutor(8) as e:
        for t,A in zip(T,e.map(tile,T)):
            m=((u>>8)==t[0])&((v>>8)==t[1]);im[m]=A[v[m]&255,u[m]&255]
    I=Image.fromarray(im);d=ImageDraw.Draw(I)
    if line:
        for k in 'LR':d.line([(j,(q+W)*px) for j,q in enumerate(f(D[k]))][::4],fill=(255,0,0))
    for m in range(int(a//50+1)*50,int(b),50):d.text(((m-a)*px,2),str(m),fill=(255,255,0))
    return I
if __name__=='__main__':
    A=list(map(int,sys.argv[2:]));I=[strip(q,q+350,25) for q in A];w=max(i.width for i in I);J=Image.new('RGB',(w,sum(i.height+4 for i in I)));y=0
    for i in I:J.paste(i,(0,y));y+=i.height+4
    J.save(sys.argv[1])
