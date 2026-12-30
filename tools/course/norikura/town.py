# 乗鞍エコーライン（県道84号、data/norikura.json）：道幅・待避所・駐車場・植生・目印を course.json に入れる（sideroads.py のあとに実行）
# 使い方: 作業フォルダで python3 town.py course.json
# 場所の元: 地理院の航空写真（seamlessphoto）を道に沿ってまっすぐに伸ばし（strip.py）、測点と道からの距離を読んだ。舗装の幅は align.py が写真から測った widths.json
# 写真（yas 2026-12-30、20枚）で道幅・区画線・擁壁・柵・建物を合わせた。県境 標高2716m・観光センター 約1460m・位ヶ原から上が森林限界（約2500m）は公表値。建物の高さ・色、柵の種類、残雪と雪の壁の大きさは [推]
import json, math, sys, os, urllib.request, concurrent.futures as cf, numpy as np
from PIL import Image
from scipy.ndimage import median_filter
from shapely.geometry import Polygon, Point, LineString
from shapely.ops import unary_union
CJ = sys.argv[1]; d = json.load(open(CJ)); o = d['origin']
kx = 111320 * math.cos(math.radians(o['lat'])); ky = 110950
P = np.array([p[:3] for p in d['pts']]); S = np.r_[0, np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]; S -= S[d['startIdx']]
pts = d['pts']; n = len(pts)   # ゴール（畳平バスターミナル前の広場、finishIdx）は route.py・align.py が決めた所。県境は 19776m
flat = lambda L: [round(float(v), 1) for p in L for v in p]
idx = lambda s: int(np.abs(S - s).argmin()); near = lambda p: int(np.hypot(P[:, 0] - p[0], P[:, 1] - p[1]).argmin())
def side(s, off):  # 測点 s から右へ off m の所と、進む向きの角度
    i = idx(s); f = P[min(n - 1, i + 1), :2] - P[max(0, i - 1), :2]; f /= np.hypot(*f)
    return [round(float(P[i, 0] - f[1] * off), 1), round(float(P[i, 1] + f[0] * off), 1)], round(math.atan2(-f[0], -f[1]), 3)
T = d['terrain']; H = np.array(T['h']).reshape(T['nz'], T['nx']); cs = T['cell']

# ---- 道幅 ----
w0 = [[] for _ in range(n)]
for x, z, w in json.load(open('widths.json')):
    i = near((x, z))
    if math.dist((x, z), P[i, :2]) < 3: w0[i].append(w)
v = np.array([np.median(q) if q else np.nan for q in w0]); ok = ~np.isnan(v) & (S > 1300); I = np.arange(n); print('写真で幅を読めた点 %.0f%%' % (ok.mean() * 100))
W = np.clip(median_filter(np.interp(I, I[ok], v[ok]), 21) - .4, 4.6, 8.2); W[S < 2700] = np.clip(W[S < 2700], 6.6, 7.4)   # 下の区間は2車線
# 森で写真（真上）から読めない区間と、yas の写真16枚で幅の見当がつく所 [測点, 幅]。間はなめらかにつなぐ [推]
for q in ([(2660, 6.6), (2900, 5.4), (3180, 4.6), (3320, 4.6), (3650, 5.5), (3950, 4.9), (4420, 6.0), (4580, 6.0), (4950, 5.1), (5500, 4.8), (6050, 5.4), (6580, 5.0), (6760, 5.2)], [(7650, 5.2), (7750, 4.8), (7880, 5.4), (8000, 6.4), (8140, 5.8), (8280, 5.0), (8420, 5.2)], [(9050, 5.0), (9150, 4.8), (9260, 5.2), (9314, 5.6), (9380, 5.4)],
          [(10450, 5.8), (10550, 6.2), (10650, 5.8)], [(14400, 6.0), (14480, 6.4), (14560, 6.0)], [(15200, 5.8), (15300, 6.0), (15400, 5.8)], [(17950, 5.4), (18050, 5.2), (18150, 5.4)], [(19200, 5.6), (19300, 5.6)], [(19540, 6.0), (19620, 6.2), (19700, 6.4)], [(20060, 7.0), (20100, 7.2), (20340, 7.2), (20362, 8.0), (20600, 8.0)]):
    q = np.array(q); m = (S >= q[0, 0]) & (S <= q[-1, 0]); W[m] = np.interp(S[m], q[:, 0], q[:, 1])
f = np.diff(P[:, :2], axis=0); a = np.unwrap(np.arctan2(f[:, 1], f[:, 0])); C = np.zeros(n); C[3:-3] = np.abs(a[5:] - a[:-5])[:n - 6] / 10
hp = np.array([np.clip((C[max(0, i - 5):i + 6].max() - 1 / 26) / (1 / 13 - 1 / 26), 0, 1) for i in range(n)]); W = np.maximum(W, 4.6 + 4.2 * hp)   # 折り返しは広い
W = np.convolve(np.pad(W, 8, mode='edge'), np.ones(17) / 17, 'valid')
for k0, k1, kd in d['kinds']:   # 橋は欄干が道のすぐ脇なので、狭くしすぎない（逆走で橋の角に当たった）
    if kd == 1:
        for i in range(max(0, k0 - 25), min(n, k1 + 26)): W[i] = max(W[i], 6.0 - .07 * max(0, k0 - 8 - i, i - k1 - 8))
for p, w in zip(pts, W): p[3] = round(float(w), 2)
print('道幅 最小 %.1f 中央 %.1f 最大 %.1f m、いちばん小さい半径 %.0f m' % (W.min(), np.median(W), W.max(), 1 / C.max()))

# ---- 待避所・駐車場 [左 0／右 1, 舗装 0／砂利 1, 測点, 道の中心からの距離, …] ----
L_, R_, AS, GR = 0, 1, 0, 1
LOT = [(L_, AS, -98, 0, -94, 30, -44, 30, -40, 0), (R_, AS, 8, 0, 14, 30, 60, 30, 66, 0), (L_, AS, 138, 0, 142, 16, 172, 16, 176, 0), (R_, AS, 526, 0, 530, 28, 548, 28, 552, 0), (L_, GR, 484, 0, 494, 14, 556, 14, 568, 0),
       (R_, AS, 1150, 0, 1160, 22, 1224, 22, 1236, 0), (L_, GR, 1832, 0, 1836, 30, 1873, 30, 1877, 0), (R_, AS, 2440, 0, 2462, 16, 2514, 16, 2522, 0), (L_, AS, 2480, 0, 2486, 21, 2544, 20, 2556, 0),
       (R_, GR, 3930, 0, 3942, 26, 3984, 26, 3996, 0), (R_, AS, 6612, 0, 6622, 34, 6716, 34, 6722, 0), (L_, GR, 6650, 0, 6656, 11, 6690, 11, 6698, 0),
       (L_, AS, 8034, 0, 8042, 7.5, 8076, 7.5, 8086, 0), (R_, GR, 10028, 0, 10036, 10, 10048, 10, 10056, 0), (R_, AS, 12928, 0, 12934, 8, 12950, 8, 12956, 0), (R_, GR, 13706, 0, 13714, 8, 13728, 8, 13736, 0),
       (L_, AS, 14800, 0, 14812, 8.5, 14850, 8.5, 14862, 0), (R_, AS, 18198, 0, 18206, 12, 18246, 12, 18260, 0), (R_, AS, 18312, 0, 18320, 20, 18340, 18, 18362, 0), (R_, AS, 18440, 0, 18446, 13, 18480, 14, 18500, 10, 18512, 0),
       (R_, AS, 19258, 0, 19263, 7, 19277, 7, 19282, 0), (L_, GR, 19700, 0, 19712, 28, 19768, 28, 19782, 0), (R_, AS, 19736, 0, 19741, 7, 19752, 7, 19757, 0), (L_, AS, 20050, 0, 20066, 9, 20086, 9, 20104, 0),
       (R_, AS, 20100, 0, 20106, 38, 20156, 38, 20162, 26, 20206, 26, 20211, 0), (R_, AS, 20352, 0, 20372, 14, 20392, 30, 20498, 30, 20508, 0), (L_, AS, 20354, 0, 20366, 9, 20384, 9, 20400, 5.5, 20440, 7, 20500, 10, 20508, 0)]   # 畳平：右の大きな駐車場、バスターミナル前の広場
d['apron'] = []; field = []; hid = []
for sd, k, *q in LOT:
    sg = 1 if sd else -1; ss = np.arange(q[0], q[-2] + .1, 2.0); ww = np.interp(ss, q[::2], q[1::2]); out = []
    for s, w in zip(ss, ww):
        while w > 4 and abs(near(side(s, sg * (w + .6))[0]) - idx(s)) > 2: w -= .5
        out.append((s, max(0, w - W[idx(s)] / 2)))
    m_ = np.array([w for _, w in out]); m_ = np.array([min(m_[i], m_[max(0, i - 2):i + 3].min() + 3) for i in range(len(m_))]); out = [(s, w) for (s, _), w in zip(out, m_)]
    keep = [i for i in range(len(out)) if i in (0, len(out) - 1) or i % 3 == 0 or abs(out[i - 1][1] - 2 * out[i][1] + out[i + 1][1]) > .3]
    d['apron'].append([sd, k, *[round(float(v), 2) for i in keep for v in out[i]]])
    poly = Polygon([side(s, sg * W[idx(s)] / 2)[0] for s, _ in out] + [side(s, sg * (W[idx(s)] / 2 + w + 1.2))[0] for s, w in reversed(out)]).buffer(0)
    for p in getattr(poly, 'geoms', [poly]):
        if p.area > 8: hid.append([-1, *flat(list(p.simplify(.4).exterior.coords)[:-1])])
road = LineString(P[:, :2]).buffer(4.8); ap = unary_union([Polygon(list(zip(q[1::2], q[2::2]))).buffer(0) for q in hid]); B_ = d['bld']; pol = lambda b: Polygon(list(zip(b[2::2], b[3::2]))).buffer(0); BU = unary_union([pol(b) for b in B_])
def pave(col, poly):   # 奥の駐車場など（見た目だけ）。道の高さから少しずつ、まわりの地面へつなぐ
    p = Polygon(poly).buffer(0).difference(road).difference(ap).difference(BU)
    for q in getattr(p, 'geoms', [p]):
        if q.area > 25: field.append([col, *flat(list(q.simplify(.3).exterior.coords)[:-1])])
QD = lambda s0, s1, o0, o1: [side(s, o0)[0] for s in np.linspace(s0, s1, 6)] + [side(s, o1)[0] for s in np.linspace(s1, s0, 6)]
G1 = 0x7f8286; pave(G1, QD(8, 66, 30, 62)); pave(0xa8a294, QD(-92, -44, 30, 48)); pave(G1, QD(2360, 2450, 12, 30)); pave(G1, QD(6624, 6714, 34, 52)); pave(0xb3a88e, QD(3935, 3990, 26, 40)); pave(0xb5ab98, QD(20108, 20154, 38, 52))
d['field'] = field + hid

# ---- 駐車の区切り線と、止まっている車・バス ----
bx = []; tr = []; CAR = (0xe9e9e6, 0xc9ccd0, 0x44505c, 0xf0f0ee, 0x7a2f2c, 0x2f4a6b, 0x1f2226)
def car(s, off, turn, k): (x, z), y = side(s, off); bx.extend([[CAR[k % 7], x, z, 1.7, .85, 4.2, round(y + turn, 2)], [0x3a4148, x, z, 1.5, 1.4, 2.2, round(y + turn, 2)]])
def bus(s, off, turn, c): (x, z), y = side(s, off); bx.extend([[c, x, z, 2.45, 1.5, 10.6, round(y + turn, 2)], [0x2a3036, x, z, 2.38, 2.45, 10.3, round(y + turn, 2)], [0xf1f1ee, x, z, 2.45, 3.05, 10.6, round(y + turn, 2)]][:2]); (x, z), y = side(s, off)
def bay(s0, s1, o0, o1, cars):
    for k, s in enumerate(np.arange(s0, s1 + .1, 2.6)):
        tr.append([0xe9e9e4, .14, *side(s, o0)[0], *side(s, o1)[0]])
        if k in cars and s + 2.6 <= s1: car(s + 1.3, (o0 + o1) / 2, math.pi / 2, k * 3 + int(s))
bay(16, 58, 12, 17, {0, 2, 3, 7, 11, 12}); bay(16, 58, 24, 29, {1, 4, 5, 9, 14}); bay(-90, -48, -28, -23, {2, 3, 8, 13}); bay(2466, 2510, 10, 15, {1, 2, 6, 11}); bay(2490, 2540, -19, -14, {0, 3, 4, 9, 13, 16})
bay(6626, 6712, 14, 19, {1, 2, 3, 7, 8, 12, 17, 18, 25, 29}); bay(6626, 6712, 27, 32, {0, 4, 5, 10, 11, 15, 16, 22, 27}); bay(1164, 1220, 14, 19, {2, 3, 9, 15}); bay(8046, 8074, -7, -3.6, {1, 2, 3, 6}); bay(20112, 20154, 27, 32, {1, 4, 5, 11}); bay(20168, 20202, 20, 25, {2, 3, 8}); bay(20396, 20410, 24, 29, {0, 1, 3})
bus(20440, 25, 0, 0xe9e9e6); bus(20455, 25, 0, 0x5f8f5a); bus(20470, 25, 0, 0xe9e9e6); bus(18474, 10.5, 0, 0xe9e9e6)   # 畳平・大雪渓のシャトルバス（場所と色は [推]、会社の印は入れない）
d['boxes'] = bx; d['lines'] = tr

# ---- 建物：地図の形に、写真の屋根の色と [推] の高さ ----
d['facade'] = []; hs = []
def find(s, off, tol=16): c = Point(side(s, off)[0]); k = min(range(len(B_)), key=lambda j: pol(B_[j]).distance(c) - min(400, pol(B_[j]).area) / 50); assert pol(B_[k]).distance(c) < tol, (s, off, pol(B_[k]).distance(c)); return k
def rect(p):
    r = np.array(p.minimum_rotated_rectangle.exterior.coords); a_, b_ = r[1] - r[0], r[2] - r[1]
    if np.hypot(*a_) < np.hypot(*b_): a_, b_ = b_, a_
    m = p.minimum_rotated_rectangle.centroid; return round(m.x, 1), round(m.y, 1), round(math.atan2(-a_[1], a_[0]), 3), round(float(np.hypot(*a_)), 1), round(float(np.hypot(*b_)), 1)
def house(p, h, rise, up, lo, split, floors, roof): hs.append([*rect(p), h, rise, up, lo, split, floors, roof])
def cover(s, off, *a, tol=16):
    k = find(s, off, tol); p = pol(B_[k]); B_[k][0] = a[0] - .3; B_[k][1] = 3102; house(p, *a); print('建物', s, off, [round(v) for v in rect(p)[3:]])
box4 = lambda s, off, L, B: Polygon([side(s + e * L / 2, off + g * B / 2)[0] for e, g in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
RED = 0xa2483e
cover(-9, 22, 8.6, 3.4, 0xe6e4dc, 0xd9d6cc, 1.1, 3, 0x5a4a40)                       # 観光センター：白い壁の3階建て、木のベランダが2段（yas の写真）
for q_, nm in (((12956, 17), '冷泉小屋'), ((14821, -14), '位ヶ原山荘 A'), ((14843, -14), '位ヶ原山荘 B')):
    try: cover(*q_, *( (4.8, 2.6, 0x6d4b36, 0x57402f, .8, 2, RED) ))
    except AssertionError as e: print('地図に無い', nm, e); house(box4(q_[0], q_[1], 15, 10), 4.8, 2.6, 0x6d4b36, 0x57402f, .8, 2, RED)
try: cover(6722, 58, 7.4, 3, 0x6a4a35, 0xb9b3a6, 2.6, 2, 0x3c3a38, tol=26)                         # 三本滝のレストハウス
except AssertionError as e: print('三本滝', e); house(box4(6725, 58, 30, 18), 7, 3, 0x6b625a, 0x4c4742, 1, 2, 0x3f4245)
for s, off, L, B, h, r, w, rc in ((18408, 13, 7, 5, 2.6, 1.0, 0x5b4a3c, 0x2f3438), (18430, 9.4, 8, 5.5, 2.6, 1.0, 0x5b4a3c, 0x2f3438)): house(box4(s, off, L, B), h, r, w, w, .5, 1, rc)   # 肩の小屋口：トイレとバスの待合の小屋
for q_ in ((20302, 11, 3.4, 2, 0xc9b79a, 0xa9967c, .5, 1, 0xb8604a), (20312, 31, 5.6, 1.6, 0xb9b6ae, 0xa5a29a, 1, 2, 0x8a8f92), (20415, -12, 3.6, 2, 0xc9b79a, 0xa9967c, .5, 1, 0xa2483e), (20496, -24, 8.6, 3.6, 0xcdb795, 0x7a5f4a, 3.0, 2, 0xb0553c), (20520, 48, 7.5, 3, 0x5b463a, 0x4d3c32, 1, 3, 0x4a3a32)):   # 畳平：小屋2つ、灰色の建物、バスターミナル（赤い大屋根）、西の端のこげ茶の建物
    try: cover(*q_)
    except AssertionError as e: print('畳平 地図に無い', e)

# ---- 植生。森林限界（約2500m）までは地図記号、上は航空写真から読んだ地面（下の cover） ----
line = LineString(P[:, :2]); ty = lambda x, z: H[int(np.clip(round((z - T['z0']) / cs), 0, T['nz'] - 1)), int(np.clip(round((x - T['x0']) / cs), 0, T['nx'] - 1))]
d['veg'] = [q for q in d['veg'] if ty(q[1], q[2]) < 2430 and (line.distance(Point(q[1:])) > 200 or S[near(q[1:])] < 2700 and q[0] != 6327)]
rng = np.random.default_rng(5)
for s in np.arange(-460, S[-1], 60):
    for off in (-200, -140, -85, -32, 32, 85, 140, 200):
        p, _ = side(s, off); i = near(p); y = ty(*p)
        if abs(S[i] - s) > 160 and math.dist(p, P[i, :2]) < abs(off) - 30: continue
        # 写真：下はミズナラ・カラマツ・シラカバ、6700m から先はオオシラビソとダケカンバがまじり、上ほど針葉樹
        k = rng.random(); code = 6327 if y > 2480 else 6321 if k < (.75 if y < 1850 else .45 if y < 2150 else .25) else 6322
        if s < 600 and abs(off) < 60: code = 6321
        d['veg'].append([code, *p])
for x in np.arange(T['x0'], T['x0'] + T['nx'] * cs, 120):
    for z in np.arange(T['z0'], T['z0'] + T['nz'] * cs, 120):
        y = ty(x, z)
        if line.distance(Point(x, z)) > 230: d['veg'].append([6327 if y > 2480 else 6322 if y > 2150 or rng.random() < .5 else 6321, round(float(x), 1), round(float(z), 1)])
d['meadow'] = True; d['alpine'] = 1950; d['treeBase'] = 2130   # 木が低くなり始める高さ
d['pines'] = [[15000, 16300, .35], [16300, 16900, .14], [16900, 17500, .03]]; d['larch'] = [[1200, 2350], [2950, 5600], [6350, 6900]]   # カラマツの並木（写真 02・04・05、間は [推]）
d['birch'] = [[-600, 11000]]

# ---- 地面の種類：高い所の写真の色から 1 ハイマツ・2 岩くず・3 草・4 砂（白く明るい） ----
CC = 8; sel = 2400; x0, z0 = T['x0'], T['z0']; nx, nz = int(T['nx'] * cs / CC), int(T['nz'] * cs / CC); GX, GZ = np.meshgrid(x0 + (np.arange(nx) + .5) * CC, z0 + (np.arange(nz) + .5) * CC)
HH = H[np.clip(((GZ - z0) / cs).round().astype(int), 0, T['nz'] - 1), np.clip(((GX - x0) / cs).round().astype(int), 0, T['nx'] - 1)]; M = HH > sel
Z = 16; N = 2 ** Z; tx = lambda x: ((o['lon'] + x / kx) + 180) / 360 * N; tz = lambda z: (1 - np.arcsinh(np.tan(np.radians(o['lat'] - z / ky))) / np.pi) / 2 * N
TX, TZ = tx(GX), tz(GZ); tiles = sorted(set(zip(TX[M].astype(int), TZ[M].astype(int)))); os.makedirs('/tmp/ph', exist_ok=True)
def get(t):
    p = f'/tmp/ph/{Z}_{t[0]}_{t[1]}.jpg'
    if not os.path.exists(p): open(p, 'wb').write(urllib.request.urlopen(f'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{Z}/{t[0]}/{t[1]}.jpg', timeout=20).read())
    im = Image.open(p).convert('RGB').resize((64, 64), Image.BOX); return t, np.asarray(im).astype(float)
K = np.zeros((nz, nx), int); RGB = np.zeros((nz, nx, 3))
with cf.ThreadPoolExecutor(8) as ex:
    for t, im in ex.map(get, tiles):
        m = M & (TX.astype(int) == t[0]) & (TZ.astype(int) == t[1]); RGB[m] = im[((TZ[m] - t[1]) * 64).astype(int), ((TX[m] - t[0]) * 64).astype(int)]
r, g, b = RGB[..., 0], RGB[..., 1], RGB[..., 2]; br = (r + g + b) / 3; ex_ = (g - (r + b) / 2) / np.maximum(br, 30); gifu = (g - b) / np.maximum(br, 30) > .33   # 岐阜県側の写真は色が明るく黄色い
K[M] = 2; K[M & (ex_ > .035) & (br < 118)] = 1; K[M & (ex_ > .05) & (br >= 118)] = 3
K[M & gifu] = 3; K[M & gifu & (br < 108)] = 1; K[M & (br > 178)] = 4; K[M & (br < 60)] = 1
if os.environ.get('SHOW'):
    pal = np.array([[0, 0, 0], [50, 80, 40], [150, 140, 125], [150, 170, 90], [235, 230, 210]], np.uint8); im = np.vstack([RGB.astype(np.uint8), pal[K]]); Image.fromarray(im[:, :420]).resize((840, im.shape[0] * 2)).save('cover.png')
rle = ''; q_ = K.ravel(); j = 0
while j < len(q_):
    e = j
    while e < len(q_) and q_[e] == q_[j]: e += 1
    rle += (str(e - j) if e - j > 1 else '') + 'abcde'[q_[j]]; j = e
d['cover'] = {'x0': x0, 'z0': z0, 'cell': CC, 'nx': nx, 'nz': nz, 'k': rle}; print('地面の種類', np.bincount(q_)[1:], '%.0f KB' % (len(rle) / 1000))

# ---- 目印 ----
hy = lambda s: round(side(s, 0)[1], 3); sg = lambda s, k, t: [*side(s, k * (W[idx(s)] / 2 + 2.6))[0], hy(s), t]
d['passSign'] = [sg(-20, 1, '乗鞍高原 観光センター前'), sg(2600, -1, '休暇村前'), sg(6600, -1, '三本滝'), sg(12905, 1, '冷泉小屋'), sg(14790, -1, '位ヶ原山荘前'), sg(18300, -1, '大雪渓・肩の小屋口'), sg(20345, -1, '畳平 標高2702m')]
d['gate'] = [[6756, 1]]   # 三本滝のゲート（開いた形。ここから上は、実際には一般の車は通れない）
# 雪の時の赤白の柱 snowPole は置かない（v0.157、yas 2026-12-30「赤白のポールも無しで」）
d['zebra'] = [2, 2500]; d['bench'] = [[*side(s, off)[0], round(hy(s) + math.pi / 2, 3)] for s, off in ((18424, 13), (19566, 6.5), (19584, 6.5), (20404, -11))]
d['noWall'] = [[-600, 2700], [3150, 3345], [4250, 4720], [7660, 7880], [8180, 8420], [10440, 10640], [16900, 21000]]   # 写真で草やササの斜面の所
d['noRail'] = [[-60, 80, 0], [-60, 80, 1], [19690, 19790, 0], [19690, 19790, 1], [20060, 21000, 0], [20060, 21000, 1], [8000, 8060, 1]]
d['noPole'] = [[2700, 21000]]
d['wear'] = .15   # ひび・補修跡を描く割合。写真では傷みは少ない（yas 2026-12-30）。凹凸は変えない
d['roughZones'] = [[-600, 6700, .3, .4, .4], [6700, 15000, .6, .65, .6], [15000, 19776, .75, .75, .7], [19776, 21000, .5, .5, .4]]   # 冬に凍って傷む高い所ほど荒れる [推]
L0, R1 = 0, 1
# 写真16枚＋4枚（2026-12-30）で見えた物。範囲は写真の場所の前後で [推]
#   cl = 中央線 [始, 終, 0 なし・1 薄れたオレンジの破線・2 オレンジの実線・3 白の破線・4 白の実線]、noEdge = 外側線なし、faint = 外側線が薄い
#   beam = 鋼板のガードレールの範囲（ほかは白い支柱とワイヤー）、wall の 4つ目 = 1 横目地のコンクリート・2 石積み・3 積みブロック、addWall = 擁壁を足す [始, 終, 左右, 高さ]、top = 擁壁の上の落石防護柵、net = 網をかけた岩肌、rust = 岩肌を赤茶に
d['hi'] = {'orange': [], 'plain': [[-600, 21000]], 'beam': [[-600, 2700], [9255, 9301], [9325, 9370]], 'bare': [[-600, 1500], [15600, 21000]], 'house': hs,
  'cl': [[-600, 1240, 2], [1240, 2700, 1], [4250, 5150, 1], [7900, 8140, 4], [10350, 10900, 3], [14340, 14640, 4], [14640, 15650, 3], [19530, 19690, 4], [20090, 20350, 3]],
  'noEdge': [[2750, 6760], [20352, 21000]], 'faint': [[1240, 2750]],
  'addWall': [[1700, 1840, L0, 1.0], [8075, 8130, R1, 2.4], [9090, 9240, L0, 3.0], [10520, 10600, R1, 1.8], [14010, 14075, L0, 4.6], [14420, 14520, R1, 1.2], [15225, 15400, R1, 5.2], [19500, 19680, L0, 1.7]],
  'wall': [[1700, 1840, L0, 2], [8075, 8130, R1, 3], [9090, 9240, L0, 2], [10520, 10600, R1, 2], [14010, 14075, L0, 3], [14420, 14520, R1, 3], [15225, 15400, R1, 3], [15985, 16150, L0, 2], [17780, 17900, R1, 2], [19500, 19680, L0, 3]],
  'addRail': [[17960, 18140, R1], [19225, 19257, R1], [19283, 19300, R1], [19500, 19690, R1], [19830, 20050, R1], [19796, 19880, L0]], 'top': [[9090, 9240, L0], [14010, 14075, L0], [19500, 19680, L0]],
  'boulder': [[3190, 3310, R1, .9], [19752, 19775, R1, 1.0], [19784, 19806, L0, 1.1], [19788, 19815, R1, .8]]}
# 乗鞍だけの部品（js/world/echo.js）：rock = 網をかけた切り立った岩肌 [始, 終, 左右, 高さ, 道の端からの距離, 色]、noWire = 当たりはあるがワイヤーの柵を描かない所、rib = 擁壁のコンクリートの柱 [始, 終, 左右, 間隔, 横梁の数]、rope = 黒い柱とロープの柵、stop = コンクリートの車止め [始, 終, 左右, 端からの距離]、wood = 木の柵、roof = 道の上の落下よけの屋根、white = 白いガードレールの橋、leaf = 落ち葉の帯 [始, 終, 幅]、board = 県境の標識、pine = 道のすぐ脇のハイマツ
d['echo'] = {'rock': [[9238, 9300, L0, 7.5, 1.1, 0x8d8474], [14416, 14524, R1, 8.5, 2.1, 0x8f8b80], [19188, 19302, L0, 6.5, 1.0, 0x9a6f4b]], 'noWire': [[17960, 18140, R1], [19225, 19300, R1], [19500, 19690, R1], [19750, 20050, R1], [19780, 19882, L0]], 'rib': [[14010, 14075, L0, 5, 1], [15225, 15400, R1, 4, 0]], 'rope': [[17960, 18140, R1], [19500, 19690, R1], [19830, 20050, R1]], 'stop': [[19796, 19880, L0, .9]], 'wood': [[19225, 19300, R1]], 'roof': [[8296, 8312]], 'white': [[9301, 9325]],
  'leaf': [[1240, 2700, .5], [2900, 4250, 1.0], [4250, 5400, 1.3], [5400, 6560, .8], [8900, 9700, .4], [10300, 10900, .4]], 'board': [[*side(19783, -6.4)[0], side(19783, 0)[1], '岐阜県', '高山市'], [*side(19769, 6.6)[0], round(side(19769, 0)[1] + math.pi, 3), '長野県', '松本市']], 'deck': [[*hs[0][:5], [2.7, 5.5]]], 'pine': [[17930, 18170, L0]]}
d['snowWall'] = [[14900, 19690], [19800, 20050]]   # 春：除雪した雪の壁 [推]
def patch(s, off, a_, b_, seed):
    c = np.array(side(s, off)[0]); g_ = np.random.default_rng(seed); u = np.array(side(s, off + 10)[0]) - c; u /= np.hypot(*u); w = np.array([-u[1], u[0]]); t = np.arange(0, 6.28, .35)
    return flat([c + u * math.cos(k) * a_ * (e := g_.uniform(.7, 1.15)) + w * math.sin(k) * b_ * e for k in t])
d['firn'] = [patch(18420, -150, 95, 55, 1), patch(18520, -215, 60, 38, 2), patch(18330, -105, 26, 34, 3), patch(17860, 75, 30, 16, 4), patch(19150, -70, 34, 18, 5)]   # 大雪渓の残雪（夏）。場所はカーブの山側、大きさは [推]
# 鶴ヶ池：県境の右の下。水面はまわりの地形のいちばん低い所
# 橋の前後 24m は両側に柵（欄干の端だけが急に出て、外側を走る車が角に当たるため）
for k0, k1, kd in d['kinds']:
    if kd == 1:
        a, b = (k0 - d['startIdx']) * 2, (k1 - d['startIdx']) * 2
        if a > 0: d['hi']['addRail'] += [[a - 24, a + 2, 0], [a - 24, a + 2, 1], [b - 2, b + 24, 0], [b - 2, b + 24, 1]]
lon0, lat0 = 137.55632, 36.12486; cx, cz = (lon0 - o['lon']) * kx, -(lat0 - o['lat']) * ky
box_ = (np.abs(GX - cx) < 110) & (np.abs(GZ - cz) < 110); aq = box_ & (b > r + 8) & (g > r + 12); print('池の写真のマス', aq.sum())
if aq.sum() > 15:
    q = unary_union([Point(x, z).buffer(CC * .8) for x, z in zip(GX[aq], GZ[aq])]).buffer(5).buffer(-4); q = max(getattr(q, 'geoms', [q]), key=lambda t: t.area).simplify(1.5)
    cells = [(iz, ix, Point(T['x0'] + ix * cs, T['z0'] + iz * cs)) for iz in range(T['nz']) for ix in range(T['nx']) if abs(T['x0'] + ix * cs - cx) < 150 and abs(T['z0'] + iz * cs - cz) < 150]
    wl = round(float(np.median([H[iz, ix] for iz, ix, p in cells if q.contains(p)])), 1)
    for iz, ix, p in cells:
        if q.buffer(4).contains(p): H[iz, ix] = wl - 1.2
        elif q.distance(p) < 14: H[iz, ix] = max(H[iz, ix], wl + .3)
    d['water'] = [[wl, *flat(list(q.exterior.coords)[:-1])]]; print('鶴ヶ池の水面 %.1f m 面積 %.0f m2、道から %.0f m' % (wl, q.area, q.distance(line)))
d['open'] = [[*side(s, off)[0], r_] for s, off, r_ in ((-9, 22, 22), (12956, 17, 13), (14830, -14, 18), (6725, 58, 24), (6680, -30, 34), (6660, -70, 45), (3960, 30, 26), (8310, -28, 20), (8240, 30, 26), (8300, 30, 26))]
for s in np.arange(7690, 7850, 22): d['open'] += [[*side(s, q)[0], 18] for q in (-34, -18, 18, 34)]   # スキー場のコースを横切る所（写真）
for s in np.arange(2190, 2275, 20): d['open'].append([*side(s, 26)[0], 18])
d['skip'] = 20
# ---- 横道：本線に沿う線（地図の線が本線とずれて残った物）と、駐車場の中の線を取る。本当の枝道は、口から先を走れる道にする ----
from shapely.prepared import prep
LN = LineString(P[:, :2]); d['spur'] = []; d['clear'] = []; raw = []
for q in d['side']:
    pt = list(zip(q[1::2], q[2::2])); ds = [LN.distance(Point(p)) for p in pt]; i0, i1 = near(pt[0]), near(pt[-1]); e = min(ds[0], ds[-1])
    if max(ds) < 16 and max(ds[0], ds[-1]) < 16: continue
    if e < 9 and max(ds) >= 20 and S[i0 if ds[0] < ds[-1] else i1] > -60 and S[near(pt[0])] < 20480 and S[near(pt[-1])] < 20480:
        if ds[0] > ds[-1]: pt = pt[::-1]
        s0 = S[near(pt[0])]; big = 20060 < s0 < 20110; L = LineString(pt); Lm = min(L.length, 62 if big else 36); C_ = [L.interpolate(t) for t in np.arange(0, Lm + .1, 2.0)]; w = 7.0 if big else max(3.0, q[0])
        C_ = [p for p in C_ if LN.distance(p) > 3]; hard = q[0] > 4 or s0 < 700 or s0 > 20000
        d['spur'].append([0 if hard else 1, w, round(float(s0), 1), *flat([(p.x, p.y) for p in C_])]); d['clear'].append([*flat([(C_[0].x, C_[0].y), (C_[-1].x, C_[-1].y)]), round(w / 2 + 2.5, 1)]); print('枝道 %dm 幅%.1f 長さ%.0f' % (s0, w, Lm))
    raw.append([q[0], *q[1:]])
O = prep(unary_union([LineString([((q[0] - o['lon']) * kx, -(q[1] - o['lat']) * ky) for q in json.load(open('path0.json'))]).buffer(3.5), LineString(P[:, :2]).buffer(6.5)] + [Polygon(list(zip(q[1::2], q[2::2]))).buffer(1) for q in d['field']])); new = []
for q in raw:
    pt = list(zip(q[1::2], q[2::2])); L = LineString(pt); m = max(1, int(L.length / 4)); run = []
    for p in [L.interpolate(i / m, normalized=True) for i in range(m + 1)] + [None]:
        if p is None or O.contains(p):
            if len(run) > 7: new.append([q[0], *flat(LineString(run).simplify(.3).coords)])
            run = []
        else: run.append((p.x, p.y))
d['side'] = new
T['h'] = [round(float(v), 1) for v in H.ravel()]
d['id'] = 'norikura_echo2'; d['name'] = '乗鞍エコーライン'
d['attribution'] = '標高・道路の形・建物：国土地理院（数値標高モデル 5mメッシュ、道路中心線、ベクトルタイル、航空写真）を加工して作成'
for bi, b in enumerate(d['bld']):   # 畳平のそのほかの建物：地図の形のまま、壁・屋根・窓を付ける（色は写真20の遠景と航空写真から [推]）
    q = np.array(b[2:]).reshape(-1, 2); w = np.ptp(q, axis=0)
    if np.hypot(*(q.mean(0) - P[-1, :2])) < 110 and b[0] > 5 and max(w) > 12: d['facade'].append([bi] + ([0x5b463a, 0x4a3a32] if b[0] > 8.5 else [0xc9b79a, RED] if b[0] > 7 else [0xb9ad98, 0x7a4638]))
json.dump(d, open(CJ, 'w'), ensure_ascii=False, separators=(',', ':')); print('長さ %.0f m、標高 %.0f → %.0f m、横道 %d、%.1f MB' % (S[d['finishIdx']], P[d['startIdx'], 2], P[d['finishIdx'], 2], len(new), os.path.getsize(CJ) / 1e6))
