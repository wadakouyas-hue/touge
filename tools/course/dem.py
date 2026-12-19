import math, subprocess, os, json
import numpy as np
from PIL import Image
R=json.load(open('route.json')); P=R['lonlat']
lons=[p[0] for p in P]; lats=[p[1] for p in P]
m=0.007
lo0,lo1,la0,la1=min(lons)-m*1.25,max(lons)+m*1.25,min(lats)-m,max(lats)+m
def tile(lat, lon, z):
    n=2**z; x=(lon+180)/360*n; y=(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n; return x,y
def fetch(kind,z,x,y):
    f=f"{kind}_{z}_{x}_{y}.png"
    if not os.path.exists(f):
        r=subprocess.run(["curl","-sS","--max-time","30","-o",f,"-w","%{http_code}",f"https://cyberjapandata.gsi.go.jp/xyz/{kind}/{z}/{x}/{y}.png"],capture_output=True,text=True)
        if r.stdout!='200':
            if os.path.exists(f): os.remove(f)
            return None
    a=np.asarray(Image.open(f).convert('RGB')).astype(np.int64)
    v=a[:,:,0]*65536+a[:,:,1]*256+a[:,:,2]
    h=np.where(v<2**23, v*0.01, (v-2**24)*0.01).astype(np.float64)
    h[v==2**23]=np.nan
    return h
def mosaic(kind,z):
    x0,y0=tile(la1,lo0,z); x1,y1=tile(la0,lo1,z)
    X0,Y0,X1,Y1=int(x0),int(y0),int(x1),int(y1)
    W=(X1-X0+1)*256; H=(Y1-Y0+1)*256
    M=np.full((H,W),np.nan)
    miss=0
    for X in range(X0,X1+1):
        for Y in range(Y0,Y1+1):
            h=fetch(kind,z,X,Y)
            if h is None: miss+=1; continue
            M[(Y-Y0)*256:(Y-Y0+1)*256,(X-X0)*256:(X-X0+1)*256]=h
    print(kind,z,'tiles',(X1-X0+1)*(Y1-Y0+1),'missing',miss,'nan frac',np.isnan(M).mean())
    return M,X0,Y0
M5,X5,Y5=mosaic('dem5a_png',15)
M10,X10,Y10=mosaic('dem_png',14)
np.savez('dem.npz',M5=M5,X5=X5,Y5=Y5,M10=M10,X10=X10,Y10=Y10,bbox=[lo0,lo1,la0,la1])
