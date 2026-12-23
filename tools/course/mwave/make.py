# エムウェーブの架空の走行練習施設（data/mwave_*.json）を作る。yas 2026-12-23
#   作業フォルダ（dem.npz・roads_all.json がある所）で:  python3 make.py [data の保存先]
#   準備: route.json（範囲を決める2点）→ dem.py、fetch2.py 138.228 36.630 138.256 36.650
# 広い舗装面（pads）は実際の敷地の南の空き地と、東の細長い駐車場の位置。4種目の配置・寸法・見た目は Claude が決めた架空の物
import json, math, os, subprocess, sys, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); TOOLS = os.path.dirname(HERE)
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(TOOLS, '..', '..', 'data')
O = {'lon': 138.2417, 'lat': 36.6404}; kx = 111320 * math.cos(math.radians(O['lat'])); ky = 110950

# ---------- 標高 ----------
D = dict(np.load('dem.npz'))
def dem(x, z):
    lo, la = O['lon'] + x / kx, O['lat'] - z / ky
    for M, X, Y, zz in ((D['M5'], int(D['X5']), int(D['Y5']), 15), (D['M10'], int(D['X10']), int(D['Y10']), 14)):
        n = 2 ** zz; px = ((lo + 180) / 360 * n - X) * 256; py = ((1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * n - Y) * 256
        i, j = int(py), int(px)
        if 0 <= i < M.shape[0] and 0 <= j < M.shape[1] and not math.isnan(M[i, j]): return float(M[i, j])
    return float('nan')

# ---------- 舗装面：角 o、横の向き u（長さ w）、縦の向き v（u を右へ90°回した向き、長さ h）、高さ y = a*x + b*z + c ----------
def pad(o, ang, w, h, flat=False):  # flat = 横の傾きを付けない
    u = (math.cos(ang), math.sin(ang)); v = (-u[1], u[0]); P = []
    for a in np.linspace(0, w, 12):
        for b in np.linspace(0, h, 16):
            x, z = o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b; P.append((x, z, dem(x, z)))
    P = np.array(P); A = np.c_[P[:, 0], P[:, 1], np.ones(len(P))]
    if flat:
        t = P[:, 0] * v[0] + P[:, 1] * v[1]; k, c = np.polyfit(t, P[:, 2], 1); y = np.array([k * v[0], k * v[1], c])
    else: y = np.linalg.lstsq(A, P[:, 2], rcond=None)[0]
    print('pad', w, h, '傾き %.2f%%' % (100 * math.hypot(y[0], y[1])), '実際の地面との差 最大 %.2f m' % np.abs(A @ y - P[:, 2]).max())
    return {'o': [round(o[0], 2), round(o[1], 2)], 'u': [round(u[0], 6), round(u[1], 6)], 'w': w, 'h': h, 'y': [round(float(y[0]), 6), round(float(y[1]), 6), round(float(y[2]), 3)]}
MAIN = pad((-272, 166), math.radians(16.2), 230, 299)
sv = math.atan2(319, -98) - math.pi / 2  # 東の駐車場の長い向き
STRIP = pad((85, -160), sv, 21, 330, True)
PADS = [MAIN, STRIP]
def at(p, a, b): u = p['u']; return p['o'][0] + u[0] * a - u[1] * b, p['o'][1] + u[1] * a + u[0] * b
def out_of(p, x, z):
    dx, dz = x - p['o'][0], z - p['o'][1]; a = dx * p['u'][0] + dz * p['u'][1]; b = -dx * p['u'][1] + dz * p['u'][0]
    return math.hypot(max(-a, 0, a - p['w']), max(-b, 0, b - p['h']))

# ---------- 走る道筋：円（中心 a,b、半径 r。r>0 右回り・r<0 左回り・0 通過点）を接線でつなぐ。turns = 余分に回る数 ----------
def belt(C):
    th = []
    for (a1, b1, r1, *_), (a2, b2, r2, *_) in zip(C, C[1:]):
        dx, dy = a2 - a1, b2 - b1; th.append(math.atan2(dy, dx) - math.asin((r2 - r1) / math.hypot(dx, dy)))
    P = []; on = lambda c, t: (c[0] + c[2] * math.sin(t), c[1] - c[2] * math.cos(t))
    for k, c in enumerate(C):
        if k == 0: P.append(on(c, th[0])); continue
        t0 = th[k - 1]; P.append(on(c, t0))
        if k == len(C) - 1: break
        d = th[k] - t0
        if c[2] == 0: continue
        d = d % (2 * math.pi) if c[2] > 0 else -((-d) % (2 * math.pi))
        if abs(d) > 2 * math.pi - 0.02: d = 0
        d += math.copysign(2 * math.pi * (c[3] if len(c) > 3 else 0), c[2]); n = max(1, int(abs(d) * abs(c[2]) / 0.25))
        P += [on(c, t0 + d * i / n) for i in range(1, n + 1)]
    return np.array(P)
def even(P, step):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; keep = np.r_[True, np.diff(d) > 1e-9]; d, P = d[keep], P[keep]
    s = np.arange(0, d[-1], step); return np.c_[np.interp(s, d, P[:, 0]), np.interp(s, d, P[:, 1])]
def path(C, sig=2.0):  # 0.25m ごと → なめらかに → 2m ごと
    Q = even(belt(C), 0.25); n = int(sig * 4 * 3); k = np.exp(-0.5 * (np.arange(-n, n + 1) * 0.25 / sig) ** 2); k /= k.sum()
    E = np.vstack([2 * Q[0] - Q[n:0:-1], Q, 2 * Q[-1] - Q[-2:-n - 2:-1]])
    return even(np.c_[np.convolve(E[:, 0], k, 'valid'), np.convolve(E[:, 1], k, 'valid')], 2.0)
near = lambda P, a, b, lo=0, hi=None: lo + int(np.argmin(np.hypot(P[lo:hi, 0] - a, P[lo:hi, 1] - b)))
def norm(P, i): a = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; a = a / np.hypot(*a); return np.array([-a[1], a[0]])  # 右向き

ev = {}; cones = []; paint = []
def cone(p, a, b, e): x, z = at(p, a, b); cones.append([round(x, 2), round(z, 2), e])
def line(p, L, w=0.15): paint.append([w] + [round(float(v), 2) for q in L for v in at(p, *q)])
def gate(p, i, a, b): return [int(i)] + [round(float(v), 2) for q in (a, b) for v in at(p, *q)]
KE = {'sc': 1, 'lc': 2, 'sl': 3, 'gy': 4, 'dr': 5}  # パイロンの持ち主の番号

# 定常円：中心のまわりを5周。入口と出口は同じ所から接線で
def circle(key, a, b, R, ri, ro, k):
    N = 5; L = 30.0
    P = path([(a - L, b + R, 0), (a, b, -R, N), (a + L, b + R, 0)], 0.5)
    i0 = near(P, a, b + R, 0, 25); step = 2 * math.pi * R / 2; idx = [round(i0 + step * j) for j in range(N + 1)]
    for j in range(k): t = 2 * math.pi * j / k; cone(MAIN, a + ri * math.cos(t), b + ri * math.sin(t), KE[key])
    for j in range(k):
        t = 2 * math.pi * (j + .5) / k
        if math.sin(t) > 0.4: continue  # 出入口の側はあける
        cone(MAIN, a + ro * math.cos(t), b + ro * math.sin(t), KE[key])
    for r in (ri - 0.6, ro + 0.6): line(MAIN, [(a + r * math.cos(t), b + r * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 73)][(0 if r < R else 28):(73 if r < R else 73)] if r < R else [(a + r * math.cos(t), b + r * math.sin(t)) for t in np.linspace(math.pi * .85, math.pi * 2.15, 60)])
    G = []
    for i in range(idx[0] + 4, idx[-1] - 3, max(4, round(step / 4))):
        d = P[i] - (a, b); d /= np.hypot(*d); G.append(gate(MAIN, i, (a, b) + d * (ri - 0.3), (a, b) + d * (ro + 9)))
    ev[key] = dict(pad=MAIN, P=P, start=idx[0], finish=idx[-1], splits=idx[1:-1], names=[f'{j}周目' for j in range(1, N + 1)], gates=G, guide=idx[1] + 1)
circle('sc', 125, 40, 12, 9.4, 16.5, 8)
circle('lc', 55, 48, 25, 21.8, 30, 12)

# パイロンスラローム：東の駐車場。18m おきに12本、直線
S0, SP, NS = 48, 18, 12; mid = 10.5
P = path([(mid, 4, 0), (mid, 26, 0)] + [(mid, S0 + SP * j, 2.0 if j % 2 else -2.0) for j in range(NS)] + [(mid, S0 + SP * NS + 6, 0), (mid, 326, 0)], 3.0)
G = []
for j in range(NS):
    b = S0 + SP * j; cone(STRIP, mid, b, KE['sl']); sg = -1 if j % 2 else 1; i = near(P, mid, b)
    G.append(gate(STRIP, i, (mid, b), (mid + (10 if P[i][0] > mid else -10), b)))
for b in (26, S0 + SP * NS + 6):
    for a in (mid - 3.5, mid + 3.5): cone(STRIP, a, b, KE['sl'])
line(STRIP, [(0.5, 2), (0.5, 328)]); line(STRIP, [(20.5, 2), (20.5, 328)])
ev['sl'] = dict(pad=STRIP, P=P, start=near(P, mid, 26), finish=near(P, mid, S0 + SP * NS + 6), gates=G)

# ジムカーナ：スラローム → 180°ターン → 360°ターン → 8の字 → 折り返し → クランク → 180°ターン → ゴール
gy = [(12, 176, 0), (24, 176, 0), (60, 174, -2.2), (78, 174, 2.2), (96, 174, -2.2), (114, 174, 2.2), (196, 162, -9), (144, 145, 6.5, 1),
      (94, 138, -6.5), (64, 138, 6.5), (94, 138, -6.5), (64, 138, 6.5), (26, 122, 9), (108, 114, -3), (132, 104, 3), (198, 114, 9), (150, 125, 0), (122, 125, 0)]
P = path(gy, 1.6); G = []; last = 0; T = belt(gy)
S = lambda a, b, c: 0
prev = 0
for (a, b, r, *t) in gy[2:-2]:
    # 道筋の順番に、その円に一番近づく所をさがす
    w = P[prev:prev + 110]; dist = np.abs(np.hypot(w[:, 0] - a, w[:, 1] - b) - abs(r)); hit = np.where(dist < 1.2)[0]; i = prev + int(hit[0]); e = i
    while e + 1 < len(P) and abs(np.hypot(*(P[e + 1] - (a, b))) - abs(r)) < 1.2: e += 1
    m = (i + e) // 2
    for q in ([m] if not t else [i + 5, e - 3]):
        d = P[q] - (a, b); d /= np.hypot(*d); G.append(gate(MAIN, q, (a, b), (a, b) + d * (abs(r) + 9)))
    prev = e
for a, b in {(c[0], c[1]) for c in gy[2:-2]}: cone(MAIN, a, b, KE['gy'])
for a, b in ((24, 172), (24, 180), (150, 121.5), (150, 128.5), (128, 121.5), (128, 128.5)): cone(MAIN, a, b, KE['gy'])
line(MAIN, [(127, 121), (127, 129)]); ev['gy'] = dict(pad=MAIN, P=P, start=near(P, 24, 176, 0, 20), finish=near(P, 150, 125, len(P) - 40), gates=G)

# ドリフト：長い直線から左の大きな円、切り返して右、もう一度切り返して左。両端の白線（幅11m）とパイロン
dr = [(8, 281, 0), (22, 281, 0), (180, 251, -30), (120, 222, 20), (58, 236, -25), (100, 261, 0), (132, 261, 0)]
P = path(dr, 2.5); s0 = near(P, 22, 281, 0, 25); f0 = near(P, 100, 261, len(P) - 60); W = 5.5
for sg in (-1, 1): line(MAIN, [tuple(P[i] + norm(P, i) * W * sg) for i in range(0, len(P))])
G = []; prev = 0
for (a, b, r) in dr[2:5]:
    hit = [i for i in range(prev, len(P)) if abs(np.hypot(*(P[i] - (a, b))) - abs(r)) < 0.8 and i > prev]; e = hit[0]
    while e + 1 < len(P) and abs(np.hypot(*(P[e + 1] - (a, b))) - abs(r)) < 0.8: e += 1
    i = hit[0]; m = (i + e) // 2; sg = 1 if r > 0 else -1; prev = e
    for q in (m - 2, m, m + 2): cone(MAIN, *(P[q] + norm(P, q) * sg * (W - 0.5)), KE['dr'])      # 内側の目標（クリッピングポイント）
    for q in range(i, e + 1, 5): cone(MAIN, *(P[q] - norm(P, q) * sg * (W + 0.7)), KE['dr'])       # 外側
    for q in ((i + m) // 2, (m + e) // 2): G.append(gate(MAIN, q, P[q] + norm(P, q) * sg * (W + 0.5), P[q] - norm(P, q) * sg * (W + 7)))
ev['dr'] = dict(pad=MAIN, P=P, start=s0, finish=f0, gates=G)

# ---------- まわりの景色（地形・遠くの山・建物・横道・植生） ----------
x0, z0, cell, nx, nz = -900, -760, 12, 134, 150
H = np.array([[dem(x0 + i * cell, z0 + j * cell) for i in range(nx)] for j in range(nz)])
if np.isnan(H).any(): print('標高の欠け', np.isnan(H).sum()); H = np.where(np.isnan(H), np.nanmedian(H), H)
base = {'id': 'mwave', 'name': 'エムウェーブ練習場', 'origin': O, 'width': 7,
        'terrain': {'x0': x0, 'z0': z0, 'cell': cell, 'nx': nx, 'nz': nz, 'h': [round(float(v), 1) for v in H.ravel()]},
        # 道具（buildings.py など）は道のまわりだけを調べるので、範囲をおおう仮の点を入れておく
        'pts': [[x, z, 339, -2, 0] for x in range(-560, 420, 20) for z in range(-460, 760, 20)]}
if not os.path.exists('scene.json') or os.environ.get('FRESH'):  # 遠くの山・建物・横道・植生は時間がかかるので取っておく
  json.dump(base, open('course.json', 'w'))
  for t in ('far.py', 'buildings.py course.json', 'veg.py course.json', 'sideroads.py course.json'): subprocess.run(f'{sys.executable} {TOOLS}/{t}', shell=True, check=True)
  os.replace('course.json', 'scene.json')
base = json.load(open('scene.json'))
hall = lambda x, z: -240 < x < -4 and -92 < z < 68
xs = lambda b: list(zip(b[2::2], b[3::2]))
base['bld'] = [b for b in base['bld'] if not any(hall(*q) or min(out_of(p, *q) for p in PADS) < 2 for q in xs(b))]
side = []
for r in base['side']:  # 舗装面にかかる所の道は切る
    cur = []
    for q in list(zip(r[1::2], r[2::2])) + [None]:
        if q and min(out_of(p, *q) for p in PADS) > r[0] / 2 + 0.5: cur.append(q); continue
        if len(cur) > 1: side.append([r[0]] + [v for w in cur for v in w])
        cur = []
base['side'] = side
# 立ち木（航空写真で木のある所。画像 z1 の画素で囲んだ形）
f1 = lambda px, py: ((138.2375 + px / 1444 * 0.009 - O['lon']) * kx, -(36.6440 - py / 1500 * 0.0075 - O['lat']) * ky)
GROVE = [[(585, 440), (830, 430), (800, 555), (700, 565), (640, 520)], [(705, 570), (785, 575), (725, 740), (695, 850), (690, 700)], [(45, 735), (90, 720), (230, 830), (400, 905), (390, 940), (200, 880)],
         [(60, 700), (185, 550), (215, 570), (215, 780), (170, 790), (165, 630), (80, 720)], [(500, 945), (650, 975), (690, 850), (665, 850), (640, 960), (500, 925)], [(232, 520), (350, 380), (360, 420), (260, 530)],
         [(420, 380), (440, 380), (440, 530), (422, 530)], [(497, 380), (518, 380), (518, 530), (497, 530)], [(415, 915), (475, 915), (475, 940), (415, 940)]]
rng = np.random.default_rng(7); trees = []
def inside(q, S):
    c = False
    for (ax, az), (bx, bz) in zip(S, S[1:] + S[:1]):
        if (az > q[1]) != (bz > q[1]) and q[0] < (bx - ax) * (q[1] - az) / (bz - az) + ax: c = not c
    return c
for S in GROVE:
    S = [f1(*q) for q in S]; X, Z = zip(*S)
    for x in np.arange(min(X), max(X), 7):
        for z in np.arange(min(Z), max(Z), 7):
            q = (x + rng.uniform(-2, 2), z + rng.uniform(-2, 2))
            if inside(q, S) and min(out_of(p, *q) for p in PADS) > 3.5: trees.append([round(q[0], 1), round(q[1], 1), round(rng.uniform(8, 13), 1)])
base['trees'] = trees
# 照明の柱（舗装面の外 1.5m、当たると止まる）と管理棟・テント [x, z, 向き, 種類]
poles = []
for p, L in ((MAIN, [(a, b) for a in (-1.5, 231.5) for b in range(25, 299, 62)] + [(a, b) for a in (58, 172) for b in (-1.5, 300.5)]), (STRIP, [(-1.5, b) for b in range(30, 330, 54)])):
    for a, b in L: x, z = at(p, a, b); poles.append([round(x, 2), round(z, 2), 0.2, 9])
base['poles'] = poles
yaw = -math.atan2(MAIN['u'][1], MAIN['u'][0])
base['camp'] = [[*[round(v, 1) for v in at(MAIN, a, b)], round(yaw, 3), k] for a, b, k in ((205, 9, 'tower'), (180, 8, 'tent'), (170, 8, 'tent'), (160, 8, 'tent'))]
for a, b, r in ((201, 9, 3.2), (209, 9, 3.2)): x, z = at(MAIN, a, b); base['poles'].append([round(x, 2), round(z, 2), r, -1])  # 管理棟の当たり（柱は描かない）
for j in range(12): line(MAIN, [(152 + j * 5.5, 22), (152 + j * 5.5, 27)], 0.1)   # 待機場所の白線
base['hall'] = {'c': [-122, -13], 'w': 228, 'yaw': round(math.radians(-1.6), 4)}
base.update(pads=PADS, cones=cones, paint=paint, attribution='標高・道路の形・建物：国土地理院（数値標高モデル 5mメッシュ、道路中心線、ベクトルタイル）を加工して作成。走行練習施設は架空のものです')
NAME = {'sc': ('mwave_circle_s', '定常円 小'), 'lc': ('mwave_circle_l', '定常円 大'), 'sl': ('mwave_slalom', 'パイロンスラローム'), 'gy': ('mwave_gymkhana', 'ジムカーナ'), 'dr': ('mwave_drift', '車両コントロール練習')}
base.pop('pts'); base.pop('id'); base.pop('name')
json.dump(base, open(f'{OUT}/mwave.json', 'w'), ensure_ascii=False, separators=(',', ':'))  # 5つのコースに共通の部分（main.js が base を読んで合わせる）
for k, e in ev.items():
    p = e['pad']; Y = p['y']; pts = []
    for a, b in e['P']: x, z = at(p, a, b); assert out_of(p, x, z) == 0, (k, a, b); pts.append([round(float(x), 2), round(float(z), 2), round(float(Y[0] * x + Y[1] * z + Y[2]), 3), 7, 0])
    d = {'id': NAME[k][0], 'name': 'エムウェーブ ' + NAME[k][1], 'event': KE[k], 'kindName': k, 'startIdx': int(e['start']), 'finishIdx': int(e['finish']), 'gates': e['gates'], 'pts': pts, 'base': 'mwave'}
    if 'splits' in e: d['splitIdx'] = [int(v) for v in e['splits']]; d['splitNames'] = e['names']; d['guideTo'] = int(e['guide'])
    json.dump(d, open(f'{OUT}/{NAME[k][0]}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(k, '点', len(pts), 'スタート', e['start'], 'ゴール', e['finish'], '長さ', (e['finish'] - e['start']) * 2, 'm ゲート', len(e['gates']), 'パイロン', sum(c[2] == KE[k] for c in cones), round(os.path.getsize(f'{OUT}/{NAME[k][0]}.json') / 1e3), 'KB')
# 配置図（確認用）
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
fig, ax = plt.subplots(1, 2, figsize=(15, 12), gridspec_kw={'width_ratios': [3, 1]})
COL = ['#e33', '#c60', '#07c', '#0a5', '#a3c']
for q, p in zip(ax, PADS):
    for k, e in ev.items():
        if e['pad'] is not p: continue
        X = np.array([at(p, a, b) for a, b in e['P']]); q.plot(X[:, 0], -X[:, 1], lw=1, c=COL[KE[k] - 1])
        for g in e['gates']: q.plot([g[1], g[3]], [-g[2], -g[4]], c='#999', lw=.6)
        for i, m in ((e['start'], '^'), (e['finish'], 's')): q.plot(X[i, 0], -X[i, 1], m, c='k', ms=5)
    for x, z, c in cones:
        if out_of(p, x, z) == 0: q.plot(x, -z, 'o', ms=3, c=COL[c - 1])
    for L in paint:
        if out_of(p, L[1], L[2]) == 0: q.plot(L[1::2], [-v for v in L[2::2]], c='#666', lw=.7)
    C = [at(p, *c) for c in ((0, 0), (p['w'], 0), (p['w'], p['h']), (0, p['h']), (0, 0))]; q.plot([c[0] for c in C], [-c[1] for c in C], 'k', lw=1); q.set_aspect(1)
plt.savefig('layout.png', dpi=75, bbox_inches='tight')
