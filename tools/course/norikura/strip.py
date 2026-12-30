# 道をまっすぐに伸ばした航空写真（見比べる資料。公開しない）。使い方: python3 strip.py 始まりm 終わりm out.jpg [道から何mまで=20] [1画素のm=.4] [1段のm=640]
# 上 = 進む向きの左、下 = 右。真ん中の点線が今の経路。測点は計測の始まりから
import json, math, os, sys, urllib.request, numpy as np, concurrent.futures as cf
from PIL import Image, ImageDraw
from scipy.ndimage import map_coordinates
a, b, out = float(sys.argv[1]), float(sys.argv[2]), sys.argv[3]; HW = float(sys.argv[4]) if len(sys.argv) > 4 else 20; px = float(sys.argv[5]) if len(sys.argv) > 5 else .4; ROW = float(sys.argv[6]) if len(sys.argv) > 6 else 640
F = os.environ.get('COURSE')
if F:
    d = json.load(open(F)); o = (d['origin']['lon'], d['origin']['lat']); P = np.array([p[:2] for p in d['pts']]); i0 = d['startIdx']
else:
    d = json.load(open(os.environ.get('ROUTE', 'route.json'))); o = d['origin']; i0 = d['startIdx']
kx = 111320 * math.cos(math.radians(o[1])); ky = 110950
if not F: P = np.array([((p[0] - o[0]) * kx, -(p[1] - o[1]) * ky) for p in d['lonlat']])
c = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; c -= c[min(i0, len(c) - 1)] if len(P) > 3000 else i0 * 2
s = np.arange(a, b, px); x, z = np.interp(s, c, P[:, 0]), np.interp(s, c, P[:, 1]); w = int(6 / px); f = np.c_[np.interp(s + 3, c, P[:, 0]) - np.interp(s - 3, c, P[:, 0]), np.interp(s + 3, c, P[:, 1]) - np.interp(s - 3, c, P[:, 1])]; f /= np.hypot(*f.T)[:, None]
O = np.arange(-HW, HW + .01, px); X = x + (-f[:, 1]) * O[:, None]; Z = z + f[:, 0] * O[:, None]
n = 2 ** 18; TX = ((o[0] + X / kx) + 180) / 360 * n; TY = (1 - np.arcsinh(np.tan(np.radians(o[1] - Z / ky))) / np.pi) / 2 * n
T = sorted(set(zip(TX.astype(int).ravel(), TY.astype(int).ravel()))); os.makedirs('/tmp/ph', exist_ok=True)
def get(t):
    p = f'/tmp/ph/18_{t[0]}_{t[1]}.jpg'
    if not os.path.exists(p): open(p, 'wb').write(urllib.request.urlopen(f'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/18/{t[0]}/{t[1]}.jpg', timeout=20).read())
    return t, np.asarray(Image.open(p).convert('RGB'))
img = np.zeros(X.shape + (3,), np.uint8)
with cf.ThreadPoolExecutor(8) as ex:
    for t, im in ex.map(get, T):
        m = (TX.astype(int) == t[0]) & (TY.astype(int) == t[1]); img[m] = im[((TY[m] - t[1]) * 256).astype(int), ((TX[m] - t[0]) * 256).astype(int)]
r = int(ROW / px); k = math.ceil(len(s) / r); h = len(O); big = Image.new('RGB', (r, k * (h + 14)), 'white'); D = ImageDraw.Draw(big)
for j in range(k):
    y = j * (h + 14); big.paste(Image.fromarray(img[:, j * r:(j + 1) * r]), (0, y + 14))
    for i in range(0, r, 8): D.point((i, y + 14 + h // 2), (255, 0, 0)); D.point((i + 1, y + 14 + h // 2), (255, 0, 0))
    for m in range(int(a + j * ROW), int(a + (j + 1) * ROW), 20):
        q = (m - a - j * ROW) / px; D.line((q, y + 9, q, y + 14), 'black')
        if m % 100 == 0 or ROW < 400 and m % 40 == 0: D.text((q + 2, y + 1), str(m), 'black')
big.save(out, quality=88)
