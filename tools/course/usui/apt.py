# 碓氷線の旧線（アプトの道）の道筋を、地理院の道路中心線（幅3m未満の道・庭園路のトンネル）からたどって apt.json に書く（rcl.json・dem.npz のある作業フォルダで実行）
import json,math,heapq,numpy as np
from collections import defaultdict
from scipy.ndimage import map_coordinates
R=json.load(open('rcl.json'));kx=111320*math.cos(math.radians(36.35));ky=110950
G=defaultdict(dict);pos={}
def nid(p):
    k=(round(p[0]*kx),round(p[1]*ky))
    for a in(0,-1,1):
        for b in(0,-1,1):
            if (k[0]+a,k[1]+b) in pos:return(k[0]+a,k[1]+b)
    pos[k]=tuple(p);return k
for p,L in R:
    if p['vt_rdctg']=='国道' or p['vt_rnkwidth']!='3m未満':continue
    I=[nid(q) for q in L]
    for a,b in zip(I,I[1:]):
        if a!=b:
            t=p['vt_code'];w=math.dist(a,b)*(1 if t in(2724,2723) else 1.3)
            if b not in G[a] or t in(2724,2723):G[a][b]=G[b][a]=(w,t)
near=lambda q:min(G,key=lambda k:math.hypot((pos[k][0]-q[0])*kx,(pos[k][1]-q[1])*ky))
def sp(a,b):
    D={a:0};pr={};h=[(0,a)]
    while h:
        d,u=heapq.heappop(h)
        if u==b:break
        for v,(w,_) in G[u].items():
            if d+w<D.get(v,1e9):D[v]=d+w;pr[v]=u;heapq.heappush(h,(d+w,v))
    o=[b]
    while o[-1]!=a:o.append(pr[o[-1]])
    return o[::-1]
D=np.load('dem.npz');M=D['M5'];X0,Y0=int(D['X5']),int(D['Y5'])
def H(lo,la):
    n=2**15;return float(map_coordinates(M,[[((1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n-Y0)*256-.5],[((lo+180)/360*n-X0)*256-.5]],order=1)[0])
P=sp(near((138.7184,36.3543)),near((138.6853,36.3563)));s=0;out=[]
for i,k in enumerate(P):
    c=G[k][P[i+1]][1] if i+1<len(P) else 0
    print(round(s),'%.5f,%.5f'%pos[k],c,round(H(*pos[k]),1),end=' | ')
    out.append([*pos[k],c])
    if i+1<len(P):s+=math.dist(k,P[i+1])
json.dump(out,open('apt.json','w'))
