# 梓川のダム街道（国道158号、data/azusa.json）：湖と川・3つのアーチダム・道幅・目印を course.json に入れる（sideroads.py のあとに実行）
# 使い方: 作業フォルダで python3 town.py course.json
# 場所の元: 地理院の航空写真（seamlessphoto）の画素とベクトルタイル。ダムの高さ・長さ・ゲートの数は東京電力の公表値、狭いトンネルの幅 5.8m・大白川大橋の長さ 83m は国土交通省の資料と報道
# ほかの高さ・色・細かい形は [推]
import json, math, sys, glob, numpy as np, mapbox_vector_tile as mvt
from shapely.geometry import Polygon, Point, LineString, box
from shapely.ops import unary_union
from shapely import contains_xy
from shapely.prepared import prep
CJ = sys.argv[1]; d = json.load(open(CJ)); o = d['origin']; pts = d['pts']; P = np.array([p[:3] for p in pts]); n = len(P)
kx = 111320 * math.cos(math.radians(o['lat'])); ky = 110950
S = np.r_[0, np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]; S -= S[d['startIdx']]; END = float(S[d['finishIdx']])
xz = lambda lon, lat: (round((lon - o['lon']) * kx, 1), round(-(lat - o['lat']) * ky, 1))
def photo(lon0, lat1, z=18, k=1.6):  # 写真の左上の経度緯度 → 画素から座標（k = 写真を拡大した倍率）
    N = 2 ** z * 256; X0 = int((lon0 + 180) / 360 * N); Y0 = int((1 - math.asinh(math.tan(math.radians(lat1))) / math.pi) / 2 * N)
    return lambda x, y: xz((X0 + x / k) / N * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (Y0 + y / k) / N)))))
NG = photo(137.7165, 36.1348); MD = photo(137.7455, 36.1560); IN = photo(137.7695, 36.1700); HP = photo(137.7220, 36.1330)
flat = lambda L: [round(float(v), 1) for p in L for v in p]
idx = lambda s: int(np.abs(S - s).argmin()); near = lambda p: int(np.hypot(P[:, 0] - p[0], P[:, 1] - p[1]).argmin()); at = lambda p: float(S[near(p)])
def side(s, off):  # 測点 s から右へ off m の所と、進む向きの角度
    i = idx(s); f = P[min(n - 1, i + 1), :2] - P[max(0, i - 1), :2]; f /= np.hypot(*f)
    return [round(float(P[i, 0] - f[1] * off), 1), round(float(P[i, 1] + f[0] * off), 1)], round(math.atan2(-f[0], -f[1]), 3)
T = d['terrain']; H = np.array(T['h']).reshape(T['nz'], T['nx']); cs = T['cell']
def cells(p, m=0):
    x0, z0, x1, z1 = p.bounds
    for iz in range(max(0, int((z0 - m - T['z0']) / cs)), min(T['nz'], int((z1 + m - T['z0']) / cs) + 2)):
        for ix in range(max(0, int((x0 - m - T['x0']) / cs)), min(T['nx'], int((x1 + m - T['x0']) / cs) + 2)): yield iz, ix, Point(T['x0'] + ix * cs, T['z0'] + iz * cs)

# ---- 構造物の種類：奈川渡ダムの堤の上は「橋」と同じ扱い（欄干つき、地面に合わせない） ----
K = d['kinds']; tun = [q for q in K if q[2] == 2]
c0, c1 = tun[-2][1] + 5, tun[-1][0] - 14      # 堤の上：トンネルを出てから、北の岸の広場の手前まで
K.append([c0, c1, 1]); K.sort(); d['noPier'] = [[c0, c1]]; cy = float(P[c0:c1, 2].mean())
print('堤の上 測点 %.0f〜%.0f（%.0f m） 高さ %.1f' % (S[c0], S[c1], S[c1] - S[c0], cy))

# ---- 道幅：ふつうの所 6.6m [推]、古いトンネル 5.8m（公表）、三本松トンネル 6.5m（公表）、堤の上・町は写真から 7〜7.6m ----
f = np.diff(P[:, :2], axis=0); HD = np.unwrap(np.arctan2(f[:, 1], f[:, 0])); C = np.zeros(n); C[3:-3] = np.abs(HD[5:] - HD[:-5])[:n - 6] / 10
W = np.full(n, 6.6); W[S < 130] = 7.6; W[(S > 4560) & (S < 4980)] = 7.4; W[c0 - 3:c1 + 12] = 7.2
W += np.array([np.clip((C[max(0, i - 6):i + 7].max() - 1 / 45) / (1 / 15 - 1 / 45), 0, 1) for i in range(n)]) * 2.4
W = np.convolve(np.pad(W, 10, mode='edge'), np.ones(21) / 21, 'valid')
for k, (a, b, _) in enumerate(tun):
    w = 6.5 if k in (0, len(tun) - 1) else 5.8; W[a - 2:b + 3] = w
    for e in range(1, 13):
        for j in (a - 2 - e, b + 2 + e):
            if 0 <= j < n and not any(q[0] - 2 <= j <= q[1] + 2 for q in tun): W[j] = w + (W[j] - w) * e / 13
for p, w in zip(pts, W): p[3] = round(float(w), 2)

# ---- ダム [中心の線（右岸→左岸など、下流が線の進む向きの右になる順）, 天端の高さ, 見える高さ, 天端の幅, 根元の厚さ, ゲート] ----
crest = [tuple(P[i, :2]) for i in range(c0 - 2, c1 + 3, 4)]           # 奈川渡：道そのもの。進む向きの右が下流
mid = [MD(*q) for q in ((1085, 960), (1010, 905), (960, 875), (900, 845), (830, 805), (760, 750), (700, 690), (650, 620), (612, 540), (588, 460), (575, 380), (572, 300), (580, 230), (600, 165))]
ine = [IN(*q) for q in ((665, 865), (635, 850), (590, 800), (550, 740), (520, 680), (500, 610), (487, 540), (483, 470), (490, 400), (505, 330))]
DAM = [dict(name='nagawado', line=flat(crest), top=round(cy, 2), h=130, w0=10.8, w1=33, road=1),
       dict(name='midono', line=flat(mid), top=854.6, h=78, w0=6, w1=22, house=1),
       dict(name='inekoki', line=flat(ine), top=786.2, h=44, w0=5, w1=11, gate=[.42, .80, 5])]
for q in DAM: L = LineString(list(zip(q['line'][::2], q['line'][1::2]))); q['L'] = L; print(q['name'], '堤の長さ %.0f m' % L.length)

# ---- 湖と川（ベクトルタイルの水域）。ダムの上流と下流で分ける。湖は1つの高さ、川は標高データから 40m ごと ----
N = 65536; polys = []; bb = box(T['x0'] + 24, T['z0'] + 24, T['x0'] + (T['nx'] - 3) * cs, T['z0'] + (T['nz'] - 3) * cs)
for fn in glob.glob('/tmp/vt/*_*.pbf'):
    tx, ty = map(int, fn.split('/')[-1][:-4].split('_')); lat = lambda y: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / N)))); lo = tx / N * 360 - 180
    if not (137.66 < lo < 137.81 and 36.09 < lat(ty) < 36.19): continue
    q = lambda c: ((lo + 360 / N * c[0] / 4096 - o['lon']) * kx, -(lat(ty + c[1] / 4096) - o['lat']) * ky)
    for ft in mvt.decode(open(fn, 'rb').read(), default_options={'y_coord_down': True}).get('WA', {'features': []})['features']:
        g = ft['geometry']
        for r in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']): polys.append(Polygon([q(c) for c in r[0]], [[q(c) for c in h] for h in r[1:]]).buffer(.4))
WA = unary_union(polys).intersection(bb)
for q in DAM: WA = WA.difference(q['L'].buffer(q['w0'] / 2, cap_style=2))
line = LineString(P[::20, :2]); parts = [g.simplify(1.2) for g in getattr(WA, 'geoms', [WA]) if g.area > 1500 and g.distance(line) < 430]
D = dict(np.load('dem.npz'))   # 先に全部読む（使うたびに読み直すと何分もかかる）
def dem(x, z):
    lo, la = o['lon'] + x / kx, math.radians(o['lat'] - z / ky); v = (1 - math.asinh(math.tan(la)) / math.pi) / 2; out = []
    for M, X, Y, z_ in ((D['M5'], int(D['X5']), int(D['Y5']), 15), (D['M10'], int(D['X10']), int(D['Y10']), 14)): i = int(((lo + 180) / 360 * 2 ** z_ - X) * 256); j = int((v * 2 ** z_ - Y) * 256); out.append(float(M[j, i]))
    return out[0] if out[0] == out[0] else out[1]
from scipy.spatial import cKDTree
river = []; lakes = []; LV = {'nagawado': 976.0, 'midono': 849.6, 'inekoki': 783.0}   # 湖の水面：写真の日の見た目から、天端の少し下 [推]
# 座標は南が＋なので、shapely の 'right' が地図の左（上流）になる
up = {q['name']: q['L'].parallel_offset(q['w0'] / 2 + 12, 'right').interpolate(.5, normalized=True) for q in DAM}
for g in parts:
    lk = next((k for k, p in up.items() if g.buffer(3).contains(p)), None); b = g.buffer(3); x0, z0, x1, z1 = b.bounds; st = 5 if g.area < 60000 else 9
    gx, gz = np.meshgrid(np.arange(x0, x1, st), np.arange(z0, z1, st)); m = contains_xy(b, gx, gz); A = np.array([(x, z, dem(x, z)) for x, z in zip(gx[m], gz[m])]); t = cKDTree(A[:, :2])
    med = float(np.median(A[:, 2])); print('水面 %7.0f m2  標高 %.1f〜%.1f 中央 %.1f %s' % (g.area, np.percentile(A[:, 2], 5), np.percentile(A[:, 2], 95), med, lk or ''))
    level = (lambda x, z: LV[lk]) if lk else (lambda x, z: float(np.percentile(A[t.query((x, z), k=min(60, len(A)))[1], 2], 15)))
    pg = prep(g)
    if not lk:  # ダムのすぐ下：標高データが堤の高さを拾って水面が坂になるので、60〜150m 下流の水面の高さでそろえる
        for q in DAM:
            e = np.array([q['L'].distance(Point(a[:2])) for a in A]); 
            if e.min() > 60 or not ((e > 60) & (e < 150)).any(): continue
            base, y0 = level, float(np.percentile(A[(e > 60) & (e < 150), 2], 15)); level = lambda x, z, L=q['L'], base=base, y0=y0: min(base(x, z), y0) if L.distance(Point(x, z)) < 110 else base(x, z); print('  ', q['name'], 'の下の水面', round(y0, 1))
    for cx in range(int(g.bounds[0] // 40), int(g.bounds[2] // 40) + 1):
        for cz in range(int(g.bounds[1] // 40), int(g.bounds[3] // 40) + 1):
            q = box(cx * 40, cz * 40, cx * 40 + 40, cz * 40 + 40)
            if not pg.intersects(q): continue
            c = g.intersection(q)
            for e in getattr(c, 'geoms', [c]):
                if e.geom_type == 'Polygon' and e.area > 2: river.append([v for x, z in e.exterior.coords[:-1] for v in (round(x, 1), round(level(x, z), 1), round(z, 1))])
    ex, ez = np.meshgrid(T['x0'] + np.arange(T['nx']) * cs, T['z0'] + np.arange(T['nz']) * cs)   # 地形の点をまとめて調べる（1点ずつだと数分かかる）
    in5, in20, in9 = contains_xy(g.buffer(5), ex, ez), contains_xy(g.buffer(-20), ex, ez), contains_xy(g.buffer(9), ex, ez)
    for iz, ix in np.argwhere(in9):
        if in5[iz, ix]: H[iz, ix] = min(H[iz, ix], level(ex[iz, ix], ez[iz, ix]) - (9 if lk and in20[iz, ix] else 1.8))
        elif lk and H[iz, ix] < LV[lk]: H[iz, ix] = LV[lk] + .3
d['river'] = river; print('水面の切片', len(river))

# ---- ダムの下の地形：堤の中と、下流の面がかかる所を谷の形まで下げる（標高データは堤そのものの高さを拾っている） ----
for q in DAM:
    L = q['L']; ln = L.length
    for iz, ix, p in cells(L, q['w1'] + 20):
        t = L.project(p); u = t / ln
        if not .015 < u < .985: continue
        a = L.interpolate(max(0, t - 1)); b = L.interpolate(min(ln, t + 1)); e = ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / math.hypot(b.x - a.x, b.y - a.y)  # 右（下流）が +
        vis = q['h'] * (1 - abs(2 * u - 1) ** 2.3)
        if -q['w0'] / 2 - 9 < e < q['w0'] / 2 + (q['w1'] - q['w0']) * vis / q['h'] + 9: H[iz, ix] = min(H[iz, ix], q['top'] - max(3, vis - 2))
        elif 0 < e < q['w1'] + 20: H[iz, ix] = min(H[iz, ix], q['top'] - vis + max(0, e - q['w1']) * .9 + 14)
d['archDam'] = [{k: v for k, v in q.items() if k != 'L'} for q in DAM]

# ---- 発電所・建物の箱 [色, x, z, 角度, 幅, 奥行き, 高さ, 底の標高] ----
B = []
def blk(col, Q, a, b, w, h, y): # 写真の a→b が長い辺の中心線、w は奥行き
    p, q = Q(*a), Q(*b); L = math.dist(p, q); B.append([col, round((p[0] + q[0]) / 2, 1), round((p[1] + q[1]) / 2, 1), round(math.atan2(-(q[1] - p[1]), q[0] - p[0]), 3), round(L, 1), w, h, y])
blk(0xa9a89f, NG, (730, 760), (1125, 690), 24, 15, 852); blk(0x8f9693, NG, (785, 735), (1115, 678), 17, 3, 867)   # 奈川渡（安曇）発電所：谷底の建物
for x in (810, 878, 943, 1010): blk(0x6d777b, NG, (x - 18, 684 - (x - 810) * .14), (x + 18, 677 - (x - 810) * .14), 6, 5, 867)   # 変圧器
blk(0xeeeeea, NG, (772, 1172), (845, 1178), 14, 15, cy)                                                       # 堤の南の端の白い建物
blk(0xc9c9c2, NG, (497, 705), (505, 815), 5, 2.1, cy - 2.4)                                                      # 堤の上流側に張り出した取水塔の上屋
blk(0xd9dad6, NG, (328, 335), (338, 255), 5, 9, cy - 3); blk(0x4d79a5, NG, (425, 240), (438, 240), 4, 3, cy)
blk(0xb9b8ae, MD, (652, 380), (700, 640), 26, 24, 790); blk(0xc8c8c0, MD, (690, 395), (735, 600), 9, 5, 814)       # 水殿発電所（堤のすぐ下）
for a, b in (((556, 378), (562, 440)), ((566, 460), (578, 520)), ((584, 538), (594, 572)), ((612, 612), (630, 634))): blk(0xdcdcd6, MD, a, b, 4, 2.6, 853.6)
blk(0xe9e9e4, MD, (616, 96), (650, 96), 8, 5, 855); blk(0xb7b6ac, IN, (580, 490), (665, 475), 7, 5, 752)
for b in B:  # 道にかかる建物は、道の端から 2.5m 離れるまで外へ動かす（写真の読み取りの誤差）
    for _ in range(60):
        cs_, sn_ = math.cos(b[3]), math.sin(b[3]); R = Polygon([(b[1] + cs_ * x + sn_ * z, b[2] - sn_ * x + cs_ * z) for x, z in ((-b[4] / 2, -b[5] / 2), (b[4] / 2, -b[5] / 2), (b[4] / 2, b[5] / 2), (-b[4] / 2, b[5] / 2))]); k = near((b[1], b[2])); gap = R.distance(LineString(P[max(0, k - 25):k + 26, :2])) - W[k] / 2
        if gap > 2.5: break
        v = np.array(b[1:3]) - P[k, :2]; v /= np.hypot(*v) or 1; b[1], b[2] = [round(float(q), 1) for q in np.array(b[1:3]) + v * .7]
    if _: print('建物を道から離した', _, b[1:3])
d['blocks'] = B
# 水殿ダムの洪水吐：右岸の2門と、斜めにおりるコンクリートの水路 [始まり, 終わり, 高さ, 高さ, 幅]
a, b = MD(1062, 880), MD(1245, 635); d['chute'] = [[*a, *b, 847, 806, 24]]
CL = LineString([a, b])
for iz, ix, q in cells(CL, 26):   # 水路の下の地形を下げる（下げないと草の斜面が水路をふさぐ）
    if CL.distance(q) < 21: H[iz, ix] = min(H[iz, ix], 847 - 41 * min(1, CL.project(q) / CL.length * 1.12) - 3)
d['wallLine'] = [[0xb8b6ac, cy - 14, cy + .9, 1.1, *flat([NG(*q) for q in ((165, 245), (180, 290), (215, 325), (255, 348), (300, 352), (318, 335), (350, 330), (388, 318), (388, 268))])]]  # 奈川渡ダムの洪水吐の入口（左岸の丸い壁）
d['boom'] = [flat([NG(*q) for q in ((0, 1355), (55, 1450), (110, 1545), (160, 1655))])]      # 湖の浮き（流木止め）
KQ = photo(137.7520, 36.1610, 17, 1); a, b = KQ(412, 93), KQ(515, 152); d['footSpan'] = [[*a, *b, LV['inekoki'] + 11, 2.2]]      # 稲核の町の下、湖にかかる白い人道のつり橋。高さは [推]
# 川をわたる横道：地面に沿わせず、短い橋にする
W_ = unary_union(parts).buffer(1); deck = []
for q in d['side']:
    V = np.array(q[1:]).reshape(-1, 2)
    if LineString(V).intersection(W_).length < 8: continue
    y = max(float(H[int((v[1] - T['z0']) / cs), int((v[0] - T['x0']) / cs)]) for v in (V[0], V[-1])) + .4; deck.append([*[float(v) for v in (*V[0], *V[-1])], q[0] + .6, 0xc4c0b4, round(y, 1)]); q.clear()
d['side'] = [q for q in d['side'] if q]; d['deck'] = deck

# ---- 大白川大橋（建設中の新しい道の橋、長さ83m。今の道の折り返しの上をまたぐ） ----
a, b = HP(470, 852), HP(752, 808); hi = max(float(P[near(HP(478, 850)), 2]), float(P[near(HP(690, 815)), 2])); d['newBridge'] = [[*a, *b, round(hi + 9.2, 1), 10.5]]
print('大白川大橋 %.0f m、下の道 %.1f' % (math.dist(a, b), hi))
# ---- トンネル。名前と順番：三本松は確認済み。小雪薙・大白川2号・1号は国交省資料の並び順から [推]。入山隧道は途中で2つに分かれ、ダム側の口は新入山隧道 ----
names = [['三本松トンネル', 'new'], ['小雪薙隧道', 'old'], ['大白川2号隧道', 'old'], ['大白川1号隧道', 'old'], ['大白川1号隧道', 'old'], ['入山隧道', 'old', '新入山隧道'], ['奈川渡トンネル', 'new']]
assert len(names) == len(tun), len(tun); d['tunnels'] = names
fk = near(xz(137.7207, 36.1309)); d['fork'] = [[fk, fk + 11, -1]]; print('トンネルの分岐 測点 %.0f' % S[fk])
d['concrete'] = [[round(float(S[a]), 1), round(float(S[b]), 1)] for a, b, k in K if k == 2]
# ---- 稲核橋：谷にかかる上路式アーチ [始まり, 終わり, 色]。色は [推] ----
a, b, _ = min((q for q in K if q[2] == 1), key=lambda q: abs(S[(q[0] + q[1]) // 2] - 2145)); d['arch'] = [[a, b, 0xb9bdba]]

# ---- 駐車場・グラウンド ----
AS, GR = 0x77787a, 0xc3bba9; road = unary_union([LineString(P[i:i + 11, :2]).buffer(float(W[i:i + 11].max()) / 2 + .8, cap_style=2) for i in range(0, n - 1, 10)]); field = []
def pave(col, poly, y=None):
    p = Polygon(poly).buffer(0).difference(road)
    for iz, ix, q in cells(p, 14):
        if p.distance(q) < 9: k = 1 - p.distance(q) / 9; H[iz, ix] = H[iz, ix] * (1 - k) + ((P[near((q.x, q.y)), 2] if y is None else y) - .35) * k
    for q in (p.geoms if hasattr(p, 'geoms') else [p]):
        if q.area > 25: field.append([col, *flat(list(q.simplify(.3).exterior.coords)[:-1])])
STN = photo(137.738, 36.158, 17, 1 / 1.025)   # 道の駅のまわり（17の写真を 1/1.025 で見た画素）
pave(AS, [STN(*q) for q in ((1140, 555), (1235, 525), (1262, 545), (1255, 560), (1200, 572), (1160, 565))]); pave(AS, [STN(*q) for q in ((1165, 512), (1260, 498), (1330, 485), (1330, 492), (1150, 545), (1140, 548))])
pave(AS, [NG(*q) for q in ((712, 1185), (755, 1190), (800, 1225), (640, 1245), (590, 1300), (500, 1385), (445, 1375), (490, 1330), (545, 1270), (610, 1210))], cy)   # 堤の南の広場
pave(AS, [NG(*q) for q in ((570, 262), (650, 235), (700, 270), (660, 292), (600, 335), (575, 290))], cy); pave(AS, [NG(*q) for q in ((0, 270), (110, 220), (380, 235), (550, 255), (545, 292), (400, 268), (170, 245), (30, 290))], cy)
pave(AS, [HP(*q) for q in ((372, 620), (440, 625), (462, 800), (435, 790), (405, 690))])
d['field'] = field
nr = at(HP(415, 700)); st = [at(STN(1262, 510)), at(STN(1140, 555))]
sign = lambda s, off, t: [*side(s, off)[0], side(s, off)[1], t]
d['passSign'] = [sign(3180, -(6.6 / 2 + 3.2), '稲核'), sign(min(st) - 30, -(7.4 / 2 + 3.2), '道の駅 風穴の里'), sign(2060, 6.6 / 2 + 3, '稲核ダム'), sign(5000, 6.6 / 2 + 3, '水殿ダム'), sign(float(S[c0]) + 6, 7.2 / 2 + 2.4, '奈川渡ダム')]
car = lambda Q, x, y, c, yaw: [[c, *Q(x, y), 1.7, .85, 4.2, yaw], [0x3a4148, *Q(x, y), 1.5, 1.4, 2.2, yaw]]; bx = []
for x, y, c in ((1185, 552, 0xe9e9e6), (1195, 555, 0x44505c), (1207, 550, 0xf0f0ee), (1216, 553, 0x7a2f2c), (1228, 545, 0xc9ccd0), (1180, 560, 0xf0f0ee)): bx += car(STN, x, y, c, .4)
for x, y, c in ((650, 1280, 0xe9e9e6), (575, 1315, 0x5a656f)): bx += car(NG, x, y, c, .9)
d['boxes'] = bx
# ---- 建物の色：道の駅と小学校は赤い屋根、分岐の食堂はさびた屋根 ----
B_ = d['bld']; poly = [Polygon(list(zip(b[2::2], b[3::2]))) for b in B_]; d['facade'] = []
def paintB(p, h, wc, rc):
    k = min(range(len(B_)), key=lambda j: poly[j].distance(Point(p)))
    if poly[k].distance(Point(p)) > 12: print('建物なし', p); return
    B_[k][0] = h; B_[k][1] = 3102; d['facade'].append([k, wc, rc])
paintB(STN(1285, 525), 5, 0xe9e2d2, 0xb5503f); paintB(HP(610, 910), 5, 0xd2cabb, 0x8a5a48); paintB((-139, -104), 10, 0xe9e6dc, 0xb0483f)

# ---- 木を置かない所：ダムと湖が道から見えるように ----
yard = []; op = []
for q in DAM:
    L = q['L']
    for u in np.arange(0, 1.01, 14 / L.length):
        p = L.interpolate(u, normalized=True); op.append([p.x, p.y, 15])
        a = L.interpolate(max(0, u - .01), normalized=True); b = L.interpolate(min(1, u + .01), normalized=True); l = math.dist((a.x, a.y), (b.x, b.y)); rx, rz = -(b.y - a.y) / l, (b.x - a.x) / l
        for e in np.arange(14, q['w1'] + 34, 13): op.append([p.x + rx * e, p.y + rz * e, 12])
def sight(s0, s1, tgt, st=22, far=1.0):  # 道から目標までの間の木を除く
    for s in np.arange(s0, s1, st):
        (x, z), _ = side(s, 0)
        for f_ in np.arange(.06, far, 12 / math.dist((x, z), tgt)): op.append([x + (tgt[0] - x) * f_, z + (tgt[1] - z) * f_, 8])
sight(2100, 2185, IN(500, 610)); sight(2230, 2330, IN(560, 750), 30); sight(4980, 5110, MD(800, 790), 26)
op += [[*MD(*q), 14] for q in ((1080, 850), (1120, 800), (1165, 740), (1210, 680), (1250, 640), (1160, 960), (1110, 940), (1140, 1000))]
op += [[*NG(*q), 15] for q in ((620, 480), (680, 520), (740, 560), (660, 400), (600, 230), (680, 250), (100, 240), (250, 240), (400, 250), (800, 1180), (700, 1220), (600, 1290), (500, 1360))]
op += [[*HP(480 + 27 * k, 850 - 4.2 * k), 11] for k in range(11)]
d['open'] = [[round(float(v), 1) for v in q] for q in op]
lk = [s for s in list(range(2420, 3150, 60)) + list(range(5520, 5880, 60)) + list(range(6240, 6480, 60)) + list(range(7120, 7340, 50))]
d['thin'] = [[*side(s, 24)[0], 26, .25] for s in lk]     # 湖の側は、木の間から水面が見えるように [推]
d['clear'] = [[*side(s, 5)[0], *side(s + 12, 5)[0], 5] for s in range(int(S[c1]), int(S[tun[-1][0]]) + 1, 12)]
d['noRail'] = [[-400, 130, -1], [-400, 130, 1]]
g = lambda a, b, sd: [round(float(a), 1), round(float(b), 1), sd]
NR = lambda a, b, sd: g(min(a, b), max(a, b), 0 if sd < 0 else 1)   # 0 = 左、1 = 右
d['noRail'] = [g(-400, 130, 0), g(-400, 130, 1), NR(3200, 3960, -1), NR(3200, 3960, 1), NR(min(st) - 6, max(st) + 6, -1), NR(min(st) - 6, max(st) + 6, 1), NR(S[tun[-2][1]], S[tun[-1][0]], -1), NR(S[tun[-2][1]], S[tun[-1][0]], 1)]
d['noWall'] = [[-400, 130], [3200, 3960], [round(float(S[tun[-2][1]]), 1), round(float(S[tun[-1][0]]), 1)]]
d['roughZones'] = [[1000, 2050, .12, .25, .5], [5300, 7300, .15, .3, .8], [7600, 9090, 0, 0, .7]]   # 山の中は少し荒れた舗装 [推]
d['noPole'] = [[5400, round(END + 700)]]
d['skip'] = 20
# ---- 実際の景観に合わせた所（yas の写真6枚、2026-12-26。公開しない）。場所は写真の地図から、範囲と寸法は [推] ----
gt = (-5966.8, 5266.6); k = min(range(len(B_)), key=lambda j: poly[j].distance(Point(gt))); assert poly[k].contains(Point(gt)); B_[k][0] = .2   # 門形の塔：地図の建物の位置。建物の箱は消す
c_, r_ = float(S[c0]), float(S[c1]); pi = tun[-1][0]
d['look'] = {
    'tall': 1,                                    # 高い積みブロック・コンクリートの擁壁（こけ・めっきの柵つき）
    'conc': [[6560, 6860], [7180, 7345]],         # 古いコンクリートの擁壁
    'worn': [[6560, 9090]], 'twin': [[c_ - 8, r_ + 8]], 'leafFrom': 600, 'leafTo': c_ - 30,
    'gantry': [[*gt, round(math.atan2(-.711, -.703), 3), 9.5, 14.5, 12, 7.6, round(cy, 1)]],
    'stairs': [[pi, 1]],
    'shot': [[*side(float(S[pi]) + 10, 0)[0], 36], [*side(c_ - 22, 30)[0], 40]],
}
d['open'] += [[*side(r_ + k, o)[0], 17] for k in (-26, -10, 8) for o in (-20, 18)]
T['h'] = [round(float(v), 1) for v in H.ravel()]
d['id'] = 'azusa_r158'; d['name'] = '梓川のダム街道（国道158号）'
d['attribution'] = '標高・道路の形・建物・水面：国土地理院（数値標高モデル 5mメッシュ、道路中心線、ベクトルタイル、航空写真）を加工して作成'
json.dump(d, open(CJ, 'w'), ensure_ascii=False, separators=(',', ':')); print('長さ %.0f m、標高 %.0f → %.0f m' % (END, P[d['startIdx'], 2], P[d['finishIdx'], 2]))
