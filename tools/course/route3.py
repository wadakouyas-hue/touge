import pickle, math, json, heapq
F=json.load(open('roads_all.json'))
pts,adj,_,_,s,kx,ky=pickle.load(open('graph.pkl','rb'))
ll=lambda n:(pts[n][0]/kx+138.18, pts[n][1]/ky+36.69)
def near(lon,lat):
    x,y=(lon-138.18)*kx,(lat-36.69)*ky
    return min(adj,key=lambda n:(pts[n][0]-x)**2+(pts[n][1]-y)**2)
def sp(a,b):
    dist={a:0};prev={};pq=[(0,a)]
    while pq:
        d,u=heapq.heappop(pq)
        if u==b: break
        if d>dist[u]: continue
        for v,w in adj[u].items():
            if d+w<dist.get(v,1e18): dist[v]=d+w;prev[v]=u;heapq.heappush(pq,(d+w,v))
    p=[b]
    while p[-1]!=a: p.append(prev[p[-1]])
    return [ll(n) for n in p[::-1]]
def coords(i):
    g=F[i]['geometry']; return g['coordinates'] if g['type']=='LineString' else sum(g['coordinates'],[])
chainIds=[7857,7862,7858,7854,7864,7817,7811,7806,7808,7814,7763,7809,7810,7807,7804,7803,7805,7802,7801,7691]
chain=[]; lvl=[]; brg=[]
cur=None
for i in chainIds:
    c=[tuple(x) for x in coords(i)]
    if cur is not None:
        d0=math.hypot((c[0][0]-cur[0])*kx,(c[0][1]-cur[1])*ky); d1=math.hypot((c[-1][0]-cur[0])*kx,(c[-1][1]-cur[1])*ky)
        if d1<d0: c=c[::-1]
        if min(d0,d1)>3: print('gap',i,round(min(d0,d1),1))
        c=c[1:]
    else:
        pass
    p=F[i]['properties']
    for x in c: chain.append(x); lvl.append(p['lvOrder']); brg.append(p['state']!='通常部')
    cur=chain[-1]
A=chain[0]; B=chain[-1]
# first: check direction of start chain: chain[0] should be south end
p1=sp(near(138.20105,36.68184), near(*A)); p2=sp(near(*B), near(138.14433,36.72055))
P=p1+chain+p2[1:]
L=[0]*len(p1)+lvl+[0]*(len(p2)-1)
Bq=[False]*len(p1)+brg+[False]*(len(p2)-1)
cum=[0]
for a,b in zip(P[:-1],P[1:]): cum.append(cum[-1]+math.hypot((a[0]-b[0])*kx,(a[1]-b[1])*ky))
print('len p1',round(cum[len(p1)-1]),'total',round(cum[-1]),'n',len(P))
json.dump({'lonlat':P,'lv':L,'bridge':Bq},open('route.json','w'))
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
fig,axs=plt.subplots(1,2,figsize=(16,8))
for ax,lim in zip(axs,[(138.189,138.198,36.682,36.693),None]):
    ax.scatter([p[0] for p in P],[p[1] for p in P],c=range(len(P)),s=6 if lim else 2,cmap='viridis')
    if lim: ax.set_xlim(lim[0],lim[1]); ax.set_ylim(lim[2],lim[3])
    ax.set_aspect(1/0.8); ax.grid(True)
plt.savefig('route3.png',dpi=60)
