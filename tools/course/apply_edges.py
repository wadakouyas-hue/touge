# edges.py の結果（左右の道路縁までの距離）から、コースの道幅 pts[3] を作り直す
# 道路縁の間隔 E には路肩なども入るので、車道の幅 W = E - 路肩分（E が広いほど多く引く）[推]
import json, sys, numpy as np
import sys
CJ=sys.argv[1] if len(sys.argv)>1 else 'data/course.json'; d=json.load(open(CJ)); e=json.load(open('/tmp/vt/edges.json'))
N=len(d['pts']); old=np.array([p[3] for p in d['pts']])
L=np.array([x if x else np.nan for x in e['L']]); R=np.array([x if x else np.nan for x in e['R']])
# 道路縁が長く続けて見つからない所（トンネル・ループの重なりなど、40点=80m 以上）は元の幅のまま
raw=np.isnan(L+R); keep=np.zeros(N,bool); i=0
while i<N:
    if raw[i]:
        j=i
        while j<N and raw[j]: j+=1
        if j-i>=40: keep[max(0,i-10):min(N,j+10)]=True
        i=j
    else: i+=1
def rmed(a,r):  # nan を無視した移動中央値
    out=np.full(len(a),np.nan)
    for i in range(len(a)):
        w=a[max(0,i-r):i+r+1]; w=w[~np.isnan(w)]
        if len(w)>=max(3,r//2): out[i]=np.median(w)
    return out
# 片側ずつ、ほかの道（交差点・並行する道）に当たった外れ値を消す
for A in (L,R):
    m=rmed(A,25); A[np.abs(A-m)>1.5]=np.nan
E=rmed(L+R,20)
# 欠け（トンネル・交差点など）は前後から直線でつなぐ。両端が無ければ元の幅
ok=~np.isnan(E)
E=np.interp(np.arange(N),np.where(ok)[0],E[ok]) if ok.any() else old
# 路肩の分を引くか（SHOULDER=0 なら引かない：路肩も舗装されている道。yas 2026-12-20「路肩もアスファルトの幅員かも」）
import os
if os.environ.get('SHOULDER','1')=='0': W=E.copy()
else: W=E-np.clip((E-4.0)*0.35,0,1.6)
W=np.clip(W,float(os.environ.get('MINW','3.6')),9.0)  # MINW: 実際は中央線のある道なら 5.8 など
W[keep]=old[keep]
# なめらかに（σ 8点 = 16m）
r=24; k=np.exp(-0.5*(np.arange(-r,r+1)/8)**2); k/=k.sum()
W=np.convolve(np.pad(W,r,mode='edge'),k,'valid')
for i,p in enumerate(d['pts']): p[3]=round(float(W[i]),2)
json.dump(d,open(CJ,'w'),ensure_ascii=False,separators=(',',':'))
print('kept',keep.sum());print('old mean',old.mean().round(2),'new mean',W.mean().round(2),'min',W.min().round(2),'max',W.max().round(2))
for s in range(0,N,250): print(f'{s*2:5d}m  old {old[s]:.1f}  new {W[s]:.1f}')
