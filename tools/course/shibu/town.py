# 志賀草津道路 渋峠（国道292号、data/shibu.json）：道幅・待避所・駐車場・植生・目印を course.json に入れる（sideroads.py のあとに実行）
# 使い方: 作業フォルダで python3 town.py course.json
# 場所の元: 地理院の航空写真（seamlessphoto z18）を道に沿ってまっすぐに伸ばし、測点と道からの距離を読んだ。舗装の幅は align.py が写真から測った widths.json
# 標高 2172m（国道最高地点）は公表値。建物の高さ・色・細かい形、木の陰と雪よけの屋根の下の道幅は [推]
import json, math, sys, numpy as np
from scipy.ndimage import median_filter
from shapely.geometry import Polygon, MultiPolygon, Point, LineString, box
from shapely.ops import unary_union
from shapely.affinity import rotate, translate
CJ = sys.argv[1]; d = json.load(open(CJ)); o = d['origin']; d['finishIdx'] = d['startIdx'] + 10160; d['pts'] = d['pts'][:d['finishIdx'] + 330]; pts = d['pts'];   # ゴールは殺生河原を抜けた先 20320m
P = np.array([p[:3] for p in pts]); n = len(P)
kx = 111320 * math.cos(math.radians(o['lat'])); ky = 110950
S = np.r_[0, np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]; S -= S[d['startIdx']]; END = float(S[d['finishIdx']])
xz = lambda lon, lat: (round((lon - o['lon']) * kx, 1), round(-(lat - o['lat']) * ky, 1))
flat = lambda L: [round(float(v), 1) for p in L for v in p]
idx = lambda s: int(np.abs(S - s).argmin()); near = lambda p: int(np.hypot(P[:, 0] - p[0], P[:, 1] - p[1]).argmin())
def side(s, off):  # 測点 s から右へ off m の所と、進む向きの角度
    i = idx(s); f = P[min(n - 1, i + 1), :2] - P[max(0, i - 1), :2]; f /= np.hypot(*f)
    return [round(float(P[i, 0] - f[1] * off), 1), round(float(P[i, 1] + f[0] * off), 1)], round(math.atan2(-f[0], -f[1]), 3)
T = d['terrain']; H = np.array(T['h']).reshape(T['nz'], T['nx']); cs = T['cell']
def cells(p, m=0):
    x0, z0, x1, z1 = p.bounds
    for iz in range(max(0, int((z0 - m - T['z0']) / cs)), min(T['nz'], int((z1 + m - T['z0']) / cs) + 2)):
        for ix in range(max(0, int((x0 - m - T['x0']) / cs)), min(T['nx'], int((x1 + m - T['x0']) / cs) + 2)): yield iz, ix, Point(T['x0'] + ix * cs, T['z0'] + iz * cs)

# ---- 道幅：写真で読めた舗装の幅。読めない所（木の陰・屋根の下・駐車場の横）は前後からつなぐ。折り返しは内側へ広い ----
w0 = [[] for _ in range(n)]
for x, z, w in json.load(open('widths.json')):
    i = near((x, z))
    if math.dist((x, z), P[i, :2]) < 3: w0[i].append(w)
v = np.array([np.median(q) if q else np.nan for q in w0]); ok = ~np.isnan(v); I = np.arange(n); print('写真で幅を読めた点 %.0f%%' % (ok.mean() * 100))
W = np.clip(median_filter(np.interp(I, I[ok], v[ok]), 25) - .4, 6.6, 8.6)   # 草との境まで読んでいるので、路肩の分 0.4m を引く [推]
f = np.diff(P[:, :2], axis=0); a = np.unwrap(np.arctan2(f[:, 1], f[:, 0])); C = np.zeros(n); C[3:-3] = np.abs(a[5:] - a[:-5])[:n - 6] / 10
hp = np.array([np.clip((C[max(0, i - 5):i + 6].max() - 1 / 30) / (1 / 14 - 1 / 30), 0, 1) for i in range(n)]); W = np.maximum(W, 6.6 + 2.8 * hp)
W[S > 9800] = np.maximum(W[S > 9800], 7.0)   # 群馬側は写真の色で読めた所が少ない。まっすぐに伸ばした写真で外側の線の間が 6.5〜7m
for s0, s1, w in ((5440, 5610, 8.6), (7050, 7310, 8.4)): W[(S > s0) & (S < s1)] = np.maximum(W[(S > s0) & (S < s1)], w)
W = np.convolve(np.pad(W, 10, mode='edge'), np.ones(21) / 21, 'valid')
for p, w in zip(pts, W): p[3] = round(float(w), 2)
print('道幅 最小 %.1f 中央 %.1f 最大 %.1f m' % (W.min(), np.median(W), W.max()))

# ---- 待避所・駐車場：車が入れる面 [左 0／右 1, 舗装 0／砂利 1, 測点, 道の中心からの距離, …]（写真の読み取り。入れる時に道の半幅を引く） ----
L_, R_, AS, GR = 0, 1, 0, 1
LOT = [
    (R_, AS, -34, 0, -28, 26, 22, 26, 36, 0),                        # 起点：硯川の大きな駐車場
    (L_, AS, 86, 0, 90, 16, 116, 16, 120, 0), (L_, AS, 130, 0, 133, 22, 147, 22, 150, 0), (L_, AS, 150, 0, 154, 8, 193, 8, 197, 0),
    (L_, GR, 380, 0, 398, 8, 422, 11, 430, 0), (L_, AS, 1852, 0, 1858, 9, 1882, 9, 1888, 0),
    (L_, AS, 2010, 0, 2017, 26, 2041, 26, 2046, 0), (R_, AS, 4218, 0, 4224, 14, 4262, 13, 4282, 0),
    (R_, GR, 4842, 0, 4850, 8, 4866, 8, 4874, 0), (R_, GR, 5338, 0, 5362, 12, 5376, 12, 5384, 0), (R_, GR, 5404, 0, 5420, 11, 5446, 12, 5452, 12),
    (R_, AS, 5450, 12, 5456, 22, 5535, 22, 5546, 8, 5580, 8, 5588, 14, 5600, 9, 5612, 0),   # のぞき：レストハウスの駐車場
    (L_, AS, 5418, 0, 5432, 18, 5468, 17, 5492, 0),
    (R_, AS, 5990, 0, 5998, 11, 6028, 11, 6042, 0), (R_, AS, 6620, 0, 6624, 13, 6662, 14, 6666, 0),
    (L_, AS, 7050, 0, 7058, 10, 7108, 9, 7120, 9, 7124, 26, 7178, 26, 7186, 12, 7220, 18, 7256, 26, 7300, 24, 7318, 0),  # 渋峠：リフトとヒュッテの前
    (R_, AS, 7104, 0, 7110, 13, 7150, 13, 7165, 15, 7205, 15, 7212, 0), (R_, AS, 7240, 0, 7248, 14, 7285, 25, 7306, 25, 7312, 0),
    (L_, AS, 7888, 0, 7895, 9.5, 7921, 9.5, 7928, 0),                # 国道最高地点の駐車帯
    (L_, GR, 8595, 0, 8604, 13, 8644, 13, 8654, 0), (R_, AS, 8716, 0, 8740, 14, 8762, 17, 8780, 15, 8786, 0),
    (L_, AS, 8784, 0, 8800, 6, 8828, 5.5, 8846, 0), (R_, GR, 9138, 0, 9146, 6.5, 9370, 6.5, 9384, 0),
    (L_, AS, 9396, 0, 9404, 11, 9432, 10, 9440, 0), (R_, AS, 9384, 0, 9392, 15, 9455, 16, 9464, 7, 9530, 7, 9536, 0),
    # ここから群馬側（v0.117）
    (L_, AS, 10132, 0, 10136, 11.4, 10172, 11.3, 10176, 0), (R_, GR, 10906, 0, 10918, 10.3, 10946, 13.4, 10962, 0), (R_, GR, 11536, 0, 11540, 8.1, 11580, 8.5, 11584, 0), (R_, GR, 12054, 0, 12062, 6.1, 12078, 8.9, 12084, 0),
    (L_, AS, 12738, 0, 12744, 25.5, 12890, 25.5, 12930, 25, 12940, 17, 12978, 12, 13022, 11, 13034, 20, 13046, 15, 13058, 0),   # 草津白根のレストハウスと駐車場
    (R_, GR, 13012, 0, 13018, 7, 13042, 6.9, 13058, 0), (L_, AS, 13222, 0, 13232, 13, 13248, 8, 13270, 0), (L_, GR, 13522, 0, 13530, 10.1, 13550, 11.2, 13558, 0), (L_, GR, 14218, 0, 14224, 9.9, 14232, 12.7, 14240, 10.3, 14244, 0),
    (L_, GR, 14442, 0, 14448, 14.3, 14476, 18.3, 14500, 12.1, 14510, 0), (L_, AS, 14816, 0, 14876, 6.6, 14948, 7.8, 14970, 5.9, 14986, 0), (R_, GR, 14894, 0, 14898, 9.1, 14918, 10.7, 14922, 0),
    (L_, GR, 15414, 0, 15430, 10.6, 15452, 15.2, 15478, 0), (R_, AS, 15448, 0, 15460, 7.4, 15472, 11, 15484, 0), (R_, GR, 15504, 0, 15516, 6.8, 15542, 6.3, 15550, 0),
    (L_, GR, 16056, 0, 16062, 10, 16088, 10.1, 16092, 0), (R_, GR, 16114, 0, 16116, 12.3, 16130, 13, 16134, 0), (L_, AS, 16732, 0, 16734, 18.3, 16774, 18.5, 16776, 0), (R_, GR, 16762, 0, 16770, 17.5, 16780, 23.9, 16838, 25.8, 16846, 15.7, 16852, 0),
    (L_, GR, 17924, 0, 17934, 14.5, 17974, 21.2, 17992, 24.3, 18004, 11.3, 18006, 0), (L_, GR, 18152, 0, 18162, 9.6, 18200, 9.4, 18214, 0), (L_, GR, 18490, 0, 18496, 11.9, 18524, 17, 18538, 12.4, 18546, 0),
    (L_, GR, 19128, 0, 19150, 11.7, 19176, 14.6, 19192, 0), (L_, GR, 19474, 0, 19482, 13.4, 19518, 15.6, 19538, 10.6, 19544, 0),   # 殺生河原の 20154〜20242m の右は、写真では柵の外の岩くずの原（v0.118 で外した）
]
d['apron'] = []; field = []; hid = []
for sd, k, *q in LOT:
    q2 = []; sg = 1 if sd else -1
    # 入り組んだ道の内側で折り返さないよう、2m ごとに道の半幅を引いて入れる
    ss = np.arange(q[0], q[-2] + .1, 2.0); ww = np.interp(ss, q[::2], q[1::2]); out = []
    for s, w in zip(ss, ww):   # カーブの内側では、となりの区間の面と重なる手前で止める
        while w > 4 and abs(near(side(s, sg * (w + .6))[0]) - idx(s)) > 2: w -= .5
        out.append((s, max(0, w - W[idx(s)] / 2)))
    m_ = np.array([w for _, w in out]); m_ = np.array([m_[max(0, i - 2):i + 3].min() if m_[max(0, i - 2):i + 3].min() < m_[i] - 3 else m_[i] for i in range(len(m_))]); out = [(s, w) for (s, _), w in zip(out, m_)]
    keep = [i for i in range(len(out)) if i in (0, len(out) - 1) or i % 3 == 0 or abs(out[i - 1][1] - 2 * out[i][1] + out[i + 1][1]) > .3]
    d['apron'].append([sd, k, *[round(float(v), 2) for i in keep for v in out[i]]])
    poly = Polygon([side(s, sg * W[idx(s)] / 2)[0] for s, _ in out] + [side(s, sg * (W[idx(s)] / 2 + w + 1.2))[0] for s, w in reversed(out)]).buffer(0)
    for p in getattr(poly, 'geoms', [poly]):
        if p.area > 8: hid.append([-1, *flat(list(p.simplify(.4).exterior.coords)[:-1])])   # -1 = 描かない。木・花・工事を置かない印
# 道から遠い駐車場の奥（見た目だけ）
road = LineString(P[:, :2]).buffer(4.6)
def pave(col, poly, y=None):
    p = Polygon(poly).buffer(0).difference(road)
    for iz, ix, q in cells(p, 12):
        if p.distance(q) < 9: k = 1 - p.distance(q) / 9; H[iz, ix] = H[iz, ix] * (1 - k) + ((P[near((q.x, q.y)), 2] if y is None else y) - .35) * k
    for q in getattr(p, 'geoms', [p]):
        if q.area > 25: field.append([col, *flat(list(q.simplify(.3).exterior.coords)[:-1])])
QD = lambda s0, s1, o0, o1: [side(s, o0)[0] for s in np.linspace(s0, s1, 6)] + [side(s, o1)[0] for s in np.linspace(s1, s0, 6)]
T1 = lambda *q: [(2927 + .44 * x, 4919 + .44 * y) for x, y in q]; T2 = lambda *q: [(5557 + .44 * x, 6094 + .44 * y) for x, y in q]   # 真上からの写真（1画素 0.44m）で読んだ点
G1 = 0x7f8286; pave(G1, QD(-30, 22, 26.5, 45)); pave(G1, QD(1824, 1902, -32, -9.5)); pave(G1, QD(2017, 2041, -45, -27)); pave(G1, QD(7124, 7172, -45, -27)); pave(G1, QD(7256, 7296, -34, -27)); pave(G1, QD(7110, 7122, 13, 34))
# 草津白根の駐車場（奥の段と、東の第二駐車場）と、ロープウェイの駅のまわり
ap = unary_union([Polygon(list(zip(q[1::2], q[2::2]))).buffer(0) for q in hid])
def deep(col, q, y):
    r = Polygon(q).buffer(0).difference(ap)
    for k in getattr(r, 'geoms', [r]):
        if k.area > 25: pave(col, k, y)
deep(G1, T1((112, 302), (320, 305), (545, 400), (548, 440), (500, 470), (305, 360), (130, 362)), None); deep(G1, T1((65, 240), (85, 165), (115, 130), (235, 127), (265, 150), (325, 250), (555, 392), (548, 430), (320, 312), (105, 300), (68, 262)), None)
deep(G1, T1((545, 436), (650, 470), (740, 470), (780, 595), (650, 570), (530, 510)), None); deep(G1, T1((770, 450), (820, 445), (1000, 500), (1090, 530), (1130, 590), (1060, 620), (900, 580), (780, 548), (752, 500)), None)
deep(G1, T2((345, 195), (440, 160), (620, 150), (770, 110), (840, 240), (900, 262), (900, 295), (780, 290), (735, 250), (620, 235), (470, 235), (360, 225)), None)
for q in (T2((0, 265), (90, 240), (130, 200), (180, 135), (240, 115), (225, 128), (160, 215), (150, 250), (250, 258), (400, 256), (600, 260), (600, 275), (400, 272), (200, 272), (90, 288), (0, 312)),): field.append([0xb5a78c, *flat(list(Polygon(q).buffer(0).difference(road).simplify(.3).exterior.coords)[:-1])])   # 山の上へ続く砂利の道
d['field'] = field + hid
bare = np.random.default_rng(3)   # 横手山の南斜面：赤茶と灰色の崩れた岩肌（写真の範囲、形は [推]）
for s0, s1, o0, o1, col in ((5560, 5690, -42, -14, 0x9a7f66), (5735, 5790, -34, -13, 0xb08a68), (5835, 5925, -40, -12, 0xa88468), (6070, 6200, -46, -14, 0xa39a8e), (6205, 6340, -40, -17, 0xa07e66), (6380, 6450, -40, -20, 0x928d84), (6560, 6610, -28, -15, 0xb39a80), (6625, 6680, -32, -14, 0xc0ab90), (6815, 6910, -34, -14, 0xb29c86), (2690, 2768, -30, -8, 0xa39a86), (9700, 9790, -36, -12, 0xd4d0c4), (9745, 9775, 9, 24, 0xd8d4c8), (9470, 9505, -30, -14, 0xc2b8a4),
        (10088, 10122, -18, -7, 0xc0ab90), (11094, 11182, -30, -11, 0xb59a78), (14486, 14594, -44, -30, 0xa8917a), (14872, 14956, -44, -13, 0xb09478), (14966, 15026, -40, -12, 0xb09c80), (15064, 15100, -28, -10, 0xb08c6c), (15568, 15638, -35, -9, 0x8e8470), (15386, 15428, 9, 30, 0x9a8a72),
        (16706, 16788, -44, -20, 0xa8917a), (17734, 17804, -38, -8, 0xa09482), (18144, 18246, -45, -14, 0xa5a29a), (18166, 18188, 9, 45, 0xa5a29a)):
    m = max(2, int((s1 - s0) / 30))
    for k in range(m):
        c = side(s0 + (k + .5) * (s1 - s0) / m + bare.uniform(-5, 5), bare.uniform(o0 + 5, o1 - 5))[0]; r = min(o1 - o0, 26) * bare.uniform(.35, .55)
        p = Polygon([(c[0] + math.cos(t) * r * bare.uniform(.6, 1.25), c[1] + math.sin(t) * r * bare.uniform(.6, 1.25)) for t in np.arange(0, 6.28, .52)]).buffer(0).difference(LineString(P[:, :2]).buffer(9))
        for q in getattr(p, 'geoms', [p]):
            if q.area > 20: d['field'].append([col, *flat(list(q.exterior.coords)[:-1])])

# ---- 駐車の区切り線と、止まっている車 ----
bx = []; tr = []; CAR = (0xe9e9e6, 0xc9ccd0, 0x44505c, 0xf0f0ee, 0x7a2f2c, 0x2f4a6b, 0x1f2226)
def car(s, off, turn, k):
    (x, z), y = side(s, off); bx.extend([[CAR[k % 7], x, z, 1.7, .85, 4.2, round(y + turn, 2)], [0x3a4148, x, z, 1.5, 1.4, 2.2, round(y + turn, 2)]])
def bay(s0, s1, o0, o1, cars):
    for k, s in enumerate(np.arange(s0, s1 + .1, 2.6)):
        tr.append([0xe9e9e4, .14, *side(s, o0)[0], *side(s, o1)[0]])
        if k in cars and s + 2.6 <= s1: car(s + 1.3, (o0 + o1) / 2, math.pi / 2, k * 3 + int(s))
bay(5462, 5532, 17, 21.5, {0, 1, 3, 4, 7, 8, 9, 12, 15, 16, 20, 23}); bay(7258, 7298, -24, -19.5, {1, 2, 6, 9, 13}); bay(7126, 7176, -25, -20.5, {0, 2, 3, 8, 11, 12, 16}); bay(-24, 18, 20, 24.5, {3, 4, 9}); bay(7897, 7920, -9, -5.4, {6, 7})
bay(8744, 8776, 10, 13.5, {4, 8}); d['island'] = [[3.6, *flat([side(s, -W[idx(s)] / 2 - 4.2)[0] for s in np.arange(a_, b_ + 1, 8)])] for a_, b_ in ((12762, 12922), (12958, 12982))]
bay(12760, 12886, -21, -16, {2, 3, 5, 9, 14, 15, 21, 27, 28, 36, 41}); bay(16738, 16772, -17, -12.5, {3, 7}); bay(10138, 10170, -11, -6.8, {1, 2, 5, 9}); d['boxes'] = bx; d['lines'] = tr

# ---- 建物の色。渋峠のホテルは県境が真ん中を通り、屋根が2色 ----
B_ = d['bld']; pol = lambda b: Polygon(list(zip(b[2::2], b[3::2]))).buffer(0); d['facade'] = []
def find(s, off): c = Point(side(s, off)[0]); k = min(range(len(B_)), key=lambda j: pol(B_[j]).distance(c)); assert pol(B_[k]).distance(c) < 14, (s, off); return k
def paint(k, h, wc, rc): B_[k][0] = h; B_[k][1] = 3102; d['facade'].append([k, wc, rc])
k = find(7147, 32); q = pol(B_[k]); (cx, cz), yw = side(7147, 32); c = q.centroid; dr = np.array([-math.sin(yw), -math.cos(yw)]); far = 60
r = q.minimum_rotated_rectangle; e = np.array(r.exterior.coords); e1, e2 = e[1] - e[0], e[2] - e[1]; ax = e1 if np.hypot(*e1) > np.hypot(*e2) else e2; ax = ax / np.hypot(*ax); ax = ax if ax @ dr > 0 else -ax; nr = np.array([-ax[1], ax[0]]); c0 = np.array([c.x, c.y])
half = lambda sg: Polygon([c0 + nr * far, c0 - nr * far, c0 - nr * far + ax * sg * far, c0 + nr * far + ax * sg * far])
A1, A2 = q.intersection(half(-1)), q.intersection(half(1)); A1, A2 = [max(getattr(z, 'geoms', [z]), key=lambda t: t.area) for z in (A1, A2)]
B_[k] = [9.5, 3102, *flat(list(A1.exterior.coords)[:-1])]; B_.append([9.5, 3102, *flat(list(A2.exterior.coords)[:-1])]); paint(k, 9.5, 0xe6e0d2, 0xc9ccca); paint(len(B_) - 1, 9.5, 0xe6e0d2, 0xb4553c)
paint(find(5569, 15), 7.5, 0xd9cfbd, 0x6b5148); paint(find(5469, 16), 4, 0xcfc4b0, 0x5f4b44); paint(find(7171, -42), 7.6, 0xb89a78, 0x5d4a40); paint(find(9799, -15), 3.2, 0x8a6f52, 0x5c4a3e); paint(find(74, -25), 6.4, 0xd9d2c2, 0x55595c)
GB = []   # 草津白根のレストハウスとロープウェイの駅：高さと色は [推]
for x, z, h, wc, rc, g_r in ((*T1((590, 490))[0], 7.5, 0xb39c80, 0x4b423e, 2.6), (*T1((680, 520))[0], 9, 0xb39c80, 0x5a4a42, 3), (*T1((600, 400))[0], 4, 0xd8d6cc, 0xc8cbc6, 0), (*T2((670, 290))[0], 9, 0xd8d9d6, 0xe4e6e6, 2.2), (*T2((575, 125))[0], 8, 0x8a7a68, 0x4a4844, 2.6)):
    k = min(range(len(B_)), key=lambda j: pol(B_[j]).distance(Point(x, z))); print('建物', k, round(pol(B_[k]).distance(Point(x, z))), 'm', round(pol(B_[k]).area), 'm2')
    if pol(B_[k]).distance(Point(x, z)) < 14: paint(k, h, wc, rc); GB.append((k, h, g_r, rc))
sh = Polygon(QD(156, 191, -25, -9)); B_[:] = B_; B_.append([5.5, 3102, *flat([*sh.minimum_rotated_rectangle.exterior.coords][:-1])]); d['facade'].append([len(B_) - 1, 0xd8d4ca, 0x5a6068])
def gable(poly, h, rise, *cols):   # 建物の四角に切妻屋根。色が2つなら、測点の順に半分ずつ
    r = np.array(poly.minimum_rotated_rectangle.exterior.coords); a, b = r[1] - r[0], r[2] - r[1]
    if np.hypot(*a) < np.hypot(*b): a, b = b, a
    L, B = np.hypot(*a), np.hypot(*b); a = a / L; a = a if a @ dr > 0 else -a; m = np.array(poly.minimum_rotated_rectangle.centroid.coords[0])
    for i, c_ in enumerate(cols): p = m + a * L * ((i + .5) / len(cols) - .5); d.setdefault('gable', []).append([*[round(float(v), 1) for v in p], round(math.atan2(-a[1], a[0]), 3), round(L / len(cols), 1), round(B, 1), h, rise, c_])
gable(q, 9.5, 4.2, 0xd2d5d3, 0xb4482f); gable(pol(B_[find(5569, 15)]), 7.5, 2.4, 0x6b5148); gable(pol(B_[find(7171, -42)]), 7.6, 3, 0x5d4a40); gable(pol(B_[find(5469, 16)]), 4, 1.4, 0x5f4b44)
for k, h, rise, rc in GB:
    if rise: gable(pol(B_[k]), h, rise, rc)
line = LineString(P[:, :2])

# ---- 植生：5500m までは針葉樹の林。横手山の南はササと低い木、7300m からはササ原にまばらなオオシラビソ、9100m から先は風の強いササ原 ----
d['veg'] = [q for q in d['veg'] if line.distance(Point(q[1:])) > 260]
for s in np.arange(-600, S[-1], 70):
    for off in (-230, -160, -95, -35, 35, 95, 160, 230):
        p, _ = side(s, off); i = near(p)
        if abs(S[i] - s) > 160 and math.dist(p, P[i, :2]) < abs(off) - 30: continue
        code = 6321 if s < 3300 and (int(s / 70) * 7 + off) % 5 != 0 or s < 5350 and (int(s / 70) * 7 + off) % 5 == 0 else 6322 if s < 5520 else 6327   # 3300m までは、道ぞいがダケカンバなどの広葉樹（写真）
        if 5520 < s < 7050 and off > 120: code = 6322
        if 7050 < s < 7240: code = 6322 if off > 60 or off < -60 else 6327
        if 18500 < s < 19900: code = 6321 if (int(s / 70) * 5 + off) % 3 else 6322   # 下るほど林になる。殺生河原のまわりは草と低い木
        if 17500 < s <= 18500 and abs(off) > 100: code = 6321
        if 19520 < s < 19990: code = 6327   # 砂防堰堤のまわりは草と低い木（写真）
        d['veg'].append([code, *p])
d['meadow'] = True; d['alpine'] = 1950
d['pines'] = [[7230, 8050, .42], [8050, 8450, .3], [8450, 9120, .22], [9120, 10940, .02], [5500, 7050, .07], [10940, 12600, .3], [12600, 13500, .06], [13500, 14700, .16], [14700, 16100, .08], [16100, 17000, .12], [17000, 17800, .07], [17800, 18500, .16], [20240, 21200, .12]]   # 道ぞいのまばらなオオシラビソの多さ
# ---- 目印 ----
hy = lambda s: round(side(s, 0)[1], 3)
d['summit'] = [[*side(7908, -11.6)[0], round(hy(7908) - math.pi / 2 + math.pi, 3)]]                # 国道最高地点の碑：駐車帯の外、道の方を向く
sk0 = side(5438, -20)[0]; q = np.array(side(5385, -46)[0]) - sk0; q = q / np.hypot(*q); sk1 = [round(float(v), 1) for v in np.array(sk0) + q * 185]; d['skylator'] = [[*sk0, *sk1]]   # スカイレーター：屋根つきの動く歩道（長さは [推]）
top = xz(138.5262, 36.6687)
u = np.array(top) - sk1; v_ = u / np.hypot(*u); t1 = np.array(top) - v_ * 22; b2 = side(7150, -48)[0]; w_ = np.array(top) - b2; w_ = w_ / np.hypot(*w_); t2 = np.array(top) - w_ * 24
d['lift'] = [flat([np.array(sk1) + v_ * 14, t1]), flat([b2, t2])]; print('リフト', [round(math.dist(q[:2], q[2:])) for q in d['lift']])
d['hut'] = [[*top, .4, 22, 12, 7, 0xd8cdb8, 0x7a4a3c, 0], [*[round(float(v), 1) for v in np.array(top) + [20, 14]], .4, 9, 8, 4, 0xc8c2b4, 0x5f6468, 0]]
sg = lambda s, off, t: [*side(s, off)[0], hy(s), t]; e = lambda s, k: k * (W[idx(s)] / 2 + 2.6)
d['passSign'] = [sg(60, e(60, -1), '硯川'), sg(5325, e(5325, -1), '横手山 のぞき'), sg(7040, e(7040, -1), '渋峠 標高2152m'), sg(7332, e(7332, 1), '群馬県 中之条町'), sg(9772, e(9772, 1), '山田峠'), sg(11846, e(11846, 1), '万座三叉路'), sg(12730, e(12730, -1), '草津白根山'), sg(19880, e(19880, -1), '殺生河原')]
d['bench'] = [[*side(s, -12.4)[0], round(hy(s) - math.pi / 2, 3)] for s in (7899, 7917)]
d['zebra'] = [7156, 13018]; d['snowPole'] = [[2600, 5400, 50], [5620, 7030, 40], [7330, 12700, 40], [13080, 17700, 50]]   # 雪の時に道の端を示す矢印つきの柱：間隔は [推]
g_ = lambda a, b, sd: [a, b, sd]
d['noRail'] = [g_(-60, 60, 1), g_(80, 200, 0), g_(2000, 2050, 0)]
d['noWall'] = [[-640, 400], [6920, 13500], [19900, 21200]]
d['noPole'] = [[230, 21200]]
d['roughZones'] = [[-640, 21200, .7, .75, .75], [2600, 5300, 1.1, 1, .95], [5700, 7000, 1.2, 1.1, 1], [7400, 9700, 1.1, 1.1, .95], [10200, 12700, 1.1, 1, .95], [14600, 17900, 1.2, 1.1, .95], [19900, 20300, 1.2, 1, 1]]   # 冬に凍って傷む高い所の舗装。v0.118 で強めた（yas「道はもっと荒れてていい」）[推]
d['open'] = [[*side(s, off)[0], 24] for s, off in ((7160, -40), (7280, -28), (7280, 24), (7140, 30), (7880, -28), (7908, -26), (7908, -48), (7935, -30))] + [[*[sk0[j] + (sk1[j] - sk0[j]) * t for j in (0, 1)], 9] for t in np.arange(0, 1.01, .08)]
for a_, b_ in ((d['lift'][0][:2], d['lift'][0][2:]), (d['lift'][1][:2], d['lift'][1][2:])): m = math.dist(a_, b_); d['open'] += [[a_[0] + (b_[0] - a_[0]) * t, a_[1] + (b_[1] - a_[1]) * t, 11] for t in np.arange(0, 1, 13 / m)]
d['open'] = [[round(float(v), 1) for v in q] for q in d['open']]; d['skip'] = 20
# ---- 弓池：道の右下の火口の池。水面は、まわりの地形のいちばん低い所 ----
pond = Polygon(T1((200, 605), (290, 598), (370, 630), (410, 640), (450, 620), (478, 650), (470, 720), (430, 790), (400, 870), (340, 915), (270, 905), (210, 850), (170, 780), (162, 720), (180, 640))); wl = round(float(np.median([H[iz, ix] for iz, ix, q in cells(pond) if pond.buffer(-14).contains(q)])), 1)
for iz, ix, q in cells(pond, 14):
    if pond.buffer(4).contains(q): H[iz, ix] = wl - 1.2
    elif pond.distance(q) < 14: H[iz, ix] = max(H[iz, ix], wl + .3)
d['water'] = [[wl, *flat(list(pond.exterior.coords)[:-1])]]; print('弓池の水面 %.1f m、横の道 %.1f m' % (wl, P[idx(12850), 2]))
# ---- 殺生河原：硫黄のガスで草木の育たない、白い岩と砂の斜面（範囲は真上からの写真。岩の数・噴気の場所は [推]） ----
GAS = [T2((545, 410), (600, 405), (640, 400), (700, 398), (750, 402), (800, 330), (812, 345), (765, 420), (700, 490), (640, 560), (590, 600), (520, 645), (470, 630), (440, 590), (470, 520), (520, 450)),
       T2((0, 740), (60, 650), (80, 600), (180, 590), (280, 550), (320, 480), (400, 490), (500, 475), (470, 530), (430, 580), (415, 640), (460, 680), (560, 698), (640, 730), (680, 690), (692, 700), (650, 770), (620, 832), (570, 772), (480, 772), (440, 790), (380, 840), (270, 910), (180, 1000), (0, 1000))]
GAS = [list(max(getattr(q, 'geoms', [q]), key=lambda t: t.area).exterior.coords)[:-1] for q in (Polygon(q).buffer(4).buffer(0) for q in GAS)]
d['gas'] = [flat(q) for q in GAS]; d['field'] += [[-1, *flat(q)] for q in GAS]
d['gasAt'] = [19960, 20270]; d['vent'] = [[round(v, 1) for v in q] for q in T2((655, 440), (600, 520), (530, 600), (560, 560), (370, 560), (330, 640), (390, 700), (240, 700), (540, 730), (600, 790))]
d['gasSign'] = [[*side(s, o_)[0], round(hy(s) + t, 3)] for s, o_, t in ((19930, 5.6, 0), (20040, -5.8, math.pi), (20090, 5.8, 0), (20225, -5.6, math.pi))]
for s in np.arange(19990, 20250, 25): d['open'] += [[*side(s, q)[0], 26] for q in (-22, 22)]
# ---- 写真12枚（yas 2026-12-26）に合わせた景色。測点は、写真の下の地図の印と道の形を見比べて決めた。範囲の広げ方・大きさは [推] ----
hs = []
def house(g0, up, lo, split, floors, roof, merge=None, h=None, rise=None):   # d['gable'] の四角を、板張りの建物に置きかえる
    x, z, yw_, L, B, h0, r0, *_ = g0
    if merge: x = (x + merge[0]) / 2; z = (z + merge[1]) / 2; L = L + merge[3]
    hs.append([round(x, 1), round(z, 1), yw_, round(L, 1), B, h or h0, rise or r0, up, lo, split, floors, roof])
G = d['gable']; house(G[0], 0x8a5a34, 0xe4e0d6, 3.3, 3, 0x3b3a3b, G[1], 9.7, 2.6)                      # 渋峠のホテル：上は茶色の板張り、下は白い壁
house(G[2], 0x4a3a30, 0x3b302a, .6, 1, 0x35302f, None, 3.6, 6); house(G[4], 0x4a3a30, 0x3b302a, .6, 1, 0x35302f, None, 3.4, 2.8)   # のぞき：黒茶の木の茶店
house(G[3], 0x7a4e30, 0xb8a88e, 1, 2, 0x4a3b34)
for g_i, h_, r_ in ((5, 4.6, 5.4), (6, 4.8, 5.2)): house(G[g_i], 0xb7aa92, 0xa79a84, 1.2, 1, 0x54443c, None, h_, r_)   # 草津白根のレストハウス：茶色の急な大屋根
gone = {0, 1, 2, 3, 4, 5, 6}
for k_, b_ in enumerate(B_):   # かぶせる建物の中の箱は、壁の内側に収める
    c_ = pol(b_).centroid
    for q_ in hs:
        if math.hypot(c_.x - q_[0], c_.y - q_[1]) < max(q_[3], q_[4]) * .5: b_[0] = min(b_[0], q_[5] - .2)
d['gable'] = [q_ for k_, q_ in enumerate(G) if k_ not in gone]
ang = lambda s, t=0: round(side(s, 0)[1] + t, 3)
hw_ = lambda s: W[idx(s)] / 2
ho = hs[0]; ce = np.array(ho[:2]); axh = np.array([math.cos(ho[2]), -math.sin(ho[2])])
ry = side(1965, 0); lodge = side(1978, -21)[0]; hs.append([*lodge, ang(1978, math.pi / 2), 11, 8, 3.4, 3, 0x7a4e32, 0x8d8474, .7, 1, 0x57463c])   # 横手山スキー場の手前の、茶色の木の小屋
d['hi'] = {
    'orange': [[1700, 2300], [4560, 4760], [7300, 9700], [12400, 13500], [16950, 17350], [19985, 21200]],
    'beam': [[19985, 21200], [6900, 7060], [15500, 15750]],   # 鋼の板のガードレールの所。ほかはワイヤーの柵
    'addRail': [[20138, 20252, 1], [8200, 8580, 0]], 'bare': [[19970, 20262]],
    'wall': [[5330, 5440, 0, 2], [5500, 5700, 0, 1], [5800, 6080, 0, 1], [6440, 6700, 0, 1], [6800, 6930, 0, 1], [14200, 14480, 1, 1], [15780, 16080, 1, 1], [17560, 17700, 1, 1], [17700, 17925, 1, 1], [18620, 18720, 1, 1], [420, 480, 1, 2], [2260, 2360, 0, 2]],
    'net': [[17715, 17925, 1]], 'house': hs,
    'chimney': [[*[round(float(v), 1) for v in ce + axh * (ho[3] / 2 + 1.0)], 14.2, 1.2, 0x6a3f35]],
    'block': [[*side(-26, hw_(-26) + 1.6)[0], ang(-26), .34, 3.3, .34, 0xd9d6cc, 0], [*side(-44, hw_(-44) + 1.8)[0], ang(-44), .16, 5.2, .16, 0x5c3a2c, 0], [*side(-44, hw_(-44) + 1.8)[0], ang(-44), .5, .4, .5, 0x4a3026, 5.2],
              *[[*side(1962, o_)[0], ang(1962), .5, 7.2, .7, 0x7a4038, 0] for o_ in (-hw_(1962) - 2.4, hw_(1962) + 2.4)], [*ry[0], ang(1965), 15, 1.6, 4.4, 0x7d4137, 6.2], [*ry[0], ang(1965), 16, .35, 5.4, 0x4d3a36, 7.8],   # リフトの駅が道の上をまたぐ
              [*side(5412, -hw_(5412) - 3.4)[0], ang(5412, .35), 4.2, 2.2, .2, 0x23282b, 3.2], *[[*side(5412 + e_, -hw_(5412) - 3.4)[0], ang(5412), .16, 5.6, .16, 0x4a3b30, 0] for e_ in (-1.9, 1.9)]],   # のぞきの大きな案内板（文字は入れない）
    'trestle': [[*side(s, hw_(s) + 2.4)[0], ang(s, math.pi / 2)] for s in (7118, 7124, 7136, 7143)],
    'barrel': [side(s, -hw_(s) - 1.3)[0] for s in (12897, 12908, 12919, 12930, 12941, 12952, 12963)],
    'boulder': [[20122, 20236, 0, 1.7]], 'letter': [[20172, 1, 1], [20040, 0, 0]],
}
d['birch'] = [[-300, 3300]]
sx, sz = P[idx(19830), 0] - 58, P[idx(19830), 1] - 86; near_ = near((sx, sz)); ga = [H[iz, ix] for iz, ix, q in cells(Point(sx, sz).buffer(8))]; print('砂防堰堤', round(sx), round(sz), '地面 %.1f' % np.median(ga), '道 %.1f' % P[idx(19800), 2])
d['hi']['sabo'] = [[round(sx, 1), round(sz, 1), 0.15, round(float(np.median(ga)) - 1.0, 1)]]; d['open'] += [[round(sx + a_, 1), round(sz + b_, 1), 26] for a_ in (-24, 0, 24) for b_ in (-6, 20)]
# ---- 横道のうち、直す前の地図の国道の線（今の道のすぐ横に二重に出る）を取る。駐車場の中の短い線も取る ----
from shapely.prepared import prep
O = prep(unary_union([LineString([xz(*q) for q in json.load(open('path0.json'))]).buffer(3.5), LineString(P[:, :2]).buffer(6.5)] + [Polygon(list(zip(q[1::2], q[2::2]))).buffer(1) for q in hid + field])); new = []; cut = 0
for q in d['side']:
    pt = list(zip(q[1::2], q[2::2])); L = LineString(pt); m = max(1, int(L.length / 4)); fine = [L.interpolate(i / m, normalized=True) for i in range(m + 1)]; run = []
    for p in fine + [None]:
        if p is None or O.contains(p):
            cut += p is not None
            if len(run) > 7: r = LineString(run).simplify(.3); new.append([q[0], *flat(r.coords)])
            run = []
        else: run.append((p.x, p.y))
d['side'] = new; print('横道 %d 本（外した点 %d）、待避所・駐車場 %d、車 %d' % (len(new), cut, len(LOT), len(bx) // 2))
T['h'] = [round(float(v), 1) for v in H.ravel()]
d['id'] = 'shibu_r292_v2'; d['name'] = '志賀草津道路 渋峠（国道292号）'
d['attribution'] = '標高・道路の形・建物：国土地理院（数値標高モデル 5mメッシュ、道路中心線、ベクトルタイル、航空写真）を加工して作成'
json.dump(d, open(CJ, 'w'), ensure_ascii=False, separators=(',', ':')); print('長さ %.0f m、標高 %.0f → 最高 %.0f → %.0f m' % (END, P[d['startIdx'], 2], P[:, 2].max(), P[d['finishIdx'], 2]))
