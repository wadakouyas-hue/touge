# 国道406号（鬼無里→西長野）：川と湖・ダム・グラウンド・ガソリンスタンド・歩道橋・学校などを course.json に入れる（sideroads.py のあとに実行）
# 使い方: 作業フォルダ（dem.npz・course.json がある所）で python3 kinasa_town.py course.json（/tmp/vt に地理院のベクトルタイル。edges.py が保存した物を使う。shapely が必要）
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
B = d['bld']; cen = np.array([[np.mean(b[2::2]), np.mean(b[3::2])] for b in B])
def bi(x, z):
    k = np.hypot(cen[:, 0] - x, cen[:, 1] - z); i = int(k.argmin()); assert k[i] < 18, (x, z, k[i]); return i
WH, GR = 0xe9e6dc, 0x8f9498
d['facade'] = [[bi(x, z), w, r] for x, z, w, r in [
    (15417, 2681, WH, 0xb0483f), (15446, 2618, WH, GR), (15333, 2750, WH, GR), (15355, 2778, WH, GR),           # 加茂小（赤い屋根の校舎）と隣のビル
    (15144, 2608, 0xe3dfd2, 0x7d848a), (15193, 2640, WH, GR),                                               # 西部中
    (15263, 2776, WH, GR), (15227, 2844, WH, GR), (15321, 2883, WH, GR), (15249, 2846, WH, GR),                 # 長野商業高校
    (15461, 2752, 0xd9d6cd, GR), (15521, 2710, 0xf0eee8, 0x9fb0c2)]]                                                                         # 自治会館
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
# 歩道橋：[点の番号]（長野県の一覧の緯度経度 36.658333, 138.174722 は 1秒＝約30m きざみなので、航空写真で見えた位置を使う）
i = int(road.query((15211, 2576))[1]); d['footbridge'] = [i]; print('歩道橋 測点 %.0f' % S[i]) # 航空写真の位置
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
d['id'] = 'r406_kinasa_v2'; d['name'] = '国道406号（鬼無里〜西長野）'
d['attribution'] = '標高・道路の形・建物・水面：国土地理院（数値標高モデル 5mメッシュ、道路中心線、ベクトルタイル、航空写真）を加工して作成'
json.dump(d, open(CJ, 'w'), ensure_ascii=False, separators=(',', ':'))
