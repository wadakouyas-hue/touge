# 車ごとの数字（cars.py）から車体を組み立てる。
# 線（横の並び 0〜12）: 0 床の中心, 1 床の端, 2 すそ, 3〜6 ドア, 7 肩の線, 8 窓の下, 9 屋根のふち（窓の上）, 10 屋根・前窓の端, 11 中間, 12 中心
import numpy as np
from shapely.geometry import LineString
from carmesh import Mesh, refine

F = lambda pts: (lambda x: np.interp(x, [p[0] for p in pts], [p[1] for p in pts]))
FR = (0, 0, .13, .28, .47, .68, .89)              # 床から肩の線の下までの、線 0〜6 の高さの割合
KW = (0, .815, .978, .973, .987, 1, 1)            # その線の幅の割合


class Car:
    """c に入れる物（mm）:
    L W WB AF(前の車軸) RA(タイヤハウスの半径) R(タイヤの半径) gc(床の高さ)
    top[(d,h)] 中心の屋根の線 / crease belt[(d,h)] 肩と窓の下 / wbody wbelt[(d,w)] / roofw[(d,w)] 屋根のふちの幅 / hoodw[(d,w)]
    nose[8つの(h,off)] 前の顔の縦の形 / plan[(w,off)] 上から見た前の丸み / hs ボンネットの先の d / h0 幅いっぱいになる d
    cowl header: ((端 d,h,w), (中心 d,h)) 前窓の下と上 / cd 屋根のふちが中心より低い量（[(d,量)] でもよい） / ltop 視点の高さに使う上の線（ボンネットを別の立体で足した車）
    細かく作る車（v0.69、156 GTA から）: jn = 線の間を割る数（なめらかな曲線）、sculpt(d,h,w) → (d,h,w) = 細かくした点を動かして張り出し・段・くぼみを付ける、hbv = 肩の線に沿ってドアの線を上げ下げする
    後ろ: roofend d。箱形は tail[9つの(h,off)]、段つきは rtop rbase（後ろ窓の上と下）deckw tail[8つの(h,off)] ds（ふたの端から後端まで） endw eb（ふたの後ろの角の幅の割合と、丸みの割合） ef（ボンネットの先の丸みの割合） dropr（ふたの角の下がり） open（幌を開けた車。cabin() も呼ぶ） bow bowc（前後の窓のふくらみ mm と、中央だけに掛ける倍率）。 planr[(w,off)]"""

    def __init__(s, c):
        s.c = c; g = c.get; s.top = F(c['top']); s.crease = F(c['crease']); s.belt = F(c['belt'])
        s.wb = F(c['wbody']); s.wbelt = F(c['wbelt']); s.roofw = F(c['roofw']); s.hoodw = F(c['hoodw'])
        plan, planr = F(c['plan']), F(c['planr']); hw = c['W'] / 2; L = c['L']; gc = c['gc']
        hb = min(s.crease(np.linspace(c['h0'], L - c['h1'], 30))) - 35
        kw = g('kw', KW)
        hv = (lambda d: s.crease(d) - 35) if g('hbv') else (lambda d: hb)
        side = lambda d: [(d, gc + f * (hv(d) - gc), s.wb(d) * k) for f, k in zip(FR, kw)] + [(d, s.crease(d), s.wb(d) * g('kc', .993)), (d, s.belt(d), s.wbelt(d))]
        A = np.array; P = []; s.hard = []
        cS, cC = c['cowl']; hS, hC = c['header']
        # --- 前の顔 ---
        tilt = g('tilt', .62)
        zt = lambda d, w: s.top(d - plan(w) * tilt) - g('crown', 14) * (w / 600)**2
        ws = [0, .355 * hw, .613 * hw, .826 * hw, .932 * hw]; hs = c['hs']; room = cC[0] - hs
        for w, f in zip(ws, (0, .055, .15, .27, .40)):
            b = plan(w); hc = hs + f * min(room, 760); q = []
            for j, (h, off) in enumerate(c['nose']):
                q.append((b + off * (1 - (.6 * w / hw if j > 5 else 0)), h, w * (0 if j == 0 else .93 if j == 1 else 1 - g('lean', .03) * max(0, j - 5) / 2)))
            e = hs + b * g('ef', .68); we = w * .955; q.append((e, zt(e, we), we))
            for k in (.22, .5, .77): d_, w_ = e + (hc - e) * k, we * (1 - k); q.append((d_, zt(d_, w_), w_))
            q.append((hc, s.top(hc), 0)); P.append(q)
        h1c = hs + .40 * min(room, 760)
        H = np.linspace(c['h0'], cS[0] - (cS[0] - c['h0']) / 4.5, g('nh', 4))
        for i, d in enumerate(H):
            dc = h1c + (cC[0] - h1c) * (i + 1) / (len(H) + .8); hh = s.top(min(d, dc + 60)) - g('crown', 14)
            P.append(side(d) + [(d, (s.belt(d) + hh) / 2 + 5, (s.wbelt(d) + s.hoodw(d)) / 2), (d, hh, s.hoodw(d)), ((d + dc) / 2, (hh + s.top(dc)) / 2 + 6, s.hoodw(d) * .5), (dc, s.top(dc), 0)])
        # --- 窓（前と、段つきの後ろ）---
        def glass(a0, b0, a1, b1, w0, w1):
            for t in (0, 1 / 3, 2 / 3, 1):
                bow = A([0, g('bow', 26) * np.sin(np.pi * t), 0])
                a = A(a0) * (1 - t) + A(a1) * t + bow; b = A([b0[0], b0[1], 0]) * (1 - t) + A([b1[0], b1[1], 0]) * t + bow * g('bowc', 1)
                m = a * .3 + b * .7; m[2] = a[2] * .55; m[1] = (a[1] + b[1]) / 2 + 6; r = w0 * (1 - t) + w1 * t; d = a[0]
                P.append(side(d) + [(d, max(a[1] - 12, s.belt(d) + 22), min(a[2] + r, s.wbelt(d) - 8)), tuple(a), tuple(m), tuple(b)])
        s.hard.append(len(P)); i0 = len(P); gw = g('gw', (40, 68)); glass(cS, cC, hS, hC, *gw); s.hard.append(len(P) - 1); s.ws = [(i0, len(P) - 1)]
        cdf = g('cd', 78); cdf = F(cdf) if isinstance(cdf, list) else (lambda v: (lambda d: v))(cdf); notch = 'rbase' in c
        d0, d1 = hS[0], (c['rtop'][0][0] if notch else c['roofend'])
        for d in np.linspace(d0, d1, g('nr', 6) + 2)[1:-1 if notch else None]:
            r = s.roofw(d); cd = cdf(d); P.append(side(d) + [(d, s.top(d) - cd, r), (d, s.top(d) - cd * .33, r - 48), (d, s.top(d) - 6, (r - 48) * .55), (d, s.top(d), 0)])
        hr = L - c['h1']
        if notch:
            (rS, rC), (bS, bC) = c['rtop'], c['rbase']; i0 = len(P); glass(rS, rC, bS, bC, *gw[::-1]); s.hard += [i0, len(P) - 1]; s.ws.append((i0, len(P) - 1))
            dw = c['deckw']; de = L - c['ds']; room = de - bC[0]; h1c = de - .40 * min(room, 760)
            H = np.linspace(bS[0], hr, g('nd', 3) + 1)[1:]
            for i, d in enumerate(H):
                dc = bC[0] + (h1c - bC[0]) * (i + 1) / (len(H) + .3); hh = s.top(max(d, dc - 60)) - g('crownr', 12)
                P.append(side(d) + [(d, (s.belt(d) + hh) / 2 + 4, (s.wbelt(d) + dw) / 2), (d, hh, dw), ((d + dc) / 2, (hh + s.top(dc)) / 2 + 4, dw * .5), (dc, s.top(dc), 0)])
            zr = lambda d, w: s.top(d + planr(w) * tilt) - g('crownr', 12) * (w / 600)**2
            for w, f in zip(ws[::-1], (.40, .27, .15, .055, 0)):
                b = planr(w); hc = de - f * min(room, 760); q = []; lo = g('dropr', 0) * (w / hw)**4
                for j, (h, off) in enumerate(c['tail']):
                    q.append((L - b - off, h - (lo if j > 6 else 0), w * (0 if j == 0 else .93 if j == 1 else 1 - g('leanr', .02) * max(0, j - 5) / 2)))
                e = de - b * g('eb', .85); we = w * g('endw', .96); q.append((e, zr(e, we) - lo, we))
                for k in (.22, .5, .77): d_, w_ = e + (hc - e) * k, we * (1 - k); q.append((d_, zr(d_, w_) - lo * (1 - k)**3, w_))
                q.append((hc, s.top(hc), 0)); P.append(q)
        else:
            s.hard.append(len(P) - 1); dt = c['roofend']; r = s.roofw(dt); T = c['tail']; ht = s.top(dt); cd = cdf(dt)
            for w, k, kd in zip(ws[::-1], (.99, .92, .7, .42, 0), (12, 30, 42, 48, 50)):
                b = planr(w); q = []
                for j, (h, off) in enumerate(T):
                    q.append((L - b * (1 if j < 6 else .92 if j == 6 else .8 if j == 7 else .6) - off, h, w * (g('tw')[j] if g('tw') else 0 if j == 0 else .93 if j == 1 else 1 - g('leanr', .055) * max(0, j - 6))))
                q += [(dt + kd + 30, ht - cd * .75, r * k), (dt + kd, ht - cd * .33, (r - 48) * k), (dt + kd, ht - 8, (r - 48) * .55 * k), (dt + kd, ht - 2, 0)]; P.append(q)
        s.P = P = refine(np.array(P, float), 3, hard=s.hard); s.m = Mesh()
        inw = lambda i, j: j >= 10 and any(a * 3 <= i < b * 3 for a, b in s.ws)
        def mat(i, j):
            if g('open'):  # 幌を開けた車：前窓より後ろの屋根・横の窓・後ろの窓を作らない（室内は cabin()）
                a, b, e = s.ws[0][0] * 3, s.ws[0][1] * 3, s.ws[1][1] * 3
                if (b <= i < e and j >= 8) or (a <= i < b and j == 8): return None
                if a <= i < b and j >= 9: return 'dark' if j == 9 else 'clear'
            return 'glass' if inw(i, j) else 'dark' if j == 0 else 'body'
        if g('jn'):  # 線の間も割って、sculpt で細かい形を付ける
            n = g('jn'); X = np.swapaxes(refine(np.swapaxes(P, 0, 1), n, hard=(0, 1, 8, 9, 10)), 0, 1); X[..., 2] = np.maximum(X[..., 2], 0); X[:, 0, 2] = X[:, -1, 2] = 0
            if g('sculpt'): X = np.stack(g('sculpt')(*np.moveaxis(X, -1, 0)), -1)
            s.m.grid(X, lambda i, j: mat(i, j // n)); s.P = P = X[:, ::n]; s.Q = X[:, n:8 * n + 1]
        else: s.m.grid(P, mat)
        # 屋根のふちの高さ（横の窓の上の線）
        k = [(p[9][0], p[9][1]) for p in P if cS[0] - 5 <= p[5][0] <= hr + 5]; s.cant = F(sorted(k))

    def width(s, d, h):
        """横から見た (d,h) での車体の幅"""
        P = s.P; x = P[:, 5, 0]; n = len(P); k = [i for i in range(n) if P[i, 5, 2] > s.c['W'] * .3]
        Q = getattr(s, 'Q', P[:, 1:9]); w = [np.interp(h, Q[i, :, 1], Q[i, :, 2]) for i in k]
        return float(np.interp(d, x[k], w))

    side_ = staticmethod(lambda c, n: c[2] > 380)

    def window(s, a, b, lo=14, up=12, tail=(), mat='glass', top0=None):
        """横の窓：窓の下の線の少し上から、屋根のふちの少し下まで。a,b = 前後の下の端、tail = 後ろの形（上から下へ）、top0 = 上の辺が始まる d"""
        t0 = a if top0 is None else top0; e = tail[0][0] if len(tail) else b
        X = np.linspace(t0, e, 16); Y = np.linspace(a, b, 10)
        s.m.paint('side', [(d, max(s.cant(d) - up, s.belt(d) + lo + 1)) for d in X] + list(tail) + [(d, s.belt(d) + lo) for d in Y[::-1]], mat, s.side_)

    def cabin(s, d0, d1, floor=300, seat=(2040, 330), top=1000, wheel=(1430, 330, 760), stripe=None):
        """幌を開けた車の室内：内張り・床・ダッシュボード・座席2つ・ハンドル（右）・前窓の上の枠。seat = (背もたれの前の d, 中心の w)、top = 頭の高さ"""
        m = s.m; X = np.linspace(d0, d1, 9); W = lambda d: s.wbelt(d) - 62; f = lambda *p: m.face(*p)
        for a, b in zip(X, X[1:]):
            f([(a, s.belt(a), s.wbelt(a) + 1), (b, s.belt(b), s.wbelt(b) + 1), (b, s.belt(b) + 4, W(b)), (a, s.belt(a) + 4, W(a))], (0, 1, 0), 'dark')
            f([(a, s.belt(a) + 4, W(a)), (b, s.belt(b) + 4, W(b)), (b, floor, W(b)), (a, floor, W(a))], (0, 0, -1), 'trim')
        f([(d0, floor, 0), (d1, floor, 0), (d1, floor, W(d1)), (d0, floor, W(d0))], (0, 1, 0), 'dark')
        f([(d1, floor, 0), (d1, floor, W(d1)), (d1, s.belt(d1) + 4, W(d1)), (d1, s.belt(d1) + 40, 0)], (-1, 0, 0), 'dark')
        h = s.belt(d0); m.solid([(d0 - 40, h - 160, 0), (d0 - 40, h + 34, 0), (d0 + 190, h + 40, 0), (d0 + 270, h - 20, 0), (d0 + 230, h - 200, 0)], [(d0 - 20, h - 160, W(d0)), (d0 - 20, h + 6, W(d0)), (d0 + 170, h + 12, W(d0) - 5), (d0 + 250, h - 40, W(d0) - 5), (d0 + 210, h - 200, W(d0) - 5)], 'in_dark')
        sd, sw = seat; hw = 215
        sec = [(floor + 90, -150, hw - 10, 150), (floor + 260, -105, hw, 130), (top - 230, -25, hw - 12, 110), (top - 170, -10, 135, 95), (top - 60, 0, 125, 85), (top, 12, 70, 60)]
        for (h0, o0, w0, t0), (h1, o1, w1, t1) in zip(sec, sec[1:]):
            m.solid([(sd + o0, h0, sw - w0), (sd + o0 - 20, h0, sw), (sd + o0, h0, sw + w0), (sd + o0 + t0, h0, sw + w0 * .9), (sd + o0 + t0, h0, sw - w0 * .9)], [(sd + o1, h1, sw - w1), (sd + o1 - 20, h1, sw), (sd + o1, h1, sw + w1), (sd + o1 + t1, h1, sw + w1 * .9), (sd + o1 + t1, h1, sw - w1 * .9)], 'in_trim', 'seat')
        m.solid([(sd - 560, floor + 60, sw - hw), (sd - 560, floor + 150, sw - hw), (sd - 100, floor + 120, sw - hw), (sd - 100, floor, sw - hw)], [(sd - 560, floor + 60, sw + hw), (sd - 560, floor + 150, sw + hw), (sd - 100, floor + 120, sw + hw), (sd - 100, floor, sw + hw)], 'in_trim', 'seat')
        if stripe:  # しま模様の座席
            for q in stripe: m.paint('front', q, 'in_lens', src=('in_trim',), tag='seat', nmin=.3)
        d, w, h = wheel[0], wheel[1], wheel[2]; A = np.linspace(0, 2 * np.pi, 15); t = lambda a, r: (d + np.sin(a) * r * .42, h + np.sin(a) * r * .9, w + np.cos(a) * r)
        for a, b in zip(A, A[1:]): m.solid([t(a, 172), t(a, 200), (t(a, 186)[0] + 24, *t(a, 186)[1:])], [t(b, 172), t(b, 200), (t(b, 186)[0] + 24, *t(b, 186)[1:])], 'in_dark', 'right')
        m.solid([(d, h - 12, w - 172), (d, h + 14, w - 172), (d + 18, h, w - 172)], [(d, h - 12, w + 172), (d, h + 14, w + 172), (d + 18, h, w + 172)], 'in_dark', 'right')
        hS, hC = s.c['header']; cS = s.c['cowl'][0]  # 前窓の柱（内側からも見えるように厚みを付ける）
        m.solid([(cS[0] - 8, cS[1] - 15, cS[2] - 34), (cS[0] - 8, cS[1] - 15, cS[2] + 6), (cS[0] + 50, cS[1] - 15, cS[2] + 6), (cS[0] + 50, cS[1] - 15, cS[2] - 34)], [(hS[0] - 8, hS[1] + 4, hS[2] - 30), (hS[0] - 8, hS[1] + 4, hS[2] + 4), (hS[0] + 40, hS[1] + 4, hS[2] + 4), (hS[0] + 40, hS[1] + 4, hS[2] - 30)], 'in_dark')
        m.solid([(hC[0] - 22, hC[1] - 30, 0), (hC[0] - 22, hC[1] + 14, 0), (hC[0] + 55, hC[1] + 14, 0), (hC[0] + 55, hC[1] - 30, 0)], [(hS[0] - 18, hS[1] - 36, hS[2] + 14), (hS[0] - 18, hS[1] + 14, hS[2]), (hS[0] + 55, hS[1] + 12, hS[2]), (hS[0] + 55, hS[1] - 36, hS[2] + 14)], 'in_dark')
        m.box((hC[0] + 30, hC[0] + 55), (hC[1] - 118, hC[1] - 62), (0, 118), 'dark')

    def cowlplate(s, dd=190, dh=45):
        """運転席から見て、ボンネットの後ろの端とダッシュボードの間に向こうが見えないようにする黒い板"""
        R = s.P[s.ws[0][0] * 3][9:13]
        for a, b in zip(R, R[1:]): s.m.face([a, b, (b[0] + dd, b[1] - dh, b[2]), (a[0] + dd, a[1] - dh, a[2])], (0, 1, 0), 'dark')

    def pillar(s, b, t, w=60, mat='dark'):
        """窓の柱。b,t = 下と上の d"""
        s.m.paint('side', [(b - w / 2, s.belt(b) + 5), (t - w / 2, s.cant(t) - 4), (t + w / 2, s.cant(t) - 4), (b + w / 2, s.belt(b) + 5)], mat, s.side_, src=('glass',))

    def line(s, pts, w=11, mat='trim', view='side', only=None, src=('body',)):
        g = LineString(pts).buffer(w / 2, cap_style='flat', join_style='mitre')
        s.m.paint(view, list(g.exterior.coords), mat, only or s.side_, src=src)

    def door(s, a, b, h0, a1=None, b1=None, rear_arch=False):
        """ドアのすき間。a,b = 前後の d（窓の下の高さで）、h0 = 下の高さ"""
        a1 = a if a1 is None else a1; b1 = b if b1 is None else b1; m = (s.belt(a) + h0) / 2
        s.line([(a, s.belt(a) + 4), (a - 6, m), (a1, h0 + 50), (a1 + 26, h0), (b1 - 30, h0), (b1, h0 + 60), (b + 8, m + 60), (b, s.belt(b) + 4)])

    def front(s, pts, mat, src=('body',), depth=None, nmin=.05):
        d = depth or s.c['h0'] + 260; s.m.paint('front', pts, mat, lambda c, n: c[0] < d, src=src, nmin=nmin)

    def rear(s, pts, mat, src=('body',), depth=None, nmin=.12):
        d = s.c['L'] - (depth or 700); s.m.paint('rear', pts, mat, lambda c, n: c[0] > d, src=src, nmin=nmin)

    def backglass(s, pts, mat='glass'):
        """箱形の後ろの窓。角の面は塗らない"""
        s.rear(pts, mat, nmin=.4)

    def sidep(s, pts, mat, src=('body',), nmin=.05): s.m.paint('side', pts, mat, s.side_, src=src, nmin=nmin)

    def arches(s, lip=10, mat='body', rear=None, **kw):
        c = s.c
        for k, x in enumerate((c["AF"], c["AF"] + c["WB"])):
            if x > c["L"]: continue  # トラックの荷台の下は切り抜かない
            n0 = len(s.m.t); s.m.arch(x, c['R'], c['RA'] if not (k and rear) else rear, 560 * c['W'] / 1695, s.width, lip=lip, **kw)
            if mat != 'body': s.m.t = [(T, mat if g == 'arch' and i >= n0 - 0 and m == 'body' else m, g) for i, (T, m, g) in enumerate(s.m.t)]

    def mirror(s, d, h, w=None, size=1.0, mat='body', glass='glass'):
        """ドアミラー。d,h = 前の下のあたり、w = 付け根の横の位置"""
        w = w or s.width(d, h) - 25; z = size
        def q(o, x0, x1, h0, h1, c=.28):
            a, b = (x1 - x0) * c, (h1 - h0) * c
            return [(d + x * z, h + y * z, w + o * z) for x, y in ((x0 + a, h0), (x1 - a * .3, h0), (x1, h0 + b), (x1, h1 - b), (x1 - a * .3, h1), (x0 + a, h1), (x0, h1 - b), (x0, h0 + b))]
        Q = [q(40, 28, 130, 12, 90), q(72, 0, 138, 0, 106), q(167, 14, 138, 14, 118), q(200, 50, 132, 40, 104)]
        for a, b in zip(Q, Q[1:]): s.m.solid(a, b, mat)
        f = lambda x: [(d + x * z, h + y * z, w + o * z) for o, y in ((57, 15), (172, 24), (170, 106), (57, 90))]
        s.m.solid(f(139), f(142), glass)
        s.m.solid([(d + x, h + y, w - 40) for x, y in ((10, -28), (100, -28), (100, 14), (10, 14))], [(d + x, h + y, w + 72 * z) for x, y in ((25, 2), (115, 2), (115, 40), (25, 40))], 'dark')

    def egg(s, C, mat='body', n=12, tag='part'):
        """丸みのある部品。C = [(w, 中心 d, 中心 h, 半径 d, 半径 h)] の輪を順につなぐ"""
        O = lambda c: [(c[1] + c[3] * np.cos(a), c[2] + c[4] * np.sin(a), c[0]) for a in np.linspace(0, 2 * np.pi, n + 1)[:-1]]
        for a, b in zip(C, C[1:]): s.m.solid(O(a), O(b), mat, tag)

    def strip(s, L, depth, mat, tag='part'):
        """太さのある帯。L = [(外の点, 内の点)] の列（それぞれ d,h,w）、depth = 奥行き（d の向き）"""
        D = np.array([depth, 0, 0])
        for (a, b), (c, e) in zip(L, L[1:]): a, b, c, e = (np.array(p, float) for p in (a, b, c, e)); s.m.solid([a, b, b + D, a + D], [c, e, e + D, c + D], mat, tag)

    def handle(s, d, h, ln=150, mat='body'):
        w = s.width(d + ln / 2, h); s.m.box((d, d + ln), (h, h + 42), (w - 12, w + 14), mat); s.m.box((d + 12, d + ln - 20), (h - 9, h), (w - 12, w + 9), 'trim')

    def pipe(s, w, h, r, d1=None, side='part', ln=260, mat='metal'):
        d1 = d1 or s.c['L'] - 25; O = lambda d, r: [(d, h + r * np.sin(a), w + r * np.cos(a)) for a in np.linspace(0, 2 * np.pi, 11)[:-1]]
        s.m.solid(O(d1 - ln, r * .95), O(d1, r), mat, side); s.m.solid(O(d1 - 1, r * .8), O(d1 + 3, r * .8), 'dark', side)

    def wing(s, secs, mat='body'):
        """羽。secs = [(w, d前, d後, h前, h後, 厚み)] を中心から外へつなぐ"""
        Q = [[(d0, h0, w), (d1, h1, w), (d1 - 5, h1 - th, w), (d0 + (d1 - d0) * .35, h0 - th, w), (d0, h0 - th * .6, w)] for w, d0, d1, h0, h1, th in secs]
        for a, b in zip(Q, Q[1:]): s.m.solid(a, b, mat)

    def roof(s, mat, d0=0, d1=9e9, up=20, pillars=True):
        """屋根（窓より上）の色を変える"""
        base = (lambda d: s.belt(d) + up) if pillars else (lambda d: s.cant(d) - up); X = np.linspace(max(d0, 0), min(d1, s.c['L']), 40)
        s.m.paint('side', [(d, base(d)) for d in X] + [(X[-1], 3000), (X[0], 3000)], mat, None, nmin=.12)
        s.m.t = [(T, mat if g == 'shell' and m == 'body' and d0 < T[:, 0].mean() < d1 and T[:, 1].mean() > s.cant(T[:, 0].mean()) - 5 and abs(np.cross(T[1] - T[0], T[2] - T[0])[2]) <= .12 * np.linalg.norm(np.cross(T[1] - T[0], T[2] - T[0])) else m, g) for T, m, g in s.m.t]

    def pillars(s, d0, d1, mat='trim'):
        """窓の柱だけを黒くする（屋根は車体の色のまま）"""
        X = np.linspace(d0, d1, 24); s.m.paint('side', [(d, s.belt(d) + 14) for d in X] + [(d, max(s.cant(d) - 10, s.belt(d) + 15)) for d in X[::-1]], mat, s.side_)

    def skirt(s, h, mat='trim', d0=0, d1=9e9):
        """すその黒い樹脂。h = 高さ"""
        a, b = max(d0, -9), min(d1, 9999)
        s.m.paint('side', [(a, 0), (b, 0), (b, h), (a, h)], mat, None, nmin=.3)
        for v in ('front', 'rear'): s.m.paint(v, [(-9, 0), (1500, 0), (1500, h), (-9, h)], mat, lambda c, n: a <= c[0] <= b, nmin=.02)

    def fr(s, *q, mat='lens', src=('body',)):
        s.front(list(q), mat, src)

    def plate(s, h, d='rear', w=165, hh=165):
        (s.rear if d == 'rear' else s.front)([(-1, h), (w, h), (w, h + hh), (-1, h + hh)], 'plate', src=('body', 'dark', 'glass', 'trim', 'metal'))

    def look(s, bed=None):
        """運転席・ボンネット視点と室内の位置に使う、横の輪郭と窓（m）。bed = 荷台の (始まり, 終わり, 高さ)"""
        c = s.c; q = lambda p: [[round(float(v) / 1000, 3) for v in x] for x in p]; L = c['L']; e = c['rbase'][0][0] if 'rbase' in c else c['roofend']; X = np.linspace(c['header'][0][0], e, 5)
        tail = [(bed[0], bed[2]), (bed[1], bed[2]), (bed[1], c['gc'])] if bed else [(L, c['gc'])]
        return {'profile': q([(0, c['gc']), (15, c['nose'][4][0])] + [(d, (F(c['ltop']) if 'ltop' in c else s.top)(d)) for d in np.linspace(c['hs'], L - 40, 20)] + tail),
                'glass': q([c['cowl'][0][:2]] + [(d, s.cant(d)) for d in X] + [(d, s.belt(d) + 14) for d in X[::-1]])}

    def save(s, path, note):
        c = s.c; return s.m.save(path, c['WB'], c['AF'], {'source': note})


def round_(W, d, k=(0, .037, .125, .30, .60, 1)):
    """上から見た前後の丸み。d = 幅いっぱいになるまでの長さ"""
    return [(q * W / 2, d * f) for q, f in zip((0, .355, .613, .826, .932, 1), k)]


def circ(x, y, r, n=12, k=1): return [(x + r * np.cos(a), y + r * k * np.sin(a)) for a in np.linspace(0, 2 * np.pi, n + 1)[:-1]]
