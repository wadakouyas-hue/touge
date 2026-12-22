# 善光寺〜七曲り：道幅の仕上げ・舗装・荒れ・目印を course.json に入れる（sideroads.py のあとに実行）
# 使い方: 作業フォルダで python3 town.py course.json
# 場所の元: 建物の形 = 地理院ベクトルタイル、雲上殿・墓地・活禅寺・仏塔 = 地理院の航空写真を見て測った。七曲りの覆い = 同じタイルの「雪覆い」
#   一本松 = 緯度経度を書いた紹介ページ（36.670725, 138.175260、道の真ん中、高さ約1mの切り株・注連縄・御札）。道の中心線と 0.7m で合う
import json, math, sys, numpy as np
from shapely.geometry import Polygon
from shapely.ops import unary_union
CJ = sys.argv[1]; d = json.load(open(CJ)); o = d['origin']; pts = d['pts']; P = np.array([p[:3] for p in pts])
kx = 111320 * math.cos(math.radians(o['lat'])); ky = 110950; n = len(P)
S = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]); S -= S[d['startIdx']]
a, b, _ = d['kinds'][0]; print('七曲りの屋根 測点 %.0f〜%.0f' % (S[a], S[b]))
# 道幅：七曲りは「車2台がぎりぎり」（走行記事）= 5.4m [推]。急な折り返しは少し広げる [推]
f = np.diff(P[:, :2], axis=0); A = np.unwrap(np.arctan2(f[:, 1], f[:, 0])); K = np.zeros(n); K[2:-2] = np.abs(A[3:] - A[:-3]) / 6
wide = np.array([np.clip((K[max(0, i - 4):i + 5].max() - 1 / 16) / (1 / 8 - 1 / 16), 0, 1) for i in range(n)]) * 0.9
W = np.array([p[3] for p in pts]) + wide * (np.arange(n) > 200)
# 一本松の所は、中央分離帯の分だけ広げる
sx, sz = (138.175260 - o['lon']) * kx, -(36.670725 - o['lat']) * ky; i = int(np.hypot(P[:, 0] - sx, P[:, 1] - sz).argmin())
u = np.abs(S - S[i]); W = np.maximum(W, 5.4 + 3.6 * np.clip((26 - u) / 16, 0, 1)); W = np.convolve(np.pad(W, 3, mode='edge'), np.ones(7) / 7, 'valid')
for p, w in zip(pts, W): p[3] = round(float(w), 2)
d['posts'] = [[round(sx, 2), round(sz, 2), 0.42, 1.0]]; print('一本松 測点 %.0f' % S[i])
# 舗装：七曲りはコンクリートに丸い滑り止め（yas）。荒れ・うねり・ひびは七曲りから先を強く（yas、強さは [推]）
d['concrete'] = [[round(float(S[a]), 1), round(float(S[b]), 1)]]; d['rings'] = True
d['roughZones'] = [[round(float(S[a]) - 20, 1), round(float(S[d['finishIdx']]) + 40, 1), 0.7, 0.5]]
# 建物
B = d['bld']; cen = lambda q: (np.mean(q[2::2]), np.mean(q[3::2]))
def drop(x, z, r=9):
    k = min(range(len(B)), key=lambda j: math.dist(cen(B[j]), (x, z))); assert math.dist(cen(B[k]), (x, z)) < r, (x, z, cen(B[k])); return B.pop(k)
def rect(cx, cz, w, h, yaw, height, code):  # w = 東西、h = 南北
    c, s = math.cos(yaw), math.sin(yaw); q = [height, code]
    for u, v in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)): q += [round(cx + u * c - v * s, 1), round(cz + u * s + v * c, 1)]
    B.append(q)
Q = lambda px, py: (-260 + px / 3.571, -960 + py / 3.571)  # 測った航空写真の画素 → 座標
box = lambda x0, y0, x1, y1: (*Q((x0 + x1) / 2, (y0 + y1) / 2), (x1 - x0) / 3.571, (y1 - y0) / 3.571)
for px, py in ((1248, 391), (1356, 460), (1090, 483)): drop(*Q(px, py), 22)
Y = 0.045
rect(*box(1112, 362, 1325, 442), Y, 17, 9021); rect(*box(1178, 362, 1252, 460), Y, 16, 9021)              # 雲上殿の本堂（緑の銅板屋根）と正面の張り出し
rect(*box(1050, 512, 1124, 668), Y, 12, 9022); rect(*box(1300, 527, 1374, 683), Y, 12, 9022)              # 左右の堂
rect(*box(1335, 370, 1407, 432), Y, 8, 3102); rect(*box(1083, 397, 1106, 511), Y, 4.5, 3102); rect(*box(1333, 433, 1356, 526), Y, 4.5, 3102)
# 善光寺の本堂・経蔵・鐘楼・山門：道から遠くて建物の範囲に入らない物があるので、善光寺周回コース（data/zenkoji.json、原点は 0.1m 以内で同じ）の形をそのまま使う
for q in json.load(open('/home/user/touge/data/zenkoji.json'))['bld']:
    if 9001 <= q[1] <= 9003 and cen(q)[1] < 300:
        g = Polygon(list(zip(q[2::2], q[3::2]))).buffer(0)
        B[:] = [e for e in B if not Polygon(list(zip(e[2::2], e[3::2]))).buffer(0).intersects(g)]; B.append(q)
d['sacred'] = [[-5, 150, 95]]
# 活禅寺：タイルの境目で分かれた大きな本堂を1つにする
g = unary_union([Polygon(list(zip(q[2::2], q[3::2]))).buffer(0.2) for q in (drop(*Q(803, 1150)), drop(*Q(806, 1185)))]); g = max(getattr(g, 'geoms', [g]), key=lambda e: e.area).simplify(0.6)
B.append([15, 9022] + [round(float(v), 1) for xy in g.exterior.coords[:-1] for v in xy])
q = drop(*Q(712, 1088)); q[0], q[1] = 9, 9023; B.append(q)
q = drop(*Q(968, 1010), 14); q[0], q[1] = 11, 9022; B.append(q)
x, z = Q(753, 787); drop(x, z); d['stupa'] = [[round(x, 1), round(z, 1)]]
# 墓地と、その上に木を置かない範囲
G = [[(700, 300), (850, 205), (885, 380), (940, 430), (940, 490), (1010, 560), (1010, 660), (900, 700), (830, 800), (770, 780), (690, 630), (710, 440)], [(695, 832), (815, 828), (815, 862), (700, 868)], [(960, 710), (1030, 690), (1050, 808), (960, 812)],
     [(0, 590), (190, 590), (180, 640), (140, 790), (0, 810)]]
d['graves'] = [[round(v, 1) for p in g for v in Q(*p)] for g in G]
d['yard'] = [[*[round(v, 1) for v in Q(x, y)], r] for x, y, r in ((800, 330, 28), (830, 500, 36), (870, 620, 38), (800, 720, 24), (1210, 590, 38), (1210, 480, 30), (755, 850, 18), (1005, 750, 18), (90, 690, 32))]
# 栄心堂：住所（箱清水2丁目32-8、さくら坂の入口、店の前に駐車場3台）と航空写真から選んだ建物 [推]
sh = Q(0, 0); X = lambda px, py: (-110 + px / 5.745, -560 + py / 5.745); q = drop(*X(527, 415)); q[0] = 6; B.append(q)
C = np.array(cen(q)); i = int(np.hypot(P[:, 0] - C[0], P[:, 1] - C[1]).argmin()); v = P[i, :2] - C; v /= np.hypot(*v); edges = list(zip(q[2::2], q[3::2]))
best = max(((np.dot(((np.array(p) + np.array(r)) / 2 - C), v), p, r) for p, r in zip(edges, edges[1:] + edges[:1]) if math.dist(p, r) > 4), key=lambda t: t[0])
m = (np.array(best[1]) + np.array(best[2])) / 2; e = (np.array(best[2]) - np.array(best[1])); w = float(np.hypot(*e)); nrm = np.array([e[1], -e[0]]) / w; nrm = nrm if nrm @ v > 0 else -nrm
fx = P[i, :2] - v * (pts[i][3] / 2 + 3.5); m = m + nrm * 0.15
d['dango'] = [[round(float(m[0]), 1), round(float(m[1]), 1), round(math.atan2(-nrm[0], -nrm[1]), 3), round(min(w, 9), 1), round(float(fx[0]), 1), round(float(fx[1]), 1)]]
d['yard'].append([round(float((C[0] + P[i, 0]) / 2), 1), round(float((C[1] + P[i, 1]) / 2), 1), 9]); print('団子屋 測点 %.0f %s' % (S[i], d['dango']))
d['id'] = 'nanamagari'; d['name'] = '善光寺〜七曲り'
d['attribution'] = '標高・道路の形・建物：国土地理院（数値標高モデル 5mメッシュ、道路中心線、ベクトルタイル、航空写真）を加工して作成'
json.dump(d, open(CJ, 'w'), ensure_ascii=False, separators=(',', ':'))
