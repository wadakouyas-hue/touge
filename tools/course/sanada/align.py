# 地理院の道路中心線は、この道の山の部分で実際の道から最大20mほどずれている（縮尺の小さい地図用のデータのため）。
# 標高データ（5m）で、道の横断方向に平らな帯（実際の道の切り盛り）を探し、経路をその上に移す。2回くり返す。
# route.py のあと、dem.py の標高がある作業フォルダで実行 → route.json・path.json を書き直す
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
# 航空写真で道の真ん中を読んだ点（折り返しの頂点と峠の待避所の前）。ここは必ず通す
PIN = [(138.243344, 36.527974), (138.2431, 36.527665), (138.243544, 36.527826), (138.237389, 36.524613), (138.237228, 36.524461), (138.237589, 36.524488), (138.236139, 36.524188), (138.235944, 36.52404), (138.236367, 36.524049), (138.231503, 36.524982), (138.231323, 36.524865), (138.23171, 36.524865), (138.233865, 36.524826), (138.23372, 36.524737), (138.234017, 36.52472), (138.232718, 36.521446), (138.232642, 36.52153), (138.232642, 36.521352), (138.237167, 36.51323), (138.237451, 36.513239), (138.237744, 36.513252), (138.238029, 36.513262), (138.238322, 36.513273), (138.238553, 36.513259), (138.238793, 36.513237)]
PIN = np.array([((a - o[0]) * kx, -(b - o[1]) * ky) for a, b in PIN])
def sm(q, r):  # なめらかにする（内側へ縮む分を戻す）
    a = np.c_[g(q[:, 0], r, mode='nearest'), g(q[:, 1], r, mode='nearest')]
    return 2 * a - np.c_[g(a[:, 0], r, mode='nearest'), g(a[:, 1], r, mode='nearest')]
first = P = np.c_[g(even(A)[:, 0], 2.5, mode='nearest'), g(even(A)[:, 1], 2.5, mode='nearest')]
FROM = 2720 + R['startIdx'] * 2   # ここまでは平地で、中心線が航空写真と合っている
for it, (rng, pen) in enumerate(((24, .02), (10, .03), (5, .04))):
    N = heads(P); c = np.arange(-rng, rng + 1.); O = np.arange(-rng - 3, rng + 3.5)
    pr = np.array([H(P[:, 0] + N[:, 0] * k, P[:, 1] + N[:, 1] * k) for k in O]).T
    sl = np.minimum(np.nan_to_num(np.abs(pr[:, 6:] - pr[:, :-6]) / 6, nan=.3), .6); cost = g(sl, 3, axis=0) + .003 * np.abs(c)
    cost[np.arange(len(P)) * 2 < FROM] += .2 * np.abs(c)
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
    Q = Q[np.r_[True, v]]; P = even(sm(even(Q), 4))
    print('%d回目 ずれ 最大 %.0f m、平均 %.1f m、長さ %.0f m、道の横の傾き（中央値）%.2f' % (it + 1, np.abs(off).max(), np.abs(off).mean(), cum(P)[-1], np.median(sl[np.arange(len(P[:len(sl)])) , len(c) // 2])))
# まっすぐな所の細かいうねりを取る（ゆるい所ほど強くならす。急なカーブはそのまま）
W = sm(P, 14); f = np.gradient(sm(P, 6), axis=0); a = np.unwrap(np.arctan2(f[:, 1], f[:, 0])); k = np.abs(np.gradient(a)) / 2
from scipy.ndimage import maximum_filter1d
u = g(np.clip((maximum_filter1d(k, 21) - 1 / 90) / (1 / 45 - 1 / 90), 0, 1), 8, mode='nearest')[:, None]; P = even(P * u + W * (1 - u))
print('写真の点からのずれ', [round(float(np.hypot(*(P - p).T).min()), 1) for p in PIN])
f = np.diff(P[::3], axis=0); a = np.unwrap(np.arctan2(f[:, 1], f[:, 0])); k = np.abs(a[1:] - a[:-1]) / 6; print('いちばん小さい半径 %.0f m（測点 %d）' % (1 / k.max(), k.argmax() * 6 - R['startIdx'] * 2))
# 元の点の種類（橋など）は近い所から写す。計測の終わりも元の線の同じ場所に
goal = first[len(first) - R['tail']]; near = lambda p, q: int(np.hypot(*(q - p).T).argmin()); idx = [near(p, A) if len(A) else 0 for p in P]
s = cum(A); sA = lambda p: s[near(p, A)]
st = ['通常部'] * len(P)
for i in range(len(A) - 1):
    if R['state'][i] != '通常部':
        for j in range(near(A[i], P), near(A[i + 1], P) + 1): st[j] = R['state'][i]
R['lonlat'] = [(o[0] + x / kx, o[1] - z / ky) for x, z in P]; R['state'] = st; R['w'] = [6.8] * len(P); R['lv'] = [0] * len(P); R['bridge'] = [False] * len(P)
R['tail'] = len(P) - near(goal, P); print('計測の長さ %.0f m' % (cum(P)[near(goal, P)] - R['startIdx'] * 2))
json.dump(R, open('route.json', 'w')); json.dump(R['lonlat'], open('path.json', 'w'))
