// 開始画面「稜線」（v0.148、yas 2026-12-29）：選んだコースの高低を、画面いっぱいの1本の線で描く。左の丸 = スタート、右の点 = ゴール、スタートの上 = 信州図鑑
//   大きさは Mac 1280×720・iPhone 844×390 を基準に、画面に合わせて伸び縮みする（css の --u）。動く物は無いので、描き直すのは大きさが変わった時だけ
export const ICONS = {
  sky: '<circle cx="12" cy="13" r="4"/><path d="M12 5v1.5M5 13h1.5M17.5 13H19M7 8l1 1M17 8l-1 1M4 20h16"/>',
  ghost: '<path d="M3 15.5l1-4 3.5-3.5h7l3.5 3.5 3 1v3z" stroke-dasharray="2.2 2.4"/><circle cx="7.5" cy="16" r="1.8"/><circle cx="16.5" cy="16" r="1.8"/>',
  lesson: '<path d="M6 20C6 12 18 14 18 5"/><path d="M15 8l3-3.4L21 8"/><circle cx="6" cy="20" r="1.2"/>',
  replay: '<path d="M5 12a7 7 0 1 0 2.4-5.3M5 4.500V8h3.600"/><path d="M10.5 9.500v5l4-2.500z"/>',
  rank: '<path d="M4 20v-6h5v6M9.500 20V8h5v12M15 20v-8.500h5V20"/>',
  zukan: '<path d="M12 20c-7-3-7-11 0-16 7 5 7 13 0 16zM12 20V10M12 14l3-2.500M12 12l-2.500-2"/>',
  set: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h7M15 17h5"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="13" cy="17" r="2"/>',
  full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  start: '<path d="M8.500 6L18 12l-9.500 6z" fill="currentColor"/>',
  apple: '<path d="M12 8c-2-2-7-1-7 4 0 4 3 8 5 8 1 0 1-.5 2-.5s1 .5 2 .5c2 0 5-4 5-8 0-5-5-6-7-4zM12 8c0-2 1-4 3-4"/>',
};
export const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;

export class Ridge {
  // course = 今のコース、ta = 計測（スタートとゴールの位置）
  constructor(el, course, ta) {
    this.el = el; this.svg = el.querySelector('#ridge'); this.start = el.querySelector('#startBtn'); this.zukan = el.querySelector('#tZukan');
    const L = ta.loop ? ta.lapLen : ta.sFinish - ta.sStart, N = 180, a = course.lineStart, b = ta.loop ? a + course.lapN * (course.reverse ? -1 : 1) : course.lineFinish, Y = [];
    for (let k = 0; k <= N; k++) { const i = Math.round(a + (b - a) * k / N); Y.push(course.py[ta.loop ? ((i % course.lapN) + course.lapN) % course.lapN : Math.max(0, Math.min(course.n - 1, i))]); }
    this.Y = Y; this.len = L; this.key = '';
    this.draw(); addEventListener('resize', () => this.draw());
  }
  get label() { return this.len < 995 ? `${Math.round(this.len)}m` : `${(this.len / 1000).toFixed(1)}km`; }
  draw() {
    const W = innerWidth, H = innerHeight, cs = getComputedStyle(this.el), il = parseFloat(cs.paddingLeft) || 0, ir = parseFloat(cs.paddingRight) || 0, key = [W, H, il, ir].join(); if (key === this.key || !W || !H) return; this.key = key;
    const ph = H <= 480, u = Math.max(ph ? 0.8 : 0.72, ph ? Math.min(W / 844, H / 390) : Math.min(W / 1280, H / 720)), S = this.el.style;
    const L = Math.max((ph ? 34 : 60) * u, il + 8), R = Math.max((ph ? 34 : 60) * u, ir + 8);
    S.setProperty('--u', u + 'px'); S.setProperty('--L', L + 'px'); S.setProperty('--R', R + 'px');
    const r = (ph ? 32 : 46) * u, x0 = L + (ph ? 48 : 60) * u, x1 = W - R - (ph ? 34 : 50) * u, y0 = H - (ph ? 112 : 160) * u, y1 = y0 - H * (ph ? 0.145 : 0.13);
    const lo = Math.min(...this.Y), k = (y0 - y1) / Math.max(25, Math.max(...this.Y) - lo), P = this.Y.map((y, i) => [x0 + (x1 - x0) * i / (this.Y.length - 1), y0 - (y - lo) * k]), s = P[0], e = P[P.length - 1];
    const d = P.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
    // ゴールの長さの字：線が左から上がって来る時は下、下がって来る時は上に置く
    const up = P[P.length - 12][1] > e[1] - 2 ? 1 : 0, below = up && !ph || (ph && e[1] < y0 - 20 * u), ty = below ? e[1] + (ph ? 20 : 30) * u : e[1] - (ph ? 11 : 18) * u;
    this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    this.svg.innerHTML = `<path d="M0 ${s[1]}L${d}L${W} ${e[1]}V${H}H0Z" fill="rgba(24,24,24,.46)" stroke="none"/><path d="M0 ${s[1]}H${s[0]}M${e[0]} ${e[1]}H${W}" opacity=".35"/><path d="M${d}" stroke-width="2"/><circle cx="${e[0]}" cy="${e[1]}" r="${5 * Math.min(1, u)}" fill="#fff" stroke="none"/><text x="${e[0]}" y="${ty}" font-size="${(ph ? 13 : 17) * u}">${this.label}</text>`;
    const put = (el, x, y, q) => { el.style.left = x - q + 'px'; el.style.top = y - q + 'px'; el.style.height = q * 2 + 'px'; };
    put(this.start, s[0], s[1], r); this.start.style.width = r * 2 + 'px';
    // 図鑑の丸：スタートの丸の上。右の名前が線と重ならない高さまで上げる
    const rz = (ph ? 21 : 32) * u, xe = s[0] + rz + (ph ? 100 : 150) * u, top = Math.min(...P.filter((p) => p[0] <= xe).map((p) => p[1]));
    put(this.zukan, s[0], Math.min(s[1] - r - rz - (ph ? 6 : 16) * u, top - (ph ? 18 : 28) * u), rz);
  }
}
