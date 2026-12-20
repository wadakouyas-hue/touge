# 汎用の経路づくり：roads_all.json から道路網を作り、県道を優先して始点→終点の最短経路を求める
# 使い方: python3 route_gen.py lonS latS lonE latE  → route.json（lonlat, lv, bridge）と route.png
import json, math, heapq, sys, collections
lonS,latS,lonE,latE=map(float,sys.argv[1:5])
F=json.load(open('roads_all.json'))
lat0=(latS+latE)/2; kx=111320*math.cos(math.radians(lat0)); ky=110950
key=lambda p:(round(p[0],6),round(p[1],6))
adj=collections.defaultdict(dict); edge={}
def lines(g): return [g['coordinates']] if g['type']=='LineString' else g['coordinates']
for i,f in enumerate(F):
    p=f['properties']
    if p.get('type') in ('徒歩道','庭園路','石段'): continue
    w=1.0 if p.get('rdCtg')!='市区町村道等' else 4.0
    for ln in lines(f['geometry']):
        for a,b in zip(ln[:-1],ln[1:]):
            ka,kb=key(a),key(b); d=math.hypot((a[0]-b[0])*kx,(a[1]-b[1])*ky)
            if ka==kb: continue
            adj[ka][kb]=min(adj[ka].get(kb,1e18),d*w); adj[kb][ka]=adj[ka][kb]
            edge[(ka,kb)]=edge[(kb,ka)]=(p.get('lvOrder',0),p.get('state')!='通常部',p.get('rdCtg'),p.get('rnkWidth'))
pref=[n for n in adj if any(edge[(n,m)][2]!='市区町村道等' for m in adj[n])]
near=lambda lon,lat: min(pref,key=lambda n:((n[0]-lon)*kx)**2+((n[1]-lat)*ky)**2)
a,b=near(lonS,latS),near(lonE,latE)
dist={a:0};prev={};pq=[(0,a)]
while pq:
    d,u=heapq.heappop(pq)
    if u==b: break
    if d>dist[u]: continue
    for v,w in adj[u].items():
        if d+w<dist.get(v,1e18): dist[v]=d+w;prev[v]=u;heapq.heappush(pq,(d+w,v))
P=[b]
while P[-1]!=a: P.append(prev[P[-1]])
P=P[::-1]
E=[edge[(P[i],P[i+1])] for i in range(len(P)-1)]; E.append(E[-1])
L=sum(math.hypot((P[i][0]-P[i+1][0])*kx,(P[i][1]-P[i+1][1])*ky) for i in range(len(P)-1))
print('start',a,'end',b,'length m',round(L),'points',len(P),'pref share',round(sum(e[2]!='市区町村道等' for e in E)/len(E),2),'widths',collections.Counter(e[3] for e in E))
json.dump({'lonlat':[list(p) for p in P],'lv':[e[0] for e in E],'bridge':[e[1] for e in E]},open('route.json','w'))
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
fig,ax=plt.subplots(figsize=(9,9))
for f in F:
    if f['properties'].get('rdCtg')!='市区町村道等':
        for ln in lines(f['geometry']): ax.plot([c[0] for c in ln],[c[1] for c in ln],color='#bbb',lw=0.6)
ax.plot([p[0] for p in P],[p[1] for p in P],color='r',lw=1.5); ax.plot(*a,'go'); ax.plot(*b,'bs')
ax.set_aspect(1/math.cos(math.radians(lat0))); plt.savefig('route.png',dpi=70)
