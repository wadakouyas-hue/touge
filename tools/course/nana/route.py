# 善光寺〜七曲り（data/nana.json）の経路を、地理院ベクトルタイルの道路中心線（tiles.py が書き出した rcl.json）から作る
# 作業フォルダ（/tmp/nana）で実行 → route.json。経由点 = yas のスクショの順路を、道の形に合わせて読んだもの
import json, math, heapq
from collections import defaultdict
VIA = [(138.18776, 36.66285), (138.1880, 36.6682), (138.1895, 36.66865), (138.1884, 36.66885), (138.18965, 36.66967), (138.1822, 36.6676),
       (138.1755, 36.6725), (138.1727, 36.6783), (138.1713, 36.6790), (138.17325, 36.6794), (138.1729, 36.6804)]
R = json.load(open('rcl.json')); kx = 111320 * math.cos(math.radians(36.67)); ky = 110950
G = defaultdict(dict); pos = {}
def nid(p):
    k = (round(p[0] * kx), round(p[1] * ky))
    for a in (0, -1, 1):
        for b in (0, -1, 1):
            if (k[0] + a, k[1] + b) in pos: return (k[0] + a, k[1] + b)
    pos[k] = p; return k
dist = lambda a, b: math.hypot((a[0] - b[0]) * kx, (a[1] - b[1]) * ky)
for p, L in R:
    if p['vt_code'] >= 2711: continue  # 庭園路・歩道・石段は使わない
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
for a, b in zip(N, N[1:]): path += sp(a, b)[1:]
i = 1  # 行って戻る枝を取る
while i < len(path) - 1:
    if path[i - 1] == path[i + 1]: print('枝', pos[path[i]]); del path[i:i + 2]; i = max(1, i - 1)
    else: i += 1
E = [G[a][b][1] for a, b in zip(path, path[1:])]; E.append(E[-1])
W = {'3m未満': 4.0, '3m-5.5m未満': 5.4}
xy = [pos[k] for k in path]; s = [0]
for a, b in zip(xy, xy[1:]): s.append(s[-1] + dist(a, b))
# 雲上殿の東の鋭い角：交差点の中を半径 7m で回る形にする（中心線のままだと内側の縁が重なる）[推]
k = path.index(N[4]); C = xy[k]; RAD = 7.0
def leg(st):
    j = k
    while dist(xy[j], C) < 40: j += st
    d = dist(xy[j], C); return ((xy[j][0] - C[0]) * kx / d, (xy[j][1] - C[1]) * ky / d)
u, v = leg(-1), leg(1); half = math.acos(max(-1, min(1, u[0] * v[0] + u[1] * v[1]))) / 2; cut = RAD / math.tan(half)
m = (u[0] + v[0], u[1] + v[1]); q = math.hypot(*m); O = (m[0] / q * RAD / math.sin(half), m[1] / q * RAD / math.sin(half))
a0 = math.atan2(u[1] * cut - O[1], u[0] * cut - O[0]); a1 = math.atan2(v[1] * cut - O[1], v[0] * cut - O[0]); da = (a1 - a0 + math.pi) % (2 * math.pi) - math.pi
i0 = k; i1 = k
while dist(xy[i0], C) < cut + 1: i0 -= 1
while dist(xy[i1], C) < cut + 1: i1 += 1
arc = [(C[0] + (O[0] + RAD * math.cos(a0 + da * t / 12)) / kx, C[1] + (O[1] + RAD * math.sin(a0 + da * t / 12)) / ky) for t in range(13)]
print('角を丸めた：曲がり %.0f度、手前 %.0f m から' % (180 - math.degrees(half * 2), cut))
xy = xy[:i0 + 1] + arc + xy[i1:]; E = E[:i0 + 1] + [E[k]] * len(arc) + E[i1:]
path = path[:i0 + 1] + [None] * len(arc) + path[i1:]; s = [0]
for a, b in zip(xy, xy[1:]): s.append(s[-1] + dist(a, b))
goal = next(k for k in range(len(path)) if path[k] == N[9]); print('全長 %.0f m ゴールまで %.0f m' % (s[-1], s[goal]))
json.dump({'lonlat': xy, 'lv': [0] * len(xy), 'bridge': [False] * len(xy), 'state': ['雪覆い(坂)' if p['vt_code'] == 2702 else '通常部' for p in E],
           'w': [W.get(p['vt_rnkwidth'], 6.5) for p in E], 'origin': xy[0], 'startIdx': 10, 'tail': int((s[-1] - s[goal]) / 2)}, open('route.json', 'w'))
