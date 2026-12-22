# 真田線 地蔵峠：道幅・建物・目印を course.json に入れる（sideroads.py のあとに実行）
# 使い方: 作業フォルダで python3 town.py course.json
# 場所の元: 地理院の航空写真（seamlessphoto）の画素を測った。A・B・C・D = 写真ごとの画素 → 座標。高さ・色・細かい形は [推]
import json, math, sys, numpy as np
CJ = sys.argv[1]; d = json.load(open(CJ)); o = d['origin']; pts = d['pts']; P = np.array([p[:3] for p in pts])
kx = 111320 * math.cos(math.radians(o['lat'])); ky = 110950; n = len(P)
S = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]); S -= S[d['startIdx']]
def photo(lon0, lat1, m):  # 写真の左上の経度緯度、1画素の m
    return lambda x, y: (round((lon0 - o['lon']) * kx + x * m, 1), round(-(lat1 - o['lat']) * ky + y * m, 1))
A = photo(138.2265, 36.5455, .006 * kx / 1445); B = photo(138.2345, 36.5145, .0055 * kx / 1500); C = photo(138.2380, 36.5340, .012 * kx / 1500)
flat = lambda L: [v for p in L for v in p]
idx = lambda s: int(np.abs(S - s).argmin())
def side(s, off):  # 測点 s から右へ off m の所と、進む向きの角度
    i = idx(s); f = P[min(n - 1, i + 1), :2] - P[max(0, i - 1), :2]; f /= np.hypot(*f)
    return [round(float(P[i, 0] - f[1] * off), 1), round(float(P[i, 1] + f[0] * off), 1)], round(math.atan2(-f[0], -f[1]), 3)
# 道幅：航空写真では、起点の交差点から小学校の先までが広く（右折の車線と歩道）、山道は約6.8m、折り返しは広い [推]
f = np.diff(P[:, :2], axis=0); a = np.unwrap(np.arctan2(f[:, 1], f[:, 0])); K = np.zeros(n); K[3:-3] = np.abs(a[5:] - a[:-5])[:n - 6] / 10
wide = np.array([np.clip((K[max(0, i - 5):i + 6].max() - 1 / 45) / (1 / 16 - 1 / 45), 0, 1) for i in range(n)]) * 1.8
W = 6.8 + wide * (S > 600) + 1.7 * np.clip((330 - S) / 80, 0, 1); W = np.convolve(np.pad(W, 8, mode='edge'), np.ones(17) / 17, 'valid')
for p, w in zip(pts, W): p[3] = round(float(w), 2)
B_ = d['bld']; cen = lambda q: (np.mean(q[2::2]), np.mean(q[3::2]))
def find(p, r=12):
    k = min(range(len(B_)), key=lambda j: math.dist(cen(B_[j]), p)); assert math.dist(cen(B_[k]), p) < r, (p, cen(B_[k])); return k
# 峠の建物は地図の位置がずれているので外し、写真の位置に置き直す（hut）
for p in (B(755, 355), B(921, 526), B(1160, 512)):
    k = [j for j in range(len(B_)) if math.dist(cen(B_[j]), p) < 14]
    for j in sorted(k, reverse=True): B_.pop(j)
# 起点のまわり：豊栄小（体育館・赤い屋根の校舎2棟）、保育園（うすい緑の屋根）
F = []
for p, h, wc, rc in ((A(947, 765), 9, 0xe4ddcc, 0x6e6663), (A(975, 848), 10, 0xeae5d8, 0xb5575a), (A(1050, 918), 10, 0xeae5d8, 0xb5575a), (A(575, 530), 4.5, 0xf0ead8, 0x9ccbb9)):
    k = find(p, 18); B_[k][0], B_[k][1] = h, 3102; F.append([k, wc, rc])
d['facade'] = F
B_[find(A(1290, 915), 14)][1] = 9003  # 小学校の東の寺
d['field'] = [[0xc2a98c, *flat([A(700, 590), A(760, 578), A(850, 610), A(858, 670), A(830, 760), A(800, 790), A(745, 740), A(690, 660)])],   # 校庭
              [0xb09c80, *flat([A(925, 880), A(1000, 880), A(1050, 980), A(985, 985), A(935, 935)])],                                            # 下の庭
              [0xb9b5a8, *flat([C(1030, 700), C(1120, 630), C(1190, 590), C(1200, 700), C(1190, 800), C(1090, 800), C(1000, 770)])],              # 採石場
              [0xc9c3b0, *flat([C(930, 730), C(970, 740), C(1010, 830), C(1100, 880), C(1190, 960), C(1140, 1030), C(990, 1020), C(1000, 900), C(940, 800)])],
              [0xa9a49b, *flat([C(1290, 1130), C(1370, 1130), C(1500, 1180), C(1500, 1320), C(1280, 1320), C(1180, 1190)])],
              [0xa3a099, *flat([C(395, 1215), C(525, 1200), C(530, 1285), C(430, 1312), C(368, 1312)])],                                          # 製材所らしい置き場
              [0xa8927a, *flat([B(855, 212), B(940, 250), B(1040, 268), B(1042, 300), B(960, 308), B(905, 285), B(838, 250)])],                  # スポーツランドの広場
              [0x9c9a94, *flat([B(765, 300), B(850, 305), B(870, 350), B(770, 352)])],
              [0x98958f, *flat([B(385, 398), B(440, 378), B(535, 430), B(495, 462), B(430, 482), B(400, 445)])]]                                 # 食堂の駐車場
line = lambda c, w, q: [[c, w, *a, *b] for a, b in zip(q, q[1:])]
DIRT = 0xb58d68
d['track'] = line(DIRT, 7, [B(655, 293), B(600, 308), B(545, 300), B(495, 283), B(450, 245), B(420, 210), B(320, 95)]) + line(DIRT, 7, [B(742, 268), B(772, 235), B(768, 180), B(740, 130)]) \
    + line(DIRT, 6, [B(740, 130), B(820, 145), B(900, 150), B(950, 175)]) + line(0xa99a82, 5, [B(810, 380), B(1000, 375), B(1060, 340), B(1065, 305)]) + line(0xc4beab, 8, [C(705, 945), C(820, 935), C(930, 940), C(968, 900), C(965, 850)])
# 建物（x, z, 向き, 幅, 奥行き, 高さ, 壁, 屋根, 種類：1 公衆トイレ・2 食堂）
R = lambda px, py, yaw, w, dd, h, wc, rc, k=0: [*B(px, py), yaw, w, dd, h, wc, rc, k]
i0, i1 = (int(np.hypot(*(P[:, :2] - B(*q)).T).argmin()) for q in ((912, 428), (700, 443))); lot0, lot1 = float(S[i0]), float(S[i1])
tl = int(np.hypot(*(P[:, :2] - B(880, 477)).T).argmin()); (tx, tz), ty = side(float(S[tl]), -(W[tl] / 2 + 12.5))
d['hut'] = [[tx, tz, round(ty - math.pi / 2, 3), 5, 7, 2.9, 0xe9e4d6, 0x9cc9cf, 1],
            R(797, 353, 0, 10, 6, 2.8, 0x8d6f55, 0xc0503f), R(785, 292, 0, 5.5, 8.5, 3.2, 0xb9bdbf, 0x8f999c), R(727, 325, 0, 4.5, 7, 2.6, 0xa7988a, 0x9d8d86),
            R(414, 426, -0.12, 11, 19, 4.6, 0xe2dccb, 0xa85a55, 2), R(471, 424, 0.62, 16, 5, 2.8, 0xe8e8e4, 0xe3e5e4), R(364, 386, -0.2, 8, 12, 3.4, 0xc9c6ba, 0x9fbd9f), R(389, 392, -0.5, 7, 7, 3.2, 0xdedbd1, 0xe5e5e0)]
# 止まっている車・丸太の山・砕石の機械（色, x, z, 幅, 高さ, 奥行き, 向き）
car = lambda F_, x, y, c, yaw: [[c, *F_(x, y), 1.7, .85, 4.2, yaw], [0x3a4148, *F_(x, y), 1.5, 1.4, 2.2, yaw]]
d['boxes'] = sum((car(B, x, y, c, w) for x, y, c, w in ((796, 318, 0xe9e9e6, 0), (808, 318, 0xc9ccd0, 0), (818, 319, 0xf0f0ee, 0), (840, 320, 0x44505c, 0), (838, 258, 0xe9e9e6, .6), (850, 272, 0xf0f0ee, .5), (866, 260, 0xb8bcc0, .4), (912, 276, 0xe9e9e6, .2), (455, 465, 0xd8dadb, .9), (440, 462, 0x7a2f2c, .9))), [])
d['boxes'] += [[0xb08a5e, *C(x, y), 5, 3, 14, .35] for x, y in ((402, 1270), (418, 1290), (500, 1240), (508, 1262))]
d['boxes'] += [[0x8b979a, *C(1050, 868), 22, 12, 15, .4], [0x9aa3a4, *C(1005, 862), 10, 9, 22, .1], [0x7f8a8c, *C(1130, 960), 9, 14, 9, .5], [0x7f8a8c, *C(1090, 980), 6, 5, 46, .8], [0x7f8a8c, *C(1150, 930), 5, 6, 40, -.6]]
# 起点の信号：横長の信号機（x, z, 向き＝見える側へ向かう車の進む向き, 腕の長さ, 色）。青 = コースの向き、赤 = 横の道
sg = []
for s, off, back, col in ((-8, -1, 0, 'g'), (-46, 1, math.pi, 'g')):
    p, y = side(s, off * (W[idx(s)] / 2 + 1.3)); sg.append([*p, round(y + back, 3), 4.6, col])
p, y = side(-30, W[idx(-30)] / 2 + 1.3); sg.append([*p, round(y - math.pi / 2, 3), 1.2, 'r'])
d['signals'] = sg; d['zebra'] = [-13.0, -42.0]; d['stops'] = [[-48.0, -1], [-7.0, 1]]
# 峠の待避所：道の左（南）側の舗装。地面を道の高さにそろえる
d['lot'] = [[round(lot0, 1), round(lot1, 1), 13.5]]
T = d['terrain']; c = T['cell']; cut = 0
for iz in range(T['nz']):
    for ix in range(T['nx']):
        x, z = T['x0'] + ix * c, T['z0'] + iz * c; q = np.hypot(P[:, 0] - x, P[:, 1] - z); i = int(q.argmin())
        if q[i] > 32 or not lot0 - 12 < S[i] < lot1 + 12: continue
        f_ = P[i + 1, :2] - P[i - 1, :2]
        if f_[0] * (z - P[i, 1]) - f_[1] * (x - P[i, 0]) < 0: T['h'][iz * T['nx'] + ix] = round(float(P[i, 2]) - .3, 1); cut += 1   # 左側だけ
g = lambda a, b: [round(a, 1), round(b, 1)]
d['noRail'] = [[*g(lot0 - 6, lot1 + 6), 0], [-60, 330, 0], [-60, 70, 1]]  # 測点の範囲、0 = 左・1 = 右
d['skip'] = 24  # 自動復帰：折り返しの内側を突っ切った近道を見分ける番号のとび（2m ごと）
d['noPole'] = [[8250, 99999]]  # 見晴らしのため、峠の電柱は無し [推]
d['passSign'] = [[*side(lot1 - 8, -(W[i1] / 2 + 12))[0], round(ty - math.pi / 2, 3)]]
d['bench'] = [[*side(lot0 - k, -(W[i0] / 2 + 9))[0], round(ty - math.pi / 2, 3)] for k in (14, 22, 30)]
# 横道のうち、直す前の地図の県道の線（今の道のすぐ横に二重に出てしまう）を取る
O = np.array([[(a - o['lon']) * kx, -(b - o['lat']) * ky] for a, b in json.load(open('path0.json'))])
def dO(p):
    a, b = O[:-1], O[1:]; e = b - a; t = np.clip(((p - a) * e).sum(1) / np.maximum((e * e).sum(1), 1e-9), 0, 1); return np.hypot(*(a + e * t[:, None] - p).T).min()
new = []; cutS = 0
for q in d['side']:
    pt = list(zip(q[1::2], q[2::2])); on = [dO(np.array(p)) < 3 for p in pt]; run = [pt[0]]
    for i in range(1, len(pt)):
        if on[i] and on[i - 1]:
            cutS += 1
            if len(run) > 1: new.append([q[0], *flat(run)])
            run = [pt[i]]
        else: run.append(pt[i])
    if len(run) > 1: new.append([q[0], *flat(run)])
d['side'] = new; print('横道から外した線 %d' % cutS)
# 木を置かない所と、頂上付近の木を減らす範囲（yas「現実と違うけど頂上付近は木少なめにして見晴らし良くしよう」）
d['yard'] = [[*B(790, 325), 26], [*B(445, 425), 34], [*side((lot0 + lot1) / 2, -14)[0], 24], [*side(lot0, -12)[0], 20], [*side(lot1, -10)[0], 14], [tx, tz, 14], [*C(450, 1255), 60], [*A(955, 790), 32], [*A(585, 560), 26]]
th = []
for s in np.arange(6900, S[-1] + 1, 50): th.append([*side(float(s), 0)[0], round(80 + 90 * min(1, (s - 6900) / 500)), round(float(np.interp(s, [6900, 7500], [.4, .06])), 2)])
d['thin'] = th
print('待避所 %.0f〜%.0f トイレ %.0f ゴール %.0f 地面を直した点 %d 信号 %s' % (lot0, lot1, S[tl], S[d['finishIdx']], cut, sg))
near = lambda p: (lambda i: (round(float(S[i])), '左' if (P[i + 1, 0] - P[i - 1, 0]) * (p[1] - P[i, 1]) - (P[i + 1, 1] - P[i - 1, 1]) * (p[0] - P[i, 0]) < 0 else '右', round(math.dist(P[i, :2], p))))(int(np.clip(np.hypot(*(P[:, :2] - p).T).argmin(), 1, n - 2)))
for nm, p in (('保育園', A(575, 530)), ('校庭', A(770, 680)), ('校舎', A(975, 848)), ('採石場入口', C(705, 945)), ('製材所', C(470, 1255)), ('スポーツランド', B(797, 353)), ('食堂', B(414, 426))): print(nm, near(p))
d['id'] = 'sanada_jizo'; d['name'] = '真田線 地蔵峠'
d['attribution'] = '標高・道路の形・建物：国土地理院（数値標高モデル 5mメッシュ、道路中心線、ベクトルタイル、航空写真）を加工して作成'
json.dump(d, open(CJ, 'w'), ensure_ascii=False, separators=(',', ':'))
