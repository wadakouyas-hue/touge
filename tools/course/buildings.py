# 地理院ベクトルタイル(optimal_bvmap-v1 z16)の建物(BldA)の形を取り、コースの近く(道の中心から150m以内)だけ course.json に入れる
# 高さは地図に無いので、種類(vt_code)と面積から推定 [推]
#   3101 普通建物: 面積 <40m2 → 3.2m(小屋), <200m2 → 6.2m(2階建て), それ以上 → 7.5〜9m
#   3102 堅ろう建物: 9〜15m(面積が大きいほど高い)
#   3111 普通無壁舎(車庫・作業小屋): 3.0m
# 出力: course.json の bld = [[高さ, 種類, x1,z1, x2,z2, ...], ...]（座標は0.1m単位に丸め）
# 使い方: python3 buildings.py course.json
import json, math, os, sys, urllib.request, numpy as np, mapbox_vector_tile as mvt
CJ = sys.argv[1] if len(sys.argv) > 1 else 'data/course.json'
d = json.load(open(CJ)); o = d['origin']; P = np.array([p[:2] for p in d['pts']]); HW = np.array([p[3] for p in d['pts']]) / 2
kx = 111320 * math.cos(math.radians(o['lat'])); ky = 110950; z = 16; n = 2 ** z
ll = lambda x, zz: (o['lon'] + x / kx, o['lat'] - zz / ky)
def tile(lon, lat): return int((lon + 180) / 360 * n), int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
def t2ll(tx, ty):
    lon = tx / n * 360 - 180; lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * ty / n)))); return lon, lat
RANGE = 150
tiles = set()
for x, zz in P[::10]:
    for dx in (-RANGE, 0, RANGE):
        for dz in (-RANGE, 0, RANGE): tiles.add(tile(*ll(x + dx, zz + dz)))
os.makedirs('/tmp/vt', exist_ok=True)
seen = set(); out = []
from scipy.spatial import cKDTree
tree = cKDTree(P)
def h_of(code, area, key):
    r = ((hash(key) % 1000) / 1000)  # 毎回同じ乱数
    if code == 3111: return 2.6 + r * 0.8
    if code == 3102: return 9 + min(6, area / 150) + r * 1.5
    if area < 40: return 2.8 + r * 0.8
    if area < 200: return 5.6 + r * 1.2
    return 7.0 + min(2, area / 400) + r
for tx, ty in sorted(tiles):
    f = f'/tmp/vt/{tx}_{ty}.pbf'
    if not os.path.exists(f):
        try: open(f, 'wb').write(urllib.request.urlopen(f'https://cyberjapandata.gsi.go.jp/xyz/optimal_bvmap-v1/{z}/{tx}/{ty}.pbf').read())
        except Exception as e: print('miss', tx, ty, e); continue
    t = mvt.decode(open(f, 'rb').read(), default_options={'y_coord_down': True})
    if 'BldA' not in t: continue
    lon0, lat0 = t2ll(tx, ty); lon1, lat1 = t2ll(tx + 1, ty + 1)
    toxz = lambda px, py: ((lon0 + (lon1 - lon0) * px / 4096 - o['lon']) * kx, -(lat0 + (lat1 - lat0) * py / 4096 - o['lat']) * ky)
    for ft in t['BldA']['features']:
        g = ft['geometry']; polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        for poly in polys:
            ring = [toxz(*c) for c in poly[0]]
            if ring[0] == ring[-1]: ring = ring[:-1]
            if len(ring) < 3: continue
            A = np.array(ring)
            area = 0.5 * abs(np.dot(A[:, 0], np.roll(A[:, 1], 1)) - np.dot(A[:, 1], np.roll(A[:, 0], 1)))
            if area < 6: continue
            c = A.mean(0); key = (round(c[0]), round(c[1]))
            if key in seen: continue  # タイルの境目で二重にならないよう
            dist, i = tree.query(c)
            if dist > RANGE: continue
            dv, iv = tree.query(A)  # 頂点が車道にかかる建物は除く（地図のずれ）
            if np.any(dv < HW[iv] + 1.0): continue
            seen.add(key)
            # 頂点を減らす（ほぼ一直線の点を除く）
            code = ft['properties'].get('vt_code', 3101)
            row = [round(h_of(code, area, key), 1), code]
            for x, zz in A: row += [round(float(x), 1), round(float(zz), 1)]
            out.append(row)
d['bld'] = out
json.dump(d, open(CJ, 'w'), ensure_ascii=False, separators=(',', ':'))
import collections
print('buildings', len(out), collections.Counter(r[1] for r in out), 'size MB', round(os.path.getsize(CJ) / 1e6, 2))
