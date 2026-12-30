# 浅川ループライン（data/course.json）: 前の版（v0.158 の old.json）の道の 9470m までをそのまま使い、県道506号が左へ分かれる所から先を、まっすぐ県道404号の突き当たりまでに直す（yas 2026-12-30）
# 作業フォルダ（old.json と、tiles.py が書いた rcl.json がある所）で実行 → path.json（緯度経度の線）・line.json（x,z の線、つなぎ目の番号）
import json, math, heapq
from collections import defaultdict
d = json.load(open('old.json')); o = d['origin']; kx = 111320 * math.cos(math.radians(o['lat'])); ky = 110950
R = json.load(open('rcl.json')); X = lambda q: ((q[0] - o['lon']) * kx, -(q[1] - o['lat']) * ky)
J, G_ = (-4500, -3770), (-5063, -4296)   # 分かれ道、突き当たり
G = defaultdict(dict)
for p, L in R:
    L = [tuple(round(v, 1) for v in X(q)) for q in L]
    if not all(-5200 < a < -4300 and -4500 < b < -3600 for a, b in L): continue
    for a, b in zip(L, L[1:]):
        if a != b: G[a][b] = G[b][a] = math.dist(a, b)
def snap(q): return min(G, key=lambda k: math.dist(k, q))
K = list(G)
for a in K:   # タイルの境でわずかにずれた端をつなぐ
    for b in K:
        if a < b and math.dist(a, b) < 1.5: G[a][b] = G[b][a] = math.dist(a, b)
def sp(a, b):
    D = {a: 0}; pr = {}; h = [(0, a)]
    while h:
        c, u = heapq.heappop(h)
        if u == b: break
        for v, w in G[u].items():
            if c + w < D.get(v, 1e9): D[v] = c + w; pr[v] = u; heapq.heappush(h, (c + w, v))
    r = [b]
    while r[-1] != a: r.append(pr[r[-1]])
    return r[::-1]
a, b = snap(J), snap((-4660, -3778)); T = sp(a, b); c = snap((-4790, -3945)); T += sp(b, c)[1:]; e = snap(G_); T += sp(c, e)[1:]
P = d['pts']; i = min(range(4000, len(P)), key=lambda k: math.dist(P[k][:2], a)); print('分かれ道 測点', (i - d['startIdx']) * 2, '先の長さ %.0f' % sum(math.dist(p, q) for p, q in zip(T, T[1:])))
L = [p[:2] for p in P[:i - 4]] + [list(p) for p in T[1:]]
json.dump(dict(line=L, join=i - 4), open('line.json', 'w')); json.dump([(o['lon'] + x / kx, o['lat'] - z / ky) for x, z in L], open('path.json', 'w')); print(len(L), L[-1])
json.dump(dict(lonlat=json.load(open('path.json')), origin=[o['lon'], o['lat']], startIdx=d['startIdx']), open('route.json', 'w'))
