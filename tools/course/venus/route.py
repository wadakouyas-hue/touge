# ビーナスライン 霧ヶ峰→白樺湖（県道40号、data/venus.json）の経路を、地理院ベクトルタイルの道路中心線（tiles.py が書き出した rcl.json）から作る
# 作業フォルダで実行 → route.json。起点 = 霧ヶ峰インターチェンジの農場直売所の前、大門峠の信号を右、白樺湖の北の道を通り、終点 = 池の平ホテルの前（yas のスクショ）
import json, math, heapq
from collections import defaultdict
START, GOAL = (138.1674, 36.0972), (138.24237, 36.11036)   # 計測の始まりと終わり
VIA = [(138.1630, 36.0983), START, (138.1853, 36.0928), (138.2196, 36.0980), (138.23436, 36.11018), (138.2388, 36.1113), GOAL, (138.2455, 36.1125)]
R = json.load(open('rcl.json')); kx = 111320 * math.cos(math.radians(36.10)); ky = 110950
G = defaultdict(dict); pos = {}
def nid(p):
    k = (round(p[0] * kx), round(p[1] * ky))
    for a in (0, -1, 1):
        for b in (0, -1, 1):
            if (k[0] + a, k[1] + b) in pos: return (k[0] + a, k[1] + b)
    pos[k] = p; return k
dist = lambda a, b: math.hypot((a[0] - b[0]) * kx, (a[1] - b[1]) * ky)
for p, L in R:
    if p['vt_code'] >= 2711 or p['vt_rnkwidth'] == '3m未満': continue
    I = [nid(q) for q in L]
    for a, b in zip(I, I[1:]):
        if a != b: G[a][b] = G[b][a] = (dist(pos[a], pos[b]) * (1 if p['vt_rdctg'] == '都道府県道' else 1.5), p)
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
