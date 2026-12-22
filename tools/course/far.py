import math, subprocess, os, json, numpy as np
from PIL import Image
C=json.load(open('course.json')); lon0=C['origin']['lon']; lat0=C['origin']['lat']
kx=111320*math.cos(math.radians(lat0)); ky=110950
T=C['terrain']
cx=T['x0']+T['nx']*T['cell']/2; cz=T['z0']+T['nz']*T['cell']/2
R=int(os.environ.get('FAR_R','11000')); cell=int(os.environ.get('FAR_CELL','60'))  # 東西に長いコースは広く・粗く
x0=cx-R; z0=cz-R; n=int(2*R/cell)+1
z=12
def txy(lat,lon):
    N=2**z; return (lon+180)/360*N, (1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*N
cache={}
def tileh(X,Y):
    if (X,Y) in cache: return cache[(X,Y)]
    f=f"dem_{z}_{X}_{Y}.png"
    if not os.path.exists(f): subprocess.run(["curl","-sS","--max-time","30","-o",f,f"https://cyberjapandata.gsi.go.jp/xyz/dem_png/{z}/{X}/{Y}.png"])
    a=np.asarray(Image.open(f).convert('RGB')).astype(np.int64); v=a[:,:,0]*65536+a[:,:,1]*256+a[:,:,2]
    h=np.where(v<2**23,v*0.01,(v-2**24)*0.01); h[v==2**23]=np.nan; cache[(X,Y)]=h; return h
H=np.zeros((n,n))
for iz in range(n):
    for ix in range(n):
        x=x0+ix*cell; zz=z0+iz*cell
        lon=lon0+x/kx; lat=lat0-zz/ky
        tx,ty=txy(lat,lon); X,Y=int(tx),int(ty); px=int((tx-X)*256); py=int((ty-Y)*256)
        H[iz,ix]=tileh(X,Y)[py,px]
print('far',n,'nan',np.isnan(H).sum(),np.nanmin(H),np.nanmax(H))
H=np.nan_to_num(H,nan=float(np.nanmin(H)))
C['far']={'x0':x0,'z0':z0,'cell':cell,'nx':n,'nz':n,'h':[round(float(v)) for v in H.ravel()]}
json.dump(C,open('course.json','w'),ensure_ascii=False,separators=(',',':'))
print('size',os.path.getsize('course.json')/1e6)
