import json,math,heapq,collections,pickle
import numpy as np
R=json.load(open('rcl.json'));O=(138.0555,36.4560);kx=111320*math.cos(math.radians(O[1]));ky=110950
H=[(p,[((q[0]-O[0])*kx,-(q[1]-O[1])*ky) for q in l]) for p,l in R if p['vt_rdctg']=='高速自動車国道等']
G=collections.defaultdict(dict);pos={}
def nid(p):
    k=(round(p[0]),round(p[1]))
    for a in(0,-1,1):
        for b in(0,-1,1):
            if (k[0]+a,k[1]+b) in pos:return (k[0]+a,k[1]+b)
    pos[k]=p;return k
d=lambda a,b:math.hypot(a[0]-b[0],a[1]-b[1])
for p,l in H:
    I=[nid(q) for q in l]
    for a,b in zip(I,I[1:]):
        if a!=b:G[a][b]=G[b][a]=(d(pos[a],pos[b]),p)
ll=lambda lo,la:((lo-O[0])*kx,-(la-O[1])*ky)
# 端: 麻績ICの南 / JCTの北東
x0=138.00453141331673;y1=36.5588912043818;S=.11
px=lambda u,v:ll(x0+(u-10)/S/(111320*math.cos(math.radians(36.5))),y1-(v-10)/S/ky)
A,B=px(340,1450),px(1480,42)
n=lambda q:min(G,key=lambda k:d(pos[k],q));a,b=n(A),n(B)
D={a:0};pr={};h=[(0,a)]
while h:
    q,u=heapq.heappop(h)
    if q>D[u]:continue
    for v,(w,_) in G[u].items():
        if q+w<D.get(v,1e9):D[v]=q+w;pr[v]=u;heapq.heappush(h,(q+w,v))
o=[b]
while o[-1]!=a:o.append(pr[o[-1]])
o=o[::-1];P=np.array([pos[k] for k in o]);c=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))];print('長さ',c[-1])
s=np.arange(0,c[-1],10.);X=np.interp(s,c,P[:,0]);Z=np.interp(s,c,P[:,1])
from scipy.ndimage import gaussian_filter1d as g
X,Z=g(X,4,mode='nearest'),g(Z,4,mode='nearest');tx,tz=np.gradient(X),np.gradient(Z);L=np.hypot(tx,tz);tx/=L;tz/=L
seg=[(np.array(u),np.array(v),p) for p,l in H for u,v in zip(l,l[1:])]
U=np.array([e[0] for e in seg]);V=np.array([e[1] for e in seg])
rows=[];last=None
for i in range(len(s)):
    r=np.array([-tz[i],tx[i]]);t=np.array([tx[i],tz[i]]);q=np.array([X[i],Z[i]])
    a1=(U-q)@t;b1=(V-q)@t;m=np.where((a1*b1<=0)&(a1!=b1))[0];hit=[]
    for k in m:
        f=a1[k]/(a1[k]-b1[k]);w=((U[k]+(V[k]-U[k])*f)-q)@r
        if abs(w)<90:
            p=seg[k][2];hit.append((round(float(w),1),{2701:'',2703:'B',2704:'T'}[p['vt_code']]+{'19.5m以上':'W','5.5m-13m未満':'m','3m-5.5m未満':'r'}[p['vt_rnkwidth']]))
    hit=sorted(set(hit));rows.append(hit);k=[x[1] for x in hit]
    if k!=last:print(int(s[i]),hit)
    last=k
pickle.dump((s,X,Z,rows),open('cen.pkl','wb'))
