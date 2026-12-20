# 横道（コース以外の道）の形を course.json に入れる。交差点が「道の切れ目」に見えないよう、見た目だけ描く（走れる路面ではない）
# 地理院 道路中心線(roads_all.json, experimental_rdcl)のうち、コースから 120m 以内の部分。コースと重なる所は除く
# 出力: course.json の side = [[幅m, x1,z1, x2,z2, ...], ...]
# 使い方: python3 sideroads.py course.json   （作業フォルダに roads_all.json が要る）
import json, math, sys, numpy as np
from scipy.spatial import cKDTree
CJ = sys.argv[1]
d = json.load(open(CJ)); o = d['origin']; P = np.array([p[:2] for p in d['pts']]); HW = np.array([p[3] for p in d['pts']]) / 2
kx = 111320 * math.cos(math.radians(o['lat'])); ky = 110950
tree = cKDTree(P)
F = json.load(open('roads_all.json'))
WID = {'3m未満': 2.6, '3m-5.5m未満': 4.2, '5.5m-13m未満': 6.5, '13m-19.5m未満': 13, '19.5m以上': 20}
out = []; RANGE = 120
for f in F:
    p = f['properties']
    if p.get('type') != '通常部' or p.get('state') == 'トンネル': continue
    w = WID.get(p.get('rnkWidth'), 4.0)
    g = f['geometry']; lines = [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']
    for ln in lines:
        xz = np.array([((c[0] - o['lon']) * kx, -(c[1] - o['lat']) * ky) for c in ln])
        # 2m ごとに細かく
        pts = [xz[0]]
        for a, b in zip(xz[:-1], xz[1:]):
            n = max(1, int(np.linalg.norm(b - a) / 2))
            for k in range(1, n + 1): pts.append(a + (b - a) * k / n)
        pts = np.array(pts)
        dist, idx = tree.query(pts)
        on = dist < HW[idx] + 0.3   # コースの道と重なる点（道の縁まで）
        keep = (dist < RANGE) & ~on
        # 続いている部分ごとに分ける。コースにつながる端は、コースの道の縁まで延ばす
        cur = []
        for k in range(len(pts)):
            if keep[k]: cur.append(pts[k])
            else:
                if len(cur) >= 2: out.append((w, cur))
                cur = [pts[k]] if on[k] and k + 1 < len(pts) and keep[k + 1] else []
        if len(cur) >= 2: out.append((w, cur))
res = []
for w, c in out:
    c = np.array(c)
    # 点を減らす（4m ごと、端は残す）
    sel = list(range(0, len(c), 2));
    if sel[-1] != len(c) - 1: sel.append(len(c) - 1)
    row = [w]
    for x, z in c[sel]: row += [round(float(x), 1), round(float(z), 1)]
    res.append(row)
d['side'] = res
json.dump(d, open(CJ, 'w'), ensure_ascii=False, separators=(',', ':'))
print('side roads', len(res), 'points', sum((len(r) - 1) // 2 for r in res))
