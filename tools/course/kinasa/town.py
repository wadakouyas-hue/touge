# 国道406号（鬼無里→西長野）：川と湖・ダム・グラウンド・ガソリンスタンド・歩道橋・学校などを course.json に入れる（sideroads.py のあとに実行）
# 使い方: 作業フォルダ（dem.npz・course.json がある所）で python3 town.py course.json（/tmp/vt に地理院のベクトルタイル。edges.py が保存した物を使う。shapely が必要）
# 位置の元: 川・建物の形 = 地理院のベクトルタイル、ダム・グラウンド・給油所・歩道橋の場所 = 地理院の航空写真を見て測った（写真そのものは入れていない）。
#   湯の瀬ダム（堤高18m・堤頂長140m・青いゲート3門）と歩道橋（橋長11.2m）の数字は長野県の公表資料。形の細部・色・高さの多くは [推]
import json, math, sys, glob
import numpy as np, mapbox_vector_tile as mvt
from scipy.spatial import cKDTree
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union
CJ = sys.argv[1]
d = json.load(open(CJ)); o = d['origin']; P = np.array([p[:3] for p in d['pts']]); T = d['terrain']
kx = 111320 * math.cos(math.radians(o['lat'])); ky = 110950; Z = 16; N = 2 ** Z
H = np.array(T['h']).reshape(T['nz'], T['nx']); road = cKDTree(P[:, :2])
S = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]); S -= S[d['startIdx']]
at = lambda x, z: round(float(S[int(np.hypot(P[:, 0] - x, P[:, 1] - z).argmin())]), 1)   # 座標 → 測点（データの向き、鬼無里の始まり = 0）
# ---- 道幅（v0.174）：トンネルの中と前後で幅が変わらないようにする ----
# 祖山・志垣とその間の橋は 8.0m（yas 2026-12-31「途中で狭くなったりしてなくてかなり広い」、値は航空写真で前後の車道から [推]）、
# ほかの新しいトンネル 7.2m、古い隧道 6.0m [推]。県道76号の分岐の橋は、歩道を除いた車道 7.6m
W_ = np.array([p[3] for p in d['pts']], float); TW = [7.2, 7.2, 6.0, 8.0, 8.0, 6.0, 6.0, 6.0, 6.0, 7.2, 7.2]
hold = [(S[a] - 24, S[b] + 24, w) for (a, b, _), w in zip([k for k in d['kinds'] if k[2] == 2], TW)] + [(5290, 6985, 8.0), (16770, 17150, 7.6), (18095, 1e5, 9.0)]
for a, b, w in hold: W_[(S >= a) & (S < b)] = w
_r = 30; _k = np.exp(-.5 * (np.arange(-_r, _r + 1) / 9) ** 2); _k /= _k.sum(); W2 = np.convolve(np.pad(W_, _r, mode='edge'), _k, 'valid')
for a, b, w in hold: m = (S >= a + 12) & (S < b - 12); W2[m] = w    # 坑口の手前で変わり終わる
for i, p in enumerate(d['pts']): p[3] = round(float(W2[i]), 2)

# ---- 川と湖の形 ----
DAMS = [ # [上の高さ, 下の高さ, 厚さ(上), 厚さ(下), [x,z...], ゲート [始まり, 終わり, 数, 色]（線に沿った割合）]
  [551.5, 474, 5, 17, [10376, 1414, 10352, 1440, 10334, 1470, 10324, 1500, 10321, 1530, 10326, 1558, 10338, 1584], [0.30, 0.52, 3, 0x59636b]], # 裾花ダム（アーチ式）
  [459.5, 441, 5, 13, [11511, 1892, 11521, 2032], [0.42, 0.72, 3, 0x2f6fb5]],                                                      # 湯の瀬ダム（重力式）
]
polys = []
bb = box(T['x0'] + 24, T['z0'] + 24, T['x0'] + (T['nx'] - 3) * 12, T['z0'] + (T['nz'] - 3) * 12)
for f in glob.glob('/tmp/vt/*_*.pbf'):
    tx, ty = map(int, f.split('/')[-1][:-4].split('_'))
    lon0, lon1 = tx / N * 360 - 180, (tx + 1) / N * 360 - 180
    lat = lambda y: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / N))))
    if (lon1 - o['lon']) * kx < T['x0'] or (lon0 - o['lon']) * kx > T['x0'] + T['nx'] * 12 or -(lat(ty + 1) - o['lat']) * ky < T['z0'] or -(lat(ty) - o['lat']) * ky > T['z0'] + T['nz'] * 12: continue
    q = lambda c: ((lon0 + (lon1 - lon0) * c[0] / 4096 - o['lon']) * kx, -(lat(ty + c[1] / 4096) - o['lat']) * ky)
    for ft in mvt.decode(open(f, 'rb').read(), default_options={'y_coord_down': True}).get('WA', {'features': []})['features']:
        g = ft['geometry']
        for r in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []):
            polys.append(Polygon([q(c) for c in r[0]]).buffer(0.4))
W = unary_union(polys).intersection(bb)
near = LineString(P[::20, :2]).buffer(420)
for dm in DAMS: W = W.difference(LineString(list(zip(dm[4][::2], dm[4][1::2]))).buffer(3))
parts = [g.simplify(1.2) for g in getattr(W, 'geoms', [W]) if g.area > 1500 or (g.area > 250 and Point(15300, 2650).distance(g) < 160)]
parts = [g for g in parts if g.intersects(near)]
# 水面の高さ：水の上とすぐ岸の標高（5m メッシュ）の低い方から。ダムの上流と下流は別々に決める
D = np.load('dem.npz'); M, X5, Y5 = D['M5'], int(D['X5']), int(D['Y5']); n15 = 2 ** 15
def dem(x, z):
    lo, la = o['lon'] + x / kx, o['lat'] - z / ky
    i = int(((lo + 180) / 360 * n15 - X5) * 256); j = int(((1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * n15 - Y5) * 256)
    return float(M[j, i]) if 0 <= j < M.shape[0] and 0 <= i < M.shape[1] else float('nan')
river = []; cut = 0
for g in parts:
    b = g.buffer(4); x0, z0, x1, z1 = b.bounds; pts = []
    from shapely import contains_xy
    st = 4 if g.area < 60000 else 6
    gx, gz = np.meshgrid(np.arange(x0, x1, st), np.arange(z0, z1, st)); m = contains_xy(b, gx, gz)
    for x, z in zip(gx[m], gz[m]):
        h = dem(x, z)
        if h == h: pts.append((x, z, h))
    if len(pts) < 5: continue
    A = np.array(pts); t = cKDTree(A[:, :2])
    def level(x, z):
        _, i = t.query((x, z), k=min(60, len(A))); return float(np.percentile(A[i, 2], 15))
    # 40m のマスで切って、角ごとに高さを付ける
    for cx in range(int(g.bounds[0] // 40), int(g.bounds[2] // 40) + 1):
        for cz in range(int(g.bounds[1] // 40), int(g.bounds[3] // 40) + 1):
            c = g.intersection(box(cx * 40, cz * 40, cx * 40 + 40, cz * 40 + 40))
            for e in getattr(c, 'geoms', [c]):
                if e.geom_type != 'Polygon' or e.area < 2: continue
                river.append([v for x, z in e.exterior.coords[:-1] for v in (round(x, 1), round(level(x, z), 1), round(z, 1))])
    # 地形を水面より下げる
    e = g.buffer(7); x0, z0, x1, z1 = e.bounds
    for j in range(int((z0 - T['z0']) // 12), int((z1 - T['z0']) // 12) + 2):
        for i in range(int((x0 - T['x0']) // 12), int((x1 - T['x0']) // 12) + 2):
            if not (0 <= i < T['nx'] and 0 <= j < T['nz']): continue
            x, z = T['x0'] + i * 12, T['z0'] + j * 12
            if e.contains(Point(x, z)):
                y = level(x, z) - 1.5
                if H[j, i] > y: H[j, i] = y; cut += 1
print('川と湖', len(parts), '切った数', len(river), '地形を下げた点', cut)
T['h'] = [round(float(v), 1) for v in H.ravel()]
d['river'] = river; d['dams'] = DAMS

# ---- 建物の飾り（学校・自治会館）：[建物の番号, 壁の色, 屋根の色] ----
drop = [(15528, 2711), (15669, 2773), (15515.4, 2746.4)]   # 自治会館は形を作り直す。もう1つは今のコンビニの所の古い小屋
d['bld'] = [b for b in d['bld'] if not any(np.hypot(np.mean(b[2::2]) - x, np.mean(b[3::2]) - z) < 4 for x, z in drop)]
B = d['bld']; cen = np.array([[np.mean(b[2::2]), np.mean(b[3::2])] for b in B])
def bi(x, z):
    k = np.hypot(cen[:, 0] - x, cen[:, 1] - z); i = int(k.argmin()); assert k[i] < 18, (x, z, k[i]); return i
WH, GR = 0xe9e6dc, 0x8f9498
d['facade'] = [[bi(x, z), w, r] for x, z, w, r in [
    (15417, 2681, WH, 0xb0483f), (15446, 2618, WH, GR), (15333, 2750, WH, GR), (15355, 2778, WH, GR),           # 加茂小（赤い屋根の校舎）と隣のビル
    (15157, 2604, 0xe3dcc6, 0x5f7187), (15193, 2640, WH, GR),                                               # 西部中
    (15263, 2776, WH, GR), (15227, 2844, WH, GR), (15321, 2883, WH, GR), (15249, 2846, WH, GR),                 # 長野商業高校
    (15461, 2752, 0xd9d6cd, GR)]]                                                                         # 自治会館
# 鬼無里のガソリンスタンド：屋根だけの建物（無壁舎）を、キャノピーとして作り直す
k = bi(804, 143); G = np.array(list(zip(B[k][2::2], B[k][3::2]))); B.pop(k)
for q in d['facade']: q[0] -= q[0] > k
i = int(road.query(G.mean(0))[1]); yaw = math.atan2(-(P[i + 2, 0] - P[i - 2, 0]), -(P[i + 2, 1] - P[i - 2, 1]))
d['gasStand'] = [[round(float(G[:, 0].mean()), 1), round(float(G[:, 1].mean()), 1), round(yaw, 3), 21, 11]]
print('ガソリンスタンド 測点 %.0f' % S[i])
# 西長野のガソリンスタンド（yas 2026-12-22）：道ぎわのキャノピーだけ作り直し、後ろの建物は地図の形のまま（最後の 1 = 事務所なし・敷地は道に出さない）。場所は航空写真で判断、色は [推]
cen = np.array([[np.mean(b[2::2]), np.mean(b[3::2])] for b in B])
k = bi(14934, 2294); G = np.array(list(zip(B[k][2::2], B[k][3::2]))); B.pop(k)
for q in d['facade']: q[0] -= q[0] > k
i = int(road.query(G.mean(0))[1]); yaw = math.atan2(-(P[i + 2, 0] - P[i - 2, 0]), -(P[i + 2, 1] - P[i - 2, 1]))
d['gasStand'].append([round(float(G[:, 0].mean()), 1), round(float(G[:, 1].mean()), 1), round(yaw, 3), 13, 10.5, 1])
X0, Z0, W0 = d['gasStand'][-1][:3]
d['clear'] = [[round(X0 - math.sin(W0) * 16, 1), round(Z0 - math.cos(W0) * 16, 1), round(X0 + math.sin(W0) * 16, 1), round(Z0 + math.cos(W0) * 16, 1), 8]] # 店の前後に木を置かない
print('西長野のガソリンスタンド 測点 %.0f' % S[i])
# グラウンド：[色, 外形...]、走路：[色, 幅, 線...]
SOIL = 0xb99f7a
d['field'] = [
    [SOIL, 15597, 2645, 15640, 2643, 15685, 2658, 15692, 2715, 15662, 2720, 15658, 2774, 15552, 2776, 15558, 2735, 15585, 2680],   # 長野商業高校グラウンド（自治会館の隣）
    [0xb3a184, 15303, 2655, 15318, 2650, 15350, 2690, 15345, 2708, 15312, 2700, 15300, 2690],                                    # 加茂小の校庭
    [0xa59a72, 15098, 2627, 15170, 2627, 15170, 2697, 15106, 2697],                                                             # 西部中の校庭
    [SOIL, 15334, 2875, 15400, 2878, 15440, 2905, 15436, 2945, 15328, 2945]]                                                    # 長野商業の校内
d['track'] = [[0xb0564a, 5, 15603, 2650, 15588, 2774]]
# 裾花大橋：赤い高欄の鋼アーチ橋（航空写真の影から上路式アーチ）。[始まりの番号, 終わりの番号, 色]
a, b, _ = min((q for q in d['kinds'] if q[2] == 1), key=lambda q: np.hypot(*(P[(q[0] + q[1]) // 2, :2] - (9788, 1427)))); d['arch'] = [[a, b, 0xb23a32]]
# トンネルの中はコンクリート舗装（yas 2026-12-22。洞門はアスファルトのまま）
d['concrete'] = [[round(float(S[a]), 1), round(float(S[b]), 1)] for a, b, k in d['kinds'] if k == 2]
# トンネルの名前と坑口の形（v0.92。名前は長野県のトンネル長寿命化修繕計画と、延長の照合。形は写真のある志垣・裾花以外 [推]）
d['tunnels'] = [["銚子口トンネル", "new"], ["瀬戸トンネル", "new"], ["中峰隧道", "old"], ["祖山トンネル", "new"], ["志垣トンネル", "stone"], ["川下隧道", "old"], ["裾花隧道", "old"], ["城岩隧道", "old"], ["小鍋第一号隧道", "old"], ["松島トンネル", "new"], ["頼朝山トンネル", "new"]]
B[bi(15157, 2604)][0] = 9.6   # 西部中の校舎は2階建て（写真07）
# 鬼無里の町中（写真16）：道ぎわの古い木造の家は茶色、ほかは明るい壁 [推]
cen = np.array([[np.mean(b[2::2]), np.mean(b[3::2])] for b in B]); done = {q[0] for q in d['facade']}
for i, (x, z) in enumerate(cen):
    q, j = road.query((x, z))
    if q < 22 and 20 < S[j] < 960 and B[i][0] > 4.5 and i not in done: d['facade'].append([i, *[(0x6e4d3b, 0x5b5f63), (0xe4ddcc, 0x5a4a44), (0x8a6a52, 0x6b6f73), (0xd9d5ca, 0x7a3f38)][i * 7 % 4]])
# 祖山トンネルの手前は、外もコンクリート舗装（写真15、範囲は航空写真）
d['concrete'].append([5290, d['concrete'][3][0]])
# ---- 横断歩道・信号・停止線 ----
X0_ = at(15692, 2793); XH = at(15530, 2788)
d['zebra'] = [X0_ - 1, XH, 7157, 9303, at(15202, 2512), at(15306, 2720)]
d['stops'] = [[X0_ + 6, -1], [XH + 6, -1], [XH - 3.5, 1], [7163, -1], [7153, 1]]
yW = math.pi / 2; d['signals'] = [[15681, 2799.5, yW, 4.2, 'g'], [15523, 2794.6, yW + .1, 4.2, 'g'], [15702, 2787, -yW, 4.2, 'g'], [15538, 2783.2, -yW + .1, 4.2, 'g']]
# ---- 歩道：[始, 終, 側（データの向きの左0・右1）, 幅]。色は r406.walk ----
d['walk'] = [[at(15474, 2772), at(15650, 2791), 0, 2.6], [at(15281, 2660), at(15440, 2759), 0, 1.7], [30, 640, 1, 1.9], [17120, 17190, 1, 2.2], [16756, 16812, 1, 2.2], [7085, 7150, 0, 2.0]]
# ---- 走れる待避所・駐車場：[側, 舗装0, 測点, 幅, …]（航空写真と写真 1・11・12・15） ----
c0, c1 = at(15650, 2791), at(15688, 2792.5)
d['apron'] = [[0, 0, c0, 0, c0 + 3, 14, c1, 14, c1 + 2, 0], [0, 0, 5494, 0, 5510, 9, 5545, 10, 5558, 0], [0, 0, 13396, 0, 13403, 15, 13444, 15, 13452, 0], [0, 0, 12548, 0, 12558, 4, 12566, 8, 12576, 8, 12590, 0], [0, 0, 12359, 0, 12367, 6, 12378, 5, 12390, 0]]
# ---- 枝道：地図の横道のうち、コースから分かれる物を先へ約36m走れるようにし、口にカラーコーンを置く（echo.js） ----
from shapely.prepared import prep
LN = LineString(P[:, :2]); K = np.zeros(len(P), int); near_ = lambda p: int(np.hypot(P[:, 0] - p[0], P[:, 1] - p[1]).argmin()); flat = lambda q: [round(float(v), 1) for p in q for v in p]
for a, b, k in d['kinds']: e = 30 if k == 1 else 7; K[max(0, a - e):b + e + 1] = k   # 橋の前後60mは、橋の下へ下りる道が多く、柵の切れ目も危ないので口を作らない
NOSPUR = (200, 612, 17175)   # 急な段があって走れない道
raw = []; cand = []; d['spur'] = []; blds = cKDTree(cen)
for q in d['side']:
    pt = list(zip(q[1::2], q[2::2])); ds = [LN.distance(Point(p)) for p in pt]
    if max(ds) < 9: continue                                     # 本線とずれて残った線
    raw.append(q)
    if min(ds[0], ds[-1]) < 9 and max(ds) >= 14:
        if ds[0] > ds[-1]: pt = pt[::-1]
        i = near_(pt[0]); L = LineString(pt)
        if L.length < 14 or K[i] or not -40 < S[i] < S[-1] - 6: continue
        C_ = [L.interpolate(t) for t in np.arange(0, min(L.length, 36) + .1, 2.0)]; C_ = [p for p in C_ if LN.distance(p) > 3]
        e = C_[min(9, len(C_) - 1)]; j = near_((e.x, e.y)); t = P[min(j + 2, len(P) - 1), :2] - P[max(j - 2, 0), :2]; sd = int(t[0] * (e.y - P[j, 1]) - t[1] * (e.x - P[j, 0]) > 0)
        if len(C_) < 6 or LN.distance(e) < 7.5 or any(abs(S[i] - v) < 1.5 for v in NOSPUR): continue        # 本線にくっついて並ぶ道は、境が作れないので見た目だけ
        if any(a[0] == sd and a[2] - 2 < S[i] < a[-2] + 2 for a in d['apron']): continue
        cand.append((-q[0], round(float(S[i]), 1), sd, max(3.2, q[0]), C_))
taken = []
for w, m, sd, wd, C_ in sorted(cand, key=lambda q: q[:3]):
    if any(sd == b and abs(m - a) < (wd + v) / 2 + 5 for a, b, v in taken): continue
    taken.append((m, sd, wd)); hard = wd > 3.5 or blds.query((C_[len(C_) // 2].x, C_[len(C_) // 2].y))[0] < 45
    d['spur'].append([0 if hard else 1, wd, m, *flat([(p.x, p.y) for p in C_])]); d['clear'].append([*flat([(C_[0].x, C_[0].y), (C_[-1].x, C_[-1].y)]), round(wd / 2 + 2, 1)])
print('枝道', len(d['spur']), sorted(int(q[2]) for q in d['spur']))
O = prep(unary_union([LineString([(q[k], q[k + 1]) for k in range(3, len(q) - 1, 2)]).buffer(q[1] / 2) for q in d['spur']] + [LN.buffer(5.5)] + [Polygon(list(zip(q[1::2], q[2::2]))).buffer(1) for q in d['field']])); new = []
for q in raw:   # 残りの横道は、走れる枝道・本線と重なる所を除いて、見た目だけ残す
    L = LineString(list(zip(q[1::2], q[2::2]))); m = max(1, int(L.length / 4)); run = []
    for p in [L.interpolate(i / m, normalized=True) for i in range(m + 1)] + [None]:
        if p is None or O.contains(p):
            if len(run) > 3: new.append([q[0], *flat(LineString(run).simplify(.3).coords)])
            run = []
        else: run.append((p.x, p.y))
d['side'] = new
d['clear'] += [[15523, 2748, 15523, 2772, 23], [15674, 2764, 15688, 2776, 13]]   # 自治会館の前の広場と、交差点の店
# ---- 柵・擁壁（写真 9・10・13・14・15） ----
d['addRail'] = [[9306, 9420, 0], [9210, 9290, 0], [17122, 17175, 0], [5470, 5496, 0]]
d['addWall'] = [[7002, 7150, 1, 3.2], [9306, 9345, 1, 2.6]]
d['noRail'] = [[at(15470, 2770), 1e5, 0], [at(15470, 2770), 1e5, 1], [17600, 17965, 0], [17600, 17965, 1], [20, 640, 1]]
d['noWall'] = [[17560, 1e5]]
# ---- 写真の物の場所（js/world/r406.js が形を作る） ----
sF = at(15212, 2575.5)
d['pave'] = [[-1e4, 960], [17130, 1e5]]   # 路肩はアスファルト、外側に水路。この範囲（町）はふた付き
d['r406'] = {
  'brick': 0, 'bar': [[S[a], S[b]] for a, b, k in d['kinds'] if k == 1 and 16700 < S[a] < 17000],
  'hall': [15524, 2731, -0.12], 'hallBack': [15527.5, 2695, -0.12],
  'store': [15676, 2764, 0.02], 'net': [[15556, 2779.5, 15648, 2783.5, 9], [15648, 2783.5, 15662, 2756, 9]],
  'tama': [at(15471, 2771), at(15519, 2787)], 'wood': [[15476, 2787], [15486, 2791], [15497, 2796], [15508, 2799], [15519, 2801], [15480, 2799], [15491, 2806], [15503, 2810], [15515, 2812], [15484, 2817], [15497, 2822], [15510, 2824]],
  'slide': [15512, 2795.5], 'plaza': [15502, 2752, 15545, 2756, 15545, 2782, 15522, 2780.5, 15502, 2775.5],
  'school': [[at(15281, 2652), at(15283, 2684), 5.5], [at(15300, 2718), at(15350, 2733), 5.5]], 'big': [[15288.5, 2697], [15290.5, 2704], [15295, 2709]],
  'bridge': sF, 'jhs': [[15196, 2583.5, 15176, 2584.5, 1], [15172, 2584.8, 15140, 2587.5, 0]],
  'shop': [[13424, 0, 21.5]], 'hut': [[12583, 0, 5.2]], 'white': [[9283, 1, 9.0]], 'poles': [[7094, 7148, 1]], 'stops': [[7152, 7160, 0]],
  'blue': [[17139, 0, 'side'], [18206, 1, 'left'], [sF, 1, 'bridge']], 'board': [[17131, 1], [5440, 1]], 'r': [[5480, 1], [10, 0]], 'curve': [[17868, 1, 1], [17812, 0, 0]], 'lamp': [[16820, 17110, 1, 58], [18110, 18262, 0, 38]], 'school2': [17900],
}
d['id'] = 'r406_nishinagano'; d['name'] = '国道406号（西長野〜鬼無里）'
d['attribution'] = '標高・道路の形・建物・水面：国土地理院（数値標高モデル 5mメッシュ、道路中心線、ベクトルタイル、航空写真）を加工して作成'
json.dump(d, open(CJ, 'w'), ensure_ascii=False, separators=(',', ':'))
