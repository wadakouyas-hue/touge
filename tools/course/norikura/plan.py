import json,math,os,sys,urllib.request,numpy as np
from PIL import Image,ImageDraw
r=json.load(open(os.environ.get('ROUTE','route.json')));o=r['origin'];kx=111320*math.cos(math.radians(o[1]));ky=110950
P=np.array(r['lonlat']);i0=r['startIdx'];m,half,out=float(sys.argv[1]),float(sys.argv[2]),sys.argv[3]
c=P[int(i0+m/2)];n=2**18
def t(lo,la): la=np.radians(la);return (np.asarray(lo)+180)/360*n*256,(1-np.arcsinh(np.tan(la))/np.pi)/2*n*256
cx,cy=t(*c);k=256*n/(2*math.pi*6378137*math.cos(math.radians(c[1])));R=int(half*k);x0,y0=int(cx)-R,int(cy)-R
im=Image.new('RGB',(2*R,2*R))
for a in range(x0//256,(x0+2*R)//256+1):
  for b in range(y0//256,(y0+2*R)//256+1):
    f=f'/tmp/ph/18_{a}_{b}.jpg'
    if not os.path.exists(f): open(f,'wb').write(urllib.request.urlopen(f'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/18/{a}/{b}.jpg',timeout=20).read())
    im.paste(Image.open(f).convert('RGB'),(a*256-x0,b*256-y0))
z=max(1,1500/(2*R));im=im.resize((int(2*R*z),)*2);D=ImageDraw.Draw(im);X,Y=t(P[:,0],P[:,1]);X=(X-x0)*z;Y=(Y-y0)*z
D.line(list(zip(X,Y)),'red',1)
for i in range(i0%10,len(P),10):
  if 0<X[i]<im.width and 0<Y[i]<im.width and (i-i0)%(10 if half<150 else 25)==0: D.ellipse((X[i]-2,Y[i]-2,X[i]+2,Y[i]+2),fill='yellow');D.text((X[i]+4,Y[i]-4),str((i-i0)*2),'yellow')
im.save(out,quality=88)
