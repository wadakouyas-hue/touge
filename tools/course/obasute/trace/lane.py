# 航空写真の白線（左右の実線と真ん中の破線）から、車線の境の線の位置を読む
import numpy as np,pickle
from strip import strip,D
from scipy.ndimage import gaussian_filter1d as g,gaussian_filter,median_filter
s=D['s'];px=4;W=50;o=np.arange(-W,W,1/px);n=len(s);st=np.arange(0,n)
B=np.zeros((n,len(o)),np.float32)
for a in range(0,int(s[-1]),1000):
    b=min(a+1000,s[-1]);I=np.asarray(strip(a,b,W,px,False).convert('L')).astype(np.float32)
    I=I-gaussian_filter(I,(6,0));I=np.clip(I,-15,25)  # 細い明るい線
    for i in range(int(a/10),min(n,int(a/10)+100)):
        c=int((s[i]-a)*px);w=I[:,max(0,c-60):c+60];B[i]=w.mean(1) if w.shape[1] else 0
np.save('B.npy',B)
sh=lambda A,m:np.roll(A,-int(round(m*px)),1)
T=sh(B,-3.5)+sh(B,3.5)+.6*B  # 境の線の位置ごとの当てはまり
out={}
for k in 'LR':
    c=np.round((D[k]+W)*px).astype(int);r=np.arange(-28,29);C=np.stack([T[i,np.clip(c[i]+r,0,len(o)-1)] for i in range(n)])
    C[(D['kl'] if k=='L' else D['kr'])==2]=0
    C=C-0.02*abs(r)/4
    # 動的計画法
    V=C[0].copy();P=[]
    pen=np.array([[1.2*abs(a-b) if abs(a-b)<=4 else 1e6 for a in r] for b in r])
    for i in range(1,n):
        m=V[None]-pen;j=m.argmax(1);P.append(j);V=m[np.arange(len(r)),j]+C[i]
    j=int(V.argmax());q=[j]
    for p in P[::-1]:j=p[j];q.append(j)
    q=np.array(q[::-1]);off=r[q]/px;val=C[np.arange(n),q];out[k]=D[k]+off;out['c'+k]=val
    print(k,'ずれ',np.percentile(abs(off),[50,90,99]),'当てはまり',np.percentile(val,[5,20,50]))
    print([(int(s[i]),round(float(off[i]),1),round(float(val[i]))) for i in range(180,2140,12) if (D['kl'] if k=='L' else D['kr'])[i]!=2])
np.savez('lane.npz',**out)
