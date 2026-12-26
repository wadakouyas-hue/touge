# 碓氷峠（国道18号 旧道、data/usui.json）：道幅・湖・旧線の橋とトンネル・駐車場・カーブ番号・目印を course.json に入れる（sideroads.py のあとに実行）
# 使い方: 作業フォルダで python3 town.py course.json
# 場所の元: 地理院の航空写真（seamlessphoto）の画素とベクトルタイル。めがね橋の長さ91m・高さ31m・4連は公表値。ほかの高さ・色・細かい形は [推]
import json, math, sys, numpy as np, mapbox_vector_tile as mvt
from shapely.geometry import Polygon, Point, LineString
from shapely.ops import unary_union
CJ = sys.argv[1]; d = json.load(open(CJ)); o = d['origin']; pts = d['pts']; P = np.array([p[:3] for p in pts]); n = len(P)
kx = 111320 * math.cos(math.radians(o['lat'])); ky = 110950
S = np.r_[0, np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]; S -= S[d['startIdx']]; END = float(S[d['finishIdx']])
xz = lambda lon, lat: (round((lon - o['lon']) * kx, 1), round(-(lat - o['lat']) * ky, 1))
def photo(lon0, lat1, z=18, k=1):  # 写真の左上の経度緯度 → 画素から座標（k = 写真を拡大した倍率）
    N = 2 ** z * 256; X0 = int((lon0 + 180) / 360 * N); Y0 = int((1 - math.asinh(math.tan(math.radians(lat1))) / math.pi) / 2 * N)
    return lambda x, y: xz((X0 + x / k) / N * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (Y0 + y / k) / N)))))
MG = photo(138.6976, 36.3583, 18, 2); KU = photo(138.6833, 36.3552, 18, 2); ST = photo(138.7147, 36.3558, 18, 2); TA = photo(138.7033, 36.3565, 18, 2); EK = photo(138.6840, 36.3568, 18, 2); TOP = photo(138.6440, 36.3460); L5 = photo(138.701, 36.3585, 17, 1.5 / 1.1535)
flat = lambda L: [round(float(v), 1) for p in L for v in p]
idx = lambda s: int(np.abs(S - s).argmin()); near = lambda p: int(np.hypot(P[:, 0] - p[0], P[:, 1] - p[1]).argmin()); at = lambda p: float(S[near(p)])
def side(s, off):  # 測点 s から右へ off m の所と、進む向きの角度
    i = idx(s); f = P[min(n - 1, i + 1), :2] - P[max(0, i - 1), :2]; f /= np.hypot(*f)
    return [round(float(P[i, 0] - f[1] * off), 1), round(float(P[i, 1] + f[0] * off), 1)], round(math.atan2(-f[0], -f[1]), 3)
# ---- 道幅：航空写真で、まっすぐな所の白線の間が約6m、折り返しは8〜10m。坂本側の上り口と軽井沢側は広い ----
f = np.diff(P[:, :2], axis=0); HD = np.unwrap(np.arctan2(f[:, 1], f[:, 0])); C = np.zeros(n); C[3:-3] = np.abs(HD[5:] - HD[:-5])[:n - 6] / 10
wide = np.array([np.clip((C[max(0, i - 5):i + 6].max() - 1 / 40) / (1 / 13 - 1 / 40), 0, 1) for i in range(n)]) * 2.0
W = 6.2 + wide * ((S > 500) & (S < END - 150)) + 1.6 * np.clip((560 - S) / 80, 0, 1) + 1.6 * np.clip((S - END + 160) / 80, 0, 1); W = np.convolve(np.pad(W, 8, mode='edge'), np.ones(17) / 17, 'valid')
for p, w in zip(pts, W): p[3] = round(float(w), 2)
road = unary_union([LineString(P[i:i + 11, :2]).buffer(float(W[i:i + 11].max()) / 2 + 0.8, cap_style=2) for i in range(0, n - 1, 10)])
T = d['terrain']; H = np.array(T['h']).reshape(T['nz'], T['nx']); cs = T['cell']
def ground(x, z):
    u, v = (x - T['x0']) / cs, (z - T['z0']) / cs; i, j = int(u), int(v); u -= i; v -= j
    return float((H[j, i] * (1 - u) + H[j, i + 1] * u) * (1 - v) + (H[j + 1, i] * (1 - u) + H[j + 1, i + 1] * u) * v)
def cells(p, m):
    x0, z0, x1, z1 = p.bounds
    for iz in range(max(0, int((z0 - m - T['z0']) / cs)), min(T['nz'], int((z1 + m - T['z0']) / cs) + 2)):
        for ix in range(max(0, int((x0 - m - T['x0']) / cs)), min(T['nx'], int((x1 + m - T['x0']) / cs) + 2)): yield iz, ix, Point(T['x0'] + ix * cs, T['z0'] + iz * cs)
# ---- 碓氷湖（ベクトルタイルの水域）----
N16 = 65536; tx = lambda lo: int((lo + 180) / 360 * N16); ty = lambda la: int((1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * N16); polys = []
for i in range(tx(138.700), tx(138.712) + 1):
    for j in range(ty(36.357), ty(36.350) + 1):
        for ft in mvt.decode(open(f'/tmp/vt/{i}_{j}.pbf', 'rb').read(), default_options={'y_coord_down': True}).get('WA', {'features': []})['features']:
            g = ft['geometry']; q = lambda c: xz((i + c[0] / 4096) / N16 * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (j + c[1] / 4096) / N16)))))
            for r in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']): polys.append(Polygon([q(c) for c in r[0]]).buffer(0.3))
u = unary_union(polys); lake = max(u.geoms, key=lambda p: p.area) if hasattr(u, 'geoms') else u
ring = lake.buffer(16).difference(lake.buffer(1)); ins = [H[a, b] for a, b, q in cells(lake, 16) if ring.contains(q)]; inn = [H[a, b] for a, b, q in cells(lake, 0) if lake.buffer(-12).contains(q)]; wy = round(float(np.median(inn)), 2)
for a, b, q in cells(lake, 20):
    if lake.contains(q): H[a, b] = wy - 1.8
    elif lake.distance(q) < 12: H[a, b] = max(H[a, b], wy + .25)
d['water'] = [[wy] + flat(list(Polygon(lake.exterior).buffer(5).simplify(.8).exterior.coords)[:-1])]
print('碓氷湖 %.0f m2 水面 %.1f（岸 %.1f〜）' % (lake.area, wy, min(ins)))
# ---- 舗装の広場・砂利の駐車場 ----
AS, GR = 0x77787a, 0xc3bba9; field = []
def pave(col, poly, level=False):
    p = Polygon(poly).buffer(0).difference(road)
    for q in (p.geoms if hasattr(p, 'geoms') else [p]):
        if q.area > 25: field.append([col, *flat(list(q.simplify(.3).exterior.coords)[:-1])])
    if level:  # 道の高さになじませる
        for a, b, q in cells(p, 12):
            if p.distance(q) < 9: k = 1 - p.distance(q) / 9; H[a, b] = H[a, b] * (1 - k) + (P[near((q.x, q.y)), 2] - .35) * k
LOT = [MG(*q) for q in ((845, 1010), (870, 1040), (925, 1120), (945, 1175), (905, 1215), (830, 1190), (770, 1160), (725, 1130), (725, 1095), (780, 1060))]
KUMA = [KU(*q) for q in ((345, 320), (380, 300), (440, 335), (500, 390), (505, 440), (395, 505), (360, 440), (335, 370))]
pave(AS, LOT, True); pave(GR, KUMA, True)
pave(GR, [ST(*q) for q in ((520, 290), (690, 295), (690, 345), (560, 340), (510, 345))], True)       # 上り口の食堂の前
pave(GR, [TA(*q) for q in ((1080, 520), (1190, 520), (1300, 520), (1300, 600), (1150, 580))], True)   # ドライブインの前
pave(AS, [TOP(*q) for q in ((945, 375), (1130, 375), (1090, 405), (1025, 420), (1010, 460), (905, 470), (930, 400))], True)  # 峠のバスの車庫
pave(AS, [TOP(*q) for q in ((560, 360), (780, 370), (820, 380), (740, 405), (700, 408), (640, 388))], True)
i0, i1 = idx(2516), idx(2566)  # めがね橋の南の歩道のたまり：道の右 6m までを道の高さにならす
for a, b, q in cells(Polygon([*[side(s, 0)[0] for s in range(2516, 2567, 5)], *[side(s, 9)[0] for s in range(2566, 2515, -5)]]).buffer(0), 3):
    i = i0 + int(np.hypot(P[i0:i1, 0] - q.x, P[i0:i1, 1] - q.y).argmin()); H[a, b] = min(H[a, b], P[i, 2] - .2 + max(0, math.dist(P[i, :2], (q.x, q.y)) - 8) * .5)
d['field'] = field
paint = lambda L: [[0xe9e9e4, .14, *a, *b] for a, b in L]
def rows(Q, x0, y0, x1, y1, m, dx, dy): return [(Q(x0 + (x1 - x0) * k / m, y0 + (y1 - y0) * k / m), Q(x0 + (x1 - x0) * k / m + dx, y0 + (y1 - y0) * k / m + dy)) for k in range(m + 1)]
d['track'] = paint(rows(MG, 860, 1050, 930, 1165, 10, -18, 12) + rows(MG, 830, 1190, 900, 1212, 6, 6, -22))
box = []
car = lambda Q, x, y, c, yaw: [[c, *Q(x, y), 1.7, .85, 4.2, yaw], [0x3a4148, *Q(x, y), 1.5, 1.4, 2.2, yaw]]
for q in ((MG, 858, 1064, 0xe9e9e6, 1.0), (MG, 875, 1082, 0x44505c, 1.0), (MG, 910, 1196, 0xf0f0ee, .3), (KU, 370, 340, 0xc9ccd0, .4), (KU, 385, 352, 0x7a2f2c, .4), (ST, 595, 300, 0xe9e9e6, 0), (TA, 1130, 545, 0xf0f0ee, 1.2)): box += car(*q)
for x, y in ((965, 392), (950, 412), (935, 455), (952, 458), (970, 455), (1000, 440)): box.append([0xf1f1ee if x % 2 else 0xe4e9ee, *TOP(x, y), 2.4, 3.0, 9, 1.5 if x in (965, 950) else .3])  # 車庫のバス
hut = [[*MG(797, 1148), -.5, 9, 6.5, 3.0, 0xd9d3c4, 0x7d858c, 1]]       # めがね橋駐車場の公衆トイレ
# ---- 旧線（アプトの道）：地理院の道の線（tiles.py の rcl.json を apt.json に並べた物）から。トンネル = 2724 ----
RAIL = [[*xz(a, b), c] for a, b, c in json.load(open('apt.json'))]; RAIL = np.array(RAIL); rs = np.r_[0, np.cumsum(np.hypot(*np.diff(RAIL[:, :2], axis=0).T))]
XZ = lambda s: (float(np.interp(s, rs, RAIL[:, 0])), float(np.interp(s, rs, RAIL[:, 1])))
# 線路の高さ：地上の区間の標高（谷の橋では地面が低い）を結ぶ。勾配は最大 66.7‰（アプト式の区間、公表値）
KEY = [(0, 479.4), (137, 488.0), (261, 493.7), (469, 507.5), (594, 513.4), (748, 522.2), (889, 531.8), (1028, 541.6), (1222, 554.1), (1355, 563.0), (1466, 570.5), (1553, 576.2), (1723, 588.4), (1974, 605.0), (2067, 610.0), (2624, 647.0), (2817, 659.9), (2952, 668.6), (3125, 680.2), (3262, 687.6), (3329, 689.5)]
RY = lambda s: float(np.interp(s, *zip(*KEY)))
tun = []; i = 0
while i < len(RAIL) - 1:
    if RAIL[i, 2] in (2724, 2722):
        j = i
        while j < len(RAIL) - 1 and RAIL[j, 2] in (2724, 2722): j += 1
        tun.append((rs[i], rs[j])); i = j
    i += 1
print('旧線のトンネル', [(round(a), round(b)) for a, b in tun])
MEG = (MG(75, 205), MG(410, 95))  # めがね橋（写真の西の端・東の端）
# 橋 [x0, z0, 高さ0, x1, z1, 高さ1, アーチの数]：めがね橋（第三橋梁）と、木の間に見える小さな橋
br = [[*MEG[1], 605.0, *MEG[0], 610.0, 4]]
for s0, s1, k in ((1551, 1583, 1), (2634, 2680, 1), (2800, 2834, 1), (2926, 2978, 1), (3102, 3148, 1)): br.append([*[round(v, 1) for v in XZ(s0)], round(RY(s0), 1), *[round(v, 1) for v in XZ(s1)], round(RY(s1), 1), k])
d['brick'] = [[round(v, 1) for v in q] for q in br]
# レンガの坑口 [x, z, 高さ, 向き（中へ入る向き）]
por = []
for a, b in tun:
    if a < 200: continue  # 高速道路の下をくぐる短い箱形の物（旧線のトンネルではない）
    for s, e in ((a, a + 6), (b, b - 6)):
        (x, z), (x1, z1) = XZ(s), XZ(e); por.append([round(x, 1), round(z, 1), round(RY(s), 1), round(math.atan2(-(x1 - x), -(z1 - z)), 3)])
(ax, az), (bx, bz) = MEG[1], MEG[0]; L = math.hypot(bx - ax, bz - az); ux, uz = (bx - ax) / L, (bz - az) / L
por = [p for p in por if min(math.dist(p[:2], MEG[0]), math.dist(p[:2], MEG[1])) > 30]
por += [[round(ax - ux * 13, 1), round(az - uz * 13, 1), 604.3, round(math.atan2(ux, uz), 3)], [round(bx + ux * 9, 1), round(bz + uz * 9, 1), 610.4, round(math.atan2(-ux, -uz), 3)]]
d['portal'] = por
for i in range(len(RAIL) - 1):  # 地上の区間は、遊歩道の砂利の道
    if RAIL[i, 2] not in (2724, 2722, 2723) and np.hypot(*(RAIL[i + 1, :2] - RAIL[i, :2])) > 1 and min(math.dist(RAIL[i + j, :2], m) for j in (0, 1) for m in MEG) > 14: d['track'].append([0xc9c1ae, 2.4, *flat([RAIL[i, :2], RAIL[i + 1, :2]])])
# 熊ノ平の駅の跡：4本の線路（[色, 幅, 点…]）と架線の柱、変電所
KR = [EK(*q) for q in ((0, 770), (150, 690), (300, 630), (450, 585), (600, 543), (720, 505), (905, 445))]
def shift(L, w):
    r = []
    for i, p in enumerate(L):
        a, b = L[max(0, i - 1)], L[min(len(L) - 1, i + 1)]; l = math.dist(a, b); r.append((p[0] - (b[1] - a[1]) / l * w, p[1] + (b[0] - a[0]) / l * w))
    return r
d['railyard'] = [flat(shift(KR, w)) for w in (-7, -2.5, 2.5, 7)]
d['track'] = [[0x8d8272, 21, *a, *b] for a, b in zip(KR, KR[1:])] + d['track']
hut += [[*EK(365, 662), .4, 5, 4, 2.6, 0x8a97a0, 0x8f9ea8], [*EK(285, 700), .4, 5, 5, 2.8, 0xbdb8aa, 0xdedcd2]]
# ---- 上り口の町・ドライブイン・峠の建物の色 ----
B_ = d['bld']; poly = [Polygon(list(zip(b[2::2], b[3::2]))) for b in B_]; d['facade'] = []
def paintB(p, h, wc, rc):
    k = min(range(len(B_)), key=lambda j: poly[j].distance(Point(p)))
    if poly[k].distance(Point(p)) > 9: print('建物なし', p); return
    B_[k][0] = h; B_[k][1] = 3102; d['facade'].append([k, wc, rc])
paintB(ST(640, 230), 5.5, 0xe9e2d2, 0xb8442f); paintB(ST(840, 435), 5, 0xd8d2c4, 0x8f8b86); paintB(ST(395, 865), 5, 0xcfc8b8, 0xa85a52); paintB(L5(685, 500), 5, 0xe2d8c4, 0xa4473c); paintB(EK(640, 640), 9, 0xb3aa9a, 0x6f6a62)
# ---- 碓氷湖の橋（写真の茶色の橋・赤い橋）と坂本ダム [x0,z0,x1,z1,幅,色] ----
lk = lambda x, y: L5(x, y)
d['deck'] = [[*lk(328, 625), *lk(258, 815), 3.2, 0x7d5a48, round(wy + 6, 1)], [*lk(568, 905), *lk(608, 928), 2.6, 0xb0503c, round(wy + 5, 1)], [*lk(655, 660), *lk(685, 635), 3, 0xcfc7b4, round(wy + .8, 1)], [*lk(855, 735), *lk(792, 815), 5, 0xa8866c, round(wy + 3.5, 1)]]
d['pylon'] = [[*lk(1328, 95), 70], [*lk(1345, 975), 70]]
# ---- カーブ番号の標識（C-1〜C-184。実際は184か所）。向きの変わる所を数え、同じ数になるように小さな曲がりを選んで番号を付けた [推] ----
s_ = np.arange(6, END, 2.); th = np.interp(s_, S[:-1], np.convolve(np.pad(HD, 4, mode='edge'), np.ones(9) / 9, 'valid')); k_ = np.gradient(th) / 2; runs = []; i = 0
while i < len(k_):
    j = i
    while j < len(k_) and (k_[j] > 0) == (k_[i] > 0): j += 1
    q = np.abs(k_[i:j]); cuts = [i]  # 同じ向きに続けて2つ曲がる所は、間のゆるい所で分ける
    for m in range(4, len(q) - 4):
        if q[m] == q[max(0, m - 4):m + 5].min() and q[m] < .72 * min(q[cuts[-1] - i:m].max(), q[m + 1:].max()): cuts.append(i + m)
    for u, v in zip(cuts, cuts[1:] + [j]): runs.append((abs(th[min(v, len(th) - 1)] - th[u]), s_[u], s_[v - 1], 1 if k_[i] > 0 else -1))
    i = j
runs = sorted(sorted(runs, reverse=True)[:184], key=lambda r: r[1]); print('カーブ %d、いちばん小さい向きの変化 %.0f 度' % (len(runs), math.degrees(min(r[0] for r in runs))))
d['curveNo'] = []
for k, (t, s0, s1, sg) in enumerate(runs):  # 曲がりの外側に立てる
    d['curveNo'].append([round((s0 + s1) / 2, 1), -sg])
for nm, p in (('めがね橋', MG(270, 250)), ('めがね橋駐車場', MG(750, 1040)), ('熊ノ平', KU(370, 275)), ('ドライブイン', TA(1190, 498))): print(nm, 'の測点 %.0f、カーブ C-%d' % (at(p), sum(r[1] < at(p) for r in runs)))
# ---- 横断歩道・看板 ----
d['zebra'] = [round(at(MG(270, 250)) - 1.5, 1)]
def sign(s, off, name): (x, z), y = side(s, off); return [x, z, y, name]
d['passSign'] = [sign(END - 6, W[idx(END)] / 2 + 3, '碓氷峠'), sign(at(MG(330, 228)) - 8, -(W[idx(at(MG(330, 228)))] / 2 + 2.6), 'めがね橋'), [*KU(415, 330), .6, '熊ノ平'], sign(at(TA(1190, 498)) - 260, W[0] / 2 + 3, '碓氷湖')]
d['hut'] = hut; d['boxes'] = box
# ---- 木を置かない所・減らす所 ----
c0 = lambda L: tuple(np.mean(np.array(L), 0)); mid = ((ax + bx) / 2, (az + bz) / 2)
d['yard'] = [[*c0(LOT), 25], [*c0(KUMA), 24], [*MG(797, 1148), 9], [*ST(610, 260), 20], [*TA(1190, 560), 17], [*TOP(1000, 415), 28]]
d['open'] = [[ax + (bx - ax) * k, az + (bz - az) * k, 11] for k in (0, .2, .4, .6, .8, 1)] + [[*MG(255 + k * 3, 215 - k * 35), 12] for k in (0, 1, 2)] + [[*MG(200, 200), 13], [*MG(330, 160), 13], [*MG(330, 190), 13]]
for q in d['brick'][1:]: d['open'].append([(q[0] + q[3]) / 2, (q[1] + q[4]) / 2, 10])
for p in KR: d['open'].append([*p, 15])
d['open'] += [[*EK(640, 640), 15], [*EK(570, 660), 13]] + [[x, z, 10] for x, z, _ in d['pylon']]
for q in range(2380, 2580, 25):  # 道から、めがね橋を見上げる所の木を除く
    (qx, qz), _ = side(q, 0)
    for f in (.08, .3, .6):
        for e in (.2, .5, .8): d['open'].append([qx + (ax + (bx - ax) * e - qx) * f, qz + (az + (bz - az) * e - qz) * f, 9])
d['open'] = [[round(float(v), 1) for v in q] for q in d['open']]
d['thin'] = [[*lk(430, 600), 60, .12], [*lk(560, 575), 50, .15], [*lk(700, 575), 45, .15]]  # 湖の上：木の間から水面が見えるように
s0, s1 = at(MG(845, 985)), at(MG(700, 1130)); k0, k1 = sorted((at(KU(505, 420)), at(KU(330, 440))))
g = lambda a, b, sd: [round(a, 1), round(b, 1), sd]
d['noRail'] = [g(min(s0, s1) - 4, max(s0, s1) + 4, 0), g(k0, k1, 0), g(at(MG(395, 212)) - 4, at(MG(250, 300)) + 4, 1), g(-400, 330, 0), g(-400, 330, 1), g(END - 20, END + 700, 0), g(END - 20, END + 700, 1)]
d['noWall'] = [[round(at(MG(395, 212)) - 6, 1), 2566]]
d['roughZones'] = [[round(k1 + 200), round(END - 700), .25, .3, .5]]  # 熊ノ平から上は、少し荒れた舗装 [推]
# ---- 実際の景観に合わせた所（yas の写真4枚、2026-12-26。公開しない）。場所は写真の地図から ----
d['look'] = {
    'centerWhite': [[2462, 2524]],            # 中央線：ほかはオレンジの実線、横断歩道の前後は白
    'brown': [[2384, 2580]],                  # 茶色の柵・ガードレール
    'apron': [[2520, 2562, 1, 4.6]], 'busStop': [[2556, 1, 1.5]],
    'diamond': [[2444, -1], [2468, -1], [2526, 1], [2550, 1]],  # この先に横断歩道 [間隔は推]
    'grassy': [[-1478, -640, 15], [-1492, -648, 16], [-1470, -654, 12]],  # めがね橋の西の足もとの草の斜面
}
d['clear'] = [[*side(s, 6)[0], *side(s + 10, 6)[0], 5] for s in (2516, 2526, 2536, 2546, 2556)]  # 歩道のたまりの上には木を置かない
d['open'] += [[-1478, -640, 13], [-1490, -646, 14]]; d['stops'] = [[2490.5, -1], [2502, 1]]
d['skip'] = 20  # 自動復帰：折り返しの内側を突っ切った近道を見分ける番号のとび（2m ごと）
d['noPole'] = [[600, round(END - 100)]]  # 山の中は電柱なし [推]
# 横道のうち、直す前の地図の国道の線（今の道のすぐ横に二重に出る）と、旧線の遊歩道（track で描く）を取る
O = [LineString([xz(*q) for q in json.load(open('path0.json'))]).buffer(3), LineString(RAIL[:, :2]).buffer(4)]; new = []; cut = 0
for q in d['side']:
    pt = list(zip(q[1::2], q[2::2])); run = [pt[0]]
    for u, v in zip(pt, pt[1:]):
        if any(b.contains(LineString([u, v])) for b in O): cut += 1; new += [[q[0], *flat(run)]] if len(run) > 1 else []; run = [v]
        else: run.append(v)
    if len(run) > 1: new.append([q[0], *flat(run)])
d['side'] = new; print('横道から外した線 %d' % cut)
T['h'] = [round(float(v), 1) for v in H.ravel()]
d['id'] = 'usui_r18'; d['name'] = '碓氷峠（国道18号 旧道）'
d['attribution'] = '標高・道路の形・建物：国土地理院（数値標高モデル 5mメッシュ、道路中心線、ベクトルタイル、航空写真）を加工して作成'
json.dump(d, open(CJ, 'w'), ensure_ascii=False, separators=(',', ':')); print('長さ %.0f m、標高 %.0f → %.0f m' % (END, P[d['startIdx'], 2], P[d['finishIdx'], 2]))
