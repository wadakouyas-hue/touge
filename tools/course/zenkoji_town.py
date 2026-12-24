# 善光寺周回：航空写真から、地面の色・木の位置・屋根の色・駐車場・墓地などを data/zenkoji.json の town などに入れる（v0.52）
# 使い方: python3 tools/course/zenkoji_town.py [確認用の画像の保存先]   （何度実行してもよい。航空写真は作業フォルダ TILES に取り置く。写真そのものは repo に入れない）
# 位置は地理院の航空写真（seamlessphoto z18）で読んだもの。塀の種類・石敷きの範囲・歩道の有無・信号・灯籠は写真からの [推]
import json, math, os, sys, urllib.request, concurrent.futures as cf
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import uniform_filter
from scipy.spatial import cKDTree
CJ = 'data/zenkoji.json'; TILES = os.environ.get('TILES', '/tmp/zk/t'); os.makedirs(TILES, exist_ok=True)
d = json.load(open(CJ)); o = d['origin']; kx = 111320 * math.cos(math.radians(o['lat'])); ky = 110950; Z = 18; N = 2 ** Z * 256
P = np.array([p[:4] for p in d['pts']])
def px(x, z):
    s = math.radians(o['lat'] - z / ky); return (o['lon'] + x / kx + 180) / 360 * N, (1 - math.asinh(math.tan(s)) / math.pi) / 2 * N
X0, X1, Z0, Z1 = P[:, 0].min() - 90, P[:, 0].max() + 90, P[:, 1].min() - 90, P[:, 1].max() + 90
a, b = px(X0, Z0), px(X1, Z1); T = [(x, y) for x in range(int(a[0] // 256), int(b[0] // 256) + 1) for y in range(int(a[1] // 256), int(b[1] // 256) + 1)]
def get(t):
    f = f'{TILES}/{t[0]}_{t[1]}.jpg'
    if not os.path.exists(f): open(f, 'wb').write(urllib.request.urlopen(f'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{Z}/{t[0]}/{t[1]}.jpg', timeout=30).read())
    return Image.open(f).convert('RGB')
with cf.ThreadPoolExecutor(8) as e: F = list(e.map(get, T))
ox, oy = T[0][0] * 256, T[0][1] * 256; im = Image.new('RGB', ((T[-1][0] - T[0][0] + 1) * 256, (T[-1][1] - T[0][1] + 1) * 256))
for t, f in zip(T, F): im.paste(f, (t[0] * 256 - ox, t[1] * 256 - oy))
A = np.asarray(im).astype(np.float32); H, W = A.shape[:2]
q = lambda x, z: (px(x, z)[0] - ox, px(x, z)[1] - oy)
u0, v0 = q(0, 0); u1, v1 = q(100, 100); mx, mz = 100 / (u1 - u0), 100 / (v1 - v0)  # 1画素の長さ m
G = lambda u, v: ((u - u0) * mx, (v - v0) * mz)      # 写真の画素 → 座標
SM = lambda x, y: G(x * W / 1000, y * W / 1000)      # 幅1000 に縮めた写真で読んだ位置
CE = lambda x, y: G(1040 + x / 2.0833, 560 + y / 2.0833)  # 東側を拡大した写真で読んだ位置
near = cKDTree(P[:, :2]); HW = P[:, 3] / 2
blds = [list(zip(k[2::2], k[3::2])) for k in d['bld']]
# 建物・道の範囲（木を置かない）
mask = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(mask); only = Image.new('L', (W, H), 0); do = ImageDraw.Draw(only)
for k in blds: dr.polygon([q(*c) for c in k], fill=255, outline=255); do.polygon([q(*c) for c in k], fill=255)
for r in d['side']: dr.line([q(r[i], r[i + 1]) for i in range(1, len(r) - 1, 2)], fill=255, width=int((r[0] + 2.4) / mx))
mk, bm = np.asarray(mask) > 0, np.asarray(only) > 0
# 色：写真は白っぽくかすんでいるので、暗い所を引いて濃くする
C = np.clip((A - 62) * 1.18, 0, 255); C = np.clip(C + (C - C.mean(2, keepdims=True)) * 0.75, 0, 255)
# 1) 地面の色：地形の1マス（12m）ごと。建物と濃い木は除いた平均
TR = d['terrain']; g0 = max(0, int((X0 - TR['x0']) // 12)); g1 = min(TR['nx'] - 2, int((X1 - TR['x0']) // 12)); h0 = max(0, int((Z0 - TR['z0']) // 12)); h1 = min(TR['nz'] - 2, int((Z1 - TR['z0']) // 12))
R_, G_, B_ = (uniform_filter(A[..., i], 7) for i in range(3)); lum = (R_ + G_ + B_) / 3; gr = G_ - (R_ + B_) / 2
tree = (gr > 2.6) & (lum < 124)
ground = []
for iz in range(h0, h1 + 1):
    for ix in range(g0, g1 + 1):
        a, b = q(TR['x0'] + ix * 12, TR['z0'] + iz * 12); s = np.s_[max(0, int(b)):int(b + 12 / mz), max(0, int(a)):int(a + 12 / mx)]
        ok = ~bm[s] & ~tree[s] & (lum[s] > 95); f = tree[s].mean() if tree[s].size else 0
        c = np.median(C[s][ok], axis=0) if ok.sum() > 25 else np.array([112, 110, 104])
        c = c * (1 - 0.45 * f) + np.array([70, 78, 50]) * 0.45 * f   # 木の下は暗い土と草
        ground.append(int(c[0]) << 16 | int(c[1]) << 8 | int(c[2]))
# 2) 木：約6m おきに、濃い緑の所へ
rng = np.random.default_rng(5); trees = []
for z in np.arange(Z0, Z1, 5.2):
    for x in np.arange(X0, X1, 5.2):
        x_, z_ = x + rng.uniform(-1.6, 1.6), z + rng.uniform(-1.6, 1.6); u, v = map(int, q(x_, z_))
        if not (4 < u < W - 4 and 4 < v < H - 4) or tree[v - 4:v + 5, u - 4:u + 5].mean() < 0.42 or mk[v, u]: continue
        dd, i = near.query((x_, z_))
        if dd < HW[i] + 2.6: continue
        big = tree[max(0, v - 22):v + 23, max(0, u - 22):u + 23].mean()     # まわりも木なら大きな木
        trees.append([round(float(x_), 1), round(float(z_), 1), round(float((5 + 9 * big) * rng.uniform(0.8, 1.2)), 1)])
# 3) 屋根の色：建物ごとの真ん中の値
roofs = {}
for i, k in enumerate(blds):
    if d['bld'][i][1] >= 9000: continue
    p = [q(*c) for c in k]; us = [c[0] for c in p]; vs = [c[1] for c in p]
    if min(us) < 0 or min(vs) < 0 or max(us) >= W or max(vs) >= H: continue
    x0, y0 = int(min(us)), int(min(vs)); m = Image.new('L', (int(max(us)) - x0 + 2, int(max(vs)) - y0 + 2), 0); ImageDraw.Draw(m).polygon([(c[0] - x0, c[1] - y0) for c in p], fill=255); m = np.asarray(m) > 0
    s = C[y0:y0 + m.shape[0], x0:x0 + m.shape[1]]; m = m[:s.shape[0], :s.shape[1]]
    if m.sum() < 20: continue
    c = np.median(s[m], axis=0) * 0.8; roofs[i] = int(c[0]) << 16 | int(c[1]) << 8 | int(c[2])
# 4) 境内と東隣の寺の大きな建物：窓のあるビルではなく、入母屋の瓦屋根の堂にする（種類 9024、高さは大きさから [推]）
from matplotlib.path import Path
AREA = [Path([SM(*p) for p in ((452, 160), (800, 160), (795, 335), (640, 390), (632, 528), (440, 528), (440, 330))]), Path([SM(*p) for p in ((645, 385), (738, 352), (778, 372), (772, 505), (700, 520), (636, 520))])]
for i, k in enumerate(blds):
    e = d['bld'][i]; ar = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(k, k[1:] + k[:1]))) / 2; m = np.mean(k, axis=0)
    if e[1] >= 9000 and e[1] != 9024 or ar < 70 or not any(p.contains_point(m) for p in AREA): continue
    e[0] = round(min(15, 5.2 + math.sqrt(ar) * 0.3), 1); e[1] = 9024; roofs.pop(i, None); near_t = near.query(m)[0]; print('堂', np.round(m), round(ar), e[0])
rnd = lambda pts: [round(float(v), 1) for p in pts for v in p]
d['town'] = {
    'g': [g0, h0, g1 - g0 + 1, ground], 'roof': roofs,
    # 石敷き [測点の始まり, 終わり]：航空写真で明るい灰色に見える範囲。石の種類と大きさは [推]
    'stone': [[1038, 1096], [1250, 1492]],
    # 縁石のある歩道 [始まり, 終わり, 側 0左／1右]。ほかは側溝のふたと狭い路側帯 [推]
    'walk': [[0, 84, 1], [96, 212, 0], [222, 400, 1], [412, 750, 0], [412, 750, 1], [1505, 1640, 0], [1505, 1640, 1], [1655, 1858, 1]],
    'noCenter': [[1030, 1496]],
    'hatch': [[1600, 1634, 1], [1664, 1732, 1]],                               # 斜線の白いゼブラ帯（写真にある）
    # 塀など [始まり, 終わり, 側, 種類]：wall 白壁の塀、stone 低い石垣、hedge 生け垣
    'fence': [[2, 84, 0, 'stone'], [98, 150, 0, 'stone'], [1252, 1356, 0, 'stone'], [1262, 1352, 1, 'wall'], [1372, 1452, 0, 'hedge'], [1384, 1424, 1, 'wall'], [1512, 1636, 0, 'stone'], [1520, 1626, 1, 'hedge'], [1662, 1800, 0, 'stone'], [1812, 1857, 0, 'stone'], [1736, 1796, 1, 'hedge']],
    'auto': [[222, 400], [414, 748], [760, 1036]],                               # 家なみの区間（建物のすき間に塀・生け垣をまぜる）
    'old': [[764, 1250]],                                                         # 古い町並み・宿坊・店の区間（格子・のれん・ひさし）
    # 駐車場 [種類, 車の割合, 角の座標...]
    'lots': [['car', 0.72, *rnd([SM(477, 84), SM(602, 80), SM(600, 148), SM(479, 142)])], ['car', 0.35, *rnd([SM(714, 90), SM(806, 90), SM(804, 147), SM(716, 149)])], ['car', 0.12, *rnd([SM(368, 191), SM(441, 191), SM(441, 240), SM(368, 240)])],
             ['bus', 0.4, *rnd([SM(455, 236), SM(478, 236), SM(474, 388), SM(452, 388)])], ['car', 0.6, *rnd([CE(500, 190), CE(640, 140), CE(690, 150), CE(690, 205), CE(505, 205)])], ['car', 0.3, *rnd([SM(178, 384), SM(217, 384), SM(214, 438), SM(172, 436)])]],
    'lamp': [[1258, 1350, 0], [1376, 1486, 0]],                                  # 石灯籠の並び [推]
}
d['trees'] = trees
d['graves'] = [rnd([CE(252, 365), CE(385, 365), CE(383, 660), CE(236, 640)]), rnd([CE(500, 228), CE(700, 243), CE(692, 345), CE(500, 340)]), rnd([CE(520, 700), CE(690, 648), CE(690, 698), CE(522, 742)])]
d['zebra'] = [226, 396, 418, 744, 1484, 1512, 1630, 1658, 1806]; d['stops'] = [[224.2, -1], [230.6, 1], [394.2, -1], [422.6, 1], [742.2, -1], [1482.2, -1], [1516.6, 1], [1628.2, -1], [1662.6, 1], [1804.2, -1], [1810.6, 1]]
d['roughZones'] = [[430, 1030, 0.35, 0.22, 0.5], [1100, 1250, 0.3, 0.15, 0.4]]    # 古い舗装の区間 [推]
d['noPole'] = [[1038, 1100], [1245, 1500]]
d['attribution'] = '標高・道路の形・建物：国土地理院（数値標高モデル 5mメッシュ、道路中心線、ベクトルタイル、航空写真）を加工して作成'
json.dump(d, open(CJ, 'w'), ensure_ascii=False, separators=(',', ':'))
print('木', len(trees), '屋根', len(roofs), '地面', len(ground), 'マス', '%dKB' % (os.path.getsize(CJ) // 1024))
if len(sys.argv) > 1:
    v = Image.fromarray(C.astype(np.uint8)); dv = ImageDraw.Draw(v)
    for x, z, h in trees: u, w = q(x, z); dv.ellipse((u - 3, w - 3, u + 3, w + 3), outline=(255, 0, 255))
    for l in d['town']['lots']: dv.polygon([q(*c) for c in zip(l[2::2], l[3::2])], outline=(255, 255, 0))
    for l in d['graves']: dv.polygon([q(*c) for c in zip(l[0::2], l[1::2])], outline=(0, 255, 255))
    dv.line([q(*p[:2]) for p in P], fill=(255, 0, 0)); v.resize((1200, 1200 * H // W)).save(sys.argv[1])
