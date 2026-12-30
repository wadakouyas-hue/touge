# 浅川ループライン（data/course.json、v0.159）：前の版 old.json の道に、route.py の終盤（県道506号の分かれ道から直進し、県道404号の突き当たりまで）をつなぎ、高さ・幅・目印を入れる
# 使い方: 作業フォルダで python3 town.py build（道と高さ）→ buildings.py・veg.py・sideroads.py course.json → python3 town.py deco（目印）→ asakawa_town.py（ダム）
# 場所の元: 地理院の航空写真を道に沿って伸ばした物（norikura/strip.py）と標高データ。形・色は yas の写真12枚（2026-12-30、公開しない）。寸法と、写真に無い所は [推]
import json, math, sys, numpy as np
from scipy.ndimage import map_coordinates, median_filter, gaussian_filter1d as G1
old = json.load(open('old.json')); o = old['origin']; kx = 111320 * math.cos(math.radians(o['lat'])); ky = 110950; S0 = old['startIdx']
flat = lambda L: [round(float(v), 1) for p in L for v in p]
# 構造物 [始まり, 終わり, 1 橋／2 トンネル]。測点 m
KIND = [(146, 178, 1), (480, 595, 1), (893, 985, 1), (1003, 1197, 1), (1383, 1945, 1), (2045, 2186, 1), (2206, 2616, 2), (2620, 2650, 1), (2742, 3748, 2), (3794, 3888, 1), (3954, 3990, 1), (5310, 5330, 1), (5606, 5692, 1)]

def build():
    D = np.load('dem.npz'); M = D['M5']; X0, Y0 = int(D['X5']), int(D['Y5'])
    def H(x, z):
        lon = o['lon'] + x / kx; lat = np.radians(o['lat'] - z / ky); n = 2 ** 15
        return map_coordinates(M, [((1 - np.arcsinh(np.tan(lat)) / np.pi) / 2 * n - Y0) * 256 - .5, ((lon + 180) / 360 * n - X0) * 256 - .5], order=1)
    R = json.load(open('line.json')); L = np.array(R['line']); j = R['join']; Q = np.array(old['pts'])
    # 終盤の線：航空写真で読んだ左右のずれ（右 +）を足し、1m に分けてなめらかにする
    t = L[j - 60:]; s = np.r_[0, np.cumsum(np.hypot(*np.diff(t, axis=0).T))]; u = np.arange(0, s[-1], 1.0); q = np.c_[np.interp(u, s, t[:, 0]), np.interp(u, s, t[:, 1])]; q = G1(q, 5, axis=0, mode='nearest'); q[0] = t[0]; q[-1] = t[-1]
    m = u + (j - 60 - S0) * 2; f = np.gradient(q, axis=0); f /= np.hypot(*f.T)[:, None]
    off = np.interp(m, [9500, 9600, 9640, 9700, 9760, 9830, 9890, 9950, 10020, 10190, 10330, 10400], [0, 1, 2.5, -1, 1.5, -.5, .3, 1.4, 0, -1, -1, 0]); off = G1(off, 8)
    q = q + np.c_[-f[:, 1], f[:, 0]] * off[:, None]; w = np.clip((m - m[0]) / 60, 0, 1)[:, None]   # つなぎ目は前の線から少しずつ移す
    base = np.c_[np.interp(u, np.arange(len(Q) - j + 60) * 2.0, Q[j - 60:, 0]), np.interp(u, np.arange(len(Q) - j + 60) * 2.0, Q[j - 60:, 1])]; q = base * (1 - w) + q * w
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; v = np.arange(0, s[-1], 2.0); q = np.c_[np.interp(v, s, q[:, 0]), np.interp(v, s, q[:, 1])]
    P = np.vstack([Q[:j - 60, :2], q]); n = len(P); S = (np.arange(n) - S0) * 2.0
    # 高さ：430〜2200m（橋と橋の間は地面の上。前の版は全部を1つの坂にして、道が地面より2〜8m低かった）と 9380m から先を、標高データで作り直す
    raw = H(P[:, 0], P[:, 1]); ok = ~np.isnan(raw); raw = np.interp(S, S[ok], raw[ok]); y = median_filter(raw, 15); free = np.ones(n, bool)
    for a, b, k in KIND: free[(S > a - 12) & (S < b + 12)] = False
    y = np.interp(S, S[free], y[free]); y = G1(y, 7)
    for _ in range(40):   # 勾配の上限 9.5%
        g = np.diff(y); ex = np.clip(g, -.19, .19) - g
        if np.abs(ex).max() < 1e-3: break
        y[1:] += ex * .5; y[:-1] -= ex * .5
    y = G1(y, 4); old_y = np.interp(S, (np.arange(len(Q)) - S0) * 2.0, Q[:, 2])
    w = np.where(S < 1000, np.clip((S - 430) / 40, 0, 1) , np.where(S < 5000, np.clip((2200 - S) / 60, 0, 1), np.clip((S - 9370) / 40, 0, 1))); w = np.maximum(w, np.clip(np.minimum(S - 5540, 5840 - S) / 40, 0, 1))   # 上の橋の先の急すぎた段差（13.5%）も直す
    Y = y * w + old_y * (1 - w)
    # 幅
    W = np.interp(S, (np.arange(len(Q)) - S0) * 2.0, Q[:, 3]); W = median_filter(W, 25)
    for a, b, v in ((-100, 470, 8.6), (470, 990, 8.2), (990, 2010, 7.8), (2010, 2190, 7.2), (2655, 2735, 8.6), (3990, 4170, 7.4), (5250, 5600, 7.8), (5600, 5690, 8.0)): W[(S >= a) & (S < b)] = v
    W = np.where((S > 5700) & (S < 6370), 11.0, W); W[(S >= 9380)] = 6.4; W[S >= 10380] = 8.0; W[(S > 8262) & (S < 8345)] = 9.4
    W = np.convolve(np.pad(W, 12, mode='edge'), np.ones(25) / 25, 'valid')
    kd = np.zeros(n, int)
    for a, b, k in KIND: kd[(S >= a) & (S <= b)] = k
    gr = np.diff(Y) / 2; print('長さ %.0f、勾配 最大 %.1f%%（%dm）、最小 %.1f%%' % (S[-1], gr.max() * 100, S[gr.argmax()], gr.min() * 100))
    print('高さの差（地面の上で 1.5m 以上）', [(int(S[i]), round(float(Y[i] - raw[i]), 1)) for i in range(0, n, 10) if kd[i] == 0 and abs(Y[i] - raw[i]) > 1.5])
    for a, b in ((1095, 1470), (1125, 1502), (1150, 1530), (5370, 5650)): print('立体交差 %d の上 %d：差 %.1f m' % (a, b, Y[S0 + b // 2] - Y[S0 + a // 2]))
    d = {k: old[k] for k in ('origin', 'startIdx', 'terrain', 'far')}
    for k, v in old['damT0'].items(): d['terrain']['h'][int(k)] = v
    d['pts'] = [[round(float(a), 2), round(float(b), 2), round(float(c), 2), round(float(e), 2), int(k > 0)] for (a, b), c, e, k in zip(P, Y, W, kd)]
    d['kinds'] = [[int(S0 + round(a / 2)), int(S0 + round(b / 2)), k] for a, b, k in KIND]; d['finishIdx'] = n - 8; d['loop'] = False
    json.dump(d, open('course.json', 'w'), ensure_ascii=False, separators=(',', ':')); print('ゴール', (d['finishIdx'] - S0) * 2, '点', n)

def deco():
    from shapely.geometry import LineString, Point, Polygon
    d = json.load(open('course.json')); P = np.array([p[:4] for p in d['pts']]); n = len(P); S = (np.arange(n) - S0) * 2.0; LN = LineString(P[:, :2]); L_, R_ = 0, 1
    idx = lambda s: int(np.clip(round(s / 2) + S0, 0, n - 1)); near = lambda p: int(np.hypot(P[:, 0] - p[0], P[:, 1] - p[1]).argmin())
    def side(s, off):
        i = idx(s); f = P[min(n - 1, i + 1), :2] - P[max(0, i - 1), :2]; f /= np.hypot(*f); r = s - S[i]
        return [round(float(P[i, 0] - f[1] * off + f[0] * r), 1), round(float(P[i, 1] + f[0] * off + f[1] * r), 1)], round(math.atan2(-f[0], -f[1]), 3)
    # 歩道（右側、縁石つき）。走れる面にして、縁石・柵は asakawa.js が描く
    walk = [(10, 140, R_, 2.0), (184, 474, R_, 2.0), (601, 756, R_, 2.0)]
    d['apron'] = [[sd, 0, a, 0, a + 4, w, b - 4, w, b, 0] for a, b, sd, w in walk]; d['walk'] = [[a, b, sd, w] for a, b, sd, w in walk]
    # 待避所・広場 [左 0／右 1, 舗装 0／砂利 1, 測点, 道の端からの幅, …]
    d['apron'] += [[R_, 0, 762, 0, 776, 11, 850, 12, 866, 0], [R_, 0, 2652, 0, 2660, 10, 2712, 10, 2728, 0], [L_, 0, 2660, 0, 2668, 5, 2716, 5, 2730, 0], [L_, 1, 3994, 0, 4004, 9, 4058, 9, 4070, 0], [L_, 0, 4106, 0, 4116, 5, 4146, 5, 4160, 0],
                   [L_, 0, 5756, 0, 5774, 8, 5862, 8, 5882, 0], [R_, 0, 5758, 0, 5776, 7, 5862, 7, 5884, 0], [R_, 1, 7984, 0, 7990, 9, 8006, 9, 8014, 0], [L_, 0, 8868, 0, 8884, 9, 8936, 9, 8952, 0], [R_, 1, 8926, 0, 8932, 10, 8956, 10, 8964, 0],
                   [R_, 1, 9640, 0, 9646, 6, 9656, 6, 9662, 0], [L_, 1, 9826, 0, 9834, 12, 9866, 12, 9876, 0], [L_, 0, 10434, 0, 10439, 9, 10447, 9, 10456, 9], [R_, 0, 10434, 0, 10439, 9, 10447, 9, 10456, 9]]
    isle = [[806, 848, 5.6, 3.2], [8888, 8932, -6.2, 2.4]]   # 待避所の中の草の島 [始, 終, 中心から右へ, 幅]
    # 枝道：終盤の分かれ道と、幅の広い道の口だけ、少し先まで走れる道にする（境はパイロン）
    d['spur'] = []; d['clear'] = []; keep = []
    for q in d['side']:
        pt = list(zip(q[1::2], q[2::2])); ds = [LN.distance(Point(p)) for p in pt]
        if max(ds) < 9: continue
        i0, i1 = near(pt[0]), near(pt[-1]); a, b = (ds[0], S[i0]), (ds[-1], S[i1]); e, s0 = min(a, b)
        if e < 9 and max(ds) >= 22 and s0 > 20 and s0 < 10400 and d['pts'][idx(s0)][4] == 0 and (q[0] >= 6 or 9340 < s0 < 9440) and not any(abs(s0 - t[2]) < 24 for t in d['spur']):
            if b < a: pt = pt[::-1]
            Ls = LineString(pt); m = min(Ls.length, 40); C = [Ls.interpolate(t) for t in np.arange(0, m + .1, 2.0)]; C = [p for p in C if LN.distance(p) > 3]
            if len(C) > 5:
                w = min(6.5, max(4.0, q[0])); d['spur'].append([0, w, round(float(s0), 1), *flat([(p.x, p.y) for p in C])]); d['clear'].append([*flat([(C[0].x, C[0].y), (C[-1].x, C[-1].y)]), round(w / 2 + 2.5, 1)])
        keep.append(q)
    d['side'] = keep; print('枝道', [(round(t[2]), t[1]) for t in d['spur']])
    # 柵・擁壁・線（写真の範囲と、その前後 [推]）
    d['noWall'] = [[-100, 2200], [2616, 2742], [3748, 4300], [5390, 6420], [9300, 10500]]; g = np.random.default_rng(506)
    for a in list(range(4300, 5260, 90)) + list(range(6420, 9300, 90)):
        if g.random() < .45: d['noWall'].append([a, a + 90])   # ほかの山道も、写真のように草の斜面を多くする [推]
    d['noRail'] = [[-60, 146, 0], [-60, 146, 1], [184, 474, 1], [601, 760, 1], [760, 868, 1], [10400, 10500, 0], [10400, 10500, 1]] + [[t[2] - 8, t[2] + 8, int((np.array(t[3:5]) - P[idx(t[2]), :2]) @ (np.array(side(t[2], 5)[0]) - P[idx(t[2]), :2]) > 0)] for t in d['spur']]
    rail = [[a, b, k] for a, b, k in ((604, 890, L_), (985, 1004, L_), (985, 1004, R_), (1197, 1382, R_), (1197, 1260, L_), (1945, 2045, L_), (3754, 3796, L_), (3888, 3954, L_), (5250, 5311, L_), (5250, 5311, R_), (5329, 5400, R_), (5692, 5752, R_), (9450, 9826, L_), (9450, 9640, R_), (9662, 10380, R_), (9876, 9985, L_), (10066, 10380, L_))]
    d['hi'] = dict(orange=[], plain=[[5700, 6372]], bare=[[-600, 11000]], beam=[[-100, 604], [880, 11000]], house=[],
        cl=[[-60, 890, 3], [890, 2050, 4], [2050, 2760, 4], [2760, 5250, 3], [5250, 5700, 4], [6372, 8268, 3], [8322, 9400, 3], [9400, 10340, 3], [10340, 10437, 4]], addRail=rail, addWall=[[5334, 5390, R_, 2.6], [6400, 6470, L_, 2.2]], wall=[[5334, 5390, R_, 2], [6400, 6470, L_, 2]])
    d['wear'] = .6   # 写真どおり、ひびは多め。補修跡は少し減らす
    # 浅川だけの部品（js/world/asakawa.js）
    #   bar = 欄干 [始, 終, 0 銀の横棒／1 低い壁＋曲がった銀の支柱と板／2 こげ茶の横棒]、joint = 鋼の継ぎ目、portal = 上のループ橋を支える門形の橋脚 [下の道の測点, 上の橋の測点]、girder = 桁
    #   lamp = 街路灯 [始, 終, 左右, 間隔]、over = 道の上を渡るほかの橋 [測点, 幅, 桁の高さ, 左の長さ, 右の長さ]、climb = 登坂車線、fence = 歩道の外の銀の柵、box = 建物
    d['asa'] = dict(isle=isle, bar=[[146, 178, 0], [480, 595, 0], [893, 985, 0], [1003, 1197, 0], [1383, 1945, 1], [2045, 2186, 0], [2620, 2650, 0], [3794, 3888, 0], [3954, 3990, 0], [5310, 5330, 2], [5606, 5692, 0]],
        joint=[515, 595, 893, 985, 1003, 1197, 1383, 1664, 1945, 2045, 5606, 5690], portal=[[1095, 1470], [1150, 1530]], girder=[[1383, 1945], [5606, 5692]],
        lamp=[[30, 470, R_, 55], [604, 880, L_, 38], [900, 1190, L_, 42], [1230, 1370, L_, 45], [1390, 1940, R_, 60], [2655, 2735, L_, 40], [5290, 5400, R_, 50]],
        over=[[5485, 2.6, 5.4, 9, 9], [6380, 6.5, 5.6, 10, 10]], climb=[5700, 6370], fence=[[250, 474, R_, 2.3], [601, 756, R_, 2.3]], warn=[[1034, L_, 'curve'], [10352, L_, 'tee'], [1330, L_, 'curve'], [5240, L_, 'curve'], [8250, L_, 'curve']],
        guide=[[62, L_, '飯綱高原', '戸隠'], [5742, L_, '登坂車線', ''], [10395, L_, '戸隠', '飯綱']], mirror=[[600, R_], [988, L_], [8262, R_]], rock=[], hatch=[8262, 8345])
    lay = lambda s, off, L, B, h, wall, roof, rise=.12: (lambda q: [*q[0], q[1], L, B, h, rise, wall, roof])(side(s, off))
    def bh(s, off): return
    d['echo'] = {'rock': [[1206, 1262, L_, 9, 3.4, 0x8b7768], [3900, 3950, R_, 6, 1.6, 0x8d7a68]], 'noWire': []}
    # 建物の色：起点の左は白い大きな倉庫（写真02）
    d['facade'] = []; big = []
    for bi, b in enumerate(d['bld']):
        q = np.array(b[2:]).reshape(-1, 2); c = q.mean(0); i = near(c); A = Polygon(q).area; lat = (c - P[i, :2]) @ (np.array(side(S[i], 5)[0]) - P[i, :2]); big.append((int(S[i]), round(float(np.hypot(*(c - P[i, :2])))), 'R' if lat > 0 else 'L', round(A), b[0]))
        if S[i] < 150 and lat < 0 and A > 250 and np.hypot(*(c - P[i, :2])) < 70: b[0] = 7.5; d['facade'].append([bi, 0xecebe4, 0x9aa3a8])
    print('起点と終点の建物', sorted(v for v in big if v[1] < 60 and (v[0] < 200 or v[0] > 9900 or v[3] > 500)))
    h = lambda s: side(s, 0)[1]; sg = lambda s, k, t: [*side(s, k * (P[idx(s), 3] / 2 + 2.6))[0], h(s), t]
    d['passSign'] = [sg(888, -1, '真光寺ループ橋'), sg(9385, 1, '飯綱高原')]
    d['field'] = [[0xb79f78, *flat([side(9834, -14)[0], side(9866, -14)[0], side(9866, -40)[0], side(9834, -38)[0]])], [0x9d958a, *flat([side(10396, 8)[0], side(10428, 8)[0], side(10428, 34)[0], side(10396, 34)[0]])]]
    d['skip'] = 40; d['noPier'] = [[S0 + 720, S0 + 776], [S0 + 2800, S0 + 2850]]
    d['roughZones'] = [[-100, 5700, .1, .1, .5], [5700, 9380, .2, .2, .4], [9380, 10500, .35, .3, .5]]
    d['id'] = 'asakawa_loop2'; d['name'] = '浅川ループライン'; d['attribution'] = '標高・道路の形・建物：国土地理院（数値標高モデル 5mメッシュ、道路中心線、ベクトルタイル、航空写真）を加工して作成'
    json.dump(d, open('course.json', 'w'), ensure_ascii=False, separators=(',', ':'))
{'build': build, 'deco': deco}[sys.argv[1]]()
