# 地理院ベクトルタイル(optimal_bvmap-v1 z16)の注記(Anno)にある植生の地図記号の位置を course.json に入れる
# 地図記号は植生の範囲の中に点として置かれているので、ゲームでは「近くの記号の種類」をその場所の植生とみなす [推]
#   6311 田, 6312 畑, 6313 茶畑, 6314 果樹園, 6321 広葉樹林, 6322 針葉樹林, 6323 ハイマツ地, 6324 竹林, 6326 笹地, 6327 荒地
# 出力: course.json の veg = [[記号, x, z], ...]（道の中心から RANGE m 以内）
# 使い方: python3 veg.py course.json
import json, math, os, sys, urllib.request, collections, numpy as np, mapbox_vector_tile as mvt
from scipy.spatial import cKDTree
CJ = sys.argv[1] if len(sys.argv) > 1 else 'data/course.json'
d = json.load(open(CJ)); o = d['origin']; P = np.array([p[:2] for p in d['pts']])
kx = 111320 * math.cos(math.radians(o['lat'])); ky = 110950; z = 16; n = 2 ** z
ll = lambda x, zz: (o['lon'] + x / kx, o['lat'] - zz / ky)
def tile(lon, lat): return int((lon + 180) / 360 * n), int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
def t2ll(tx, ty):
    lon = tx / n * 360 - 180; lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * ty / n)))); return lon, lat
RANGE = int(os.environ.get("VEG_R", "500"))  # 見晴らしのよいコースは広く
CODES = {6311, 6312, 6313, 6314, 6321, 6322, 6323, 6324, 6326, 6327}
tiles = set()
for x, zz in P[::10]:
    for dx in np.linspace(-RANGE, RANGE, 5):
        for dz in np.linspace(-RANGE, RANGE, 5): tiles.add(tile(*ll(x + dx, zz + dz)))
os.makedirs('/tmp/vt', exist_ok=True)
tree = cKDTree(P); out = []; seen = set()
for tx, ty in sorted(tiles):
    f = f'/tmp/vt/{tx}_{ty}.pbf'
    if not os.path.exists(f):
        try: open(f, 'wb').write(urllib.request.urlopen(f'https://cyberjapandata.gsi.go.jp/xyz/optimal_bvmap-v1/{z}/{tx}/{ty}.pbf').read())
        except Exception as e: print('miss', tx, ty, e); continue
    t = mvt.decode(open(f, 'rb').read(), default_options={'y_coord_down': True})
    if 'Anno' not in t: continue
    lon0, lat0 = t2ll(tx, ty); lon1, lat1 = t2ll(tx + 1, ty + 1)
    for ft in t['Anno']['features']:
        code = ft['properties'].get('vt_code')
        if code not in CODES or ft['geometry']['type'] != 'Point': continue
        px, py = ft['geometry']['coordinates']
        x = (lon0 + (lon1 - lon0) * px / 4096 - o['lon']) * kx; zz = -(lat0 + (lat1 - lat0) * py / 4096 - o['lat']) * ky
        key = (code, round(x), round(zz))
        if key in seen: continue
        if tree.query((x, zz))[0] > RANGE: continue
        seen.add(key); out.append([code, round(x, 1), round(zz, 1)])
d['veg'] = out
json.dump(d, open(CJ, 'w'), ensure_ascii=False, separators=(',', ':'))
print('tiles', len(tiles), 'veg', len(out), collections.Counter(r[0] for r in out).most_common())
