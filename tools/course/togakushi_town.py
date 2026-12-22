# 戸隠（バードライン）：池・コンクリート舗装の区間・鳥居・石段・宿坊・神木などを course.json に入れる（sideroads.py のあとに実行）
# 使い方: python3 togakushi_town.py course.json （/tmp/vt に地理院のベクトルタイルを保存する。shapely が必要）
# 位置の元: 池・石段・建物の形・道は地理院のデータ。コンクリート舗装は yas の指示（2026-12-22「宝光社、中社付近」）で、2区間のスクショに合わせた。
# 鳥居・神木・燈籠・宿坊の屋根の割り当て・ボートの細かい位置と大きさは [推]（中社の大鳥居の高さ 11m は公表値）
import json, math, os, sys, urllib.request, concurrent.futures as cf
import numpy as np, mapbox_vector_tile as mvt
from shapely.geometry import Polygon, MultiPolygon, Point
from shapely.ops import unary_union
CJ = sys.argv[1]
d = json.load(open(CJ)); o = d['origin']; P = np.array([p[:2] for p in d['pts']]); HW = np.array([p[3] for p in d['pts']]) / 2
kx = 111320 * math.cos(math.radians(o['lat'])); ky = 110950; Z = 16; N = 2 ** Z
seg = np.hypot(*np.diff(P, axis=0).T); S = np.concatenate([[0], np.cumsum(seg)]); S -= S[d['startIdx']]
T = d['terrain']; H = np.array(T['h']).reshape(T['nz'], T['nx'])
def near(x, z):
    D = np.hypot(P[:, 0] - x, P[:, 1] - z); i = int(D.argmin()); return i, float(D[i])
def hgt(x, z):
    return float(H[int(round((z - T['z0']) / T['cell'])), int(round((x - T['x0']) / T['cell']))])

# ---- 池（ベクトルタイルの水域 WA。タイルの境目で切れているのでつなぐ）----
def tile(x, z):
    lon = o['lon'] + x / kx; r = math.radians(o['lat'] - z / ky)
    return int((lon + 180) / 360 * N), int((1 - math.asinh(math.tan(r)) / math.pi) / 2 * N)
def toxz(tx, ty, px, py):
    lon = (tx + px / 4096) / N * 360 - 180; lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (ty + py / 4096) / N))))
    return (lon - o['lon']) * kx, -(lat - o['lat']) * ky
tiles = {tile(x + a, z + b) for x, z in P[::40] for a in (-420, 0, 420) for b in (-420, 0, 420)}
os.makedirs('/tmp/vt', exist_ok=True)
def get(q):
    f = f'/tmp/vt/{q[0]}_{q[1]}.pbf'
    if not os.path.exists(f):
        open(f, 'wb').write(urllib.request.urlopen(f'https://cyberjapandata.gsi.go.jp/xyz/optimal_bvmap-v1/{Z}/{q[0]}/{q[1]}.pbf', timeout=20).read())
    return q, open(f, 'rb').read()
polys = []
with cf.ThreadPoolExecutor(8) as ex:
    for q, b in ex.map(get, sorted(tiles)):
        for ft in mvt.decode(b, default_options={'y_coord_down': True}).get('WA', {'features': []})['features']:
            g = ft['geometry']
            for rings in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []):
                polys.append(Polygon([toxz(*q, *c) for c in rings[0]]).buffer(0.3))
u = unary_union(polys); polys = list(u.geoms) if isinstance(u, MultiPolygon) else [u]
d['water'] = []
for p in polys:
    a = np.array(p.exterior.coords); D = min(near(*c)[1] for c in a[::3])
    if p.area < 700 or D > 420: continue
    p = p.simplify(0.8); c = p.representative_point(); x0, z0, x1, z1 = p.bounds
    # 水面の高さ：標高データは水面の上が欠けて不正確なので、岸（外側 1〜16m）の低い方から2割目の高さにする
    ring = p.buffer(16).difference(p.buffer(1)); ins = []
    for iz in range(int((z0 - 16 - T['z0']) / 12), int((z1 + 16 - T['z0']) / 12) + 2):
        for ix in range(int((x0 - 16 - T['x0']) / 12), int((x1 + 16 - T['x0']) / 12) + 2):
            if 0 <= iz < T['nz'] and 0 <= ix < T['nx'] and ring.contains(Point(T['x0'] + ix * 12, T['z0'] + iz * 12)): ins.append(H[iz, ix])
    comp = 4 * math.pi * p.area / p.length ** 2; sd = float(np.std(ins)) if ins else 99; i, _ = near(c.x, c.y)
    y = float(np.percentile(ins, 20)) if ins else 0; ok = len(ins) > 5 and comp > 0.12 and sd < 6  # 細長い川・高低差の大きい所は除く
    print('池' if ok else '（川などで除く）', round(p.area), 'm2 水面', round(y, 1), '道から', round(D), 'm  測点', round(S[i]), '丸さ', round(comp, 2), '岸のばらつき', round(sd, 1))
    if not ok: continue
    # 地形を掘る：池の中は水面より 1.8m 下、岸（14m 以内）は水面より少し上。水面の形は岸の下まで 7m 広げておく
    big_ = p.buffer(14)
    for iz in range(int((z0 - 20 - T['z0']) / 12), int((z1 + 20 - T['z0']) / 12) + 2):
        for ix in range(int((x0 - 20 - T['x0']) / 12), int((x1 + 20 - T['x0']) / 12) + 2):
            q = Point(T['x0'] + ix * 12, T['z0'] + iz * 12)
            if not (0 <= iz < T['nz'] and 0 <= ix < T['nx']): continue
            if p.contains(q): H[iz, ix] = y - 1.8
            elif big_.contains(q): H[iz, ix] = max(H[iz, ix], y + 0.25)
    d['water'].append([round(y, 2)] + [round(v, 1) for c in list(p.buffer(7).simplify(0.8).exterior.coords)[:-1] for v in c])

# ---- 集落（宝光社・中社）：コンクリート舗装・電柱なし ----
C = np.array([[np.mean(b[2::2]), np.mean(b[3::2])] for b in d['bld']])
cnt = np.array([(np.hypot(C[:, 0] - x, C[:, 1] - z) < 90).sum() for x, z in P])
def span(m0, m1, mn=14):
    k = [i for i in range(len(P)) if m0 < S[i] < m1 and cnt[i] >= mn]; return [round(float(S[k[0]])), round(float(S[k[-1]]))]
HK, CH = span(7300, 8700), span(9300, 10600)
print('宝光社', HK, '中社', CH)
# コンクリート舗装：yas が航空写真で調べた2区間（2026-12-22、Googleマップのスクショ。宝光社 550m・中社 850m）の両端に近い測点
def pt(x, z, m0, m1):
    k = [i for i in range(len(P)) if m0 < S[i] < m1]; i = min(k, key=lambda i: math.hypot(P[i][0] - x, P[i][1] - z)); print('  端', round(S[i]), '画像との差', round(math.hypot(P[i][0] - x, P[i][1] - z)), 'm'); return round(float(S[i]))
d['concrete'] = [[pt(-6076, -2516, 7500, 8150), pt(-5949, -2878, 8250, 8700)], [pt(-5428, -3351, 9290, 9390), pt(-5410, -4013, 10120, 10400)]]
print('コンクリート', d['concrete'], [b - a for a, b in d['concrete']])
# 電柱：中社と奥社入口は無し（無電柱化の資料）。宝光社はスクショの写真に電柱と電線が写っているので残す
d['noPole'] = [CH, [float(S[-1]) - 420, float(S[-1])]]

# ---- 宿坊：集落の大きめの建物を、急な寄棟・入母屋の大屋根に。9011=茅葺き 9012=茅葺きに金属板をかぶせたもの ----
n11 = n12 = 0
for k, b in enumerate(d['bld']):
    x, z = C[k]; i, D = near(x, z); s = S[i]
    if b[1] == 3102 or D > 140 or not (HK[0] - 60 < s < HK[1] + 60 or CH[0] - 60 < s < CH[1] + 60): continue
    a = Polygon(list(zip(b[2::2], b[3::2]))); r = a.minimum_rotated_rectangle
    if not (95 < a.area < 900) or a.area / r.area < 0.42: continue
    e = list(r.exterior.coords); w = sorted([math.dist(e[0], e[1]), math.dist(e[1], e[2])])
    if w[0] < 6.5 or w[0] > 26: continue
    thatch = (k * 7919 % 100) < 18
    b[1] = 9011 if thatch else 9012; b[0] = round(3.0 + w[0] / 2 * 0.95, 1)
    n11 += thatch; n12 += not thatch
print('宿坊 茅葺き', n11, '金属板', n12)

# ---- 神社 ----
d['torii'] = []; d['steps'] = []; d['giant'] = []; d['lantern'] = []; d['clear'] = []
# x, z, 向き（くぐる向きのベクトル）, 高さ, 色 0=木 1=石
def torii(x, z, dx, dz, h, c): d['torii'].append([round(x, 1), round(z, 1), round(math.atan2(-dx, -dz), 3), h, c])
def shrine(x, z, h):
    k = int(np.hypot(C[:, 0] - x, C[:, 1] - z).argmin()); d['bld'][k][0] = h; d['bld'][k][1] = 9003; print('社殿', k, C[k].round())
rng = np.random.default_rng(5)
bldP = unary_union([Polygon(list(zip(b[2::2], b[3::2]))).buffer(3) for b in d['bld'] if len(b) > 7 and Polygon(list(zip(b[2::2], b[3::2]))).is_valid])
def cedar(x, z, h, gap=5):
    i, D = near(x, z)
    if D > HW[i] + gap and not bldP.contains(Point(x, z)): d['giant'].append([round(x, 1), round(z, 1), round(h, 1)])
def row(a, b, off, step, h0, h1):  # a→b の参道の両側に杉
    a, b = np.array(a, float), np.array(b, float); L = np.hypot(*(b - a)); t = (b - a) / L; nn = np.array([-t[1], t[0]])
    for s in np.arange(4, L, step):
        for sg in (-1, 1):
            for o_ in off: cedar(*(a + t * (s + rng.uniform(-1.5, 1.5)) + nn * sg * (o_ + rng.uniform(-.8, .8))), rng.uniform(h0, h1))
# 宝光社：道が北に突き当たって右へ折れる所から、まっすぐ上る石段（地理院の「石段」）。両側は杉
F = json.load(open('roads_all.json')); st = []
for f in F:
    if f['properties'].get('type') != '石段': continue
    g = f['geometry']
    for L in ([g['coordinates']] if g['type'] == 'LineString' else g['coordinates']):
        Q = [((c[0] - o['lon']) * kx, -(c[1] - o['lat']) * ky) for c in L]
        if near(*Q[0])[1] < 260 and near(*Q[-1])[1] < 260: st.append(Q)
print('石段', [[tuple(round(v) for v in q) for q in (Q[0], Q[-1])] for Q in st])
hk = [q for Q in st for q in Q if math.dist(q, (-6180, -2890)) < 160]
if hk:
    lo = max(hk, key=lambda q: q[1]); hi = min(hk, key=lambda q: q[1])
    i, D = near(*lo); v = np.array(hi) - np.array(lo); v /= np.hypot(*v)
    foot = P[i] + v * (HW[i] + 3.0); d['steps'].append([round(float(foot[0]), 1), round(float(foot[1]), 1), round(hi[0], 1), round(hi[1], 1), 4.0])
    torii(*(foot + v * 2.5), *v, 6.5, 0); print('宝光社の鳥居 測点', round(S[i]))
    row(foot + v * 10, hi, (5.5, 10), 9, 24, 32); d['clear'].append([*map(lambda q: round(float(q), 1), (foot[0], foot[1], hi[0], hi[1])), 4.5])
    n_ = np.array([-v[1], v[0]]); [d['lantern'].append([round(float(q), 1) for q in foot + v * 2.6 + n_ * sg * 4.8]) for sg in (-1, 1)]
    shrine(-6205, -2977, 13)
# 中社：北へ上る道の突き当たりに大鳥居（高さ11m、檜）、まわりに三本杉、その奥の高台に社殿
i = int(np.argmin(np.abs(S - 10165))); w = [k for k in range(len(P)) if 10040 < S[k] < 10260]
i = max(w, key=lambda k: P[k][0] * 0 + (P[k][0] if P[k][1] < -3930 else -1e9))  # 折れる角（いちばん東）
corner = P[i]; tgt = np.array([-5390.0, -4090.0]); v = tgt - corner; v /= np.hypot(*v)
n_ = np.array([-v[1], v[0]])
# 鳥居の柱（±4.6m）と燈籠（±7m）が道の端から 2.5m 以上離れる、いちばん近い所（道の正面からのずれが小さい所を優先）
def clear_of_road(q): return min((lambda i, D: D - HW[i])(*near(*(q + n_ * a + v * b))) for a, b in ((-4.6, 0), (4.6, 0), (-7, -1), (7, -1), (-7, 0), (7, 0)))
q = min((corner + v * b + n_ * a for b in np.arange(20, 50, 1) for a in np.arange(-14, 15, 1) if clear_of_road(corner + v * b + n_ * a) > 2.5), key=lambda q: math.dist(q, corner + v * 20) + 1.5 * abs(float((q - corner) @ n_)))
torii(*q, *v, 11.0, 0); print('中社の大鳥居 測点', round(S[i]), q.round())
n_ = np.array([-v[1], v[0]])
for a, b in ((-13, 6), (13, 2), (6, 40)): cedar(*(q + n_ * a + v * b), 36 + a % 3, 2)
d['steps'].append([*(round(float(c), 1) for c in (*(q + v * 14), *(q + v * 78))), 6.0]); d['clear'].append([*(round(float(c), 1) for c in (*corner, *tgt)), 9])
for sg in (-1, 1): d['lantern'].append([round(float(c), 1) for c in q + n_ * sg * 7 - v * 1])
for a in np.linspace(-48, 48, 13):
    for b in (52, 66, 98): cedar(*(q + n_ * (a + rng.uniform(-3, 3)) * (1 if abs(a) > 9 else 0) + n_ * (0 if abs(a) > 9 else 12 * (1 if a >= 0 else -1)) + v * (b + rng.uniform(-5, 5))), rng.uniform(24, 33))
shrine(-5392, -4097, 13); shrine(-5422, -4095, 9)
# 奥社入口：道から北西へ入る参道（地理院の道）。鳥居と、参道の両側の森。店と駐車場
i = int(np.argmin(np.hypot(P[:, 0] + 5886, P[:, 1] + 5613))); a = P[i]; b = np.array([-6010.0, -5665.0]); v = b - a; v /= np.hypot(*v)
torii(*(a + v * 48), *v, 7.5, 0); print('奥社の鳥居 測点', round(S[i])); d['clear'].append([*(round(float(c), 1) for c in (*a, *(a + v * 230))), 9])
row(a + v * 54, a + v * 230, (11, 17, 24), 8, 24, 34)
d['yard'] = [[-5925, -5625, 26], [round(float(a[0] + v[0] * 22)), round(float(a[1] + v[1] * 22)), 24], [-5820, -5600, 48], [-5915, -5560, 18], [round(float(q[0])), round(float(q[1])), 22]]

# ---- 大座法師池：北岸は道から池が見えるように木を空け、ボートと桟橋を置く。森の道には白樺をまぜる ----
big = max(d['water'], key=lambda w: Polygon(list(zip(w[1::2], w[2::2]))).area if near(w[1], w[2])[0] < 700 else 0)
pp = Polygon(list(zip(big[1::2], big[2::2]))); i = min((k for k in range(700) if S[k] > 60), key=lambda k: pp.exterior.distance(Point(P[k]))); e = pp.exterior.interpolate(pp.exterior.project(Point(P[i])))
print('大座法師池', round(pp.area), 'm2 道から', round(pp.exterior.distance(Point(P[i]))), 'm 測点', round(S[i]))
c = pp.centroid; v = np.array([c.x - e.x, c.y - e.y]); v /= np.hypot(*v); n_ = np.array([-v[1], v[0]])
d['pier'] = [[round(e.x, 1), round(e.y, 1), round(float(v[0]), 3), round(float(v[1]), 3), 30, big[0]]]
d['boats'] = []
for k in range(9):
    q = np.array([e.x, e.y]) + (v * (17 + (k % 5) * 2.8) + n_ * (2.8 if k < 5 else -2.8) if k < 7 else v * (60 + 45 * (k - 7)) + n_ * (30 - 50 * (k - 7)))
    if pp.contains(Point(q)): d['boats'].append([round(float(q[0]), 1), round(float(q[1]), 1), round(float(rng.uniform(0, 6.28)), 2) if k >= 7 else round(math.atan2(-n_[0], -n_[1]) + (0 if k < 5 else math.pi), 2), k % 2, big[0]])
d['openView'] = [[-60, 330]]
d['birch'] = [[0, HK[0] - 200], [CH[1] + 100, float(S[-1])]]
T['h'] = [round(float(v), 2) for v in H.ravel()]
d['attribution'] = '標高・道路の形・建物：国土地理院（数値標高モデル 5mメッシュ、道路中心線、ベクトルタイル）を加工して作成'
# 置いた物が道にはみ出していないか（道の端からの距離）
for k in ('torii', 'lantern', 'giant'):
    for t_ in d[k]:
        w_ = t_[3] * 0.42 + 0.6 if k == 'torii' else 0
        for sg in ((-1, 1) if w_ else (0,)):
            i, D = near(t_[0] + sg * w_ * math.cos(t_[2] if w_ else 0), t_[1] - sg * w_ * math.sin(t_[2] if w_ else 0))
            assert D - HW[i] > 1.5, (k, t_, '道の端から', round(D - HW[i], 1), 'm')
d['id'] = 'togakushi_birdline'; d['name'] = '戸隠（バードライン）'
json.dump(d, open(CJ, 'w'), ensure_ascii=False, separators=(',', ':'))
print({k: len(d[k]) for k in ('water', 'torii', 'steps', 'giant', 'lantern', 'boats')})
