import pickle,json,numpy as np
from scipy.ndimage import gaussian_filter1d as g
s,X,Z,rows=pickle.load(open('cen.pkl','rb'));n=len(s);H=5.75
L=np.full(n,np.nan);R=L.copy();kl=np.zeros(n,int);kr=kl.copy();uni=np.zeros(n,bool);pl=-H;pr_=H
K=lambda c:1 if 'B' in c else 2 if 'T' in c else 0
for i,h in enumerate(rows):
    w=[q for q in h if 'W' in q[1]]
    if w:
        c=min(w,key=lambda q:abs(q[0]));L[i]=pl=c[0]-H;R[i]=pr_=c[0]+H;kl[i]=kr[i]=K(c[1]);uni[i]=1;continue
    r=min(h,key=lambda q:abs(q[0]-pr_)+abs(q[0])*.3);l=[q for q in h if q[0]<r[0]-8]
    if not l:continue
    l=min(l,key=lambda q:abs(q[0]-pl));L[i]=pl=l[0];R[i]=pr_=r[0];kl[i]=K(l[1]);kr[i]=K(r[1])
ok=~np.isnan(L);L=np.interp(s,s[ok],L[ok]);R=np.interp(s,s[ok],R[ok])
tx,tz=np.gradient(X),np.gradient(Z);q=np.hypot(tx,tz);tx/=q;tz/=q
np.savez('sides.npz',s=s,X=X,Z=Z,L=L,R=R,kl=kl,kr=kr,uni=uni,rx=-tz,rz=tx)
for nm,o in(('L',L),('R',R)):
    j=np.where(abs(np.diff(o))>2.2)[0];print(nm,[(int(s[a]),round(o[a],1),round(o[a+1],1)) for a in j])
    x=g(X-tz*o,2);z=g(Z+tx*o,2);d=np.hypot(np.diff(x),np.diff(z));a=np.unwrap(np.arctan2(np.diff(z),np.diff(x)));k=np.abs(np.diff(g(a,2)))/d[1:];i=np.argsort(-k)[:200];print('最小半径',round(1/k.max()),sorted({int(s[t]//100*100) for t in i[:30]}))
