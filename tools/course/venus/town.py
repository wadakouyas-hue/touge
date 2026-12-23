# ビーナスライン 霧ヶ峰→白樺湖：道幅・湖・建物・駐車場・目印を course.json に入れる（sideroads.py のあとに実行）
# 使い方: 作業フォルダで python3 town.py course.json
# 場所の元: 地理院の航空写真（seamlessphoto z18）の画素を読んだ。高さ・色・細かい形は [推]
import json, math, os, sys, urllib.request, numpy as np, mapbox_vector_tile as mvt
from shapely.geometry import Polygon, Point, LineString
from shapely.ops import unary_union
CJ = sys.argv[1]; d = json.load(open(CJ)); o = d['origin']; pts = d['pts']; P = np.array([p[:3] for p in pts]); n = len(P)
kx = 111320 * math.cos(math.radians(o['lat'])); ky = 110950
S = np.r_[0, np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]; S -= S[d['startIdx']]; END = float(S[d['finishIdx']])
xz = lambda lon, lat: (round((lon - o['lon']) * kx, 1), round(-(lat - o['lat']) * ky, 1))
def photo(lon0, lat1, z=18):  # 写真の左上の経度緯度 → 画素から座標
    N = 2 ** z * 256; X0 = int((lon0 + 180) / 360 * N); Y0 = int((1 - math.asinh(math.tan(math.radians(lat1))) / math.pi) / 2 * N)
    return lambda x, y: xz((X0 + x) / N * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (Y0 + y) / N)))))
A = photo(138.166, 36.0986); K = photo(138.1852, 36.105); F = photo(138.1835, 36.0942); R = photo(138.2085, 36.1035); O = photo(138.2325, 36.1115); G = photo(138.2375, 36.1128)
flat = lambda L: [round(float(v), 1) for p in L for v in p]
idx = lambda s: int(np.abs(S - s).argmin())
def side(s, off):  # 測点 s から右へ off m の所と、進む向きの角度
    i = idx(s); f = P[min(n - 1, i + 1), :2] - P[max(0, i - 1), :2]; f /= np.hypot(*f)
    return [round(float(P[i, 0] - f[1] * off), 1), round(float(P[i, 1] + f[0] * off), 1)], round(math.atan2(-f[0], -f[1]), 3)
# 道幅 [推]：草原の道 7.0m、折り返し +1.5m、霧ヶ峰の交差点（右折の車線）と白樺湖の町は広い
f = np.diff(P[:, :2], axis=0); a = np.unwrap(np.arctan2(f[:, 1], f[:, 0])); C = np.zeros(n); C[3:-3] = np.abs(a[5:] - a[:-5])[:n - 6] / 10
wide = np.array([np.clip((C[max(0, i - 5):i + 6].max() - 1 / 45) / (1 / 16 - 1 / 45), 0, 1) for i in range(n)]) * 1.5
W = 7.0 + wide * ((S > 300) & (S < 11000)) + 1.8 * np.clip((330 - S) / 80, 0, 1) + 1.8 * np.clip((S - 11150) / 80, 0, 1); W = np.convolve(np.pad(W, 8, mode='edge'), np.ones(17) / 17, 'valid')
for p, w in zip(pts, W): p[3] = round(float(w), 2)
road = unary_union([LineString(P[i:i + 11, :2]).buffer(float(W[i:i + 11].max()) / 2 + 0.8, cap_style=2) for i in range(0, n - 1, 10)])
T = d['terrain']; H = np.array(T['h']).reshape(T['nz'], T['nx']); cs = T['cell']
def cells(p, m):
    x0, z0, x1, z1 = p.bounds
    for iz in range(max(0, int((z0 - m - T['z0']) / cs)), min(T['nz'], int((z1 + m - T['z0']) / cs) + 2)):
        for ix in range(max(0, int((x0 - m - T['x0']) / cs)), min(T['nx'], int((x1 + m - T['x0']) / cs) + 2)): yield iz, ix, Point(T['x0'] + ix * cs, T['z0'] + iz * cs)
# ---- 白樺湖と池（ベクトルタイルの水域）----
N16 = 65536; tx = lambda lo: int((lo + 180) / 360 * N16); ty = lambda la: int((1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * N16); polys = []
for i in range(tx(138.226), tx(138.244) + 1):
    for j in range(ty(36.1125), ty(36.097) + 1):
        f_ = f'/tmp/vt/{i}_{j}.pbf'
        if not os.path.exists(f_): open(f_, 'wb').write(urllib.request.urlopen(f'https://cyberjapandata.gsi.go.jp/xyz/optimal_bvmap-v1/16/{i}/{j}.pbf', timeout=20).read())
        for ft in mvt.decode(open(f_, 'rb').read(), default_options={'y_coord_down': True}).get('WA', {'features': []})['features']:
            g = ft['geometry']; q = lambda c: xz((i + c[0] / 4096) / N16 * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (j + c[1] / 4096) / N16)))))
            for r in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']): polys.append(Polygon([q(c) for c in r[0]], [[q(c) for c in h] for h in r[1:] if len(h) > 3]).buffer(0.3))
u = unary_union(polys); d['water'] = []; lakes = []
for p in (u.geoms if hasattr(u, 'geoms') else [u]):
    if p.area < 1500 or 4 * math.pi * p.area / Polygon(p.exterior).length ** 2 < .1: continue
    p = Polygon(p.exterior).simplify(1.0) if p.area < 20000 else Polygon(p.exterior, [h for h in p.interiors if Polygon(h).area > 600]).simplify(1.0)
    ring = p.buffer(16).difference(p.buffer(1)); ins = [H[a, b] for a, b, q in cells(p, 16) if ring.contains(q)]; y = float(np.percentile(ins, 20))
    for a, b, q in cells(p, 20):
        if p.contains(q): H[a, b] = y - 1.8
        elif p.distance(q) < 14: H[a, b] = max(H[a, b], y + .25)
    d['water'].append([round(y, 2)] + flat(list(Polygon(p.exterior).buffer(7).simplify(.8).exterior.coords)[:-1])); lakes.append(p)
    print('池 %.0f m2 水面 %.1f 島 %d' % (p.area, y, len(p.interiors)))
# ---- 駐車場（舗装 0x77787a、砂利 0xa39c8c）。道と重ならないよう道の幅を引く。地面は道の高さになじませる ----
AS, GR = 0x77787a, 0xa39c8c; field = []; lots = []
def pave(col, poly, level=None):
    p = Polygon(poly).buffer(0).difference(road)
    for q in (p.geoms if hasattr(p, 'geoms') else [p]):
        if q.area > 25: field.append([col, *flat(list(q.simplify(.3).exterior.coords)[:-1])]); lots.append(q)
    if level is not None:
        for a, b, q in cells(p, 12):
            if p.distance(q) < 9 : i = int(np.hypot(P[:, 0] - q.x, P[:, 1] - q.y).argmin()); k = min(1, max(0, 1 - p.distance(q) / 9)); H[a, b] = H[a, b] * (1 - k) + (P[i, 2] - .35) * k
def strip(col, s0, s1, w, sd):  # 道ぞいの細長い待避所
    m = max(4, int((s1 - s0) / 4)); L = [side(s0 + (s1 - s0) * k / m, sd * 2)[0] for k in range(m + 1)]
    pave(col, L + [side(s0 + (s1 - s0) * k / m, sd * (W[idx(s0)] / 2 + w * min(1, 3 * k / m + .15, 3 * (m - k) / m + .15)))[0] for k in range(m, -1, -1)], True)
pave(AS, [A(*q) for q in ((205, 62), (280, 85), (275, 125), (270, 180), (375, 215), (400, 170), (490, 165), (485, 270), (440, 300), (400, 312), (335, 318), (270, 318), (205, 330), (180, 280), (190, 190))])
pave(0xb4b0a6, [A(*q) for q in ((150, 272), (200, 280), (205, 335), (145, 348))])
pave(AS, [K(*q) for q in ((275, 262), (430, 215), (465, 185), (520, 190), (525, 230), (480, 262), (400, 275), (300, 310))], True)
pave(AS, [K(*q) for q in ((295, 325), (410, 285), (520, 280), (590, 345), (590, 390), (510, 365), (410, 320), (315, 348))], True)
pave(AS, [F(*q) for q in ((195, 280), (300, 310), (385, 345), (370, 380), (345, 408), (250, 385), (190, 350))], True)
pave(AS, [R(*q) for q in ((790, 1010 - 650), (850, 1050 - 650), (950, 1080 - 650), (1020, 1110 - 650), (960, 1160 - 650), (900, 1190 - 650), (850, 1200 - 650), (780, 1195 - 650), (740, 1160 - 650))])
pave(AS, [R(*q) for q in ((690, 1330 - 650), (770, 1270 - 650), (830, 1260 - 650), (870, 1310 - 650), (820, 1440 - 650), (780, 1500 - 650), (690, 1470 - 650), (740, 1350 - 650))])
pave(AS, [G(*q) for q in ((640, 235), (770, 330), (880, 440), (930, 510), (780, 410), (620, 300))])
pave(AS, [G(*q) for q in ((500, 420), (590, 340), (640, 372), (780, 470), (870, 530), (900, 570), (840, 680), (770, 700), (850, 600), (780, 520), (650, 400), (590, 385), (520, 450))])
pave(AS, [G(*q) for q in ((930, 620), (1010, 610), (1020, 680), (990, 770), (940, 790), (930, 700))])
for col, l0, l1, w, sd in ((GR, 3705, 3830, 9, 1), (GR, 3860, 3950, 8, 1), (AS, 5052, 5112, 26, 1), (GR, 5355, 5412, 9, -1), (GR, 5300, 5350, 7, 1), (GR, 5480, 5560, 8, 1), (AS, 5700, 5765, 5, -1), (AS, 5795, 5865, 11, 1), (AS, 5985, 6040, 22, 1), (GR, 6165, 6200, 9, -1),
                           (AS, 6590, 6650, 9, 1), (AS, 6600, 6660, 9, -1), (AS, 7985, 8015, 13, -1), (AS, 9285, 9335, 14, 1), (GR, 9500, 9600, 16, 1), (AS, 11800, 11830, 6, -1)): strip(col, l0 - 471, l1 - 471, w, sd)
d['field'] = field
d['track'] = [[0xb9a98a, 2.2, *a, *b] for L in ([A(502, 272), A(560, 250), A(690, 195), A(839, 162)], [A(560, 250), A(620, 180), A(720, 70)], [K(530, 200), K(480, 100), K(430, 80)], [K(560, 95), K(700, 160), K(790, 260)], [K(560, 95), K(470, 80), K(230, 60)], [K(600, 295), K(700, 308), K(790, 320)]) for a, b in zip(L, L[1:])]
# 駐車の区切り線と止まっている車
def rows(Q, x0, y0, x1, y1, m, dx, dy, cars):
    for k in range(m + 1):
        x, y = x0 + (x1 - x0) * k / m, y0 + (y1 - y0) * k / m; d['track'].append([0xe9e9e4, .14, *Q(x, y), *Q(x + dx, y + dy)])
        if k < m and k in cars:
            u_, v_ = Q(x + dx / 2 + (x1 - x0) / m / 2, y + dy / 2 + (y1 - y0) / m / 2); a_, b_ = Q(0, 0), Q(dx, dy); yw = round(math.atan2(-(b_[0] - a_[0]), -(b_[1] - a_[1])), 2); c = (0xe9e9e6, 0xc9ccd0, 0x44505c, 0xf0f0ee, 0x7a2f2c, 0x2f4a6b)[(k * 7 + int(x0)) % 6]
            boxes.extend([[c, u_, v_, 1.7, .85, 4.2, yw], [0x3a4148, u_, v_, 1.5, 1.4, 2.2, yw]])
boxes = []
rows(A, 290, 205, 370, 235, 14, -3, 11, {1, 2, 5, 8, 9}); rows(A, 402, 180, 390, 290, 18, 10, 3, {0, 3, 4, 9}); rows(A, 440, 180, 428, 290, 18, 10, 3, {2, 6, 7}); rows(A, 215, 80, 200, 160, 14, 10, 3, {4})
rows(K, 330, 240, 460, 212, 22, 3, 10, {2, 3, 6, 9, 10, 14, 18}); rows(K, 330, 262, 440, 238, 19, 3, 10, {5, 6, 12}); rows(F, 205, 300, 260, 316, 9, -3, 11, {1, 5, 6}); rows(F, 285, 395, 345, 408, 10, 3, -11, {3, 7})
rows(R, 835, 420, 890, 460, 11, -7, 9, {0, 1, 2, 4, 5, 8, 10}); rows(R, 880, 430, 935, 470, 11, -7, 9, {1, 3, 4, 7, 9}); rows(R, 765, 640, 720, 780, 24, 11, 4, set(range(0, 24, 2)) | {5, 11}); rows(R, 800, 650, 755, 790, 24, 11, 4, {1, 2, 5, 9, 12, 13, 18, 21})
rows(G, 690, 270, 860, 400, 32, -8, 10, {2, 3, 7, 11, 12, 18, 25, 26}); rows(G, 940, 640, 942, 770, 22, 11, 0, {1, 2, 4, 7, 8, 9, 13, 16, 17})
d['boxes'] = boxes
# ---- 建物：地図のタイルの境目で2つに切れた建物をつなぐ。目立つ建物は写真の色に ----
B_ = []; pol = [Polygon(list(zip(b[2::2], b[3::2]))).buffer(0) for b in d['bld']]; used = set()
for i, b in enumerate(d['bld']):
    if i in used: continue
    m = pol[i]; h = b[0]; ch = True
    while ch:
        ch = False
        for j in range(i + 1, len(pol)):
            if j not in used and m.intersection(pol[j]).area > .15 * min(m.area, pol[j].area): m = m.union(pol[j]); h = max(h, d['bld'][j][0]); used.add(j); ch = True
    if m.geom_type != 'Polygon': m = max(m.geoms, key=lambda q: q.area)
    B_.append([h, b[1], *flat(list(m.simplify(.4).exterior.coords)[:-1])])
print('建物 %d → %d' % (len(d['bld']), len(B_))); d['bld'] = B_
def find(p):
    k = min(range(len(B_)), key=lambda j: Polygon(list(zip(B_[j][2::2], B_[j][3::2]))).distance(Point(p))); assert Polygon(list(zip(B_[k][2::2], B_[k][3::2]))).distance(Point(p)) < 8, p; return k
d['facade'] = []
for p, h, wc, rc in ((A(330, 165), 7, 0xe9e2d2, 0x9c3a35), (A(215, 230), 5.5, 0xe6e3da, 0xdfe1e0), (A(445, 62), 6, 0xb9a58a, 0x54705f), (A(268, 295), 3.4, 0xe9e6dc, 0x3a6ea5),
                     (K(400, 178), 6.5, 0xd9cdb8, 0x3f7fae), (K(572, 222), 6.5, 0xc9b79a, 0x9a4a44), (F(425, 383), 4, 0x7d6048, 0x4d4a44),
                     (R(780, 420), 10, 0xd8d0c0, 0x4a4e52), (R(1050, 490), 13, 0xefe6d6, 0xc4674f), (R(893, 525), 6, 0xefeee8, 0xeef0f0), (R(953, 545), 7, 0xcfc4b0, 0x4b4f50), (R(840, 800), 8, 0xc7b89f, 0x4b5257), (R(640, 780), 9, 0xe5dccb, 0x4f5a5c),
                     (O(530, 510), 9, 0xe8dfd2, 0xa06a62), (O(400, 630), 13, 0xe8e0d6, 0xb5606a), (G(960, 430), 13, 0xcdbfa8, 0x565453), (G(850, 370), 8, 0xe4dccb, 0x77706c), (G(1060, 435), 15, 0xc2ad92, 0x5a5552), (G(1150, 340), 20, 0xb79c80, 0x57504c),
                     (G(1050, 700), 22, 0x9a7d66, 0x8f8e8b), (G(1180, 730), 18, 0xa88a70, 0x4e4a48), (G(770, 750), 7, 0xe6e6e2, 0x83888b), (G(400, 520), 5, 0xd9dad6, 0xa9adb0), (G(840, 527), 4.5, 0xeef0ee, 0x6c7072)):
    k = find(p); B_[k][0] = h; B_[k][1] = 3102; d['facade'].append([k, wc, rc])
ex, ez = K(500, 45); B_[find((ex, ez))][0] = 6.5  # 車山肩の山小屋
# ---- 植生：地図記号。地図では荒地でも、写真で林になっている別荘地と湖の西は広葉樹に ----
ov = lambda x, y: photo(138.157, 36.1165, 15)(x * 2167 / 2000, y * 822 / 759)
wood = Polygon([ov(*q) for q in ((790, 600), (835, 590), (858, 512), (915, 502), (945, 547), (985, 564), (1020, 527), (1070, 522), (1085, 552), (1120, 537), (1168, 455), (1195, 430), (1210, 440), (1240, 480), (1252, 537), (1350, 547), (1375, 480), (1335, 400), (1370, 372), (1450, 322), (1500, 330), (1560, 300), (1580, 330), (1540, 400), (1470, 480), (1420, 650), (1000, 700), (800, 700))])
chg = 0
for v in d['veg']:
    if v[0] in (6326, 6327) and wood.contains(Point(v[1], v[2])): v[0] = 6321; chg += 1
x0, z0, x1, z1 = wood.bounds
for x in np.arange(x0, x1, 110):
    for z in np.arange(z0, z1, 110):
        if wood.contains(Point(x, z)) and min(math.dist((x, z), v[1:]) for v in d['veg']) > 70: d['veg'].append([6321, round(float(x), 1), round(float(z), 1)])
for q in ((560, 480), (640, 460), (770, 680), (640, 690)): d['veg'].append([6321, *photo(138.1677, 36.1015)(*q)])  # 霧ヶ峰の東の小さな林
print('荒地を広葉樹に変えた記号 %d、記号 %d' % (chg, len(d['veg'])))
for s in range(2400, 3130, 35):  # 車山肩：林は道の内側（右）だけで、左と駐車場のまわりは草原
    for off in (-22, -70, -130): d['veg'].append([6327, *side(s, off)[0]])
for s in range(2420, 2640, 25): d['veg'].append([6327, *side(s, 28)[0]])
for s in range(2700, 3120, 30):  # その内側の針葉樹の林
    for off in (24, 70, 130): d['veg'].append([6322, *side(s, off)[0]])
for s in range(11200, 11760, 40): d['veg'].append([6321, *side(s, 22)[0]])  # 大門峠から池の平：道の南は明るい林
d['thin'] = [[*side(s, -30)[0], 34, .06] for s in range(11640, 11930, 25)] + [[*side(s, -46)[0], 41, .02] for s in range(2650, 3150, 25)]  # 池の平：道の北は駐車場
d['noWall'] = [[0, 4720], [7950, 10950]]  # 草の斜面のままの区間 [推]
# 路面（yas 2026-12-23「うねりとひび割れもっと多くしていい」）：全体を荒らし、3つの区間はさらに強く [推]。群サイのうねり = 1
d['roughZones'] = [[-460, round(END + 340), .5, .6, .3], [1050, 2250, .9, .85, .3], [4750, 7100, .9, .85, .3], [8500, 9750, .9, .85, .3]]
d['meadow'] = True; d['birch'] = [[4600, 11962]]
# ---- 目印 ----
h_at = lambda q: float(H[int(round((q[1] - T['z0']) / cs)), int(round((q[0] - T['x0']) / cs))])
M = photo(138.1677, 36.1015); path = [M(*q) for q in ((310, 850), (430, 710), (500, 630), (560, 545), (640, 410), (715, 352), (800, 380), (870, 320), (900, 190))]
print('霧鐘塔の候補の高さ', [round(h_at(q)) for q in path]); bell = min(path, key=lambda q: abs(h_at(q) - 1684)); d['bell'] = [*bell, side(-20, 0)[1]]
d['dome'] = [*xz(138.19700, 36.10308)]
Bp = photo(138.183, 36.105, 17); b = lambda x, y: Bp(x * 1.165, y * 1.165); c_ = photo(138.206, 36.107, 17)
d['lift'] = [[*c_(565, 640), *b(1560, 308)], [*b(1525, 300), *b(1260, 190)]]
d['tower'] = [*G(948, 622)]
j = int(np.hypot(*(P[:, :2] - A(498, 330)).T).argmin()); sJ = float(S[j]); j2 = int(np.hypot(*(P[:, :2] - O(345, 330)).T).argmin()); sO = float(S[j2]); sg = []
for s, off, back, col in ((sO + 9, -1, 0, 'g'), (sO - 9, 1, math.pi, 'g')):
    p, y = side(s, off * (W[idx(s)] / 2 + 1.3)); sg.append([*p, round(y + back, 3), 4.6, col])
d['signals'] = sg; d['zebra'] = [round(float(S[np.hypot(*(P[:, :2] - A(362, 312)).T).argmin()]), 1)]; d['stops'] = [[round(sO - 13, 1), -1], [round(sO + 13, 1), 1]]
sF = 4530 - 471
d['passSign'] = [[*side(70, 11)[0], round(side(70, 0)[1], 3), '霧ヶ峰'], [*side(2478, 8)[0], round(side(2478, 0)[1], 3), '車山肩'], [*side(sF - 62, 8)[0], round(side(sF - 62, 0)[1], 3), '富士見台'], [*side(7700, -9)[0], round(side(7700, 0)[1], 3), '車山高原'], [*side(sO + 30, 9)[0], round(side(sO + 30, 0)[1], 3), '白樺湖']]
d['bench'] = [[*q, 0] for q in (F(210, 372), F(262, 397), F(300, 402))]
d['noPole'] = [[60, 7650], [8000, 10900]]  # 草原の区間は電柱なし [推]
g = lambda a_, b_: [round(a_, 1), round(b_, 1)]
d['noRail'] = [[*g(-160, 130), 0], [*g(20, 110), 1], [*g(2440, 2640), 0], [*g(2440, 2680), 1], [*g(sF - 60, sF + 50), 1], [*g(7700, 7900), 0], [*g(7700, 7900), 1], [*g(sO - 25, sO + 25), 0], [*g(sO - 25, sO + 25), 1], [11600, 12400, 0], [11600, 12400, 1]]
for l0, l1, sd in ((3700, 3960, 1), (5045, 5120, 1), (5350, 5415, 0), (5295, 5355, 1), (5475, 5565, 1), (5790, 5870, 1), (5980, 6045, 1), (6160, 6205, 0), (6585, 6655, 1), (6595, 6665, 0), (7980, 8020, 0), (9280, 9340, 1), (9495, 9605, 1)): d['noRail'].append([l0 - 471, l1 - 471, sd])
d['yard'] = [[*bell, 12], [*d['tower'], 10]]
print('交差点 %.0f 大門峠 %.0f ゴール %.0f 霧鐘塔 %s' % (sJ, sO, END, bell))
T['h'] = [round(float(v), 2) for v in H.ravel()]
d['id'] = 'venus_line'; d['name'] = 'ビーナスライン（霧ヶ峰〜白樺湖）'
d['attribution'] = '標高・道路の形・建物：国土地理院（数値標高モデル 5mメッシュ、道路中心線、ベクトルタイル、航空写真）を加工して作成'
json.dump(d, open(CJ, 'w'), ensure_ascii=False, separators=(',', ':'))
