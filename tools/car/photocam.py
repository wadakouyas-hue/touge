# 写真を撮ったカメラの位置を、寸法の分かる点（車輪・全幅・屋根）から求め、同じ向きでモデルを撮って写真と並べる（v0.67、レガシィ B4 で使用）
#   python3 photocam.py <写真のフォルダ> <glb> <保存先>   → 保存先/cmp.png（左=写真、右=モデル）。写真も並べた絵も repo に入れない
#   写真の点を mm に直す時: C = cams(); surf(C['rq'], x, y, side(1)) → (前端からの距離 d, 高さ h, 横 w)。面が分かる所（側面・中央・後ろの面）だけ使える
# 点の座標は (d 前端から, h 高さ, w 右が+) mm。正面の写真では車の右側が写真の左に写る（符号を間違えると答えが出ない）
import json, subprocess, sys, os
import numpy as np
from scipy.optimize import least_squares
ID, AF, WB, R0 = 'legacy_bpe', 950, 2670, 250
# 写真名: (ファイル, 幅, 高さ, [(点, 写真の px, 重み)], カメラの始まりの見当)
PH = {
    'fq': ('b4_左前.png', 700, 438, [((950, 313, -850), (338, 355)), ((950, 313+R0, -850), (338, 317)), ((950, 313-R0, -850), (338, 394)), ((3620, 313, -845), (558, 343)), ((3620, 313+R0, -845), (558, 305)), ((3620, 313-R0, -845), (558, 381)), ((950, 0, 740), (168, 379)), ((15, 616, 0), (160, 299)), ((2750, 1425, 0), (None, 187), .7), ((3620, 0, -745), (553, 389)), ((950, 0, -750), (332, 401))],
          [(-4, 1.3, -6, 2.5, -.1, 0, .9), (-5, 1.5, -8, 2.6, -.1, 0, 1.4), (-9, 1.5, -9, 2.4, -.1, 0, 1.5)]),
    'rq': ('b4_右後.png', 432, 231, [((3620, 313, 845), (216, 165.5)), ((3620, 313+R0, 845), (216, 134.5)), ((3620, 313-R0, 845), (217, 195)), ((950, 313, 850), (363, 158)), ((950, 313+R0, 850), (363, 137)), ((950, 313-R0, 850), (363.5, 180)), ((3620, 0, -745), (93, 190)), ((4610, 970, 0), (64.5, None)), ((2750, 1425, 0), (None, 47), .7)],
          [(4, 1.3, 6, -.6+0, -.1, 0, .6), (3, 1.2, 8, -.4, -.1, 0, .8), (6, 1.4, 7, -.7, -.1, 0, .8)]),
    'f': ('b4_正面.png', 739, 415, [((700, 600, 865), (161, None)), ((700, 600, -865), (595, None)), ((950, 0, 750), (None, 378)), ((950, 0, -750), (None, 376)), ((2700, 1425, 0), (382, 78)), ((1450, 948, 0), (None, 154)), ((1850, 1000, 990), (180, None)), ((1850, 1000, -990), (573, None))],
          [(0, .86, -5.7, 3.14159, 0, 0, 1.04)]),
    'r': ('b4_後ろ.png', 365, 273, [((4100, 600, -865), (40, None)), ((4100, 600, 865), (305, None)), ((3620, 0, -745), (None, 246)), ((3620, 0, 745), (None, 246)), ((2750, 1425, 0), (172, 54)), ((4615, 846+20, 0), (None, 147), .4), ((4590, 1050, 0), (None, 103), .6)],
          [(0, 1.35, 6.5, 0, -.1, 0, .7), (0, 1.2, 8, 0, -.1, 0, .8)]),
}


def camera(p):  # p = 位置(m) x,y,z・向き(左右,上下,傾き)・焦点距離(千px)
    pos = p[:3] * 1000; yaw, pit, rol = p[3:6]
    F = np.array([np.sin(yaw) * np.cos(pit), np.sin(pit), -np.cos(yaw) * np.cos(pit)])
    R = np.cross(F, [0, 1, 0]); R /= np.linalg.norm(R); U = np.cross(R, F)
    return pos, F, R * np.cos(rol) + U * np.sin(rol), U * np.cos(rol) - R * np.sin(rol), p[6] * 1000


def cams():
    out = {}
    for k, (_, W, H, pts, p0) in PH.items():
        P = np.array([(q[0][2], q[0][1], q[0][0] - AF - WB / 2) for q in pts], float)
        T = np.array([[a or 0 for a in q[1]] for q in pts], float)
        M = np.array([[(a is not None) * (q[2] if len(q) > 2 else 1) for a in q[1]] for q in pts], float)

        def err(p):
            pos, F, R, U, f = camera(p); v = P - pos; z = v @ F
            return ((np.c_[W / 2 + f * (v @ R) / z, H / 2 - f * (v @ U) / z] - T) * M).ravel()
        b = min((least_squares(err, np.array(q, float)) for q in p0), key=lambda r: r.cost)
        print(k, '写真とのずれ 最大', round(abs(b.fun).max(), 1), 'px'); out[k] = (*camera(b.x), W, H)
    return out


def side(s):  # 車の側面のおよその面（s=1 右、-1 左）
    return lambda d, h, w: s * w - np.where(h > 940, 805 - (h - 940) * .5, np.where(h > 700, 860 - (h - 700) * .2, 860))


def surf(c, x, y, g):  # 写真の点 (x, y) を通る線が、面 g(d, h, w) = 0 と交わる所
    pos, F, R, U, f, W, H = c; v = F + R * (x - W / 2) / f - U * (y - H / 2) / f
    P = pos + np.linspace(500, 30000, 60000)[:, None] * v; D = P[:, 2] + AF + WB / 2; q = np.sign(g(D, P[:, 1], P[:, 0]))
    i = np.where(q[:-1] != q[1:])[0]
    return None if len(i) == 0 else (round(D[i[0]]), round(P[i[0], 1]), round(P[i[0], 0]))


if __name__ == '__main__':
    from PIL import Image
    photo, glb, out = sys.argv[1:4]; os.makedirs(out, exist_ok=True)
    json.dump({k: dict(pos=(c[0] / 1000).tolist(), fwd=c[1].tolist(), up=c[3].tolist(), f=c[4], W=c[5], H=c[6]) for k, c in cams().items()}, open(out + '/cams.json', 'w'))
    subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'photocam.mjs'), ID, glb, out + '/cams.json', out], check=True)
    rows = []
    for k, v in PH.items():
        W, h = 800, round(800 * v[2] / v[1]); o = Image.new('RGB', (2 * W, h)); rows.append(o)
        for i, f in enumerate((f'{photo}/{v[0]}', f'{out}/m_{k}.png')): o.paste(Image.open(f).convert('RGB').resize((W, h)), (i * W, 0))
    o = Image.new('RGB', (1600, sum(r.height for r in rows))); y = 0
    for r in rows: o.paste(r, (0, y)); y += r.height
    o.save(out + '/cmp.png')
