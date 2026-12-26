# 長野道 姨捨SA⇔更埴IC（data/obasute*.json）の経路。下り線（down）と上り線（up）を別々に作る。引数: down / up → route.json
# 本線は lanes.npz（trace.py が航空写真の白線から読んだ、2車線の境の線）。分かれ道・料金所は、航空写真（z18）で読んだ点（画素）
# 舗装の左の端 A と右の端 B を先に決め、その真ん中をコースの中心、間を道幅にする
import json, math, os, sys, numpy as np
from scipy.ndimage import gaussian_filter1d as gs
HERE = os.path.dirname(os.path.abspath(__file__)); UP = sys.argv[1] == 'up'
Q = np.load(HERE + '/lanes.npz'); O = (138.0555, 36.4560); kx = 111320 * math.cos(math.radians(O[1])); ky = 110950
N = 2 ** 18 * 256; ORG = {'sa': (59296780, 26237248), 'ic': (59303255, 26224832)}
def px(w, L):
    P = []
    for x, y in L:
        lo = (ORG[w][0] + x) / N * 360 - 180; la = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (ORG[w][1] + y) / N)))); P.append(((lo - O[0]) * kx, -(la - O[1]) * ky))
    return np.array(P)
def fine(P, st=2.0, sig=5):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; t = np.arange(0, d[-1], st)
    from scipy.interpolate import PchipInterpolator as I
    R = np.stack([I(d, P[:, k])(t) for k in (0, 1)], 1); return np.stack([gs(R[:, k], sig / st, mode='nearest') for k in (0, 1)], 1)
def side(P, w):  # 線を右へ w ずらす（w は点ごとでもよい）
    t = np.gradient(P, axis=0); t /= np.hypot(*t.T)[:, None]; return P + np.stack([-t[:, 1], t[:, 0]], 1) * np.asarray(w).reshape(-1, 1)
s = np.arange(Q['s'][0], Q['s'][-1], 2.0); f = lambda k: np.interp(s, Q['s'], Q[k]); o = f('R' if UP else 'L')
D = np.stack([f('X') + f('rx') * o, f('Z') + f('rz') * o], 1); D = np.stack([gs(D[:, k], 8) for k in (0, 1)], 1)
kd = np.interp(s, Q['s'], (Q['kr' if UP else 'kl'] == 2) * 1.0); kn = Q['kr' if UP else 'kl'][np.clip(np.round(s / 10).astype(int), 0, len(Q['s']) - 1)]
r = lambda a, b: np.clip((s - a) / (b - a), 0, 1); sm = lambda u: u * u * (3 - 2 * u)
tun = gs((kd > 0.5).astype(float), 8)  # トンネルの中は路肩がせまい
if UP: D, s2, kn, tun = D[::-1], s[::-1], kn[::-1], tun[::-1]
else: s2 = s
g = lambda a, b: sm(np.clip((s2 - a) / (b - a), 0, 1))
RIGHT = 3.5 + 0.9 * np.ones(len(s2)); LEFT = 3.5 + 1.9 - 1.0 * tun; RIGHT = RIGHT - 0.15 * tun
RW = 3.3  # 分かれ道の半幅
if not UP:
    lane = 1 - g(9430, 9505) + g(20115, 20165); J0, J1 = 9262, 20316
    # 始まりは SA に入ってくる道（建物のすぐ裏、yas 2026-12-27「スタート位置を建物の裏からに」）。点はゲームの座標（航空写真で読んだ）
    #   → 楕円の外側の車線（ゼブラと大型車の区画の外）→ 南の端を回って「止まれ」の先で出口の道へ（yas 2026-12-27「オーバル形状の外側使って本線へ」、v0.123）
    IN = [(-43, -60), (-51, -70), (-60, -81), (-69, -91.5), (-79, -107), (-89, -123.5), (-99, -135.5), (-111, -143.3), (-123, -147), (-135, -147), (-146, -143.7), (-156, -136.4), (-164.2, -126.8), (-170.4, -115.5), (-173, -102.3), (-171.6, -88.3), (-166.2, -76.3), (-158.2, -63.6), (-149.5, -49.5), (-139.5, -33.5), (-130, -17.5), (-120, -2.5), (-111, 10.5), (-103, 21.5), (-95, 31.5), (-86.5, 40), (-75.5, 46.2), (-62, 50.2), (-50, 50.4), (-38, 48.4), (-28, 45), (-20, 40.6), (-13, 35), (-7.5, 28.5), (-3.8, 21.5), (-1.4, 13.5)]
    r0 = np.vstack([np.array(IN) + px('sa', [(752, 745)])[0], px('sa', [(752, 750), (752, 735), (750, 705), (743, 675), (729, 640), (708, 595), (681, 540), (651, 480), (621, 425), (591, 375), (561, 335), (531, 296), (501, 261), (470, 223), (440, 185), (420, 158), (400, 132)])])
    r1 = px('ic', [(780, 141), (810, 143), (850, 142), (885, 134), (915, 116), (932, 92), (940, 65), (941, 40), (937, 10), (926, -14), (903, -35), (875, -45), (845, -46), (810, -38), (780, -21), (755, 2), (735, 30), (722, 60), (714, 95), (709, 130), (707, 200), (706, 300), (704, 400), (705, 450), (707, 520), (709, 580), (710, 640), (710, 700), (706, 740), (698, 780)])
    gate = px('ic', [(710, 640)])[0]; start = np.array([-80.5, -109.5]) + px('sa', [(752, 745)])[0]; goal = gate
else:
    lane = g(20005, 19920) * 0 + sm(np.clip((s2 - 19925) / 85, 0, 1)) + sm(np.clip((9400 - s2) / 80, 0, 1)); J0, J1 = 20212, 9158
    r0 = px('ic', [(672, 800), (672, 700), (672, 640), (671, 560), (669, 500), (668, 450), (667, 400), (665, 350), (662, 300), (656, 250), (637, 203), (616, 178), (582, 155), (555, 143)])
    r1 = px('sa', [(600, 248), (650, 301), (700, 357), (730, 394), (752, 424), (782, 470), (812, 520), (842, 582), (868, 642), (892, 700)])
    start = px('ic', [(672, 640)])[0]; goal = px('sa', [(738, 404)])[0]
W0 = LEFT + 3.4 * lane - 0.6 * np.minimum(lane, 1)
for J, L in ((J0, (72, 55)[UP]), (J1, 57)): W0 = W0 + 3.0 * np.clip(1 - abs(s2 - J) / L, 0, 1)  # ゼブラの所は、分かれ道が本線から少しずつ離れる
i0, i1 = int(np.argmin(abs(s2 - J0))), int(np.argmin(abs(s2 - J1)))
A = side(D, -W0)[i0:i1 + 1]; B = side(D, RIGHT)[i0:i1 + 1]
def join(ramp, P, end):  # 分かれ道の中心線を、本線の左端に沿う車線の中心へつなぐ
    c = P + 0.0; return np.vstack([ramp, c]) if end else np.vstack([c, ramp])
ca, cb = side(A, RW), None
r0 = np.vstack([r0[[np.hypot(*(p - ca[0])) > 25 for p in r0]], ca[:8:3]]); r1 = np.vstack([ca[-8::3], r1[[np.hypot(*(p - ca[-1])) > 25 for p in r1]]])
R0, R1 = fine(r0, 2, 6 if UP else 3.5), fine(r1, 2, 6)
def near(P, q): return int(np.argmin(np.hypot(*(P - q).T)))
R0 = R0[:near(R0, ca[0])]; R1 = R1[near(R1, ca[-1]) + 1:]
# 合流・分流の所：右の端を、分かれ道の右の端から本線の右の端へ、約80mでなめらかに移す
n = len(A); u = sm(np.clip(np.arange(n) * 2 / 80, 0, 1)) * sm(np.clip((n - 1 - np.arange(n)) * 2 / 80, 0, 1))
rr = side(A, 2 * RW); B = rr + (B - rr) * u[:, None]
C = np.vstack([R0, (A + B) / 2, R1]); w = np.r_[np.full(len(R0), 2 * RW), np.hypot(*(B - A).T), np.full(len(R1), 2 * RW)]
st = np.r_[np.zeros(len(R0), int), kn[i0:i1 + 1], np.zeros(len(R1), int)]; ref = np.r_[np.full(len(R0), -1.0), s2[i0:i1 + 1], np.full(len(R1), -2.0)]
d = np.r_[0, np.cumsum(np.hypot(*np.diff(C, axis=0).T))]; a, b = d[near(C, start)], d[near(C, goal)]
print('全長 %.0f 計測 %.0f（%.0f〜%.0f） 幅 %.1f〜%.1f' % (d[-1], b - a, a, b, w.min(), w.max()))
ll = lambda P: [[O[0] + x / kx, O[1] - z / ky] for x, z in P]
start_ll = ll(px('sa', [(752, 745)]))[0]
json.dump({'lonlat': ll(C), 'lv': [0] * len(C), 'bridge': [False] * len(C), 'state': [('通常部', '橋・高架', 'トンネル')[k] for k in st], 'w': [float(v) for v in w], 'origin': start_ll, 'startIdx': int(a / 2), 'tail': int((d[-1] - b) / 2)}, open('route.json', 'w'))
i = np.arange(len(D)); np.savez('ref.npz', D=np.array(ll(D[i0:i1 + 1])), s=s2[i0:i1 + 1], ref=ref, DF=np.array(ll(D)), sF=s2)  # D = 2車線の境の線。DF はコースの先まで続く全部（extra.py が使う）
json.dump(ll(C), open('path.json', 'w')); json.dump(ll(C), open('path0.json', 'w'))
t = np.gradient(np.stack([gs(C[:, k], 4) for k in (0, 1)], 1), axis=0); q = np.unwrap(np.arctan2(t[:, 1], t[:, 0])); K = np.abs(np.gradient(q)) / np.hypot(*t.T); print('最小半径 %.0f（%.0fm の所） 本線 %.0f' % (1 / K.max(), d[K.argmax()], 1 / K[len(R0) + 50:len(R0) + n - 50].max()), '点の間', np.diff(d).min(), np.diff(d).max())
