// iPhone の画面の配置（v0.73、yas 2026-12-25）：操作とマップなどの位置・大きさ・透け具合を自分で変える
// 元の配置は css のまま。変えた分だけを、画面の幅・高さに対する割合のずれ（x, y = %）・倍率 k・透過 t で持ち、css の translate / scale / opacity で重ねる
// → 画面の大きさが違う端末でも崩れにくい。リプレイ中とレクチャー中は元の配置（css の body.replaying）
const ITEMS = [ // sel 対象、name 画面に出す名前、t 元の透過、max 透過の上限（操作する物は消せない）、ctl 操作する物（元から薄い）、wide 幅だけを変えられる物の元の幅 vw（v0.151、yas 2026-12-30。保存は w = 倍率）
  { id: 'steer', sel: '#tSteer', name: 'ハンドル', t: 0.75, max: 0.9, ctl: true },
  { id: 'brake', sel: '#tBrake', name: 'ブレーキ', t: 0.75, max: 0.9, ctl: true, wide: 12 },
  { id: 'accel', sel: '#tAccel', name: 'アクセル', t: 0.75, max: 0.9, ctl: true, wide: 12 },
  { id: 'hand', sel: '#tHand', name: 'サイドブレーキ', t: 0.6, max: 0.9, ctl: true },
  { id: 'btns', sel: '#touch .tbtns', name: 'ボタン', t: 0, max: 0.8 },
  { id: 'smode', sel: '#sBtn', name: 'Sモード', t: 0, max: 0.8 },
  { id: 'menu', sel: '#menuBtn', name: '設定', t: 0, max: 0.7 },
  { id: 'time', sel: '#tl', name: 'タイム', t: 0, max: 1 },
  { id: 'diff', sel: '#tl2', name: 'ベストとの差', t: 0, max: 1 },
  { id: 'map', sel: '#minimap', name: '全体のマップ', t: 0.1, max: 1 },
  { id: 'near', sel: '#minimapNear', name: '車のまわりのマップ', t: 0.1, max: 1 },
  { id: 'prof', sel: '#profile', name: '高低図', t: 0, max: 1 },
  { id: 'bar', sel: '#bar, #meter', name: 'メーター', t: 0, max: 1 },
  { id: 'tires', sel: '#gpanel', name: 'タイヤと G', t: 0.15, max: 1 },
  { id: 'lens', sel: '#lens', name: 'メーターと地図', t: 0, max: 1 },
  { id: 'lensT', sel: '#lensT', name: 'タイムと差', t: 0, max: 1 },
];
const KMIN = 0.5, KMAX = 2, WMIN = 0.4, WMAX = 2.5, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), num = (v, d) => (Number.isFinite(v) ? v : d);

export class TouchLayout {
  /** get() → 保存してある配置、put(配置) = 保存、touch = TouchControls、modes = { get(), set(v) } ハンドルの種類 */
  constructor({ get, put, touch, modes }) {
    this.get = get; this.put = put; this.touch = touch; this.modes = modes; this.editing = false;
    this.data = structuredClone(get() || {});
    this.items = ITEMS.map((o) => ({ ...o, els: [...document.querySelectorAll(o.sel)] }));
    addEventListener('resize', () => this.apply());
    this.apply(); this.keep();
  }
  // 別のアプリから戻った時や、縦と横を変えた時の守り（v0.108、yas 2026-12-26「アクセルとブレーキが無くなる時がある」）
  //   iPhone は、画面の大きさが決まりきる前に resize を1回だけ知らせることがある。その途中の大きさで「画面の外に出ない」計算をすると、ペダルが画面の外へ動いたまま残る
  //   → 戻ってから2.5秒のあいだに何度か測り直し、その後も1秒に1回、ペダルとハンドルが画面の中にあるかを見る（外にあれば置き直す）
  keep() {
    let W = innerWidth, H = innerHeight;
    const check = () => {
      if (document.hidden) return;
      if (scrollX || scrollY) scrollTo(0, 0); // 固定した画面がずれて残るのを戻す
      if (innerWidth !== W || innerHeight !== H) { W = innerWidth; H = innerHeight; dispatchEvent(new Event('resize')); } // 知らせが来なかった大きさの変化（絵の大きさも直る）
      else if (!this.editing && this.items.some((o) => o.ctl && this.out(o))) this.apply();
    };
    const again = () => { for (const t of [0, 100, 300, 700, 1400, 2500]) setTimeout(() => { check(); if (!this.editing) this.apply(); }, t); };
    addEventListener('orientationchange', again); addEventListener('pageshow', again); window.visualViewport?.addEventListener('resize', again);
    document.addEventListener('visibilitychange', () => { this.touch.release(); if (!document.hidden) again(); });
    setInterval(check, 1000);
  }
  // 画面から 2px より多くはみ出しているか
  out(o) { const r = this.el(o)?.getBoundingClientRect(); return !!r && r.width > 0 && (r.left < -2 || r.top < -2 || r.right > innerWidth + 2 || r.bottom > innerHeight + 2); }
  key(o) { const m = this.touch.mode; return !o.ctl ? o.id : o.id === 'steer' ? `${m}.steer` : m === 'tilt' ? `tilt.${o.id}` : o.id; } // 傾きだけはブレーキが左なので、ペダルを別に覚える
  val(o) {
    const d = this.data[this.key(o)] || {}, big = o.id === 'steer' && this.touch.mode !== 'swipe'; // 回るハンドルは、絵が分かるように少し濃く
    return { x: num(d.x, 0), y: num(d.y, 0), k: clamp(num(d.k, 1), KMIN, KMAX), w: clamp(num(d.w, 1), WMIN, WMAX), t: clamp(num(d.t, big ? 0.5 : o.t), 0, o.max) };
  }
  set(o, v) { this.data[this.key(o)] = { ...this.val(o), ...v }; this.applyOne(o); }
  el(o) { return o.els.find((e) => e.offsetParent !== null || e.getClientRects().length) || null; }

  applyOne(o) {
    const v = this.val(o), saved = !!this.data[this.key(o)];
    const put = (x, y) => { for (const e of o.els) { e.style.translate = saved ? `${x.toFixed(2)}vw ${y.toFixed(2)}vh` : ''; e.style.scale = saved ? v.k : ''; if (o.wide) e.style.width = saved ? (o.wide * v.w).toFixed(2) + 'vw' : ''; e.style.opacity = saved || o.ctl ? (1 - v.t).toFixed(2) : ''; } };
    put(v.x, v.y);
    // 画面の外へ出ないように戻す（保存した時と違う大きさの画面でも、押せなくならないように）
    const e = (saved || o.ctl) && this.el(o); if (!e) return;
    const r = e.getBoundingClientRect(); if (!r.width) return;
    const fix = (a, b, L) => (b - a > L ? (L - a - b) / 2 : a < 0 ? -a : b > L ? L - b : 0);
    const dx = fix(r.left, r.right, innerWidth), dy = fix(r.top, r.bottom, innerHeight);
    if (dx || dy) { v.x += dx / innerWidth * 100; v.y += dy / innerHeight * 100; if (saved) put(v.x, v.y); else for (const q of o.els) q.style.translate = `${dx.toFixed(1)}px ${dy.toFixed(1)}px`; if (saved && this.editing) this.data[this.key(o)] = v; }
  }
  apply() { for (const o of this.items) this.applyOne(o); if (this.editing) this.sync(); }

  // 大きさを変える時は、真ん中の位置を動かさない
  zoom(o, k, w = this.val(o).w) {
    const e = this.el(o); if (!e) return; const c = (r) => [r.left + r.width / 2, r.top + r.height / 2];
    const [x0, y0] = c(e.getBoundingClientRect()), v = this.val(o); k = clamp(k, KMIN, KMAX); w = clamp(w, WMIN, WMAX);
    this.data[this.key(o)] = { ...v, k, w }; for (const q of o.els) { q.style.scale = k; if (o.wide) q.style.width = o.wide * w + 'vw'; q.style.translate = `${v.x}vw ${v.y}vh`; }
    const [x1, y1] = c(e.getBoundingClientRect());
    this.set(o, { x: v.x + (x0 - x1) / innerWidth * 100, y: v.y + (y0 - y1) / innerHeight * 100, k, w });
  }

  // ---------- 編集の画面 ----------
  edit(done) {
    if (this.editing) return;
    this.editing = true; this.held = false; this.done = done; this.before = structuredClone(this.data);
    this.wasTitle = document.body.classList.contains('titling'); document.body.classList.remove('titling'); document.body.classList.add('laying');
    this.shown = this.touch.root.style.display; this.touch.root.style.display = 'block';
    const root = this.root = document.createElement('div'); root.id = 'layEd';
    root.innerHTML = `<div id="layPanel"><div class="layHead"><b id="layName"></b><small>枠を指で動かす。2本の指で大きさ。この板もここを持って動かせます</small></div>
      <label><span>大きさ</span><input id="layK" type="range" min="${KMIN * 100}" max="${KMAX * 100}" step="1"><i id="layKv"></i></label>
      <label id="layWRow"><span>幅</span><input id="layW" type="range" min="${WMIN * 100}" max="${WMAX * 100}" step="1"><i id="layWv"></i></label>
      <label><span>透過</span><input id="layT" type="range" min="0" max="100" step="1"><i id="layTv"></i></label>
      <label><span>操作方法</span><select id="layMode"></select></label>
      <div class="layBtns"><button id="layOne">これを元に戻す</button><button id="layAll">全部元に戻す</button><button id="layNo">やめる</button><button id="layOk" class="hot">保存する</button></div></div>`;
    document.body.appendChild(root);
    const $ = (id) => root.querySelector('#' + id); this.$ = $; this.boxes = new Map();
    for (const o of this.items) {
      const b = document.createElement('div'); b.className = 'layBox'; b.innerHTML = `<span>${o.name}</span>`; root.insertBefore(b, $('layPanel')); this.boxes.set(o, b);
      const pts = new Map(); let pinch = null; // 触っている指
      b.onpointerdown = (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); this.select(o); root.classList.add('moving'); if (pts.size === 2) pinch = { d: dist(pts), k: this.val(o).k }; };
      b.onpointermove = (e) => {
        const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1], v = this.val(o); p[0] = e.clientX; p[1] = e.clientY;
        this.set(o, { x: v.x + dx / pts.size / innerWidth * 100, y: v.y + dy / pts.size / innerHeight * 100 });
        if (pts.size === 2 && pinch) this.zoom(o, pinch.k * dist(pts) / Math.max(20, pinch.d));
        this.sync();
      };
      b.onpointerup = b.onpointercancel = (e) => { pts.delete(e.pointerId); pinch = null; if (!pts.size) { root.classList.remove('moving'); this.dodge(); } };
    }
    // 2本目の指が枠の外でも、選んだ物の大きさを変えられる
    const out = new Map(); let op = null;
    root.onpointerdown = (e) => { if (e.target !== root) return; out.set(e.pointerId, [e.clientX, e.clientY]); if (out.size === 2) op = { d: dist(out), k: this.val(this.sel).k }; };
    root.onpointermove = (e) => { const p = out.get(e.pointerId); if (!p) return; p[0] = e.clientX; p[1] = e.clientY; if (op && out.size === 2) { this.zoom(this.sel, op.k * dist(out) / Math.max(20, op.d)); this.sync(); } };
    root.onpointerup = root.onpointercancel = (e) => { out.delete(e.pointerId); op = null; };
    // 操作の板は、見出しを持って動かせる
    const h = root.querySelector('.layHead'), P = $('layPanel'); let g = null;
    h.onpointerdown = (e) => { const r = P.getBoundingClientRect(); g = [e.clientX - r.left, e.clientY - r.top]; this.held = true; h.setPointerCapture(e.pointerId); };
    h.onpointermove = (e) => { if (!g) return; const r = P.getBoundingClientRect(); P.style.transform = 'none'; P.style.left = clamp(e.clientX - g[0], 0, innerWidth - r.width) + 'px'; P.style.top = clamp(e.clientY - g[1], 0, innerHeight - r.height) + 'px'; };
    h.onpointerup = h.onpointercancel = () => (g = null);
    $('layK').oninput = (e) => { this.zoom(this.sel, e.target.value / 100); this.sync(); };
    $('layW').oninput = (e) => { this.zoom(this.sel, this.val(this.sel).k, e.target.value / 100); this.sync(); };
    $('layT').oninput = (e) => { this.set(this.sel, { t: Math.min(this.sel.max, e.target.value / 100) }); this.sync(); };
    $('layMode').innerHTML = this.modes.html; $('layMode').value = this.modes.get(); $('layMode').onchange = (e) => { this.modes.set(e.target.value); this.apply(); if (!this.el(this.sel)) this.select(this.items[2]); };
    $('layOne').onclick = () => { delete this.data[this.key(this.sel)]; this.applyOne(this.sel); this.sync(); };
    $('layAll').onclick = () => { this.data = {}; this.apply(); };
    $('layNo').onclick = () => { this.data = this.before; this.close(); };
    $('layOk').onclick = () => { this.put(structuredClone(this.data)); this.close(); };
    this.apply(); this.select(this.el(this.items[0]) ? this.items[0] : this.items[2]);
  }
  close() {
    this.editing = false; this.root.remove(); document.body.classList.remove('laying');
    if (this.wasTitle) document.body.classList.add('titling');
    this.touch.root.style.display = this.shown; this.apply(); this.done?.();
  }
  // 選んだ物が板の下に隠れたら、板を左・真ん中・右のうち重なりの少ない所へよける（自分で動かした後はそのまま）
  dodge() {
    if (this.held) return;
    const P = this.$('layPanel'), p = P.getBoundingClientRect(), r = this.el(this.sel).getBoundingClientRect(), W = innerWidth, T = (innerHeight - p.height) / 2;
    const over = (x) => Math.max(0, Math.min(x + p.width, r.right) - Math.max(x, r.left)) * Math.max(0, Math.min(T + p.height, r.bottom) - Math.max(T, r.top));
    const x = [p.left, (W - p.width) / 2, 6, W - p.width - 6].reduce((a, b) => (over(b) < over(a) - 1 ? b : a));
    Object.assign(P.style, { transform: 'none', left: x + 'px', top: T + 'px' });
  }
  select(o) { this.sel = o; this.sync(); }
  sync() {
    const { $, sel } = this; if (!sel) return;
    for (const [o, b] of this.boxes) {
      const e = this.el(o); b.style.display = e ? '' : 'none'; if (!e) continue;
      const r = e.getBoundingClientRect(); Object.assign(b.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', zIndex: o === sel ? 9e4 : 5e4 - Math.round(Math.min(4e4, r.width * r.height / 10)) }); // 小さい物・選んだ物を上に
      b.classList.toggle('on', o === sel);
    }
    const v = this.val(sel); $('layName').textContent = sel.name;
    $('layK').value = Math.round(v.k * 100); $('layKv').textContent = Math.round(v.k * 100) + '%';
    $('layWRow').style.display = sel.wide ? '' : 'none'; $('layW').value = Math.round(v.w * 100); $('layWv').textContent = Math.round(v.w * 100) + '%';
    $('layT').max = sel.max * 100; $('layT').value = Math.round(v.t * 100); $('layTv').textContent = v.t >= 1 ? '見えない' : Math.round(v.t * 100) + '%';
  }
}
const dist = (m) => { const [a, b] = [...m.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
