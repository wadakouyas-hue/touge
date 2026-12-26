# 長野道 姨捨SA⇔更埴IC：コースにつながる「ほかの道」（town.py から使う）
#   A 下り本線の手前（姨捨SA の前）  B 上り本線の先（姨捨SA の前）  C 下り本線の先（更埴IC の東）  D 上り本線の手前（更埴IC の東）
#   E 料金所→下り本線（外回りの輪）  F 上り本線→料金所  G 下り本線→姨捨SA  H 姨捨SA→上り本線
# どの道も、先に作った道と重なる所は削って、となり合わせの1枚の舗装に見えるようにする。形と白線は航空写真で読んだ点から、
# 高さは、となりの道に合わせ、離れた所は標高データから（橋の先は同じ勾配で延ばす）[推]
import math, numpy as np
from scipy.ndimage import gaussian_filter1d as gs
from scipy.spatial import cKDTree
from shapely.geometry import LineString
from shapely.ops import unary_union
from shapely import contains_xy
LW, RW = 3.5, 3.3   # 車線の幅、分かれ道の半幅
sm = lambda u: (lambda v: v * v * (3 - 2 * v))(np.clip(u, 0, 1))
class X: pass

def frame(P):
    t = np.gradient(P, axis=0); t /= np.hypot(*t.T)[:, None]; return np.stack([-t[:, 1], t[:, 0]], 1)   # 右向き
def poly(P, w):  # 点ごとに幅の違う道の形
    n = frame(P); L, R = P - n * (w / 2)[:, None], P + n * (w / 2)[:, None]; G = []
    for i in range(0, len(P) - 1, 10):
        j = min(len(P), i + 11); 
        if j - i > 1: G.append(LineString(P[i:j]).buffer(1e-3)); from shapely.geometry import Polygon; G[-1] = Polygon(np.vstack([L[i:j], R[i:j][::-1]])).buffer(.02)
    return unary_union(G)
def fine(P, sig=5):
    from scipy.interpolate import PchipInterpolator as I
    P = np.array(P, float); d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; t = np.arange(0, d[-1], 2.0); Q = np.stack([I(d, P[:, k])(t) for k in (0, 1)], 1)
    return np.stack([gs(Q[:, k], sig / 2, mode='nearest') for k in (0, 1)], 1)

def build(R, ground, trace):
    dn, up = R['down'], R['up']; out = {}; paint = []; poles = []
    def lat(P, n, Q):  # Q の各点から見た…ではなく、P の各点の横断方向に、線 Q が通る位置（右＋）
        t = cKDTree(Q); d, j = t.query(P); v = Q[j] - P; return v[:, 0] * n[:, 0] + v[:, 1] * n[:, 1], d, j
    main = lambda r: np.where(r.ref >= 0)[0]
    seg = lambda r, a, b: poly(r.P[max(0, a):b, :2], r.P[max(0, a):b, 3])
    m0, m1 = main(dn)[[0, -1]]; u0, u1 = main(up)[[0, -1]]
    # ---- 本線の続き。D = 2車線の境の線（進む向き）。左 5.4・右 4.4 のうち、コースの舗装と重ならない所だけ ----
    def mainline(name, r, k0, k1, course, idx, wide):
        DF, sF = r.DF, r.sF; q = np.where((sF >= min(k0, k1)) & (sF <= max(k0, k1)))[0]; P = DF[q]; n = frame(P); O = np.arange(-13, 6, .1)
        g = P[:, None] + n[:, None] * O[None, :, None]; hit = contains_xy(course, g[..., 0], g[..., 1]); L = np.full(len(P), -5.4); edge = np.full(len(P), np.nan)
        for i in range(len(P)):
            h = np.where(hit[i])[0]
            if len(h): edge[i] = O[h[-1]] + .1; L[i] = edge[i] if edge[i] > -7.2 else -5.4
        ok = (4.4 - L) > .5; run = max(np.split(np.where(ok)[0], np.where(np.diff(np.where(ok)[0]) > 1)[0] + 1), key=len); a, b = run[0], run[-1] + 1
        x = X(); x.name = name; x.off = (L[a:b] + 4.4) / 2; x.w = 4.4 - L[a:b]; x.D = P[a:b]; x.nD = n[a:b]; x.s = sF[q][a:b]; x.P = x.D + x.nD * x.off[:, None]; x.edge = edge[a:b]
        y = np.full(b - a, np.nan); d, j = cKDTree(r.P[idx, :2]).query(x.P); c = ~np.isnan(x.edge) & (d < 9); y[c] = r.P[np.arange(len(r.P))[idx][j[c]], 2]
        k = np.where(c)[0]; rev = k[0] > 5   # rev: 手前の側（合流する前）
        e = k[0] if rev else k[-1]; ii = np.arange(len(r.P))[idx][j[e]]; sl = (r.P[min(r.n - 1, ii + 60), 2] - r.P[max(0, ii - 10), 2]) / (r.S[min(r.n - 1, ii + 60)] - r.S[max(0, ii - 10)]) if rev else (r.P[ii, 2] - r.P[ii - 60, 2]) / (r.S[ii] - r.S[ii - 60])
        dd = np.arange(b - a) * 2.0; w = np.where(np.isnan(y))[0]; y[w] = y[e] + (dd[w] - dd[e]) * np.clip(sl, -.045, .045); x.y = gs(y, 6, mode='nearest'); x.kind = np.zeros(b - a, int); x.sl = sl; out[name] = x; return x
    A = mainline('A', dn, 8430, 9262 + 140, seg(dn, m0 - 180, m0 + 90), slice(m0 - 180, m0 + 90), 0)
    B = mainline('B', up, 9158 + 140, 8430, seg(up, u1 - 90, u1 + 180), slice(u1 - 90, u1 + 180), 0)
    C = mainline('C', dn, 20316 - 140, 20610, seg(dn, m1 - 90, m1 + 60), slice(m1 - 90, m1 + 60), 0)
    D = mainline('D', up, 20610, 20212 - 140, seg(up, u0 - 60, u0 + 90), slice(u0 - 60, u0 + 90), 0)
    # 高さ：橋の先は、下りと上りの本線を同じ高さへ寄せる
    for p, q in ((A, B), (C, D)):
        d, j = cKDTree(q.P).query(p.P); m = .5 * sm((d < 40) * 1.0)
        far = lambda x: gs(np.isnan(x.edge) * 1.0, 25, mode='nearest')
        t = (q.y[j] + p.y) / 2; py = p.y + (t - p.y) * far(p); d2, j2 = cKDTree(p.P).query(q.P); t2 = (p.y[j2] + q.y) / 2; q.y = q.y + (t2 - q.y) * far(q); p.y = py
    # ---- 分かれ道：pts = 航空写真で読んだ中心、tip = ゼブラの細い端（ここから先は本線のすぐ左に並ぶ）、tail = 並ぶ長さ ----
    def ramp(name, pts, M, tip, tail, inward, avoid, near):
        P = fine(pts); n = M.nD; sg = 1 if inward else -1   # inward: 本線へ入る道（合流）
        k = int(np.hypot(*(M.D - tip).T).argmin()); d = np.arange(len(M.D)) * 2.0; along = (d - d[k]) * sg   # 正 = 並んで走る側
        o = np.where(along < tail, -5.8, -5.8 + 6.2 * sm((along - tail) / 70)); Q = M.D + n * o[:, None]
        j = int(np.hypot(*(P - tip).T).argmin()); c = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
        free = P[:j - 24] if inward else P[j + 24:]; join = Q[(along >= 0) & (along < tail + 60)]
        T = np.vstack([free, join]) if inward else np.vstack([join, free]); T = fine(T[::4], 9); n2 = frame(T); O = np.arange(-RW, RW + .05, .1)
        g = T[:, None] + n2[:, None] * O[None, :, None]; hit = contains_xy(avoid, g[..., 0], g[..., 1]); L = np.full(len(T), -RW); Rr = np.full(len(T), RW)
        for i in range(len(T)):
            f = np.where(~hit[i])[0]
            if not len(f): L[i] = 1; Rr[i] = 1; continue
            r = max(np.split(f, np.where(np.diff(f) > 1)[0] + 1), key=len); L[i], Rr[i] = O[r[0]], O[r[-1]]
        ok = np.where(Rr - L > .5)[0]; run = max(np.split(ok, np.where(np.diff(ok) > 1)[0] + 1), key=len); a, b = run[0], run[-1] + 1
        x = X(); x.name = name; x.T = T[a:b]; x.nT = n2[a:b]; x.L = L[a:b]; x.Rr = Rr[a:b]; x.w = x.Rr - x.L; x.P = x.T + x.nT * ((x.L + x.Rr) / 2)[:, None]; x.kind = np.zeros(b - a, int); x.D = None
        z = np.array([ground(*p) for p in x.P]); y = gs(z, 12, mode='nearest'); W = np.zeros(len(y)); Y = y.copy()
        for q in near:   # 近くを並ぶ道の高さに合わせる（上を渡る橋・下をくぐる道は除く）
            QP, Qy, Qw, thr = q; e, i = cKDTree(QP).query(x.P); w = np.clip((Qw[i] / 2 + x.w / 2 + 9 - e) / 7, 0, 1) * (abs(Qy[i] - y) < thr); u = w > W; Y[u] = Qy[i][u]; W[u] = w[u]
        W2 = np.clip(gs(W, 10, mode='nearest') * 1.6, 0, 1) * (W > 0) + 0; f = np.where(W > .6)[0]
        if len(f): Y = np.interp(np.arange(len(Y)), f, Y[f]); e = np.abs(np.arange(len(Y))[:, None] - f[None]).min(1); W2 = 1 - sm((e - 3) / 45)
        x.y = gs(y + (Y - y) * W2, 5, mode='nearest'); out[name] = x; return x
    pc = lambda r, a, b, t=4: (r.P[max(0, a):b, :2], r.P[max(0, a):b, 2], r.P[max(0, a):b, 3], t); px_ = lambda x, t=12: (x.P, x.y, x.w, t)
    pol = lambda x: poly(x.P, x.w); f9 = lambda L: [(3000 + (a - 108) / 3.578, -6300 + (b - 287) / 3.578) for a, b in L]; s9 = lambda L: [(-70 + a / 5, -40 + b / 5) for a, b in L]
    E = ramp('E', f9([(387, 1080), (391, 1000), (392, 850), (393, 700), (397, 600), (401, 500), (408, 430), (425, 360), (450, 300), (485, 250), (530, 215), (580, 195), (640, 187), (700, 190), (755, 210), (800, 245), (835, 295), (860, 350), (885, 405), (915, 470), (955, 530), (1010, 575), (1075, 600), (1150, 612), (1230, 622), (1310, 632), (1400, 640), (1500, 644), (1600, 646)]), C, np.array(f9([(1500, 655)])[0]), 180, True,
             unary_union([seg(dn, m1, dn.n), pol(C)]), [pc(dn, m1 + 20, dn.n), px_(C)])
    F = ramp('F', f9([(1600, 782), (1500, 780), (1300, 775), (1150, 768), (1030, 758), (880, 745), (780, 737), (700, 735), (620, 745), (550, 775), (500, 825), (465, 890), (448, 960), (441, 1040), (438, 1085)]), D, np.array(f9([(1300, 762)])[0]), 180, False, unary_union([seg(dn, m1 + 60, dn.n), seg(up, 0, u0), pol(D)]), [pc(dn, dn.n - 160, dn.n), px_(D)])
    G = ramp('G', s9([(1000, 1310), (870, 1130), (800, 1010), (720, 880), (655, 760), (610, 645), (570, 560), (520, 470), (470, 380), (430, 292)]), A, np.array(s9([(810, 1015)])[0]), 110, False, unary_union([pol(A)]), [px_(A, 60)])
    H_ = ramp('H', s9([(832, 330), (815, 400), (806, 470), (812, 560), (838, 690), (872, 800), (930, 925), (1000, 1050), (1080, 1190), (1200, 1390)]), B, np.array(s9([(855, 800)])[0]), 300, True, unary_union([pol(B)]), [px_(B, 60)])
    # ---- 橋（地面より高い所）。向きをそろえて、点ごとに ----
    for x in out.values():
        z = np.array([ground(*p) for p in x.P]); h = x.y - z; b = h > (3.2 if x.D is not None else 4.5); b = gs(b.astype(float), 5, mode='nearest') > .5; x.kind[b] = 1
        if x.name in 'EF': x.kind[:] = 0
        if x.name in 'AB': b0 = x.P[:, 1] > 96; x.kind[:] = 0; x.kind[b0] = 1
        if x.name in 'GH': x.kind[:] = 0; x.kind[x.P[:, 1] > 96] = 1
        trace.append('  %s 点 %d 幅 %.1f〜%.1f 高さ %.0f→%.0f 地面との差 %.1f〜%.1f 橋 %d 勾配 %.1f%%' % (x.name, len(x.P), x.w.min(), x.w.max(), x.y[0], x.y[-1], h.min(), h.max(), int(x.kind.sum()), abs(np.gradient(x.y) / 2).max() * 100))
    # ---- 白線：コースの側の、分かれ目の線を消す（描き直す）----
    def clear(r, a, b):
        for i in range(max(0, a), min(r.n, b)):
            hw = r.P[i, 3] / 2; ln = r.lane[i]
            if ln != ln: continue
            q = r.lines[i]; q[0] = round(float(ln), 2) if abs(ln) < hw - .1 else None; q[2] = round(float(ln + LW), 2) if ln + LW <= hw - .3 else None
    clear(dn, m0 - 5, m0 + 90); clear(dn, m1 - 90, m1 + 5); clear(up, u0 - 5, u0 + 90); clear(up, u1 - 90, u1 + 5)
    # ---- 分かれ目：ゼブラ（白い V、先が車の来る側）・両側の線・太い破線・赤いポール・矢印 ----
    def gore(M, left, sg, S_y=None):
        # M: 本線の D・n（進む向き）、left(i) = 左の道の舗装の左の端の、D からの位置。ゼブラは、左の道の右の線（left + 5.65）と本線の左の線（−3.5）の間
        Pd, n = M; rl = left + 5.65; gw = -LW - rl; m = np.where((gw > .15) & (gw < 3.6))[0]
        if not len(m): return
        m = max(np.split(m, np.where(np.diff(m) > 2)[0] + 1), key=len); a, b = m[0], m[-1]; pt = lambda k, o: (lambda i, u: (Pd[i] * (1 - u) + Pd[min(len(Pd) - 1, i + 1)] * u) + n[i] * o)(int(np.clip(math.floor(k), 0, len(Pd) - 1)), k - math.floor(k)); at = lambda A_, k: float(np.interp(k, np.arange(len(A_)), A_))
        r2 = lambda p: [round(float(v), 2) for v in p]; line = lambda o0, i0, i1, w, k=0: paint.append([k, w] + [v for i in range(i0, i1 + 1) if np.isfinite(at(o0, i)) for v in r2(pt(i, at(o0, i)))])
        line(rl, a, b, .2); line(np.full(len(Pd), -LW), a, b, .2)
        k = a + .6
        while k < b - .2:   # ピッチ 1.6m、腕の角度 45°
            w = at(gw, k); c = at(rl, k) + w / 2; h = w / 2 - .12
            if h > .15: 
                for e in (-1, 1): p = [pt(k, c), pt(k + h / 2, c + e * h), pt(k + h / 2 + .3, c + e * h), pt(k + .3, c)]; paint.append([1, 0] + [v for q in p for v in r2(q)])
            k += .8
        wide, thin = (a, b) if gw[a] > gw[b] else (b, a); st = 1 if thin > wide else -1
        for i in range(wide, thin, 2 * st):
            if at(gw, i) > .5: p = pt(i, at(rl, i) + min(.35, at(gw, i) / 2)); poles.append(r2(p) + [0])
        p = pt(wide, at(rl, wide) + at(gw, wide) / 2); poles.append(r2(p) + [1]); return a, b, wide, thin
    def from_course(M, r, i0, i1):  # 本線の続き M の座標で見た、コースの左の端
        o, d, j = lat(M.DF_, M.nF_, r.P[i0:i1, :2]); return np.where(d < 14, o - r.P[i0:i1, 3][j] / 2, np.nan)
    def full(r, a, b):
        q = np.where((r.sF >= min(a, b)) & (r.sF <= max(a, b)))[0]; x = X(); x.DF_ = r.DF[q]; x.nF_ = frame(x.DF_); return x
    info = {}
    for nm, r, a, b, i0, i1 in (('下り合流', dn, 9180, 9420, m0 - 90, m0 + 130), ('上り分流', up, 9330, 9080, u1 - 130, u1 + 90), ('下り分流', dn, 20180, 20400, m1 - 130, m1 + 60), ('上り合流', up, 20300, 20030, u0 - 60, u0 + 130)):
        M = full(r, a, b); info[nm] = gore((M.DF_, M.nF_), np.nan_to_num(from_course(M, r, i0, i1), nan=-99), 1)
    for nm, x, M in (('E', E, C), ('F', F, D), ('G', G, A), ('H', H_, B)):
        o, d, j = lat(M.D, M.nD, x.T); info[nm] = gore((M.D, M.nD), np.where(d < 14, o - RW, -99), 1)
    trace.append('  分かれ目 ' + str({k: v and tuple(int(q) * 2 for q in v) for k, v in info.items()}))
    # ---- ほかの道の白線 [境, 左, 右]（コースの lines と同じ形）----
    for x in out.values():
        x.lines = []
        for i in range(len(x.P)):
            h = x.w[i] / 2; f = lambda o: round(float(o), 2) if abs(o) < h - .1 else None
            if x.D is not None: x.lines.append([f(-x.off[i]), f(-LW - x.off[i]) if np.isnan(x.edge[i]) else None, f(LW - x.off[i])])
            else: c = (x.L[i] + x.Rr[i]) / 2; x.lines.append([None, f(-RW + .95 - c), f(RW - .95 - c) if x.Rr[i] > RW - .15 else None])
    # 並んで走る車線との間の太い破線（6m おき）
    for x, M in ((E, C), (F, D), (G, A), (H_, B)):
        o, d, j = lat(M.D, M.nD, x.T)
        for i in range(0, len(M.D) - 2, 7):
            if all(d[k] < 7 and abs(o[k] + 5.8) < .25 for k in range(i, i + 3)): paint.append([0, .44] + [round(float(v), 2) for k in range(i, i + 3) for v in M.D[k] - M.nD[k] * LW])
    return out, paint, poles
