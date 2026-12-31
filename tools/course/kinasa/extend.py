# v0.174：経路（route.json = v0.34 の物）に、航空写真との横ずれの直しと、西長野交差点までの延長を入れて route.json（作業フォルダ）を作る
# 使い方: 作業フォルダで python3 extend.py <元の route.json> <前の版のコースデータ（ずれの表 FIX の測点の元）> → route.json
import json, math, sys, numpy as np
from scipy.spatial import cKDTree
R = json.load(open(sys.argv[1])); old = json.load(open(sys.argv[2])); o = R['origin']
kx = 111320 * math.cos(math.radians(o[1])); ky = 110950
Q = np.array([p[:2] for p in old['pts']]); S = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(Q, axis=0).T))]); S -= S[old['startIdx']]; T = cKDTree(Q)
# [前の版の測点（鬼無里 = 0）, 左へのずれ m]。航空写真の車道の真ん中を目で読んだ値
FIX = [(150,0),(172,4),(192,2.5),(225,0),(560,0),(620,-2.5),(1000,-3),(1060,0),(3760,0),(3800,-2.5),(3860,-2.5),(3900,0),(4700,0),(4715,2),(4740,2),(4770,0),(6990,0),(7020,-1),(7040,-3),(7060,-2.5),(7085,-2.5),(7100,-4.5),(7120,-3.5),(7135,-0.5),(7150,3.5),(7165,2.5),(7185,1.5),(7215,0),
       (7530,0),(7550,3),(7690,3),(7720,0),(8490,0),(8520,2),(8540,2),(8620,3.5),(8700,4),(8930,4),(8990,0),(15110,0),(15135,3),(15195,3),(15270,0),(17625,0),(17640,4),(17680,4),(17700,0),(17765,0),(17780,-1.5),(17825,-1.5),(17840,4),(17880,4.5),(17900,0)]
fs, fv = np.array([f[0] for f in FIX]), np.array([f[1] for f in FIX])
xz = [((a - o[0]) * kx, -(b - o[1]) * ky) for a, b in R['lonlat']]; P, st, lv, br = [], [], [], []
for i in range(len(xz) - 1):   # 6m 以下に細かくしてからずらす
    a, b = np.array(xz[i]), np.array(xz[i + 1]); n = max(1, math.ceil(np.hypot(*(b - a)) / 6))
    for k in range(n): P.append(a + (b - a) * k / n); st.append(R['state'][min(i, len(R['state']) - 1)]); lv.append(R['lv'][i]); br.append(R['bridge'][min(i, len(R['bridge']) - 1)])
P = np.array(P); d, j = T.query(P); m = S[j]; off = np.interp(m, fs, fv); t = Q[np.minimum(j + 3, len(Q) - 1)] - Q[np.maximum(j - 3, 0)]; t /= np.hypot(*t.T)[:, None]
P = P + np.stack([t[:, 1], -t[:, 0]], 1) * off[:, None]
EXT = [(15480,2775),(15500,2782),(15520,2787.3),(15545,2789.5),(15580,2790.2),(15627,2791.3),(15691,2793),(15742,2794.5),(15778,2795.5)]  # 国道の線（ベクトルタイル）。西長野交差点は x = 15692
keep = P[:, 0] < 15474; n = len(P) if keep.all() else int(np.where(~keep & (np.arange(len(P)) > len(P) - 60))[0].min()); P = list(P[:n]) + [np.array(e, float) for e in EXT]; k = len(EXT)
# 町の角は、航空写真の車道の真ん中を通る点に置きかえる（歩道橋の角・加茂小の大木の角）
for C in ([(15203.5,2538),(15201.5,2552),(15200.5,2561),(15202.5,2569),(15208.5,2574),(15217,2577),(15228,2580)], [(15282.5,2672),(15282,2684),(15280.5,2694),(15281.5,2703),(15286,2710.5),(15294,2715.5),(15305,2719.8)]):
    A = np.array(P); u, v = (int(np.hypot(*(A - np.array(c)).T).argmin()) for c in (C[0], C[-1])); P[u:v + 1] = [np.array(c, float) for c in C]
    st[u:v + 1] = ['通常部'] * len(C); lv[u:v + 1] = [0] * len(C); br[u:v + 1] = [False] * len(C); n = len(P) - k
R['lonlat'] = [[o[0] + x / kx, o[1] - z / ky] for x, z in P]; R['state'] = st[:n] + ['通常部'] * k; R['lv'] = lv[:n] + [0] * k; R['bridge'] = br[:n] + [False] * k
R['tail'] = 38   # スタート（順走は西長野から）の後ろに助走の約75m
json.dump(R, open('route.json', 'w'), ensure_ascii=False); print('点', len(P), 'ずらした最大 %.1f m' % np.abs(off).max())
