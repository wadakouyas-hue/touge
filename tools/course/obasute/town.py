# 長野道 姨捨SA⇔更埴IC：下り線・上り線の組み立て（down/course.json と up/course.json）から、ゲームのデータ3つを作る
#   data/obasute_base.json 共通の土台（地形・遠くの山・建物・植生・横道・川・駐車場・町の明かり）、data/obasute.json 下り線、data/obasute_up.json 上り線
# 使い方: 作業フォルダ（/tmp/obasute）で python3 town.py
# 場所は地理院の航空写真とベクトルタイル。建物の高さ・色、駐車場の区画、町の家の並びは [推]
import glob, json, math, random, sys, numpy as np, mapbox_vector_tile as mvt
from scipy.ndimage import gaussian_filter1d as gs
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely import contains_xy
HERE = '/home/user/touge/'; Q = np.load(HERE + 'tools/course/obasute/lanes.npz')
B = json.load(open('down/course.json')); o = B['origin']; kx = 111320 * math.cos(math.radians(o['lat'])); ky = 110950
N18 = 2 ** 18 * 256; ORG = {'sa': (59296780, 26237248), 'ic': (59303255, 26224832)}
def xz(lon, lat): return ((lon - o['lon']) * kx, -(lat - o['lat']) * ky)
def px(w, x, y): return xz((ORG[w][0] + x) / N18 * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (ORG[w][1] + y) / N18)))))
rnd = random.Random(7); r1 = lambda L: [round(float(v), 1) for v in L]; flat = lambda L: r1(v for p in L for v in p)
T = B['terrain']; H = np.array(T['h'], float).reshape(T['nz'], T['nx']); cs = T['cell']
class Road: pass
R = {}
for u in ('down', 'up'):
    r = R[u] = Road(); d = r.d = json.load(open(f'{u}/course.json')); r.P = np.array([p[:4] for p in d['pts']]); r.n = len(r.P); z = np.load(f'{u}/ref.npz')
    assert abs(d['origin']['lon'] - o['lon']) < 1e-9
    r.S = np.r_[0, np.cumsum(np.hypot(*np.diff(r.P[:, :2], axis=0).T))]; r.S -= r.S[d['startIdx']]; r.kind = np.zeros(r.n, int)
    for a, b, k in d['kinds']: r.kind[a:b + 1] = k
    D = np.array([xz(*p) for p in z['D']]); t = cKDTree(D); f = np.gradient(r.P[:, :2], axis=0); f /= np.hypot(*f.T)[:, None]
    dist, j = t.query(r.P[:, :2]); v = D[j] - r.P[:, :2]; r.lane = v[:, 0] * -f[:, 1] + v[:, 1] * f[:, 0]; r.ref = z['s'][j].copy()   # 2車線の境の、中心からの横の位置（右が＋）と基準距離
    ok = np.where((abs(r.lane) < 9) & (j > 0) & (j < len(D) - 1))[0]; ok = max(np.split(ok, np.where(np.diff(ok) > 3)[0] + 1), key=len)   # いちばん長く続く所 = 本線（ICのループが本線をくぐる所は含めない）
    end = np.ones(r.n, bool); end[ok[0]:ok[-1] + 1] = False; r.ref[end] = -1; r.lane[end] = np.nan
    r.DF = np.array([xz(*p) for p in z['DF']]); r.sF = z['sF']
    print(u, '点', r.n, '本線', int((~end).sum()), '境の位置 %.2f〜%.2f' % (np.nanmin(r.lane), np.nanmax(r.lane)))
# ---- 縦の線：高速道路らしく、ゆるやかに。上下が並ぶ区間は同じ高さにそろえる ----
uni = lambda s: np.interp(s, Q['s'], gs(Q['uni'].astype(float), 6))
for r in R.values():
    y = r.P[:, 2].copy(); main = gs((r.ref >= 0).astype(float), 25); a, b = gs(y, 38, mode='nearest'), gs(y, 10, mode='nearest'); r.y0 = y; r.y = a * main + b * (1 - main)
def at(r, s):  # 基準距離 s での高さ
    m = r.ref >= 0; i = np.argsort(r.ref[m]); return np.interp(s, r.ref[m][i], r.y[m][i])
new = {}
for u, w in (('down', 'up'), ('up', 'down')):
    r, q = R[u], R[w]; k = np.where(r.ref >= 0, uni(r.ref), 0.); lo, hi = q.ref[q.ref >= 0].min(), q.ref[q.ref >= 0].max(); k *= np.clip((r.ref - lo) / 200, 0, 1) * np.clip((hi - r.ref) / 200, 0, 1)
    new[u] = r.y + gs((at(q, r.ref) - r.y) * .5 * k, 12)
for u, r in R.items():
    r.y = new[u]; g = np.gradient(r.y) / np.gradient(r.S); print(u, '勾配 最大 %.1f%% 95%%点 %.1f%%' % (abs(g).max() * 100, np.percentile(abs(g), 95) * 100), '元の高さとの差 %.1f〜%.1f' % ((r.y - r.y0).min(), (r.y - r.y0).max()))
    r.P[:, 2] = r.y
d_ = R['down']; i, j = [int(np.abs(d_.S - s).argmin()) for s in (11502, 11830)]; m = cKDTree(d_.P[9000 // 2:, :2]) if 0 else None
near = lambda r, p: int(np.hypot(r.P[:, 0] - p[0], r.P[:, 1] - p[1]).argmin())
# ---- 白線の位置。lane = 2車線の境、ll = 走行車線の左の線（境 − 3.5）、lo = 舗装の左の端の線。分かれ道では境なし ----
for r in R.values():
    tun = gs((r.kind == 2).astype(float), 8); hw = r.P[:, 3] / 2; r.lines = []
    for i in range(r.n):
        ln = r.lane[i]; lft = -hw[i] + 1.9 - tun[i]
        if ln != ln or hw[i] < 3.6: r.lines.append([None, round(-hw[i] + .95, 2), round(hw[i] - .95, 2)]); continue
        r.lines.append([round(ln, 2), round(min(lft, ln - 3.5), 2), round(min(ln + 3.5, hw[i] - .5), 2)])
for r in R.values():   # 分かれ道の線と本線の線のつなぎ目をなめらかに
    m = np.array([q[0] is not None for q in r.lines]); e = np.where(m[1:] != m[:-1])[0]; w = np.clip(1.4 - np.abs(np.arange(r.n)[:, None] - e[None]).min(1) / 25, 0, 1)
    for k in (1, 2):
        v = np.array([q[k] for q in r.lines], float); u = v + (gs(v, 9, mode='nearest') - v) * w
        for i in range(r.n): r.lines[i][k] = round(float(u[i]), 2)
iP = lambda *p: near(R['down'], p)   # 下りSA の中の場所 → 点の番号
for i in range(iP(-164.2, -126.8), iP(-6, 25.5)): R['down'].lines[i][1] = None   # 駐車場の側（左）に線は無い
# ---- コースにつながる、ほかの道（extra.py）----
sys.path.insert(0, HERE + 'tools/course/obasute'); import extra
def ground(x, z):  # 標高データの地面
    fx, fz = np.clip((x - T['x0']) / cs, 0, T['nx'] - 1.001), np.clip((z - T['z0']) / cs, 0, T['nz'] - 1.001); ix, iz = int(fx), int(fz); u, v = fx - ix, fz - iz
    return float((H[iz, ix] * (1 - u) + H[iz, ix + 1] * u) * (1 - v) + (H[iz + 1, ix] * (1 - u) + H[iz + 1, ix + 1] * u) * v)
tr = []; EX, paint_, poles = extra.build(R, ground, tr); print('\n'.join(tr))
# ---- 待避所・駐車場・料金所の広場（車で入れる舗装）[左0/右1, 舗装0, 測点, 幅, …] ----
gd = float(d_.S[near(d_, px('ic', 710, 640))]); up = R['up']; gu = float(up.S[near(up, px('ic', 672, 640))]); W2 = 3.3; ppx = .48
pl = lambda s, a, b, w, e: [s - a - e, 0, s - a, w, s + b, w, s + b + e, 0]
Si = lambda i: float(d_.S[i])   # 点の番号 → 測点
AP = [(-164.2, -126.8, 0), (-170.4, -115.5, 20), (-173, -102.3, 27), (-166.2, -76.3, 31), (-130, -17.5, 31), (-111, 10.5, 38), (-95, 31.5, 38), (-62, 50.2, 36), (-38, 48.4, 30), (-28, 45, 18), (-20, 40.6, 14), (-13, 35, 11), (-7.5, 28.5, 7), (-2, 16, 0)]   # 外側の車線の左（内側）に広がる駐車場 (x, z, 幅)
d_.d['apron'] = [[0, 0, *r1(v for x, z, w in AP for v in (Si(iP(x, z)), w))], [0, 0, *r1(pl(gd, 60, 45, 23, 38))], [1, 0, *r1(pl(gd, 70, 45, 3.9, 30))]]
e = float(up.S[-1]); s1 = float(up.S[near(up, px('sa', 738, 404))])
up.d['apron'] = [[0, 0, *r1([s1 + 4, 0, s1 + 26, 24, e - 40, 30, e, 30])], [0, 0, *r1(pl(gu, 45, 60, 7.5, 34))], [1, 0, *r1(pl(gu, 45, 70, 4.2, 30))]]
if 'x' in sys.argv: import pickle; pickle.dump({'ex': {k: (x.P, x.w) for k, x in EX.items()}, 'rd': [r.P for r in R.values()], 'paint': paint_, 'poles': poles}, open('/tmp/hx/ex.pkl', 'wb')); sys.exit()
print('料金所 下り %.0f m・上り %.0f m、上りの終わり %.0f m（ゴール %.0f）' % (gd, gu, e, up.S[up.d['finishIdx']]))
# ---- 道の形（建物・横道・川を除く時に使う） ----
def ribbon(r, m=0, kinds=(0, 1)):
    G = []
    for i in range(0, r.n - 1, 8):
        if r.kind[i] in kinds: G.append(LineString(r.P[i:i + 9, :2]).buffer(r.P[i:i + 9, 3].max() / 2 + m, cap_style=2))
    return unary_union(G)
road = unary_union([ribbon(r, 1.5) for r in R.values()]); wide = unary_union([ribbon(r, 9) for r in R.values()])
# ---- 平らな広場（SA の駐車場と料金所）：航空写真の舗装の形。地形も道の高さにそろえる ----
AS = 0x74767a; field = []
def pave(col, w, pts, r, a=0, b=None):   # a〜b = 高さを合わせる道の範囲（点の番号）
    near = lambda r, q: a + int(np.hypot(r.P[a:b, 0] - q[0], r.P[a:b, 1] - q[1]).argmin())
    p = Polygon([px(w, *q) for q in pts]).buffer(0); y = float(r.P[near(r, p.centroid.coords[0]), 2]); cut = p.difference(road)
    for iz in range(T['nz']):
        zz = T['z0'] + iz * cs
        if not p.bounds[1] - 30 < zz < p.bounds[3] + 30: continue
        for ix in range(T['nx']):
            xx = T['x0'] + ix * cs
            if p.bounds[0] - 30 < xx < p.bounds[2] + 30:
                e = p.distance(Point(xx, zz))
                if e < 26: k = max(0, 1 - max(0, e - 8) / 18); i = near(r, (xx, zz)); yy = r.P[i, 2] if math.hypot(*(r.P[i, :2] - (xx, zz))) < 80 else y; H[iz, ix] += (yy - .3 - H[iz, ix]) * k
    for q in getattr(cut, 'geoms', [cut]):
        if q.area > 25: field.append([col, *flat(list(q.simplify(.4).exterior.coords)[:-1])])
    return y
S2 = lambda L: [(330 + x / 2, 180 + y / 2) for x, y in L]   # SA の拡大写真（2倍）の画素
yd = pave(AS, 'sa', S2([(185, 640), (470, 1085), (610, 1070), (770, 1225), (830, 1230), (790, 1290), (640, 1345), (500, 1310), (400, 1235), (240, 960), (130, 760), (125, 660), (150, 610)]), d_, iP(-164.2, -126.8), iP(-1.4, 13.5))   # 建物の裏の道（低い）には合わせない
yu = pave(AS, 'sa', S2([(800, 420), (980, 445), (1165, 815), (1300, 840), (1355, 1000), (1200, 1300), (1130, 1090), (1040, 900), (920, 610)]), up)
yg = pave(AS, 'ic', [(655, 470), (725, 480), (762, 590), (764, 735), (735, 790), (700, 850), (655, 800), (648, 640)], d_)
# ---- 横道：高速道路の線を除き、高速道路と交わる所は、下をくぐる（途切れさせる）か、上を渡る橋にする ----
F = json.load(open('roads_all.json')); hwy = {'高速自動車国道等'}; over = []; side = []
ids = [LineString([xz(*c[:2]) for c in f['geometry']['coordinates']]) for f in F if f['properties']['rdCtg'] in hwy and f['geometry']['type'] == 'LineString']
HWL = unary_union([l.buffer(7) for l in ids])
cen = {u: LineString(r.P[::4, :2]) for u, r in R.items()}; keep = prep(unary_union([c.buffer(170) for c in cen.values()])); WID = {'3m未満': 2.6, '3m-5.5m未満': 4.2, '5.5m-13m未満': 6.5, '13m-19.5m未満': 13, '19.5m以上': 18}
gnd = lambda x, z: float(H[int(np.clip((z - T['z0']) / cs, 0, T['nz'] - 1)), int(np.clip((x - T['x0']) / cs, 0, T['nx'] - 1))])
solid = unary_union([ribbon(r, 7, (0,)) for r in R.values()])
for f in F:
    p = f['properties']
    if p['type'] != '通常部' or p['state'] == 'トンネル' or p['rdCtg'] in hwy or f['geometry']['type'] != 'LineString': continue
    l = LineString([xz(*c[:2]) for c in f['geometry']['coordinates']])
    if l.length < 4 or not keep.intersects(l): continue
    w = WID.get(p['rnkWidth'], 4)
    if p['state'] == '橋・高架' and l.intersects(solid) and any(l.intersects(c) for c in cen.values()):
        y = max(max(float(r.P[near(r, (lambda q: (q.x, q.y))(l.intersection(cen[u]).centroid)), 2]) for u, r in R.items() if l.intersects(cen[u])) + 5.9, 0); a, b = l.coords[0], l.coords[-1]
        L = math.dist(a, b); k = max(0, 46 - L) / 2 / L; a, b = [(a[i] + (a[i] - b[i]) * k) for i in (0, 1)], [(b[i] + (b[i] - a[i]) * k) for i in (0, 1)]   # 短い橋は、盛土の外まで延ばす
        over.append([*r1([*a, *b]), w + 1, 0xc0bdb2, round(y, 1)]); continue
    g = l.difference(solid if p['state'] == '通常部' else unary_union([]))
    for q in getattr(g, 'geoms', [g]):
        if q.length > 4: side.append([w, *flat(q.simplify(.5).coords)])
print('横道', len(side), '上を渡る橋', [(v[:4], v[6]) for v in over])
# ---- 建物：道・広場にかかる物を除く ----
SAB = unary_union([Polygon(p).buffer(1.5) for p in (   # SA の建物は、形を js/world/servicearea.js で作る
    [(-116, -91), (-102, -99), (-71, -53), (-87, -44)], [(-80.5, -40.5), (-68.5, -48), (-59, -32.5), (-71, -26)], [(-100, -101), (-84, -101), (-60, -60), (-68, -56)],
    [(-135, -103), (-122, -103), (-122, -91), (-135, -91)],
    [(56.5, -164), (71, -171.5), (100, -118), (80.5, -112)], [(83, -109), (102, -118), (109, -101), (88, -92)])])
B2 = json.load(open('down/course.json')).get('bld') or []; U2 = json.load(open('up/course.json')).get('bld') or []; bld = []; seen = set(); pave_ = unary_union([Polygon(list(zip(f[1::2], f[2::2]))).buffer(0) for f in field] + [road])
for b in B2 + U2:
    k = (round(b[2]), round(b[3]))
    if k in seen: continue
    seen.add(k); p = Polygon(list(zip(b[2::2], b[3::2]))).buffer(0)
    if p.is_empty or p.intersection(pave_).area > .12 * p.area: continue
    if p.intersection(SAB).area > .25 * p.area: continue
    bld.append(b)
poly = [Polygon(list(zip(b[2::2], b[3::2]))) for b in bld]; facade = []
def paint(p, h, wc, rc):
    k = min(range(len(bld)), key=lambda j: poly[j].distance(Point(p))); print('  建物', r1(p), '距離 %.0f 面積 %.0f' % (poly[k].distance(Point(p)), poly[k].area))
    if poly[k].distance(Point(p)) < 14: bld[k][0] = h; bld[k][1] = 3102; facade.append([k, wc, rc])
paint(px('ic', 797, 670), 6, 0xe4e1d6, 0xb9bdc0)
# ---- 千曲川の水面 ----
TI = {}; n16 = 65536; gx0, gz0, gx1, gz1 = T['x0'] + 30, T['z0'] + 30, T['x0'] + (T['nx'] - 4) * cs, T['z0'] + (T['nz'] - 4) * cs; polys = []; rail = []
for fn in glob.glob('/tmp/vt/*_*.pbf'):
    tx, ty = map(int, fn.split('/')[-1][:-4].split('_')); lat = lambda y: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n16)))); lo = tx / n16 * 360 - 180
    x, z = xz(lo, lat(ty))
    if not (gx0 - 600 < x < gx1 and gz0 - 100 < z < gz1 + 600): continue
    q = lambda c: xz(lo + 360 / n16 * c[0] / 4096, lat(ty + c[1] / 4096)); L = mvt.decode(open(fn, 'rb').read(), default_options={'y_coord_down': True})
    for ft in L.get('WA', {'features': []})['features']:
        g = ft['geometry']
        for c in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']): polys.append(Polygon([q(v) for v in c[0]], [[q(v) for v in h] for h in c[1:]]).buffer(.4))
    for ft in L.get('RailCL', {'features': []})['features']:
        g = ft['geometry']
        for c in ([g['coordinates']] if g['type'] == 'LineString' else g['coordinates']): rail.append((ft['properties'], LineString([q(v) for v in c])))
WA = unary_union(polys).intersection(box(gx0, gz0, gx1, gz1)); line = unary_union(list(cen.values())); river = []
ex, ez = np.meshgrid(T['x0'] + np.arange(T['nx']) * cs, T['z0'] + np.arange(T['nz']) * cs)
for g in getattr(WA, 'geoms', [WA]):
    if g.area < 2500 or g.distance(line) > 1600: continue
    ins = contains_xy(g, ex, ez); A = np.c_[ex[ins], ez[ins], H[ins]]
    if len(A) < 4: continue
    t = cKDTree(A[:, :2]); lev = lambda x, z: float(np.percentile(A[t.query((x, z), k=min(50, len(A)))[1], 2], 20)); pg = prep(g); st = 80
    for a in range(int(g.bounds[0] // st), int(g.bounds[2] // st) + 1):
        for b in range(int(g.bounds[1] // st), int(g.bounds[3] // st) + 1):
            q = box(a * st, b * st, a * st + st, b * st + st)
            if not pg.intersects(q): continue
            c = g.intersection(q)
            for e in getattr(c, 'geoms', [c]):
                if e.geom_type == 'Polygon' and e.area > 4: river.append([v for x, z in e.simplify(.6).exterior.coords[:-1] for v in (round(x, 1), round(lev(x, z), 1), round(z, 1))])
    m = contains_xy(g.buffer(4), ex, ez)
    for iz, ix in np.argwhere(m): H[iz, ix] = min(H[iz, ix], lev(ex[iz, ix], ez[iz, ix]) - 1.6)
print('水面の切片', len(river))
# ---- 北陸新幹線の高架（更埴IC の上をまたぐ） [高さ, x, z, …]（つながる向きに並べる） ----
import collections; print('線路', collections.Counter(str({k: v for k, v in p.items() if k.startswith('vt')}) for p, _ in rail).most_common(6))
ic = Point(px('ic', 620, 170)); C = [l for p, l in rail if l.distance(ic) < 2600]; best = min(C, key=lambda l: l.distance(ic)) if C else None
if best is not None:
    chain = list(best.coords); used = {id(best)}
    for _ in range(80):
        ok = False
        for l in C:
            if id(l) in used: continue
            c = list(l.coords)
            for e in (0, -1):
                for v in (c, c[::-1]):
                    a, b = (chain[-1], chain[-2]) if e else (chain[0], chain[1]); w_ = v if e else v[::-1]; s_ = w_[0] if e else w_[-1]; t_ = w_[1] if e else w_[-2]
                    if math.dist(a, s_) < 1.5 and (a[0] - b[0]) * (t_[0] - s_[0]) + (a[1] - b[1]) * (t_[1] - s_[1]) > .9 * math.dist(a, b) * math.dist(t_, s_):
                        chain = chain + w_[1:] if e else w_[:-1] + chain; used.add(id(l)); ok = True; break
                if ok: break
            if ok: break
        if not ok: break
    SK = LineString(chain); c = list(SK.coords)
    for e in (0, 1):  # 端は、まっすぐ 700m 延ばす
        a, b = c[0], c[1]; k = 700 / math.dist(a, b); c = [(a[0] + (a[0] - b[0]) * k, a[1] + (a[1] - b[1]) * k)] + c; c = c[::-1]
    SK = LineString(c); SK = LineString([SK.interpolate(e) for e in np.arange(0, SK.length, 30)]); X = SK.intersection(line); yk = max(float(r.P[near(r, (q.x, q.y)), 2]) for q in getattr(X, 'geoms', [X]) for r in R.values() if math.dist(r.P[near(r, (q.x, q.y)), :2], (q.x, q.y)) < 20) + 7.6
    print('新幹線の高架 長さ %.0f m 高さ %.1f（道と交わる所 %d）' % (SK.length, yk, len(getattr(X, 'geoms', [X])))); shinkansen = [round(yk, 1), *flat(SK.coords)]
    bld_ = [k for k, p in enumerate(poly) if p.intersects(SK.buffer(7))]
    for k in bld_: bld[k][0] = min(bld[k][0], 4)
# ---- 善光寺平の町：道路の線に沿って家と明かりを置く（1軒ずつは実際と違う）[推] [x, z, …] ----
L = []; line2 = prep(line.buffer(160))
for f in F:
    p = f['properties']
    if p['type'] != '通常部' or p['state'] != '通常部' or p['rdCtg'] in hwy or f['geometry']['type'] != 'LineString': continue
    l = LineString([xz(*c[:2]) for c in f['geometry']['coordinates']])
    if l.length < 12 or l.length > 260: continue
    for e in np.arange(8, l.length, 26):
        if rnd.random() < .5: continue
        q, q2 = l.interpolate(e), l.interpolate(e + 1); s_ = rnd.choice((-1, 1)) * rnd.uniform(9, 15); dx, dz = q2.x - q.x, q2.y - q.y; x, z = q.x - dz * s_, q.y + dx * s_
        if gx0 < x < gx1 and gz0 < z < gz1 and gnd(x, z) < 480 and not line2.contains(Point(x, z)): L.append((x, z))
t = cKDTree(L); D_ = np.array([len(v) for v in t.query_ball_point(L, 70)]); L = [q for q, k in zip(L, D_) if k > 7]; rnd.shuffle(L); L = L[:4200]; print('町の家', len(L)); town = [round(v) for q in L for v in q]
# ---- 木を置かない所：SA のまわり、料金所、見晴らし（姨捨の下り線から善光寺平の側） ----
op = [[*r1(px('sa', *S2([q])[0])), rr] for q, rr in (((300, 620), 26), ((420, 800), 34), ((560, 960), 30), ((700, 1150), 26), ((300, 1000), 30), ((450, 1200), 34), ((620, 1200), 34), ((1000, 600), 34), ((1120, 480), 30), ((1200, 680), 28), ((1150, 950), 36), ((1250, 1050), 34), ((1180, 1180), 28))]
op += [[*r1(px('ic', *q)), 26] for q in ((680, 520), (740, 560), (690, 620), (745, 660), (700, 740), (790, 660))]
op += [[-92, 58, 15], [-68, 66, 15], [-42, 64, 15], [-18, 57, 13], [10, 30, 9], [13, 22, 13], [17, -3, 13], [15, -27, 13]]   # 南の端の外側は草地（航空写真）
op += [[28, -178, 16], [48, -186, 18], [98, -78, 14]]
def off(r, s, w): i = int(np.abs(r.S - s).argmin()); f = r.P[min(r.n - 1, i + 1), :2] - r.P[max(0, i - 1), :2]; f /= np.hypot(*f); return [float(r.P[i, 0] - f[1] * w), float(r.P[i, 1] + f[0] * w)]
thin = []
for r, sg in ((d_, 1), (up, -1)):  # 谷側（善光寺平の側）は、低い木だけにして眺めを開く
    for s in np.arange(200, float(r.S[-1]) - 200, 36):
        i = int(np.abs(r.S - s).argmin())
        if r.kind[i] == 2: continue
        for w in (-1, 1):
            q = off(r, s, w * 45)
            if gnd(*q) < r.P[i, 2] - 4: thin.append([*r1(q), 30, .18])
far = json.load(open('down/course.json'))['far']; veg = json.load(open('down/course.json'))['veg']; T['h'] = [round(float(v), 1) for v in H.ravel()]
at_ = '標高・道路の形・建物・水面：国土地理院（数値標高モデル 5mメッシュ、道路中心線、ベクトルタイル、航空写真）を加工して作成'
# ---- 駐車の区切り（SA の航空写真から。[両端の x,z, 幅, 0 乗用車 / 1 大型車, 近くの道]）、スマートICのゲート、料金所の屋根 ----
C2 = lambda u, v: px('sa', 380 + u / 2, 470 + v / 2)   # 切り出した拡大写真（2倍）の画素
lots = [[*r1([*C2(*q[:2]), *C2(*q[2:4])]), round(q[4] / 2 * ppx, 1), q[5]] for q in (
    (95, 115, 275, 395, 45, 0), (80, 225, 265, 500, 56, 1), (278, 455, 338, 510, 50, 0), (345, 565, 470, 740, 56, 1), (455, 540, 570, 740, 66, 1), (532, 520, 645, 695, 52, 0),
    (860, 60, 960, 215, 56, 1), (945, 30, 1040, 225, 45, 0), (985, 280, 1095, 500, 56, 1), (1058, 285, 1165, 530, 52, 1), (1122, 280, 1200, 480, 60, 0))]
g0, g1 = C2(795, 868), C2(790, 935); smart = r1([*g0, math.atan2(g1[0] - g0[0], g1[1] - g0[1])]); smart[2] = round(math.atan2(g1[0] - g0[0], g1[1] - g0[1]), 3)
ext = [{'pts': [[round(float(a), 2) for a in (q[0], q[1], y, w + .2)] + [0] for q, y, w in zip(x.P, x.y, x.w)], 'lines': x.lines,
        'kinds': [[int(g[0]), int(g[-1]), 1] for g in np.split(np.where(x.kind == 1)[0], np.where(np.diff(np.where(x.kind == 1)[0]) > 1)[0] + 1) if len(g)]} for x in EX.values()]
sh = float(d_.S[np.where(d_.ref >= 0)[0][0]]) - 354; print('下りの測点は v0.119 の版より +%.0f m' % sh)   # 建物の裏から始まり、駐車場の外側を回る分
base = {'extra': ext, 'paint': paint_, 'poles': poles, 'origin': o, 'terrain': T, 'far': far, 'bld': bld, 'facade': facade, 'veg': veg, 'side': side, 'river': river, 'field': field, 'open': op, 'thin': thin, 'over': over, 'shinkansen': shinkansen, 'lots': lots, 'smart': smart, 'homes': town, 'noPole': [[-900, 13400]], 'attribution': at_}
json.dump(base, open(HERE + 'data/obasute_base.json', 'w'), ensure_ascii=False, separators=(',', ':'))
TN = {'down': ['芝山トンネル', '八幡トンネル', '小坂トンネル', '稲荷山トンネル', '長谷トンネル']}; TN['up'] = TN['down'][::-1]
for u, f, name, tw in (('down', 'obasute', '長野自動車道 姨捨', 'obasute_up'), ('up', 'obasute_up', '長野自動車道 姨捨', 'obasute')):
    r, d = R[u], R[u].d; k = [q for q in d['kinds'] if q[2] == 2]; assert len(k) == 5, k
    pts = [[round(float(a[0]), 2), round(float(a[1]), 2), round(float(a[2]), 2), round(float(a[3]), 2), 0] for a in r.P]
    out = {'id': 'nagano_ex_' + u + ('3' if u == 'down' else ''), 'name': name, 'base': 'obasute_base', 'twin': tw, 'loop': False, 'pts': pts, 'startIdx': d['startIdx'], 'finishIdx': d['finishIdx'], 'kinds': d['kinds'], 'apron': d['apron'], 'skip': 60,
           'tunnels': [[t, 'new'] for t in TN[u]], 'highway': {'dir': u, 'lines': r.lines, 'gate': round(gd if u == 'down' else gu, 1), **({'flat': iP(.3, -8), 'guide': [[iP(-158.5, -134), iP(-6, 25.5), 0]], 'letter': [[iP(-.6, 2), 0, 'ETC', 'カード', 'OK?'], [iP(-14, 36), 0, '止', 'ま', 'れ']], 'red': [[r1([3230 + sh])[0], r1([3500 + sh])[0]]]} if u == 'down' else {'net': [[900, 1100]], 'guide': [[int(r.d['finishIdx']) + 8, r.n - 12, 0]]})}}
    json.dump(out, open(HERE + f'data/{f}.json', 'w'), ensure_ascii=False, separators=(',', ':')); print(f, '長さ %.0f m' % (r.S[d['finishIdx']]), '標高 %.0f → %.0f' % (r.P[d['startIdx'], 2], r.P[d['finishIdx'], 2]), 'トンネル', [(t, round(float(r.S[a])), round(float(r.S[b] - r.S[a]))) for t, (a, b, _) in zip(TN[u], k)])
