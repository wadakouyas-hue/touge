# 善光寺周回：line.json（航空写真の線と幅）→ course.json（道・高さ・幅）。地形・遠くの山・植生は前の版 old.json の物を使う
import json, math, numpy as np
from scipy.ndimage import map_coordinates, median_filter, gaussian_filter1d as G1
old = json.load(open('old.json')); o = old['origin']; kx = 111320 * math.cos(math.radians(o['lat'])); ky = 110950
J = json.load(open('line.json')); q = np.array(J['line']); q = G1(q, 5, axis=0, mode='wrap')
c = np.vstack([q, q[:1]]); s = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]; n = int(round(s[-1] / 2)); u = np.arange(n) * s[-1] / n
P = np.c_[np.interp(u, s, c[:, 0]), np.interp(u, s, c[:, 1])]
W = np.interp(u * J['s'][-1] / s[-1], J['s'], J['w']); W = G1(W, 4, mode='wrap')
D = np.load('dem.npz'); M = D['M5']; X0, Y0 = int(D['X5']), int(D['Y5'])
def H(x, z):
    lon = o['lon'] + x / kx; lat = np.radians(o['lat'] - z / ky); N = 2 ** 15
    return map_coordinates(M, [((1 - np.arcsinh(np.tan(lat)) / np.pi) / 2 * N - Y0) * 256 - .5, ((lon + 180) / 360 * N - X0) * 256 - .5], order=1)
raw = H(P[:, 0], P[:, 1]); ok = ~np.isnan(raw); raw = np.interp(u, u[ok], raw[ok]); y = median_filter(raw, 13, mode='wrap'); y = G1(y, 6, mode='wrap')
S0 = 20; g = np.diff(np.r_[y, y[0]]) / 2; f = np.roll(P, -1, 0) - P; a = np.unwrap(np.arctan2(f[:, 1], f[:, 0])); k = np.abs(np.angle(np.exp(1j * (np.roll(a, -2) - np.roll(a, 2))))) / 8
print('1周 %.1f m、点 %d、標高 %.1f〜%.1f、勾配 %.1f〜%.1f%%、最小半径 %.1f m（測点 %d）' % (s[-1], n, y.min(), y.max(), g.min() * 100, g.max() * 100, 1 / k.max(), (k.argmax() - S0) * 2), 'ずれ', round(float(np.abs(y - raw).max()), 2))
d = {k: old[k] for k in ('origin', 'terrain', 'far', 'attribution')}; d['id'] = 'zenkoji2'; d['name'] = '善光寺周回'; d['loop'] = True; d['startIdx'] = d['finishIdx'] = S0
d['pts'] = [[round(float(a), 2), round(float(b), 2), round(float(c), 2), round(float(w), 2), 0] for (a, b), c, w in zip(P, y, W)]
json.dump(d, open('course.json', 'w'), ensure_ascii=False, separators=(',', ':'))
