// 結果画面「稜線に刻む」（v0.150、yas 2026-12-29）：走った道の高低の線に、区間ごとの速い・遅いを色で残し、出会った生きものを出会った場所に立てる
import { fitBox } from './settings.js';
const N = 240;
export class ResultRidge {
  constructor(el, course, ta) { this.el = el; this.course = course; this.ta = ta; this.o = null; addEventListener('resize', () => { if (this.o && el.classList.contains('open')) this.draw(); }); }
  // 今の向きでの高低（周回コースは、走った周の数だけ続ける）
  prof() {
    const C = this.course, T = this.ta, a = C.lineStart, b = T.loop ? a + C.lapN * T.laps * (C.reverse ? -1 : 1) : C.lineFinish, Y = [];
    for (let k = 0; k <= N; k++) { const i = Math.round(a + (b - a) * k / N); Y.push(C.py[T.loop ? ((i % C.lapN) + C.lapN) % C.lapN : Math.max(0, Math.min(C.n - 1, i))]); }
    return Y;
  }
  // o: { segs: [{ to = 終わりの割合, name, time, diff（文字）, cls }], cards: [{ f = 出会った割合, make() = 絵と名前のボタンを作る }]（並べたい順） }。戻り値 = 線の上に立てた枚数
  draw(o = this.o) {
    this.o = o; const { W, H, u, ph, L, R } = fitBox(this.el), box = this.el.querySelector('#rsRidge'), tab = this.el.querySelector('#rsTable'), list = this.el.querySelector('#rsWildList');
    const x0 = L + (ph ? 6 : 10) * u, x1 = W - R - (ph ? 6 : 10) * u, y0 = H - (ph ? 128 : 220) * u, hh = (ph ? 56 : 116) * u, Y = this.prof(), lo = Math.min(...Y), k = hh / Math.max(25, Math.max(...Y) - lo);
    const P = Y.map((y, i) => [x0 + (x1 - x0) * i / N, y0 - (y - lo) * k]), p = (a, b) => P.slice(a, b + 1).map((e) => e[0].toFixed(1) + ' ' + e[1].toFixed(1)).join('L'), dot = (e, r, c) => `<circle cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="${(r * u).toFixed(1)}" class="${c}"/>`;
    let g = `<path d="M0 ${P[0][1]}L${p(0, N)}L${W} ${P[N][1]}V${H}H0Z" class="gnd"/><path d="M0 ${P[0][1]}H${x0}M${x1} ${P[N][1]}H${W}" opacity=".35"/>`, a = 0; tab.innerHTML = '';
    o.segs.forEach((s, i) => {
      const b = i === o.segs.length - 1 ? N : Math.max(a + 1, Math.round(s.to * N)), y = Math.max(...P.slice(a, b + 1).map((e) => e[1])), last = b === N;
      g += `<path d="M${p(a, b)}" class="ln ${s.cls}"/>` + (last ? '' : dot(P[b], ph ? 2.5 : 3.5, 'en'));
      const e = document.createElement('div'); e.className = 'rsSeg'; e.style.cssText = `left:${(P[a][0] + P[b][0]) / 2}px;top:${y + (ph ? 6 : 14) * u}px`; e.innerHTML = `${s.diff ? `<b class="${s.cls}">${s.diff}</b>` : ''}<span>${s.time}</span>${s.name ? `<small>${s.name}</small>` : ''}`; tab.append(e); a = b;
    });
    g += dot(P[0], ph ? 4 : 6, 'st') + dot(P[N], ph ? 4 : 6, 'en');
    // 出会い：先に並んでいる物（初めて・めずらしい物）から場所を取る。同じ所に重なる物は出さず（右上の「出会った生きもの」から全部見られる）、少しの重なりは左右へずらす
    const w = (ph ? 58 : 104) * u, gap = w * 1.12, lim0 = L + w / 2, lim1 = W - R - w / 2, use = [];
    for (const c of o.cards) { const x = x0 + (x1 - x0) * Math.max(0, Math.min(1, c.f)); if (use.length < 9 && use.every((q) => Math.abs(q.x - x) > gap * 0.55)) use.push({ c, x, t: Math.max(lim0, Math.min(lim1, x)) }); }
    use.sort((q, r) => q.x - r.x);
    for (let n = 0; n < 200; n++) for (let i = 0; i < use.length; i++) { const q = use[i], r = use[i + 1], d = r ? gap - (r.t - q.t) : 0; if (d > 0.1) { q.t -= d / 2; r.t += d / 2; } q.t = Math.max(lim0, Math.min(lim1, q.t)); }
    list.innerHTML = '';
    for (const { c, x, t } of use) {
      const q = P[Math.round((x - x0) / (x1 - x0) * N)], i0 = Math.max(0, Math.round((t - w / 2 - x0) / (x1 - x0) * N)), i1 = Math.min(N, Math.round((t + w / 2 - x0) / (x1 - x0) * N)), top = Math.min(q[1], ...P.slice(i0, i1 + 1).map((e) => e[1])) - (ph ? 64 : 120) * u, foot = top + w * 0.615 + (ph ? 17 : 26) * u;
      c.el ||= c.make(); c.el.style.cssText = `left:${t - w / 2}px;top:${top}px;width:${w}px`; list.append(c.el); g += `<path d="M${t.toFixed(1)} ${foot.toFixed(1)}L${x.toFixed(1)} ${q[1].toFixed(1)}" class="pin"/>`;
    }
    box.setAttribute('viewBox', `0 0 ${W} ${H}`); box.innerHTML = g; return use.length;
  }
}
