# 善光寺周回：航空写真から、地面の色・木の位置・屋根の色・駐車場・墓地などを data/zenkoji.json の town などに入れる（v0.52）
# 使い方: zenkoji/make.sh の最後で動く: python3 town.py course.json [確認用の画像の保存先]   （何度実行してもよい。航空写真は作業フォルダ TILES に取り置く。写真そのものは repo に入れない）
# 位置は地理院の航空写真（seamlessphoto z18）で読んだもの。塀の種類・石敷きの範囲・歩道の有無・信号・灯籠は写真からの [推]
import json, math, os, sys, urllib.request, concurrent.futures as cf
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import uniform_filter
from scipy.spatial import cKDTree
CJ = sys.argv[1]; TILES = os.environ.get('TILES', '/tmp/zk/t'); os.makedirs(TILES, exist_ok=True)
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
FR = {'o0': (-20, 160, 195), 'o3': (-60, 300, 100), 'm1': (60, 230, 90)}   # 写真を読んだ図 = 真ん中 x, z と半分の幅 m（1400px）
def F0(im, *L): cx, cz, h = FR[im]; k = 2 * h / 1400; return [(cx + (u - 700) * k, cz + (v - 700) * k) for u, v in L]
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
LOOP = Path(P[:, :2]); AREA = [LOOP, Path(F0('o0', (860, 770), (1290, 770), (1290, 1210), (860, 1240))), Path(F0('o0', (228, 1282), (352, 1282), (352, 1345), (228, 1345)))]
for i, k in enumerate(blds):
    e = d['bld'][i]; ar = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(k, k[1:] + k[:1]))) / 2; m = np.mean(k, axis=0)
    if e[1] >= 9000 and e[1] != 9024 or ar < 70 or not any(p.contains_point(m) for p in AREA): continue
    e[0] = round(min(15, 5.2 + math.sqrt(ar) * 0.3), 1) if near.query(k)[0].min() > 9.5 else 6.4; e[1] = 9024; roofs.pop(i, None); near_t = near.query(m)[0]; print('堂', np.round(m), round(ar), e[0])
rnd = lambda pts: [round(float(v), 1) for p in pts for v in p]
LOT = lambda kind, k, im, *L: [kind, k, *rnd(F0(im, *L))]
cxy = np.array([np.mean(k, axis=0) for k in blds]); S0 = 20
def shop(m, off, col): # 測点 m の右へ off m にいちばん近い建物の壁の色
    i = (S0 + m // 2) % len(P); t = P[(i + 1) % len(P), :2] - P[i - 1, :2]; t /= np.hypot(*t); p = P[i, :2] + np.array([-t[1], t[0]]) * off; k = int(np.hypot(*(cxy - p).T).argmin()); print('店', m, cxy[k].round(), round(float(np.hypot(*(cxy[k] - p))), 1)); return str(k), col
d['town'] = {
    'g': [g0, h0, g1 - g0 + 1, ground], 'roof': roofs, 'wall': dict([shop(82, 16, 0xa9cfc8), shop(382, 14, 0xf1efe8)]),
    'stone': [[372, 790]],                                                        # 石畳 [測点の始まり, 終わり]（写真 08〜13）
    'walk': [[0, 50, 1], [58, 374, 1], [812, 942, 1], [952, 1190, 1]],            # 縁石のある歩道 [始まり, 終わり, 側 0左／1右]
    'noCenter': [[0, 1190]],                                                      # 中央線は cl で描く
    'cl': [[0, 62, 1], [62, 372, 2], [798, 884, 3], [952, 1190, 1]],              # 中央線 [始, 終, 1 白の破線・2 白の実線・3 2重の破線]
    # ゼブラ [始, 終, 道の中心から右へ m（始まりの内・外, 終わりの内・外）]（航空写真と写真 01・02・15）
    'zeb': [[884, 926, 0.0, 0.3, 0.9, 4.0], [955, 1020, 2.4, 5.6, 2.2, 4.0], [1150, 1178, -3.9, -3.5, -4.0, -1.9]],
    # 塀など [始まり, 終わり, 側, 種類, 道の端からの距離 m（なし = 歩道の外）]
    'fence': [[20, 54, 0, 'ishi'], [54, 177, 0, 'ishi', .55], [191, 256, 0, 'ishi', .55], [260, 374, 0, 'namako', .55], [384, 412, 0, 'namako'], [482, 507, 0, 'koran'], [524, 540, 0, 'hedgeStone'], [556, 642, 0, 'hedgeStone'], [682, 762, 0, 'hedge'],
              [820, 932, 0, 'gpipe', .7], [948, 1116, 0, 'pipe', .8], [1118, 1146, 0, 'aka', .9], [1152, 1190, 0, 'pipe', .8], [0, 18, 0, 'pipe', .8],
              [0, 48, 1, 'net'], [378, 410, 1, 'shiro'], [562, 676, 1, 'kiiro'], [690, 728, 1, 'shiro'], [735, 774, 1, 'black'], [834, 868, 1, 'ueki'], [956, 1016, 1, 'net'], [1036, 1094, 1, 'net'], [1140, 1190, 1, 'net']],
    'auto': [[104, 374, 1]],                                                      # 家なみの区間（建物のすき間に塀・生け垣をまぜる）
    'old': [[372, 672]],                                                          # 古い町並み・宿坊・店の区間（格子・のれん・ひさし）
    # 駐車場 [種類, 車の割合, 角の座標...]
    'lots': [LOT('car', .6, 'o0', (365, -115), (690, -115), (690, 84), (385, 70), (340, 30), (330, -20)), LOT('car', .45, 'o0', (1090, -30), (1240, -30), (1240, 92), (1090, 92)), LOT('car', .4, 'o0', (45, 245), (268, 245), (262, 330), (45, 330)),
             LOT('bus', .4, 'o0', (300, 405), (362, 405), (362, 815), (275, 815), (283, 640)), LOT('car', .6, 'o0', (90, 735), (238, 735), (235, 800), (180, 815), (90, 800)), LOT('car', .5, 'o0', (160, 880), (196, 880), (196, 965), (160, 965)),
             LOT('car', .5, 'o0', (150, 1165), (205, 1165), (205, 1235), (150, 1235)), LOT('car', .4, 'o3', (335, 690), (470, 690), (470, 800), (335, 800)), LOT('car', .6, 'o0', (1100, 735), (1260, 690), (1265, 770), (1110, 775))],
    'lamp': [[566, 640, 0]],                                                      # 石灯籠の並び（写真 11）
}
# 写真の部品（js/world/zenkoji.js）。[測点, 側 0左／1右, …]
d['zk'] = {
    'boll': [[384, 480, 1, 8], [416, 480, 0, 9], [512, 540, 1, 7], [562, 760, 0, 12], [728, 734, 1, 3]],   # 石の車止め [始, 終, 側, 間 m]
    'light': [[345, 1], [430, 1], [515, 1], [650, 0], [762, 0], [800, 1], [830, 1], [868, 1], [905, 1], [935, 1], [985, 1], [1040, 1], [1085, 1], [1150, 1], [25, 1], [130, 1], [225, 1]],
    'signal': [[92, 0, 1], [792, 0, 1], [812, 1, -1], [944, 1, 1], [1098, 1, 1], [1138, 1, -1]],            # [測点, 側, 1 順走の人から見える／-1 逆走の人から見える]
    'guide': [[150, 0, 1], [862, 0, 2], [968, 0, -1]],
    'pine': [[262, 1, 3.2, 7.5], [488, 0, 5.5, 8], [560, 0, 5, 8], [716, 0, 4.2, 11], [742, 0, 5.2, 10], [822, 0, 4, 11], [842, 1, 3.2, 12], [852, 1, 3.6, 13], [861, 1, 3.4, 11], [846, 0, 4.5, 12], [872, 0, 4.2, 12]],  # 松 [測点, 側, 道の端から m, 高さ]
    'maple': [[434, 1, 1.9, 5], [447, 1, 1.9, 5.5], [462, 1, 1.9, 5], [526, 1, 2, 6], [536, 1, 2, 6], [690, 0, 5, 4], [700, 0, 4.5, 4.5], [728, 0, 4.5, 4], [752, 0, 5, 4.5], [880, 0, 4, 6], [896, 0, 4.6, 6], [912, 0, 4, 5.5]],
    'icho': [[628, 0, 6.5, 13], [645, 0, 7, 11]], 'flags': [[772, 0, 5], [779, 0, 5.6], [786, 0, 5.2]], 'plaza': [[764, 806]],
    'buddha': [585, 0, 6.5], 'toro': [[488, 0], [500, 0], [525, 0], [558, 0]], 'gate': [257, 0], 'busstop': [885, 1], 'hut': [1012, 1], 'awning': [[352, 1, 0x2f7f5c], [505, 1, 0x3a3532]], 'cafe': [84, 1], 'pond': rnd(F0('o3', (800, 480), (905, 480), (905, 770), (800, 770))), 'lotus': rnd(F0('o3', (770, 230), (925, 250), (915, 440), (800, 440))),
    'field': rnd(F0('o0', (855, 0), (1060, 0), (1060, 95), (855, 95))),
}
d['trees'] = trees
M1 = lambda *L: rnd(F0('m1', *[(u * 1.4, v * 1.4) for u, v in L]))
d['graves'] = [M1((350, 388), (440, 388), (440, 410), (525, 428), (525, 765), (332, 765)), M1((672, 228), (944, 252), (934, 394), (676, 390)), M1((720, 777), (894, 772), (888, 884), (712, 918)), M1((490, 832), (564, 832), (564, 924), (490, 930))]
d['zebra'] = [92, 790, 810, 926, 946, 1098, 1134]; d['stops'] = [[89, -1], [96.5, 1], [787, -1], [815, 1], [923, -1], [951, 1], [1094.5, -1], [1139, 1]]
d['roughZones'] = [[100, 372, 0.3, 0.15, 0.4], [1050, 1186, 0.25, 0.12, 0.35]]    # 古い舗装の区間（写真 02・05・06）[推]
d['noPole'] = [[372, 945]]
d['attribution'] = '標高・道路の形・建物：国土地理院（数値標高モデル 5mメッシュ、道路中心線、ベクトルタイル、航空写真）を加工して作成'
json.dump(d, open(CJ, 'w'), ensure_ascii=False, separators=(',', ':'))
print('木', len(trees), '屋根', len(roofs), '地面', len(ground), 'マス', '%dKB' % (os.path.getsize(CJ) // 1024))
if len(sys.argv) > 2:
    v = Image.fromarray(C.astype(np.uint8)); dv = ImageDraw.Draw(v)
    for x, z, h in trees: u, w = q(x, z); dv.ellipse((u - 3, w - 3, u + 3, w + 3), outline=(255, 0, 255))
    for l in d['town']['lots']: dv.polygon([q(*c) for c in zip(l[2::2], l[3::2])], outline=(255, 255, 0))
    for l in d['graves']: dv.polygon([q(*c) for c in zip(l[0::2], l[1::2])], outline=(0, 255, 255))
    dv.line([q(*p[:2]) for p in P], fill=(255, 0, 0)); v.resize((1200, 1200 * H // W)).save(sys.argv[2])
