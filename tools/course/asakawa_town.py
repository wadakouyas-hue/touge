# 浅川ダムと、まわりの法枠・駐車場を data/course.json に入れる（何度実行してもよい。地形は data.damT0 に残した元の高さから直す）
#   python3 tools/course/asakawa_town.py
# 諸元：長野県の資料（重力式コンクリート、堤高 53m、堤頂長 165m、左岸側が折れ曲がる、常用洪水吐き 高1.45×幅1.3m 1門、非常用 高1.8×幅13m 6門）
# 位置：地理院の航空写真（seamlessphoto z18）の画素から。天端の標高 561m は標高データ（DEM5A）。天端の幅・下流面の勾配・減勢工の大きさ・法枠の範囲は写真からの [推]
import json, math, os
F = os.path.join(os.path.dirname(__file__), '../../data/course.json'); d = json.load(open(F)); T = d['terrain']; nx = T['nx']
LINE = [[-1023, -1048], [-900, -1102], [-862, -1106]]   # 天端の中心線（右岸の山から、折れ点を通って左岸の広場へ）
TOP, W0, SLOPE = 561.0, 5.5, 0.78
BASIN = [[-958, -1050], [-926, -1000], [-900, -1006], [-908, -1062]]   # 減勢工の池
YARD = [[-872, -1124], [-851, -1124], [-851, -1086], [-866, -1082], [-872, -1100]]
old = {int(k): v for k, v in d.get('damT0', {}).items()}
for k, v in old.items(): T['h'][k] = v
def raw(x, z):
    fx, fz = (x - T['x0']) / T['cell'], (z - T['z0']) / T['cell']; i, j = int(fx), int(fz); u, v = fx - i, fz - j; k = j * nx + i; h = T['h']
    return (h[k] * (1 - u - v) + h[k + 1] * u + h[k + nx] * v) if u + v <= 1 else (h[k + nx + 1] * (u + v - 1) + h[k + nx] * (1 - u) + h[k + 1] * (1 - v))
def inside(P, x, z):
    c = False
    for (ax, az), (bx, bz) in zip(P, P[1:] + P[:1]):
        if (az > z) != (bz > z) and x < (bx - ax) * (z - az) / (bz - az) + ax: c = not c
    return c
save = {}; new = {}
A, B = LINE[0], LINE[1]; L = math.hypot(B[0] - A[0], B[1] - A[1]); ux, uz = (B[0] - A[0]) / L, (B[1] - A[1]) / L; qx, qz = -uz, ux   # q = 下流の向き
for j in range(T['nz']):
    for i in range(nx):
        x, z, k = T['x0'] + i * T['cell'], T['z0'] + j * T['cell'], j * nx + i
        if not (-1060 < x < -820 and -1150 < z < -980): continue
        t, o = (x - A[0]) * ux + (z - A[1]) * uz, (x - A[0]) * qx + (z - A[1]) * qz; h = T['h'][k]; n = h
        if 6 < t < L + 6 and -10 < o < 44:   # 標高データに入っている堤体をけずり、上流と下流の地面をつなぐ
            f = (o + 16) / 66; n = min(h, raw(x - qx * (o + 16), z - qz * (o + 16)) * (1 - f) + raw(x + qx * (50 - o), z + qz * (50 - o)) * f)
        if inside(BASIN, x, z): n = min(n, 517.5)
        if inside(YARD, x, z): n = 560.8
        if abs(n - h) > 0.05: save[k] = h; new[k] = round(n, 1)
for k, v in new.items(): T['h'][k] = v
d['damT0'] = {str(k): v for k, v in save.items()}
d['dam'] = dict(line=LINE, top=TOP, w=W0, m=SLOPE, spill=[21, 109, 6], basin=BASIN, yard=YARD, floor=519.0)
d['frames'] = [   # 法枠の範囲（上から見た多角形）
    [[-849, -1123], [-832, -1148], [-808, -1163], [-783, -1158], [-778, -1146], [-795, -1128], [-822, -1113], [-838, -1097], [-848, -1089]],
    [[-877, -1180], [-866, -1178], [-846, -1176], [-850, -1161], [-868, -1150], [-878, -1158]],
    [[-945, -1168], [-930, -1162], [-925, -1132], [-940, -1120], [-962, -1126], [-956, -1150]],
    [[-1003, -1122], [-988, -1116], [-986, -1100], [-1004, -1084], [-1014, -1096]],
]
d['open'] = [[-990, -1180, 34], [-965, -1140, 34], [-945, -1105, 40], [-1000, -1075, 26], [-945, -1055, 40], [-915, -1020, 30], [-900, -1090, 30], [-862, -1105, 24], [-885, -1150, 22], [-905, -1170, 26], [-925, -1215, 30], [-905, -1245, 20], [-886, -985, 14], [-880, -1196, 26], [-866, -1172, 26]]
d['thin'] = [[-890, -960, 34, .3], [-878, -910, 34, .35], [-862, -860, 34, .35], [-845, -815, 30, .4]]   # ループ橋から堤体が見えるように、谷の木を低く少なく [推]
# トンネルの名前と坑口の形（v0.92。名前は長野県のトンネル長寿命化修繕計画と、延長の照合。形は写真のある志垣・裾花以外 [推]）
d['tunnels'] = [["八櫛トンネル", "new"], ["飯綱トンネル", "new"]]
d['field'] = [[0x6b6d70, *[v for p in [[-947, -1262], [-934, -1268], [-926, -1258], [-920, -1248], [-920, -1242], [-926, -1231], [-926, -1194], [-936, -1190], [-947, -1195]] for v in p]]]
def onDam(q): return any(abs((q[i] - A[0]) * qx + (q[i + 1] - A[1]) * qz - 14) < 16 and 0 < (q[i] - A[0]) * ux + (q[i + 1] - A[1]) * uz < L for i in range(1, len(q), 2))
d['side'] = [q for q in d['side'] if not (len(q) < 20 and onDam(q))]
json.dump(d, open(F, 'w'), ensure_ascii=False, separators=(',', ':')); print('直した地形の点', len(new), 'side', len(d['side']))
