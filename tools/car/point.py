"""写真の点を (d 前端からの距離, h 高さ, w 中央からの横) mm に直す。どの面にあるかが分かる点だけ使える。先に photojoint.py でカメラを求めておく。
使い方: python3 point.py <id> <写真キー> <w=0 など面を1つ> "x,y x,y ..."
面の例: w=0 車の中央の線 / w=-840 左の側面 / d=4350 後ろの面 / h=0 地面"""
import json, os, sys
import numpy as np
import photocam as p


def at(cid, key, uv, **plane):
    p.use(cid); W, H = p.PH[key][1:3]; mid = p.AF + p.WB / 2; (axis, v), = plane.items()
    cams = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'cams_{cid}.json')))
    pos, F, R, U, f = p.camera(np.array(cams[key])); q = F * f + R * (uv[0] - W / 2) - U * (uv[1] - H / 2)
    t = {'w': (v - pos[0]) / q[0], 'h': (v - pos[1]) / q[1], 'd': (v - mid - pos[2]) / q[2]}[axis]; X = pos + q * t
    return round(float(X[2] + mid)), round(float(X[1])), round(float(X[0]))


if __name__ == '__main__':
    cid, key, plane, pts = sys.argv[1:5]; axis, v = plane.split('=')
    for s in pts.split(): print(s, '→ d, h, w =', at(cid, key, tuple(map(float, s.split(','))), **{axis: float(v)}))
