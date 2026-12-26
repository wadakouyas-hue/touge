# 地理院の道路中心線は、実際の道から最大20mほどずれている（横手山のつづら折り 4600〜5300m が大きい）。
# 標高データ（5m）の平らな帯と、航空写真（z18）の「緑でない帯」の両方が合う所へ、経路を移す。3回くり返す。
# route.py のあと、dem.py の標高がある作業フォルダで実行 → route.json・path.json を書き直す（写真は計算に使うだけ）
import json, math, numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter1d as g
R = json.load(open('route.json')); o = R['origin']; kx = 111320 * math.cos(math.radians(o[1])); ky = 110950
D = np.load('dem.npz'); M = D['M5']; X0, Y0 = int(D['X5']), int(D['Y5'])
def H(x, z):
    lon = o[0] + x / kx; lat = np.radians(o[1] - z / ky); n = 2 ** 15
    return map_coordinates(M, [((1 - np.arcsinh(np.tan(lat)) / np.pi) / 2 * n - Y0) * 256 - .5, ((lon + 180) / 360 * n - X0) * 256 - .5], order=1)
A = np.array([((p[0] - o[0]) * kx, -(p[1] - o[1]) * ky) for p in R['lonlat']]); cum = lambda q: np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
def even(q):  # 2m 間隔
    c = cum(q); s = np.arange(0, c[-1], 2.0); return np.c_[np.interp(s, c, q[:, 0]), np.interp(s, c, q[:, 1])]
def heads(q):
    t = np.gradient(q, axis=0); t /= np.hypot(*t.T)[:, None]; return np.c_[-t[:, 1], t[:, 0]]
SPL = []
import os, urllib.request, concurrent.futures as cf
from PIL import Image
def photo_green(z=18):  # 航空写真の「緑の強さ」
    os.makedirs('/tmp/ph', exist_ok=True); n = 2 ** z; tx = lambda lo: (lo + 180) / 360 * n; ty = lambda la: (1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * n
    T = {(int(tx(p[0]) + a), int(ty(p[1]) + b)) for p in R['lonlat'] for a in (-.3, .3) for b in (-.3, .3)}
    def get(t):
        f = f'/tmp/ph/{z}_{t[0]}_{t[1]}.jpg'
        if not os.path.exists(f): open(f, 'wb').write(urllib.request.urlopen(f'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{t[0]}/{t[1]}.jpg', timeout=20).read())
        return t, np.asarray(Image.open(f).convert('RGB')).astype(np.int16)
    x0, y0 = min(t[0] for t in T), min(t[1] for t in T); G = np.full(((max(t[1] for t in T) - y0 + 1) * 256, (max(t[0] for t in T) - x0 + 1) * 256), 30, np.float32)
    with cf.ThreadPoolExecutor(8) as ex:
        for t, a in ex.map(get, T): b = a.sum(2) / 3; G[(t[1] - y0) * 256:(t[1] - y0 + 1) * 256, (t[0] - x0) * 256:(t[0] - x0 + 1) * 256] = np.clip((a[..., 1] - (a[..., 0] + a[..., 2]) / 2) / np.maximum(b, 40) * 100, -2, 30) + np.where(b < 70, 8, 0)
    def f(x, z_):
        lon = o[0] + x / kx; lat = np.radians(o[1] - z_ / ky); return map_coordinates(G, [((1 - np.arcsinh(np.tan(lat)) / np.pi) / 2 * n - y0) * 256 - .5, ((lon + 180) / 360 * n - x0) * 256 - .5], order=1, mode='nearest')
    return f
green = photo_green()
PIN = []
PIN = np.array([((a - o[0]) * kx, -(b - o[1]) * ky) for a, b in PIN]).reshape(-1, 2)
def sm(q, r):  # なめらかにする（内側へ縮む分を戻す）
    a = np.c_[g(q[:, 0], r, mode='nearest'), g(q[:, 1], r, mode='nearest')]
    return 2 * a - np.c_[g(a[:, 0], r, mode='nearest'), g(a[:, 1], r, mode='nearest')]
ST0 = R['state']; A0 = A   # 橋などの種類は元の線の点で持っておく
keep = []  # 写真の線の区間
for L in SPL:
    L = np.array([((a - o[0]) * kx, -(b - o[1]) * ky) for a, b in L]); i, j = (int(np.hypot(*(A - q).T).argmin()) for q in (L[0], L[-1])); assert i < j
    A = np.r_[A[:i], L, A[j + 1:]]; keep.append(L)
first = P = np.c_[g(even(A)[:, 0], 2.5, mode='nearest'), g(even(A)[:, 1], 2.5, mode='nearest')]
for it, (rng, pen) in enumerate(((26, .02), (10, .03), (5, .04))):
    N = heads(P); c = np.arange(-rng, rng + 1.); O = np.arange(-rng - 3, rng + 3.5)
    pr = np.array([H(P[:, 0] + N[:, 0] * k, P[:, 1] + N[:, 1] * k) for k in O]).T
    sl = np.minimum(np.nan_to_num(np.abs(pr[:, 6:] - pr[:, :-6]) / 6, nan=.3), .6); gr = np.array([green(P[:, 0] + N[:, 0] * k, P[:, 1] + N[:, 1] * k) for k in np.arange(-rng - 3, rng + 3.5)]).T; gr = np.stack([gr[:, i:i + 7].mean(1) for i in range(len(c))], 1)
    cost = g(sl, 3, axis=0) + .018 * g(gr, 2, axis=0) + .002 * np.abs(c)
    
    for L in keep:
        e = even(L); on = np.array([np.hypot(*(e - p).T).min() < 14 for p in P]); a, b = (int(np.hypot(*(P - q).T).argmin()) for q in (L[0], L[-1]))
        on &= (np.arange(len(P)) >= a) & (np.arange(len(P)) <= b); cost[on] = .25 * np.abs(c)
    for p in PIN:
        i = int(np.hypot(*(P - p).T).argmin()); w = float((p - P[i]) @ N[i])
        cost[max(0, i - 1):i + 2] = .4 * np.abs(c - w)
    J = np.zeros_like(cost); B = np.zeros(cost.shape, int); J[0] = cost[0]; I = np.arange(len(c))
    for i in range(1, len(P)):  # 1点（2m）で横に最大 1m。急に横へ動くほど損
        q = np.stack([np.r_[9, J[i - 1][:-1]] * 1 + pen, J[i - 1], np.r_[J[i - 1][1:], 9] + pen]); q[0, 0] = q[2, -1] = 1e9
        b = q.argmin(0); J[i] = cost[i] + q[b, I]; B[i] = I + b - 1
    k = int(J[-1].argmin()); off = np.zeros(len(P))
    for i in range(len(P) - 1, -1, -1): off[i] = c[k]; k = B[i, k]
    off = g(off, 4, mode='nearest'); Q = P + N * off[:, None]
    v = np.sum(np.diff(Q, axis=0) * np.gradient(P, axis=0)[:-1], 1) > 0  # 折り返しの内側で後ろ向きになった点を取る
    Q = Q[np.r_[True, v]]; P = even(sm(even(Q), 3))
    print('%d回目 ずれ 最大 %.0f m、平均 %.1f m、長さ %.0f m、道の横の傾き（中央値）%.2f' % (it + 1, np.abs(off).max(), np.abs(off).mean(), cum(P)[-1], np.median(sl[np.arange(len(P[:len(sl)])) , len(c) // 2])))
# 写真の舗装の左右のふちを読み、その真ん中へ寄せる（木の陰・駐車場・雪よけの屋根の所は読まず、前後からなめらかにつなぐ）
from scipy.ndimage import median_filter
goal0 = [np.array(((a - o[0]) * kx, -(b - o[1]) * ky)) for i, (a, b) in enumerate(R['lonlat']) if R['state'][i] != '通常部']
for it in range(4):
    N = heads(P); O = np.arange(-14, 14.01, .25); mid = len(O) // 2
    gr = g(np.array([green(P[:, 0] + N[:, 0] * k_, P[:, 1] + N[:, 1] * k_) for k_ in O]).T, 1, axis=0) < 5.5; T_ = np.full(len(P), np.nan); WD = T_.copy()
    for i in range(len(P)):
        if goal0 and min(math.dist(P[i], q) for q in goal0) < 12: continue
        c0 = next((mid + s_ * k_ for k_ in range(13) for s_ in (1, -1) if gr[i, mid + s_ * k_]), None)
        if c0 is None: continue
        a = b = c0
        while a > 0 and gr[i, a - 1]: a -= 1
        while b < len(O) - 1 and gr[i, b + 1]: b += 1
        if 5.8 <= O[b] - O[a] <= 10.5: T_[i] = (O[a] + O[b]) / 2; WD[i] = O[b] - O[a]
    ok = ~np.isnan(T_); I = np.arange(len(P)); T_ = np.interp(I, I[ok], T_[ok]); T_ = g(median_filter(T_, 9), 3, mode='nearest')
    P0_ = P + N * np.clip(T_, -4, 4)[:, None]; P = P0_; P = even(np.c_[g(P[:, 0], 1.5, mode='nearest'), g(P[:, 1], 1.5, mode='nearest')])
    print('写真のふちの真ん中へ %d回目：読めた所 %.0f%%、動かした量 平均 %.2f 最大 %.1f m、舗装の幅 中央 %.1f m' % (it + 1, ok.mean() * 100, np.abs(T_).mean(), np.abs(T_).max(), np.nanmedian(WD)))
json.dump([[round(float(p[0]), 1), round(float(p[1]), 1), round(float(w), 2)] for p, w in zip(P0_, WD) if w == w], open('widths.json', 'w'))   # 写真で読めた舗装の幅（道の中心の位置つき）
# まっすぐな所の細かいうねりを取る（ゆるい所ほど強くならす。急なカーブはそのまま）
W = sm(P, 7); f = np.gradient(sm(P, 4), axis=0); a = np.unwrap(np.arctan2(f[:, 1], f[:, 0])); k = np.abs(np.gradient(a)) / 2
from scipy.ndimage import maximum_filter1d
u = g(np.clip((maximum_filter1d(k, 15) - 1 / 260) / (1 / 110 - 1 / 260), 0, 1), 8, mode='nearest')[:, None]; P = even(P * u + W * (1 - u))
print('写真の線からのずれ', [round(max(float(np.hypot(*(P - p).T).min()) for p in L), 1) for L in keep])
# 群馬側（9.8km から先）は写真の色が場所ごとに違い、上の自動の読み取りが効きにくい。道をまっすぐに伸ばした写真を目で読んだ、線からのずれ（測点:右へ m）で直す
FIX = """9800:0 9960:.5 10040:-1.5 10080:0 10400:-.5 10460:1 10510:-1 10600:.5 10640:0 10780:1.5 10860:.5 10900:-.5 10925:-3 10940:-4 10960:-3.5 10980:-2 11000:-1 11060:0 11200:1 11230:2.5 11250:0 11268:-3.5 11290:-1 11310:.5 11480:0 11640:0
11690:-2.5 11760:-1.5 11820:-.5 11850:-.5 11870:-2.5 11900:-3.5 11940:-2 11980:-1 12010:0 12180:0 12280:-1.5 12340:-1.5 12400:-.5 12600:-1 12660:0 13000:.5 13200:1 13250:2.5 13300:.5 13440:-1.5 13540:-1 13580:.5 13620:0 13860:1 14000:1 14170:0 14227:2.5
14260:1.5 14400:1.5 14440:2 14465:3.5 14500:4 14520:2.5 14560:0 14640:-1 14760:-1.5 14840:-1 14900:-2.5 14925:-4 14938:-6 14950:-4 14970:-1 14990:1 15040:1.5 15260:1 15350:-1 15400:.5 15420:2.5 15435:4 15455:2 15470:0 15500:1 15540:0 15600:-2 15650:-4 15680:-2.5
15720:-1 15780:1.5 15840:2 15980:1 16020:1 16050:0 16075:-2.5 16100:-1 16150:.5 16240:0 16300:-1.5 16350:0 16390:3 16420:2 16460:0 16520:1 16640:1.5 16700:2.5 16730:2.5 16760:-1 16790:0 16840:1 16900:0 17000:-.5 17180:-.5 17200:1 17260:0 17500:0 17560:2
17600:1 17660:.5 17700:2 17740:0 17780:2 17860:2 17890:2.5 17905:5 17917:6.5 17930:5 17950:3 17970:1.5 17990:-.5 18020:-2 18040:-.5 18060:1.5 18100:2 18140:.5 18200:1.5 18240:0 18300:-1.5 18360:0 18400:0 18425:2 18440:5 18448:6.5 18460:5 18480:4 18520:3
18600:3 18680:3.5 18700:1.5 18720:-1 18740:0 18760:2.5 18800:3.5 18860:3 18940:1.5 18980:.5 19040:.5 19060:2 19100:3 19115:6 19130:10 19138:8 19150:3.5 19165:1.5 19200:.5 19300:1 19360:0 19460:.5 19600:1.5 19780:1.5 19830:1 19870:-1.5 19950:2.5 19985:1 20080:1
20150:-1 20200:-.5 20240:1 20280:2 20320:0 20360:0 20440:-2 20500:4.5 20530:4 20560:1 20600:0"""
q_ = np.array([[float(v) for v in t.split(':')] for t in FIX.split()]); st_ = ((np.arange(len(P)) - R['startIdx']) * 2.0 - 2) * 20000 / 20026   # 目で読んだ時の測点（build_course.py のあとは少し短い）
E_ = g(np.interp(st_, q_[:, 0], q_[:, 1], 0, 0), 2)
P = P + heads(P) * E_[:, None]; m_ = st_ > 9790; P[m_] = np.c_[g(P[:, 0], 2, mode='nearest'), g(P[:, 1], 2, mode='nearest')][m_]; P = even(P)
f = np.diff(P[::3], axis=0); a = np.unwrap(np.arctan2(f[:, 1], f[:, 0])); k = np.abs(a[1:] - a[:-1]) / 6; print('いちばん小さい半径 %.0f m（測点 %d）' % (1 / k.max(), k.argmax() * 6 - R['startIdx'] * 2))
# 元の点の種類（橋など）は近い所から写す。計測の終わりも元の線の同じ場所に
goal = first[len(first) - R['tail']]; near = lambda p, q: int(np.hypot(*(q - p).T).argmin())
st = ['通常部'] * len(P)
for i in range(len(A0) - 1):
    if ST0[i] != '通常部':
        for j in range(near(A0[i], P), near(A0[i + 1], P) + 1): st[j] = ST0[i]
R['lonlat'] = [(o[0] + x / kx, o[1] - z / ky) for x, z in P]; R['state'] = st; R['w'] = [6.8] * len(P); R['lv'] = [0] * len(P); R['bridge'] = [False] * len(P)
R['tail'] = len(P) - near(goal, P); print('計測の長さ %.0f m' % (cum(P)[near(goal, P)] - R['startIdx'] * 2))
json.dump(R, open('route.json', 'w')); json.dump(R['lonlat'], open('path.json', 'w'))
