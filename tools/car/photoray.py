"""写真の点を、今の車体の面に当てて (d, h, w) mm を求める。塗り分けの多角形（灯・格子・窓など）を写真どおりに決めるのに使う。
使い方: python3 photoray.py <id> <写真キー> "x,y x,y ..."   （写真の px は photocam.py の CARS に書いた幅・高さでの値、カメラは photojoint.py が作る cams_<id>.json）"""
import sys, json, os
import numpy as np


def rays(cid):
    import photocam, cars
    s = cars.CARS[cid](); dc = s.c['AF'] + s.c['WB'] / 2
    T = np.array([t[0] for t in s.m.t if t[2] == 'shell'], float); V = np.concatenate([T, T * [1, 1, -1]])
    V = np.stack([V[..., 2], V[..., 1], V[..., 0] - dc], -1); A, B, D = V[:, 0], V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]
    C = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'cams_{cid}.json')))

    photocam.use(cid)

    def hit(k, uv):
        W, H = photocam.PH[k][1:3]
        pos, F, R, U, f = photocam.camera(np.array(C[k])); q = F * f + R * (uv[0] - W / 2) - U * (uv[1] - H / 2)
        h = np.cross(q, D); a = (B * h).sum(1); a = np.where(abs(a) < 1e-9, 1e-9, a); x = pos - A; u = (x * h).sum(1) / a
        y = np.cross(x, B); v = (y @ q) / a; t = (D * y).sum(1) / a; m = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (t > 0)
        if not m.any(): return None
        X = pos + q * t[m].min(); return round(float(X[2] + dc)), round(float(X[1])), round(float(abs(X[0])))
    return hit


if __name__ == '__main__':
    cid, k, pts = sys.argv[1:4]; sys.argv = [sys.argv[0], cid]; hit = rays(cid)
    for p in pts.split(): print(p, hit(k, tuple(map(float, p.split(',')))))
