# 地理院ベクトルタイル(optimal_bvmap-v1 z16)の道路縁(RdEdg)から、コース各点の左右の道路縁までの距離を測る
# 出力: edges.json {L:[...], R:[...], vtw:[...]}  (L/R は中心線から左右の道路縁までの m。見つからない所は null)
import json, math, os, sys, urllib.request, collections, numpy as np, mapbox_vector_tile as mvt
CJ=sys.argv[1] if len(sys.argv)>1 else 'data/course.json'
d=json.load(open(CJ)); o=d['origin']; P=np.array([p[:2] for p in d['pts']])
kx=111320*math.cos(math.radians(o['lat'])); ky=110950; z=16; n=2**z
ll=lambda x,zz:(o['lon']+x/kx, o['lat']-zz/ky)
def tile(lon,lat): return int((lon+180)/360*n), int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)
def t2ll(tx,ty):  # タイル左上
    lon=tx/n*360-180; lat=math.degrees(math.atan(math.sinh(math.pi*(1-2*ty/n)))); return lon,lat
tiles=set()
for x,zz in P[::5]:
    for dx in (-25,25):
        for dz in (-25,25): tiles.add(tile(*ll(x+dx,zz+dz)))
os.makedirs('/tmp/vt',exist_ok=True)
segs=[]; cls=[]
for tx,ty in sorted(tiles):
    f=f'/tmp/vt/{tx}_{ty}.pbf'
    if not os.path.exists(f):
        open(f,'wb').write(urllib.request.urlopen(f'https://cyberjapandata.gsi.go.jp/xyz/optimal_bvmap-v1/{z}/{tx}/{ty}.pbf').read())
    t=mvt.decode(open(f,'rb').read(), default_options={'y_coord_down':True})
    lon0,lat0=t2ll(tx,ty); lon1,lat1=t2ll(tx+1,ty+1)
    def toxz(px,py):
        lon=lon0+(lon1-lon0)*px/4096; lat=lat0+(lat1-lat0)*py/4096
        return ((lon-o['lon'])*kx, -(lat-o['lat'])*ky)
    def lines(g):
        return [g['coordinates']] if g['type']=='LineString' else g['coordinates']
    for L,out in (('RdEdg',segs),('RdCL',cls)):
        if L not in t: continue
        for ft in t[L]['features']:
            for ln in lines(ft['geometry']):
                q=[toxz(*c) for c in ln]
                for a,b in zip(q[:-1],q[1:]): out.append((a,b,ft['properties'].get('vt_width'),ft['properties'].get('vt_code')))
print('tiles',len(tiles),'edge segs',len(segs),'cl segs',len(cls))
grid=collections.defaultdict(list)
for k,(a,b,_,_) in enumerate(segs):
    for gx in range(int(min(a[0],b[0])//10),int(max(a[0],b[0])//10)+1):
        for gz in range(int(min(a[1],b[1])//10),int(max(a[1],b[1])//10)+1): grid[(gx,gz)].append(k)
def cast(p,dirv,maxd=12.0):
    best=None
    cells=set()
    for s in np.linspace(0,maxd,7):
        q=p+dirv*s; cells.add((int(q[0]//10),int(q[1]//10)))
    cand=set()
    for c in cells:
        for dx in (-1,0,1):
            for dz in (-1,0,1): cand.update(grid.get((c[0]+dx,c[1]+dz),()))
    for k in cand:
        a,b=np.array(segs[k][0]),np.array(segs[k][1]); e=b-a
        den=dirv[0]*(-e[1])-dirv[1]*(-e[0])
        if abs(den)<1e-9: continue
        w=a-p; t=(w[0]*(-e[1])-w[1]*(-e[0]))/den; u=(dirv[0]*w[1]-dirv[1]*w[0])/den
        if 0.8<=t<=maxd and 0<=u<=1 and (best is None or t<best): best=t
    return best
Ls=[];Rs=[]
for i in range(len(P)):
    a=P[max(0,i-2)]; b=P[min(len(P)-1,i+2)]; f=(b-a)/np.linalg.norm(b-a)
    right=np.array([-f[1],f[0]])  # 前=(fx,fz)、右=(-fz,fx)  (x東 z南、前が-Zの時 右が+X)
    Rs.append(cast(P[i],right)); Ls.append(cast(P[i],-right))
# RdCL の幅（vt_width）を最寄りで
vtw=[]
cg=collections.defaultdict(list)
for k,(a,b,w,_) in enumerate(cls): cg[(int((a[0]+b[0])/2//20),int((a[1]+b[1])/2//20))].append(k)
for x,zz in P:
    bd=1e9;bw=None
    for dx in (-1,0,1):
        for dz in (-1,0,1):
            for k in cg.get((int(x//20)+dx,int(zz//20)+dz),()):
                a,b,w,_=cls[k]; m=((a[0]+b[0])/2-x)**2+((a[1]+b[1])/2-zz)**2
                if m<bd: bd=m;bw=w
    vtw.append(bw)
json.dump({'L':Ls,'R':Rs,'vtw':vtw},open('/tmp/vt/edges.json','w'))
both=[l+r for l,r in zip(Ls,Rs) if l and r]
print('found both',len(both),'/',len(P),'median width',np.median(both),'p10/p90',np.percentile(both,[10,90]))
print('vtw sample',collections.Counter(vtw).most_common(6))
