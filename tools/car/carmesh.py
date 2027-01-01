# 車の3Dモデル（models/<id>.glb）を、図面や写真から読んだ数字で作る道具。車ごとの数字は cars.py。
# 単位 mm。d = 車の前端からの距離、h = 地面からの高さ、w = 中心からの横の距離（右半分だけ作り、左右に写す）
# 作り方:
#   1. 車体の表面を「列（前→後ろ）× 線（床の中心 → すそ → 肩の線 → 窓の下 → 屋根 → 屋根の中心）」の格子で決める
#   2. 窓・ライト・グリルなどは、横・正面・後ろ・上から見た形（多角形）で表面を切り分けて材質を変える
#   3. タイヤハウスは横から見た円で切り抜き、内側を付ける
# 材質名 body / glass / dark / lamp_front / lamp_rear は js/car/model.js が色を付ける。ほかの名前は MATS の色のまま
import json, struct
import numpy as np
from shapely.geometry import Polygon, MultiPolygon, GeometryCollection
from shapely import constrained_delaunay_triangles

MATS = {'body': (.9, .9, .88), 'glass': (.11, .14, .17), 'dark': (.09, .09, .1), 'lamp_front': (1, .96, .87), 'lamp_rear': (.69, .09, .09),
        'fender': (.62, .605, .58), 'in_dark': (.09, .09, .1), 'in_trim': (.2, .2, .21), 'in_lens': (.70, .73, .75), 'clear': (.62, .72, .74), 'smoke': (.36, .05, .08), 'pale': (.90, .92, .90), 'plate': (.86, .87, .84), 'amber': (.85, .42, .08), 'yellow': (.93, .70, .13), 'housing': (.33, .34, .33), 'resin': (.235, .235, .245), 'clad': (.70, .71, .70), 'taupe': (.60, .575, .55), 'white': (.88, .88, .86), 'wine': (.24, .035, .06), 'metal': (.55, .56, .58), 'trim': (.2, .2, .21), 'lens': (.70, .73, .75), 'glasscut': (.80, .83, .85), 'red': (.75, .05, .07)}
VIEW = {'side': (0, 1), 'front': (2, 1), 'rear': (2, 1), 'top': (0, 2)}  # 見る向きごとに使う座標（d,h,w の番号）


def polys(g):
    if g.is_empty: return []
    if isinstance(g, Polygon): return [g]
    if isinstance(g, (MultiPolygon, GeometryCollection)): return [q for p in g.geoms for q in polys(p)]
    return []


def refine(P, n, hard=()):
    """列の間をなめらかな曲線で n 等分する。hard の列は角のまま残す（前後の端は左右対称につなぐ）"""
    P = np.array(P, float); N = len(P); flip = np.array([1, 1, -1])
    G = lambda i: P[1] * flip if i < 0 else P[N - 2] * flip if i >= N else P[i]
    out = []
    for i in range(N - 1):
        a, b = P[i], P[i + 1]
        # 接線：間隔のちがいを考えた平均。角の列では片側だけ
        ln = lambda p, q: np.maximum(np.linalg.norm(q - p, axis=1, keepdims=True), 1e-6)
        def tan(k):
            u, v = P[k] - G(k - 1), G(k + 1) - P[k]; lu, lv = ln(G(k - 1), P[k]), ln(P[k], G(k + 1))
            t = (u / lu * lv + v / lv * lu) / (lu + lv); t[(lu < 1).ravel() | (lv < 1).ravel()] = 0; return t
        l = ln(a, b); ta = (b - a) / l if i in hard else tan(i); tb = (b - a) / l if i + 1 in hard else tan(i + 1)
        for k in range(n):
            t = k / n; h = (2 * t**3 - 3 * t**2 + 1, t**3 - 2 * t**2 + t, -2 * t**3 + 3 * t**2, t**3 - t**2)
            out.append(h[0] * a + h[1] * l * ta + h[2] * b + h[3] * l * tb)
    return np.array(out + [P[-1]])


class Mesh:
    def __init__(self): self.t = []  # (3x3 の点, 材質, 部品の札)

    def tri(self, a, b, c, m, tag=''):
        T = np.array([a, b, c], float)
        if np.linalg.norm(np.cross(T[1] - T[0], T[2] - T[0])) > 1.0: self.t.append((T, m, tag))

    def quad(self, a, b, c, d, m, tag=''):
        # 折れ方が自然な方の対角線を使う（外へふくらむ方）
        a, b, c, d = (np.asarray(p, float) for p in (a, b, c, d))
        self.tri(a, b, c, m, tag); self.tri(a, c, d, m, tag)

    def grid(self, P, mat, tag='shell'):
        # P[列][線] = (d,h,w)。外向き = 右側（w が大きい方）
        for i in range(len(P) - 1):
            for j in range(len(P[0]) - 1):
                a, b, c, d = (np.array(p, float) for p in (P[i][j], P[i][j + 1], P[i + 1][j + 1], P[i + 1][j]))
                m = mat(i, j)
                if m is None: continue
                # 2通りの対角線のうち、外へふくらむ方
                n = np.cross(c - a, d - b); s = np.dot(n, (a + c) / 2 - (b + d) / 2)
                if s >= 0: self.tri(a, b, c, m, tag); self.tri(a, c, d, m, tag)
                else: self.tri(a, b, d, m, tag); self.tri(b, c, d, m, tag)

    def box(self, d, h, w, m, tag='part'):
        # 8つの角。d,h,w = (小,大)
        p = lambda i, j, k: (d[i], h[j], w[k])
        self.solid([p(0, 0, 0), p(1, 0, 0), p(1, 1, 0), p(0, 1, 0)], [p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)], m, tag)

    def solid(self, A, B, m, tag='part'):
        # 向かい合う2つの多角形 A, B をつないだ立体。面の向きは中心から外へそろえる
        A, B = np.array(A, float), np.array(B, float); C = (A.mean(0) + B.mean(0)) / 2; F = []
        n = len(A)
        for k in range(1, n - 1): F += [(A[0], A[k], A[k + 1]), (B[0], B[k], B[k + 1])]
        for k in range(n): q = (k + 1) % n; F += [(A[k], A[q], B[q]), (A[k], B[q], B[k])]
        for f in F:
            f = np.array(f); nrm = np.cross(f[1] - f[0], f[2] - f[0])
            # d,h,w は左手系なので、外向き = 外積が内向きに見える並び（最後に glb で直す）
            self.tri(*(f if np.dot(nrm, f.mean(0) - C) < 0 else f[::-1]), m, tag)

    def face(self, pts, out, m, tag='part'):
        """平らな多角形1枚。out = 表が向く方向 (d,h,w)"""
        P = [np.array(p, float) for p in pts]
        for k in range(1, len(P) - 1):
            a, b, c = P[0], P[k], P[k + 1]
            self.tri(*((a, b, c) if np.dot(np.cross(b - a, c - a), out) < 0 else (c, b, a)), m, tag)

    def paint(self, view, pts, mat, only=None, src=('body',), nmin=0.25, tag='shell', raise_=0):
        """表面を view から見た多角形 pts で切り分け、内側を材質 mat にする（mat=None なら切り抜く）。only(中心) で場所を限る"""
        u, v = VIEW[view]; ax = 3 - u - v; R = Polygon(pts).buffer(0); out = []
        for T, m, g in self.t:
            keep = [(T, m, g)]
            if g == tag and (src is None or m in src):
                n = np.cross(T[1] - T[0], T[2] - T[0]); n = n / np.linalg.norm(n); c = T.mean(0)
                if abs(n[ax]) > nmin and (only is None or only(c, n)):
                    Q = Polygon(T[:, [u, v]])
                    if Q.is_valid and Q.area > 1 and Q.intersects(R):
                        I = Q.intersection(R)
                        if I.area > 1:
                            # 2次元の点 → 元の三角形の面の上の3次元の点
                            M = np.c_[T[:, u], T[:, v], np.ones(3)]; K = np.linalg.solve(M, T)
                            def lift(p):
                                r = []
                                for q in polys(p):
                                    for t in constrained_delaunay_triangles(q).geoms:
                                        X = np.array(t.exterior.coords)[:3]; Y = np.c_[X, np.ones(3)] @ K
                                        if np.dot(np.cross(Y[1] - Y[0], Y[2] - Y[0]), n) < 0: Y = Y[::-1]
                                        if np.linalg.norm(np.cross(Y[1] - Y[0], Y[2] - Y[0])) > 2: r.append(Y)
                                return r
                            keep = [(Y, m, g) for Y in lift(Q.difference(R))]
                            if mat: keep += [(Y, mat, g) for Y in lift(I)]
            out += keep
        self.t = out

    def arch(self, d0, h0, r, w_in, w_out, lip=14, n=20, floor=0, span=.1):
        """タイヤハウス：横から見た円で切り抜き、内側の面とふちを付ける。w_out(d,h) = ふちの横の位置"""
        A = np.linspace(-span * np.pi, (1 + span) * np.pi, n + 1); C = [(d0 - r * np.cos(a), max(floor, h0 + r * np.sin(a))) for a in A]
        self.paint('side', C + [(C[-1][0], 0), (C[0][0], 0)], None, only=lambda c, k: c[2] > w_in, src=None, nmin=0.02)
        for (d1, h1), (d2, h2) in zip(C, C[1:]):
            o1, o2 = w_out(d1, h1), w_out(d2, h2)
            self.quad((d1, h1, w_in), (d1, h1, o1 - 28), (d2, h2, o2 - 28), (d2, h2, w_in), 'dark', 'arch')
            self.tri((d0, h0, w_in), (d1, h1, w_in), (d2, h2, w_in), 'dark', 'arch')
            if span != .1 and not (lip and min(h1, h2) > 215): self.quad((d1, h1, o1 - 28), (d1, h1, o1), (d2, h2, o2), (d2, h2, o2 - 28), 'dark', 'arch')
            if lip and min(h1, h2) > 215:  # ふち：外へ少し張り出した細い帯
                e = lambda d, h, q: (d0 + (d - d0) * q, h0 + (h - h0) * q); q = 1 + 45 / r
                a, b = e(d1, h1, q), e(d2, h2, q)
                self.quad((d1, h1, o1 + lip), (*a, w_out(*a) + 2), (*b, w_out(*b) + 2), (d2, h2, o2 + lip), 'body', 'arch')
                self.quad((d1, h1, o1 - 30), (d1, h1, o1 + lip), (d2, h2, o2 + lip), (d2, h2, o2 - 30), 'body', 'arch')

    def save(self, path, wheelbase, front_axle, extras):
        # glb：原点 = ホイールベース中央の地面、前 = -Z、右 = +X。単位 m
        S = {}
        for T, m, g in self.t:
            X = np.c_[T[:, 2], T[:, 1], T[:, 0] - front_axle - wheelbase / 2] / 1000
            for s in ((1,) if g == 'right' else (-1,) if g == 'left' else (1, -1)):
                Y = X * [s, 1, 1]
                S.setdefault(m, []).append(Y if s > 0 else Y[::-1])
        buf = b''; views = []; accs = []; prims = []; mats = []
        for m, L in S.items():
            V = np.array(L, np.float32); N = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
            V = V.reshape(-1, 3); N = np.repeat(N, 3, 0).astype(np.float32); at = {}
            for k, D in (('POSITION', V), ('NORMAL', N)):
                views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': D.nbytes, 'target': 34962}); buf += D.tobytes()
                a = {'bufferView': len(views) - 1, 'componentType': 5126, 'count': len(D), 'type': 'VEC3'}
                if k == 'POSITION': a.update(min=D.min(0).tolist(), max=D.max(0).tolist())
                at[k] = len(accs); accs.append(a)
            mats.append({'name': m, 'pbrMetallicRoughness': {'baseColorFactor': [*(c ** 2.2 for c in MATS[m]), 1], 'metallicFactor': 0, 'roughnessFactor': 1}})
            prims.append((m, {'attributes': at, 'material': len(mats) - 1}))
        j = {'asset': {'version': '2.0', 'generator': 'touge tools/car/carmesh.py'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(prims)))}],
             'nodes': [{'name': m, 'mesh': i} for i, (m, _) in enumerate(prims)], 'meshes': [{'name': m, 'primitives': [p]} for m, p in prims],
             'materials': mats, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}], 'extras': extras}
        J = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); J += b' ' * (-len(J) % 4)
        open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(buf)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(buf), 0x004E4942) + buf)
        return {m: len(L) for m, L in S.items()}
