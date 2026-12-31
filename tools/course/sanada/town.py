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
d['noPole'] = [[8320, 8640]]  # 峠の電柱は jizo.js が道の右（谷側）に立てる（写真03）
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
# 木を置かない所。頂上付近の木は実際の量に戻した（v0.164、yas 2026-12-31「実際に戻そう」。v0.37〜v0.163 は見晴らしのため減らしていた）
d['yard'] = [[*B(790, 325), 26], [*B(445, 425), 34], [*C(450, 1255), 60], [*A(955, 790), 32], [*A(585, 560), 26]]
# 土の道（スポーツランド）の上には木を置かない（8m ごとの円）
op = []
for _, w, x0, z0, x1, z1 in d['track'][:-4]:
    L = math.dist((x0, z0), (x1, z1)); op += [[round(x0 + (x1 - x0) * k / L, 1), round(z0 + (z1 - z0) * k / L, 1), 6.5] for k in np.arange(0, L, 8)]
for s in np.arange(lot0 - 2, lot1 + 3, 7): op.append([*side(float(s), -9.5)[0], 9.5])   # 待避所の舗装の上
for s in np.arange(8385, 8535, 9): op.append([*side(float(s), 10)[0], 7.5])            # 待避所の向かい（右）は低いしげみだけ（写真03）
for s in (2533, 2541, 2550, 2560, 2570): op.append([*side(float(s), -7.5)[0], 4.5])       # 鉄の門と塀のまわり
op.append([*side(8462, -17)[0], 8])
d['open'] = op
# 上の区間（z > 2350）は、航空写真ではどこも林。植生の記号がまばらで草地になる所に、林の記号を足す（150m おき）
d['veg'] = [[6321, *v[1:]] if v[0] in (6326, 6327) and v[2] > 2350 else v for v in d['veg']]; T_ = d['terrain']; add = 0
for x in np.arange(T_['x0'], T_['x0'] + T_['nx'] * T_['cell'], 150):
    for z in np.arange(2350, T_['z0'] + T_['nz'] * T_['cell'], 150):
        if min(math.dist((x, z), v[1:3]) for v in d['veg']) > 110: d['veg'].append([6322 if math.sin(x * .011) + math.cos(z * .013) > 0 else 6321, round(float(x), 1), round(float(z), 1)]); add += 1
# 写真4枚（v164_写真）の見た目。js/world/jizo.js・works.js・course.js が使う。測点は写真の地図と航空写真から、範囲の端と寸法は [推]
q1 = photo(0, 0, 1); a1 = lambda x, y: (round(x / 2.1212 - 330 + 1295.4, 1), round(y / 2.1212 - 330 + 1875, 1))  # /tmp/jz/a1.jpg（航空写真 2350〜3500m）の画素
d['jizo'] = {
    # 道ぞいの林 [始, 終, 左の針葉樹の割合, 右の割合, 左の密さ, 右の密さ]（針葉樹と広葉樹の割合は、写真04と航空写真の見え方から）
    'wood': [[2440, 2660, .25, .45, .7, .95], [6500, 6850, .3, .7, .9, .9], [6850, 7150, .75, .4, .92, .9], [7150, 7500, .5, .35, .9, .92], [7500, 7830, .96, .15, .97, .95], [7830, 8060, .5, .4, .9, .9], [8060, 8385, .35, .35, .9, .85], [8385, 8540, .2, .25, .85, .25], [8540, 9200, .5, .55, .85, .85]],
    'low': [[6500, 9200]],                       # 擁壁でなく、低い縁石と落ち葉の斜面（写真04）
    'frame': [[2508, 2650, 1]],                  # 法枠（写真01）
    'crack': [[2440, 2660, 0], [3225, 3430, 1], [8330, 8530, 0], [1400, 1900, 0], [4300, 4700, 0], [5600, 5900, 0]],  # 亀の甲のひび：0 中央の帯・1 全面。写真の無い後ろの3つは [推]
    'gate': [2531, 2542, 2574], 'fresh': [[3215, 3330, 1]], 'bags': [[3268, 3328]], 'sign': [3314],
    'works': [[*a1(542, 890), 45, 27, 9, -.16, 0x4d4a4a], [*a1(497, 965), 22, 47, 8, -.16, 0xb9bbb9], [*a1(432, 970), 17, 62, 7.5, -.16, 0xaeb1b0]],  # x, z, 幅, 奥行, 高さ, 向き, 屋根
    'crane': [[*a1(545, 985), 15, 7, -.16], [*a1(385, 985), 13, 7, -.16]],
    'cars': [[*a1(596, 962 + 9 * k), -.16 + math.pi / 2, c] for k, c in enumerate((0xf0f0ee, 0x2d3236, 0xe9e9e6, 0xc3c7ca, 0xf0f0ee))],
    'toilet': [*side(8462, -(3.4 + 13.5))[0], round(side(8462, 0)[1], 3)], 'van': [*side(8470, -15.5)[0], round(side(8470, 0)[1] + .3, 3)],
    'isle': [[8428, 8446], [8453, 8488]], 'pole': [8330, 8620],
}
d['hut'].pop(0)  # 公衆トイレは jizo.js が写真03に合わせて作る
d['boxes'] = [b for b in d['boxes'] if b[0] != 0xb08a5e]  # 置き場の丸太 → 工場（写真02・航空写真）
d['field'].append([0x77787a, *flat([a1(530, 925), a1(592, 925), a1(602, 985), a1(562, 1036), a1(470, 1048), a1(462, 1022), a1(530, 1000)])])
d['field'].append([0x9d9d97, *flat([a1(615, 985), a1(735, 955), a1(732, 985), a1(640, 1015), a1(612, 1020)])])
d['giant'] = [[*side(3376, -7.5)[0], 21]]
d['trees'] = [[*side(s, o)[0], h] for s, o, h in ((3336, 9, 8), (3343, 8, 9.5), (3350, 9.5, 8.5), (3357, 8.5, 9), (3380, -12, 7), (3392, -10, 8))]
for r, off in enumerate((-20, -26, -33, -41)):   # 待避所の後ろの林（写真03）。iPhone でも見えるように場所を決めて置く
    for s in np.arange(8392 + r * 3, 8520, 8):
        if r == 0 and 8448 < s < 8476: continue
        d['trees'].append([*side(float(s) + 2 * math.sin(s * 7 + r), off + 1.5 * math.cos(s * 5))[0], round(11 + 4 * abs(math.sin(s * 3 + r)), 1)])
print('林の記号を足した %d' % add)
print('待避所 %.0f〜%.0f トイレ %.0f ゴール %.0f 地面を直した点 %d 信号 %s' % (lot0, lot1, S[tl], S[d['finishIdx']], cut, sg))
near = lambda p: (lambda i: (round(float(S[i])), '左' if (P[i + 1, 0] - P[i - 1, 0]) * (p[1] - P[i, 1]) - (P[i + 1, 1] - P[i - 1, 1]) * (p[0] - P[i, 0]) < 0 else '右', round(math.dist(P[i, :2], p))))(int(np.clip(np.hypot(*(P[:, :2] - p).T).argmin(), 1, n - 2)))
for nm, p in (('保育園', A(575, 530)), ('校庭', A(770, 680)), ('校舎', A(975, 848)), ('採石場入口', C(705, 945)), ('製材所', C(470, 1255)), ('スポーツランド', B(797, 353)), ('食堂', B(414, 426))): print(nm, near(p))
d['id'] = 'sanada_jizo'; d['name'] = '真田線 地蔵峠'
d['attribution'] = '標高・道路の形・建物：国土地理院（数値標高モデル 5mメッシュ、道路中心線、ベクトルタイル、航空写真）を加工して作成'
json.dump(d, open(CJ, 'w'), ensure_ascii=False, separators=(',', ':'))
