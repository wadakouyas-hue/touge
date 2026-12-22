# 旧道の区間を、地理院ベクトルタイルの新しい国道に差し替えた時のスクリプト（一度だけ使用。入力 rcl.json は optimal_bvmap-v1 の RdCL を経度緯度に直した物）
import json,math,numpy as np
from scipy.spatial import cKDTree
r=json.load(open('/tmp/r406/route.json'));o=json.load(open('/home/user/touge/data/kinasa.json'))['origin']
kx=111320*math.cos(math.radians(o['lat']));q=lambda c:((c[0]-o['lon'])*kx,-(c[1]-o['lat'])*110950)
ST={2701:'通常部',2702:'雪覆い',2703:'橋・高架',2704:'トンネル'}
A=[(p,L) for p,L in json.load(open('/tmp/r406/rcl.json')) if p.get('vt_rdctg')=='国道']
# 新しい道と今の経路のずれ
def samp(L):
  P=[q(c) for c in L];out=[]
  for a,b in zip(P[:-1],P[1:]):
    n=max(1,int(math.dist(a,b)/3));out+=[(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n) for k in range(n+1)]
  return out
T=cKDTree([s for p,L in A for s in samp(L)])
def dev(ll):
  s=0;P=[q(c) for c in ll];bad=[]
  for a,b in zip(P[:-1],P[1:]):
    l=math.dist(a,b);n=max(1,int(l/10))
    for k in range(n):
      x=(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n);e=T.query(x)[0]
      if e>6:bad.append((s+l*k/n,e,x))
    s+=l
  i=0
  while i<len(bad):
    j=i
    while j+1<len(bad) and bad[j+1][0]-bad[j][0]<40:j+=1
    m=max(b[1] for b in bad[i:j+1]);print('ずれ s=%d〜%d 最大%.0fm 位置(%d,%d)〜(%d,%d)'%(bad[i][0],bad[j][0],m,*bad[i][2],*bad[j][2]));i=j+1
  print('全長',round(s))
print('== 今の経路');dev(r['lonlat'])
# つなぐ：国道の線を x 4300→6560 へたどる
B=[]
for p,L in A:
  P=[q(c) for c in L]
  if min(x for x,z in P)<6560 and max(x for x,z in P)>4380 and all(900<z<1420 for x,z in P):
    if P[0][0]>P[-1][0]:L=L[::-1]
    B.append((p['vt_code'],L))
B.sort(key=lambda t:q(t[1][0])[0])
pts=[]
for c,L in B:
  for a in L:
    if pts and q(a)[0]<=q(pts[-1][0])[0]+.3:continue   # この区間は東へ進み続ける
    pts.append((a,c))
print([(round(q(a)[0]),round(q(a)[1]),c) for a,c in pts])
O=[q(c) for c in r['lonlat']]
x0,x1=q(pts[0][0])[0],q(pts[-1][0])[0]
near=[i for i,p in enumerate(O) if 900<p[1]<1700]
i0=max(i for i in near if O[i][0]<x0-1 and O[i][0]>x0-400);i1=min(i for i in near if O[i][0]>x1+1 and O[i][0]<x1+400)
print(i0,O[i0],i1,O[i1])
new={'lonlat':r['lonlat'][:i0+1]+[list(a) for a,c in pts]+r['lonlat'][i1:]}
st=r['state'][:i0+1]
for k,(a,c) in enumerate(pts):st.append(ST[pts[k+1][1]] if k+1<len(pts) else '通常部')   # 点の札は、その先の区間の種類
st+=r['state'][i1:]
new['state']=st;new['bridge']=[s!='通常部' for s in st]
new['lv']=r['lv'][:i0+1]+[1 if ST[c]=='橋・高架' else 0 for a,c in pts]+r['lv'][i1:]
new['origin']=[o['lon'],o['lat']]
print({k:len(v) for k,v in new.items()});print('== 新しい経路');dev(new['lonlat'])
json.dump(new,open('/tmp/r406/route_new.json','w'),ensure_ascii=False)
