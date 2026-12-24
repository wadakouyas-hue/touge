# 写真に写る同じ点（左右の対も）を全部の写真からまとめて計算し、カメラの位置と点の位置（mm）を同時に求める（v0.69、156 GTA から）
# 1枚ずつ解く photocam.py より正確。写真ごとの車の年式・色の違いは無視する
# 使い方: python3 photojoint.py alfa156_gta → 点の一覧を出し、cams_<id>.json に書く。photocam.py はこのファイルがあればそのカメラを使う
# 点を足す時: O に「名前: ((d, h, w の見当), (それぞれのずれてよい幅 mm), {写真の名前＋(右)または-(左): (px, py)})」
# at(写真, (px, py), d= か h= か w= のどれか1つ) で、写真の点を (d, h, w) に直せる
import sys, os, json
import numpy as np, photocam as p
from scipy.optimize import least_squares
ID = sys.argv[1] if len(sys.argv) > 1 else 'alfa156_gta'; p.use(ID); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), f'cams_{ID}.json')
if os.path.exists(OUT): os.remove(OUT)
C0 = p.cams(); WH = {k: (v[1], v[2]) for k, v in p.PH.items()}; AF, WB = p.AF, p.WB
# 名前: (d,h,w 見当, sigma), {写真+/-: px}
O={
'前輪':((935,317,868),(1,1,12),{'s-':(83,239.7),'fq+':(165.5,171.5),'rq-':(47,135.5)}),
'後輪':((3530,317,868),(1,1,12),{'s-':(289,241),'fq+':(38,164),'rq-':(217,188)}),
'後輪接地':((3530,0,850),(1,1,20),{'r-':(74,247),'r+':(319,244)}),
'ミラー先':((1700,1000,980),(150,60,60),{'f+':(63,69),'f-':(302,69),'r-':(67.5,83),'r+':(306,80)}),
'目の外下':((330,570,740),(80,60,90),{'f+':(72,160),'f-':(309,157),'fq+':(211,144),'s-':(32,218)}),
'目の内先':((120,590,430),(80,60,90),{'f+':(128,153),'f-':(256,153),'fq+':(256,136),'fq-':(337,137)}),
'目の上':((300,650,640),(120,60,90),{'f+':(86,144),'f-':(296,143),'fq+':(222,131)}),
'盾の上角':((60,620,170),(60,60,60),{'f+':(167,149),'f-':(217,149),'fq+':(282.5,132),'fq-':(315,131)}),
'盾の下先':((20,370,0),(40,60,0),{'f+':(191.5,189),'fq+':(303.5,161)}),
'盾の印':((40,600,0),(60,60,0),{'f+':(192,152),'fq+':(301,133.5)}),
'前窓の下角':((1480,950,700),(120,60,90),{'f+':(92,78),'f-':(278,76),'fq+':(149,94),'fq-':(292,97)}),
'前窓の上角':((2130,1330,560),(120,60,90),{'f+':(118,31),'f-':(250,31),'fq+':(137,58),'fq-':(249,59)}),
'霧灯':((190,270,750),(80,60,90),{'f+':(70,201),'f-':(309,199),'fq+':(206,176),'s-':(20,241)}),
'口の外':((160,270,650),(80,60,90),{'f+':(79,202),'f-':(300,199),'fq+':(219,172)}),
'口の上中':((20,250,25),(30,60,10),{'f+':(187,206.5),'fq+':(298,172)}),
'口の下中':((20,190,25),(30,60,10),{'f+':(187,221),'fq+':(299,185.5)}),
'段の外':((240,500,790),(120,60,90),{'f+':(69,170),'f-':(311,170),'fq+':(210,150)}),
'ふた線と目':((230,650,570),(120,60,90),{'f+':(99,144),'f-':(281,143),'fq+':(233,130)}),
'ふた線の後':((1300,930,760),(200,60,90),{'f+':(87,98),'f-':(287,98)}),
'橙の灯':((1300,640,860),(60,40,40),{'s-':(112,214),'fq+':(140,133),'rq-':(62,115.5)}),
'取っ手前':((2200,820,840),(60,40,60),{'s-':(183,199.5),'rq-':(113,108),'fq+':(97,109)}),
'取っ手後':((2430,830,840),(60,40,60),{'s-':(203,198.5),'rq-':(127,110),'fq+':(87,107)}),
'横窓後下':((3320,960,770),(60,40,60),{'s-':(272,188),'rq-':(207,101),'fq+':(58,92)}),
'後窓の下角':((3750,1010,620),(120,60,90),{'r-':(101,93),'r+':(290,91),'rq-':(268,100),'s-':(305,185)}),
'後窓の上角':((3250,1290,540),(120,60,90),{'r-':(117,50),'r+':(272,50),'rq-':(223,62),'rq+':(287,51.5)}),
'灯の外下':((4250,680,800),(100,60,90),{'r-':(84,139),'r+':(314,137.5),'rq-':(303,143)}),
'灯の内先':((4390,740,280),(60,60,90),{'r-':(161,129),'r+':(238,129),'rq-':(352,126)}),
'後ろの印':((4390,810,0),(40,60,0),{'r+':(199.5,118),'rq+':(368,110)}),
'ふた下角':((4390,560,520),(60,60,90),{'r-':(127,158),'r+':(272,157)}),
'段の外後':((4300,530,850),(100,60,60),{'r-':(80,165),'r+':(319,164),'rq-':(297,168)}),
'板くぼみ上':((4420,480,300),(20,60,90),{'r-':(155,172),'r+':(243,172)}),
'板くぼみ下':((4420,340,370),(20,60,90),{'r-':(146,194),'r+':(254,194)}),
'屋根':((2581,1402,0),(300,15,0),{}),
}
N=list(O);X0=np.array([O[n][0] for n in N],float);S=np.array([np.maximum(O[n][1],.01) for n in N],float)
K=list(C0)
def par(c): return None
pc=[]
for k in K:
    _,W,H,pts,p0=p.PH[k]
    P=np.array([(q[0][2],q[0][1],q[0][0]-AF-WB/2) for q in pts],float);T=np.array([[a or 0 for a in q[1]] for q in pts],float);M=np.array([[(a is not None)*(q[2] if len(q)>2 else 1) for a in q[1]] for q in pts],float)
    def err(z):
        pos,F,R,U,f=p.camera(z);v=P-pos;zz=v@F
        return ((np.c_[W/2+f*(v@R)/zz,H/2-f*(v@U)/zz]-T)*M).ravel()
    pc.append(min((least_squares(err,np.array(q,float)) for q in p0),key=lambda r:r.cost).x)
pc=np.array(pc)
ob=[(K.index(kk[:-1]),i,1 if kk[-1]=='+' else -1,uv) for i,n in enumerate(N) for kk,uv in O[n][2].items()]
ci=np.array([o[0] for o in ob]);pi=np.array([o[1] for o in ob]);sg=np.array([o[2] for o in ob]);uv=np.array([o[3] for o in ob],float)
ex=[(K.index('s'),(0,430,-300),(12,None)),(K.index('s'),(4430,480,-300),(352,None)),(K.index('s'),(2581,1402,0),(None,160.5)),(K.index('r'),(2700,1402,0),(None,36)),(K.index('f'),(2450,1400,0),(None,21.5)),(K.index('fq'),(2500,1402,0),(None,54)),(K.index('rq'),(2700,1402,0),(None,42.5))]
def proj(c,Q):
    pos,F,R,U,f=p.camera(c);W,H=[WH[k] for k in K][0];v=Q-pos;z=v@F;return f*(v@R)/z,-f*(v@U)/z
def res(z):
    c=z[:35].reshape(5,7);X=X0+z[35:].reshape(-1,3)*S;r=[]
    Q=np.c_[X[pi,2]*sg,X[pi,1],X[pi,0]-AF-WB/2]
    for k in range(5):
        m=ci==k;u,v=proj(c[k],Q[m]);W,H=WH[K[k]];r+=[u+W/2-uv[m,0],v+H/2-uv[m,1]]
    for k,q,t in ex:
        u,v=proj(c[k],np.array([[q[2],q[1],q[0]-AF-WB/2]]));W,H=WH[K[k]]
        if t[0] is not None:r.append(u+W/2-t[0])
        if t[1] is not None:r.append(v+H/2-t[1])
    return np.concatenate(r+[z[35:]*.35])
z=least_squares(res,np.r_[pc.ravel(),np.zeros(X0.size)],loss='soft_l1',x_scale='jac',max_nfev=300)
c=z.x[:35].reshape(5,7);X=X0+z.x[35:].reshape(-1,3)*S
for k in range(5):
    m=np.where(ci==k)[0];Q=np.c_[X[pi[m],2]*sg[m],X[pi[m],1],X[pi[m],0]-AF-WB/2];u,v=proj(c[k],Q);W,H=WH[K[k]];e=np.c_[u+W/2,v+H/2]-uv[m]
    print(K[k],'pos',c[k][:3].round(2),'ang',c[k][3:6].round(3),'f',round(c[k][6]*1000),'ずれ平均',np.hypot(*e.T).mean().round(2),[(N[pi[a]],b.round(1).tolist()) for a,b in zip(m,e) if np.hypot(*b)>1.8])
for n,x in zip(N,X):print(n,x.round().astype(int).tolist())
json.dump({k: [float(v) for v in c[i]] for i, k in enumerate(K)}, open(OUT, 'w'))


def at(k, uv, d=None, h=None, w=None):
    pos, F, R, U, f = p.camera(c[K.index(k)]); W, H = WH[k]; q = F * f + R * (uv[0] - W / 2) - U * (uv[1] - H / 2)
    t = (w - pos[0]) / q[0] if w is not None else (h - pos[1]) / q[1] if h is not None else (d - AF - WB / 2 - pos[2]) / q[2]
    X = pos + q * t; return round(X[2] + AF + WB / 2), round(X[1]), round(X[0])
