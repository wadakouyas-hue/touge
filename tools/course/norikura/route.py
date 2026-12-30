# 乗鞍エコーライン（県道84号、data/norikura.json）の経路を、地理院ベクトルタイルの道路中心線（tiles.py が書き出した rcl.json）から作る
# 作業フォルダで実行 → route.json。県道をたどり、県境から先だけは岐阜県側の道で畳平まで延ばす
import json, math, heapq
from collections import defaultdict
START, GOAL = (137.6250, 36.1217), (137.5543, 36.12473)   # 計測の始まり（鈴蘭・観光センターの前）と終わり（畳平バスターミナルの前の広場。県道の端につづく道の線の上）
VIA = [(137.6300, 36.1214), START, (137.6120, 36.1070), (137.5870, 36.1210), (137.5715, 36.1190), (137.5626, 36.1115), (137.5584, 36.1242), (137.55785, 36.12594), (137.55713, 36.12684), (137.5559, 36.1255), (137.55508, 36.12479), GOAL, (137.55376, 36.12471)]   # 県境 → 北へ → 岐阜県側の県道に合流 → 南西へ下って畳平
R = json.load(open('rcl.json')); kx = 111320 * math.cos(math.radians(36.12)); ky = 110950
G = defaultdict(dict); pos = {}
def nid(p):
    k = (round(p[0] * kx), round(p[1] * ky))
    for a in (0, -1, 1):
        for b in (0, -1, 1):
            if (k[0] + a, k[1] + b) in pos: return (k[0] + a, k[1] + b)
    pos[k] = p; return k
dist = lambda a, b: math.hypot((a[0] - b[0]) * kx, (a[1] - b[1]) * ky)
for p, L in R:
    if p['vt_code'] >= 2711 or (p['vt_rdctg'] != '都道府県道' and not (L[0][0] < 137.5592 and 36.1222 < L[0][1] < 36.1275 and not any(q[1] < 36.12405 and q[0] < 137.5582 for q in L))): continue
    I = [nid(q) for q in L]
    for a, b in zip(I, I[1:]):
        if a != b: G[a][b] = G[b][a] = (dist(pos[a], pos[b]), p)
def sp(a, b):
    D = {a: 0}; pr = {}; h = [(0, a)]
    while h:
        d, u = heapq.heappop(h)
        if u == b: break
        if d > D[u]: continue
        for v, (w, _) in G[u].items():
            if d + w < D.get(v, 1e9): D[v] = d + w; pr[v] = u; heapq.heappush(h, (d + w, v))
    o = [b]
    while o[-1] != a: o.append(pr[o[-1]])
    return o[::-1]
N = [min(G, key=lambda k: dist(pos[k], v)) for v in VIA]; path = [N[0]]
for v, k in zip(VIA, N): print('経由点のずれ %.0f m' % dist(pos[k], v))
for a, b in zip(N, N[1:]): path += sp(a, b)[1:]
i = 1  # 行って戻る枝を取る
while i < len(path) - 1:
    if path[i - 1] == path[i + 1]: print('枝', pos[path[i]]); del path[i:i + 2]; i = max(1, i - 1)
    else: i += 1
E = [G[a][b][1] for a, b in zip(path, path[1:])]; E.append(E[-1])
xy = [pos[k] for k in path]; s = [0]
for a, b in zip(xy, xy[1:]): s.append(s[-1] + dist(a, b))
def near(q):  # 線の上でいちばん近い所の距離
    best = (1e9, 0)
    for i in range(len(xy) - 1):
        ax, ay = (xy[i][0] - q[0]) * kx, (xy[i][1] - q[1]) * ky; bx, by = (xy[i + 1][0] - q[0]) * kx, (xy[i + 1][1] - q[1]) * ky
        L = (bx - ax) ** 2 + (by - ay) ** 2; t = max(0, min(1, -(ax * (bx - ax) + ay * (by - ay)) / L)) if L else 0
        d = math.hypot(ax + (bx - ax) * t, ay + (by - ay) * t)
        if d < best[0]: best = (d, s[i] + t * (s[i + 1] - s[i]))
    return best[1]
s0, s1 = near(START), near(GOAL)
print('全長 %.0f m  計測 %.0f m（%.0f〜%.0f）' % (s[-1], s1 - s0, s0, s1))
ST = {2703: '橋・高架', 2704: 'トンネル', 2702: '雪覆い'}
W = {'3m未満': 4.0, '3m-5.5m未満': 5.4}
for i, p in enumerate(E):
    if p['vt_code'] != 2701: print(ST.get(p['vt_code']), round(s[i] - s0), xy[i])
json.dump({'lonlat': xy, 'lv': [0] * len(xy), 'bridge': [False] * len(xy), 'state': [ST.get(p['vt_code'], '通常部') for p in E],
           'w': [W.get(p['vt_rnkwidth'], 6.5) for p in E], 'origin': START, 'startIdx': int(s0 / 2), 'tail': int((s[-1] - s1) / 2)}, open('route.json', 'w'))
json.dump(xy, open('path.json', 'w')); json.dump(xy, open('path0.json', 'w'))  # path0 = 直す前の地図の線（town.py で横道から外すのに使う）
