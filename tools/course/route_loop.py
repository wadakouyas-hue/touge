# 周回コースの経路づくり：経由点を順にたどる最短経路をつなぎ、最初の点に戻る（道の種類は区別しない）
# 使い方: python3 route_loop.py "lon,lat lon,lat ..."  → route.json（lonlat, lv, bridge, loop=True）と route.png
import json, math, heapq, sys, collections, os
ONLY=os.environ.get('ONLY')  # 例: ONLY=庭園路（サーキットなど施設の中の道だけを使う）
W=[tuple(map(float,s.split(','))) for s in sys.argv[1].split()]
F=json.load(open('roads_all.json'))
lat0=sum(w[1] for w in W)/len(W); kx=111320*math.cos(math.radians(lat0)); ky=110950
key=lambda p:(round(p[0],6),round(p[1],6))
adj=collections.defaultdict(dict); edge={}
def lines(g): return [g['coordinates']] if g['type']=='LineString' else g['coordinates']
for f in F:
    p=f['properties']
    if ONLY:
        if p.get('type')!=ONLY: continue
    elif p.get('type') in ('徒歩道','庭園路','石段'): continue
    for ln in lines(f['geometry']):
        for a,b in zip(ln[:-1],ln[1:]):
            ka,kb=key(a),key(b); d=math.hypot((a[0]-b[0])*kx,(a[1]-b[1])*ky)
            if ka==kb: continue
            adj[ka][kb]=adj[kb][ka]=min(adj[ka].get(kb,1e18),d)
            edge[(ka,kb)]=edge[(kb,ka)]=(p.get('lvOrder',0),p.get('state')!='通常部',p.get('rdCtg'),p.get('rnkWidth'))
nodes=list(adj)
near=lambda lon,lat: min(nodes,key=lambda n:((n[0]-lon)*kx)**2+((n[1]-lat)*ky)**2)
def sp(a,b):
    dist={a:0};prev={};pq=[(0,a)]
    while pq:
        d,u=heapq.heappop(pq)
        if u==b: break
        if d>dist[u]: continue
        for v,w in adj[u].items():
            if d+w<dist.get(v,1e18): dist[v]=d+w;prev[v]=u;heapq.heappush(pq,(d+w,v))
    P=[b]
    while P[-1]!=a: P.append(prev[P[-1]])
    return P[::-1]
OPEN=bool(os.environ.get('OPEN'))  # OPEN=1: 最初に戻らない（始点→終点のコース）
S=[near(*w) for w in W]
if not OPEN: S.append(S[0])
P=[S[0]]
for a,b in zip(S[:-1],S[1:]): P+=sp(a,b)[1:]
E=[edge[(P[i],P[i+1])] for i in range(len(P)-1)]; E.append(E[0])
L=sum(math.hypot((P[i][0]-P[i+1][0])*kx,(P[i][1]-P[i+1][1])*ky) for i in range(len(P)-1))
print('length m',round(L),'points',len(P),'widths',collections.Counter(e[3] for e in E),'pref',round(sum(e[2]!='市区町村道等' for e in E)/len(E),2))
json.dump({'lonlat':[list(p) for p in P],'lv':[e[0] for e in E],'bridge':[e[1] for e in E],'loop':not OPEN},open('route.json','w'))
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
fig,ax=plt.subplots(figsize=(9,9))
xs=[p[0] for p in P]; ys=[p[1] for p in P]; m=0.002
for f in F:
    for ln in lines(f['geometry']): ax.plot([c[0] for c in ln],[c[1] for c in ln],color='#ccc' if f['properties'].get('type')=='通常部' else '#eee',lw=0.6)
ax.plot(xs,ys,color='r',lw=2); ax.plot(*S[0],'go')
for i,s in enumerate(S if OPEN else S[:-1]): ax.text(s[0],s[1],str(i),color='b')
ax.set_xlim(min(xs)-m,max(xs)+m); ax.set_ylim(min(ys)-m,max(ys)+m)
ax.set_aspect(1/math.cos(math.radians(lat0))); plt.savefig('route.png',dpi=70)
