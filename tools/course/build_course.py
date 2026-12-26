import json, math, os, numpy as np
R=json.load(open('route.json')); P=R['lonlat']; LV=R['lv']; BR=R['bridge']; LOOP=bool(R.get('loop'))  # 周回コースは最初と最後がつながる
D=np.load('dem.npz')
M5,X5,Y5,M10,X10,Y10=D['M5'],int(D['X5']),int(D['Y5']),D['M10'],int(D['X10']),int(D['Y10'])
def txy(lat,lon,z):
    n=2**z; return (lon+180)/360*n, (1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
def bil(M,px,py):
    i,j=int(math.floor(px)),int(math.floor(py)); u,v=px-i,py-j
    a=M[j,i];b=M[j,i+1];c=M[j+1,i];d=M[j+1,i+1]
    return a*(1-u)*(1-v)+b*u*(1-v)+c*(1-u)*v+d*u*v
def H(lon,lat):
    x,y=txy(lat,lon,15); h=bil(M5,(x-X5)*256-0.5,(y-Y5)*256-0.5)
    if np.isnan(h):
        x,y=txy(lat,lon,14); h=bil(M10,(x-X10)*256-0.5,(y-Y10)*256-0.5)
    return float(h)
lon0,lat0=R.get('origin',P[0])  # 経路を直しても座標がずれないよう、原点を route.json で決められる
kx=111320*math.cos(math.radians(lat0)); ky=110950
toXZ=lambda lon,lat:((lon-lon0)*kx, -(lat-lat0)*ky)
toLL=lambda x,z:(lon0+x/kx, lat0-z/ky)
xz=np.array([toXZ(*p) for p in P])
# 1) 1m に細かく（属性も）
dense=[];attr=[]
for i in range(len(xz)-1):
    a,b=xz[i],xz[i+1]; L=np.linalg.norm(b-a); n=max(1,int(L))
    for k in range(n): dense.append(a+(b-a)*k/n); attr.append((LV[i] or LV[i+1], BR[i] and BR[i+1] if i+1<len(BR) else BR[i]))
if not LOOP: dense.append(xz[-1]); attr.append(attr[-1])
dense=np.array(dense)
MODE='wrap' if LOOP else 'edge'
# 2) 角をなめらかに（ガウス sigma 5m、端は固定）
def gsmooth(arr,sig):
    r=int(sig*3); w=np.exp(-0.5*(np.arange(-r,r+1)/sig)**2); w/=w.sum()
    pad=np.pad(arr,((r,r),)+((0,0),)*(arr.ndim-1),mode=MODE)
    if arr.ndim==1: return np.convolve(pad,w,'valid')
    return np.stack([np.convolve(pad[:,k],w,'valid') for k in range(arr.shape[1])],1)
sm=gsmooth(dense,float(os.environ.get('SM','4.0')))  # 写真に合わせ済みの経路は SM を小さくして、カーブの内側へ寄らないようにする
# 3) 2m 間隔で取り直し
if LOOP: sm=np.vstack([sm,sm[:1]])  # 1周を閉じる
seg=np.linalg.norm(np.diff(sm,axis=0),axis=1); cum=np.concatenate([[0],np.cumsum(seg)])
S=np.arange(0,cum[-1],2.0) if not LOOP else np.arange(int(round(cum[-1]/2.0)))*(cum[-1]/int(round(cum[-1]/2.0)))
X=np.interp(S,cum,sm[:,0]); Z=np.interp(S,cum,sm[:,1])
dd=np.vstack([dense,dense[:1]]) if LOOP else dense
dcum=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(dd,axis=0),axis=1))])
# 属性を最寄り（距離比で対応）
ratio=dcum[-1]/cum[-1]
ai=np.clip(np.searchsorted(dcum,S*ratio),0,len(attr)-1)
lv=np.array([attr[i][0] for i in ai]); br=np.array([attr[i][1] for i in ai])
cumR=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(xz,axis=0),axis=1))])
# 4) 標高
Y=np.array([H(*toLL(x,z)) for x,z in zip(X,Z)])
raw=Y.copy()
# 道幅
# 幅員：元データの区分から（3m-5.5m→5.0m、5.5m-13m→7.0m）
# 区間ごとの属性は route.json に無いので、全体を地理院の区分で付け直す
F=json.load(open('roads_all.json'))
import collections
grid=collections.defaultdict(list)
for f in F:
    p=f['properties']
    if p['rdCtg'] not in ('都道府県道','国道') and not LOOP: continue
    if p.get('type')!='通常部': continue
    g=f['geometry']; lines=[g['coordinates']] if g['type']=='LineString' else g['coordinates']
    for Lc in lines:
        for a,b in zip(Lc[:-1],Lc[1:]):
            mx,mz=toXZ((a[0]+b[0])/2,(a[1]+b[1])/2); grid[(int(mx//20),int(mz//20))].append((mx,mz,p['rnkWidth'],p['state']))
W=[];ST=[]
for x,z in zip(X,Z):
    best=None;bd=1e9
    for dx in (-1,0,1):
        for dz in (-1,0,1):
            for c in grid[(int(x//20)+dx,int(z//20)+dz)]:
                d=(c[0]-x)**2+(c[1]-z)**2
                if d<bd: bd=d;best=c
    W.append(7.0 if best and best[2].startswith('5.5') else 5.2); ST.append(best[3] if best else '通常部')
if R.get('w'): W=[R['w'][min(len(R['w'])-1,int(np.searchsorted(cumR,q,side='right')-1))] for q in S*ratio]  # 市道だけのコース：route.json に点ごとの道幅がある
W=gsmooth(np.array(W),6.0)
ST=np.array(ST)
# 5) 橋・トンネル・ループは前後の地面の高さを直線でつなぐ
spec=(br)|(lv>0)|(ST!='通常部')
# ループ全体（7857〜7807）：chain の範囲を推定 → lv>0 の連続区間を少し広げてまとめる
idx=np.where(spec)[0]
spans=[]
if len(idx):
    st=idx[0];pv=idx[0]
    for i in idx[1:]:
        if i-pv>40: spans.append((st,pv)); st=i
        pv=i
    spans.append((st,pv))
# 道路の端の切土・盛土を拾った飛び値を取る（中央値フィルター 30m）
from scipy.ndimage import median_filter
Ys=median_filter(Y,size=15,mode='wrap' if LOOP else 'nearest')
Ys=gsmooth(Ys,4.0)
# MONO=1：峠の頂上までずっと上り、その先はずっと下りの道（碓氷峠）。谷の埋め立てや橋で標高データが道の高さになっていない所を、上り続ける線にならす
if os.environ.get('MONO'):
    def rising(v):  # 下がる所をまとめて平均にする（単調な回帰）
        B=[]
        for q in v:
            B.append([q,1])
            while len(B)>1 and B[-2][0]>B[-1][0]: a=B.pop(); b=B[-1]; b[0]=(b[0]*b[1]+a[0]*a[1])/(b[1]+a[1]); b[1]+=a[1]
        return np.concatenate([np.full(m,q) for q,m in B])
    Ym=median_filter(Y,size=35,mode='nearest'); k=int(gsmooth(Ym,20.0).argmax())
    Ys=gsmooth(np.concatenate([rising(Ym[:k]),rising(Ym[k:][::-1])[::-1]]),11.0)
# ループ橋の全体（入口〜出口）は一定の勾配にする
def nearestS(lon,lat):
    x,z=toXZ(lon,lat); return int(np.argmin((X-x)**2+(Z-z)**2))
la=nearestS(138.19596,36.68373); lb=nearestS(138.19452,36.6882)
if min(np.hypot(X-toXZ(138.19596,36.68373)[0],Z-toXZ(138.19596,36.68373)[1]))<50: spans=spans+[(la,lb)]  # 浅川のループ橋だけ
spans.sort()
# 重なったら一つにまとめる
mg2=[]
for a,b in spans:
    if mg2 and a<=mg2[-1][1]+60: mg2[-1]=(mg2[-1][0],max(b,mg2[-1][1]))
    else: mg2.append((a,b))
spans=mg2
# 国道406号など：route.json に区間ごとの種類 state（橋・高架／トンネル／雪覆い）がある時は、種類をはっきり決める
# kinds = [[始まりの番号, 終わりの番号, 種類], ...]（1 橋、2 トンネル、3 スノーシェッド）。高さは構造物の両端の地面を直線でつなぐ
kinds=[]
if R.get('state'):
    KN={'橋・高架':1,'トンネル':2,'雪覆い':3,'雪覆い(坂)':4}  # 4 = 七曲りのように地面に沿って坂を登る長い雪覆い（高さは地面のまま）
    cumP=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(xz,axis=0),axis=1))])
    q=np.clip(np.searchsorted(cumP,S*cumP[-1]/S[-1],side='right')-1,0,len(P)-2)
    kd=np.array([KN.get(R['state'][i],0) for i in q]); i=0
    while i<len(kd):
        j=i
        while j<len(kd) and kd[j]==kd[i]: j+=1
        if kd[i]: kinds.append([int(i),int(j-1),int(kd[i])])
        i=j
    free=(kd==0)|(kd==4)
    # 使う地面の点：構造物から 12m 以上離れた所。すき間が短い時は、すき間の真ん中の1点
    use=free.copy()
    for a,b,k in kinds:
        if k!=4: use[max(0,a-6):b+7]=False
    i=0
    while i<len(kd):
        j=i
        while j<len(kd) and free[j]==free[i]: j+=1
        if free[i] and not use[i:j].any(): use[(i+j)//2]=True
        i=j
    use[0]=use[-1]=True
    if os.environ.get('ENDFLAT'):  # 最後がトンネルの中で終わる道（奈川渡ダム）：終点の高さに山の高さを使わず、手前の道の高さのまま延ばす
        e=len(use)-1; j=e-1
        while not use[j]: j-=1
        Ys[e]=Ys[j]
    Ys=np.interp(np.arange(len(Ys)),np.where(use)[0],Ys[use])
    # 国道なので勾配に上限をつける（崖や山の高さを拾った飛び値を取る）。上からと下からの限界の線の平均＝必ず上限以内になる
    GMAX=float(os.environ.get('GMAX','0.08')); m=len(Ys); dn=Ys.copy(); up=Ys.copy(); st=GMAX*2.0
    for i in range(1,m): dn[i]=min(dn[i],dn[i-1]+st); up[i]=max(up[i],up[i-1]-st)
    for i in range(m-2,-1,-1): dn[i]=min(dn[i],dn[i+1]+st); up[i]=max(up[i],up[i+1]-st)
    lim=(dn+up)/2; print('勾配の上限 %.0f%% で直した量 最大 %.1fm、1m 以上は %d か所'%(GMAX*100,np.abs(lim-Ys).max(),int((np.abs(lim-Ys)>1).sum()))); Ys=lim
    spec=(kd>0)&(kd!=4); spans=[]
    for a,b,k in kinds: print('構造物 %d s=%d-%dm 高さ %.1f->%.1f 勾配 %.1f%% 地面との差 %.0f〜%.0f'%(k,S[a],S[b],Ys[a],Ys[b],(Ys[b]-Ys[a])/max(2,S[b]-S[a])*100,(Ys[a:b+1]-raw[a:b+1]).min(),(Ys[a:b+1]-raw[a:b+1]).max()))
for a,b in spans:
    a2=max(0,a-6); b2=min(len(Y)-1,b+6)
    anc=[a2]+([lb] if a2<lb<b2 else [])+[b2]
    av=[Ys[k] for k in anc]
    Ys[a2:b2+1]=np.interp(np.arange(a2,b2+1),anc,av)
    print('span s=%d-%dm  h %.1f->%.1f grade %.1f%%  types %s'%(S[a2],S[b2],Ys[a2],Ys[b2],(Ys[b2]-Ys[a2])/(S[b2]-S[a2])*100, set(ST[a:b+1])))
Ys=gsmooth(Ys,6.0)
# 6) 自分と交差する所の高さの差
cross=[]
for i in range(0,len(X)-1):
    for j in range(i+25,len(X)-1):
        if abs(X[i]-X[j])>4 or abs(Z[i]-Z[j])>4: continue
        if LOOP and j-i>len(X)-30: continue  # 周回の継ぎ目は交差ではない
        cross.append((i,j,abs(Ys[i]-Ys[j])))
# 上を通る側を、前後 50m の地面の高さで直線につなぐ（橋の下の地面を拾わないように）
done=set()
for i,j,dh in cross:
    up=j if Ys[j]>Ys[i] else i
    if up//25 in done: continue
    done.add(up//25)
    a2,b2=max(0,up-25),min(len(Ys)-1,up+25)
    if not any(a<=up<=b for a,b in spans):
        Ys[a2:b2+1]=np.linspace(Ys[a2],Ys[b2],b2-a2+1)
Ys=gsmooth(Ys,5.0)
cross=[(i,j,abs(Ys[i]-Ys[j])) for i,j,_ in cross]
seen=set()
for i,j,dh in cross:
    k=(i//20,j//20)
    if k in seen: continue
    seen.add(k); print('cross s=%d & %d dh=%.1f'%(S[i],S[j],dh))
# 7) 勾配のチェック
gr=np.diff(Ys)/2.0
ig=int(np.argmax(np.abs(gr))); print('max grade at s', S[ig], Ys[ig-3:ig+4])
print('len %.0f  h %.0f->%.0f  min %.0f max %.0f  maxgrade %.1f%% p95 %.1f%%'%(S[-1],Ys[0],Ys[-1],Ys.min(),Ys.max(),np.abs(gr).max()*100,np.percentile(np.abs(gr),95)*100))
# 8) 地形グリッド
cell=float(os.environ.get('CELL','12')); mg=550
x0=math.floor((X.min()-mg)/cell)*cell; z0=math.floor((Z.min()-mg)/cell)*cell
nx=int((X.max()+mg-x0)/cell)+1; nz=int((Z.max()+mg-z0)/cell)+1
T=np.zeros((nz,nx))
for iz in range(nz):
    for ix in range(nx):
        T[iz,ix]=H(*toLL(x0+ix*cell,z0+iz*cell))
print('terrain',nx,nz,'nan',np.isnan(T).sum(),'h',np.nanmin(T),np.nanmax(T))
T=np.nan_to_num(T,nan=float(np.nanmean(T)))
flags=spec.astype(int)
pts=[[round(float(x),2),round(float(z),2),round(float(y),2),round(float(w),2),int(f)] for x,z,y,w,f in zip(X,Z,Ys,W,flags)]
course={'id':'asakawa-loop','name':'浅川ループライン（県道506号）','pts':pts,'startIdx':R.get('startIdx',25),'finishIdx':len(pts)-R.get('tail',12),'loop':LOOP,
 'origin':{'lon':lon0,'lat':lat0},'terrain':{'x0':x0,'z0':z0,'cell':cell,'nx':nx,'nz':nz,'h':[round(float(v),1) for v in T.ravel()]},
 'attribution':'標高・道路の形：国土地理院（数値標高モデル 5mメッシュ、道路中心線）を加工して作成'}
if kinds: course['kinds']=kinds
json.dump(course,open('course.json','w'),ensure_ascii=False,separators=(',',':'))
import os; print('size MB',os.path.getsize('course.json')/1e6)
np.savez('profile.npz',S=S,Y=Ys,raw=raw,W=W)
