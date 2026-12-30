// 新しい走行画面（v0.147、yas 2026-12-29）。下の中央に、回転計・車の周りマップ・速度計を1枚にまとめ、上の中央にタイムと差を出す。見本と決めた経緯は UI案/v0.6_決定/
// 軽くするため：動かない物（ガラス・目盛り）は前もって1枚に描いておく。ぼかしは使わない。タイムの字は変わった時だけ書く
import * as THREE from '../../vendor/three.module.js';
import { paceNotes, nextNote, arrow } from './pacenotes.js';
// 背景のグレーに青みを入れない（yas 2026-12-29）
const P = Math.PI, TAU = P * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
const WHITE = [255, 255, 255], INK = [24, 24, 24], MINT = [150, 240, 205], AQUA = [168, 226, 250], GOLD = [255, 220, 140], CORAL = [255, 122, 108], LILAC = [196, 184, 255], SLOW = [255, 150, 136];
const STAR = [WHITE, WHITE, AQUA, GOLD, CORAL, LILAC]; // めずらしさ ★〜★★★・極まれ・超激レア
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const ramp = (S, v) => { let i = 0; while (i < S.length - 2 && v > S[i + 1][0]) i++; const k = clamp((v - S[i][0]) / (S[i + 1][0] - S[i][0]), 0, 1); return S[i][1].map((q, j) => Math.round(mix(q, S[i + 1][1][j], k))); };
const table = (S, a, b, n, al) => Array.from({ length: n + 1 }, (_, i) => rgba(ramp(S, a + (b - a) * i / n), al));
// 色は前もって表にする。道 = 今の速さ ÷ カーブに合う速さ（横 0.5G で計算 [推]）、タイヤの中 = グリップの使い具合、枠 = 適温との差（℃）[推]
const ROAD = table([[1.06, WHITE], [1.22, [255, 222, 120]], [1.45, [255, 164, 88]], [1.75, [255, 98, 84]]], 1, 1.8, 16, 0.95), roadCol = (r) => clamp(Math.round((r - 1) / 0.05), 0, 16);
const GRIP = table([[0.7, AQUA], [0.9, GOLD], [1.1, CORAL]], 0.6, 1.2, 12, 0.92), gripCol = (u) => GRIP[clamp(Math.round((u - 0.6) / 0.05), 0, 12)];
const WARM = table([[-40, [96, 150, 255]], [-13, MINT], [10, MINT], [22, [255, 176, 84]], [40, [255, 84, 84]]], -40, 40, 40, 1), warmCol = (d) => WARM[clamp(Math.round((d + 40) / 2), 0, 40)];
const GLAT = 5, W = 412, H = 150, TW = 232, TH = 34; // 大きさは u = 1 の時の px
const M = 50, R = 60, OFF = M + R + 17, R0 = P * 0.75, R1 = P * 2.25, FACE = (w, px) => `${w} ${px * 0.9}px MN, NJ, sans-serif`;
const arc = (c, x, y, r, a0, a1, w, col) => { if (Math.abs(a1 - a0) < 0.004) return; c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.arc(x, y, r, a0, a1, a1 < a0); c.stroke(); };
const text = (c, t, x, y, px, w = 300, col = '#fff', al = 'center') => { c.font = FACE(w, px); c.textAlign = al; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(t, x, y); };
function glass(c, x, y, r) {
  const g = c.createRadialGradient(x, y, r * 0.2, x, y, r); g.addColorStop(0, rgba(INK, 0.42)); g.addColorStop(0.82, rgba(INK, 0.46)); g.addColorStop(1, 'rgba(92,92,92,0.44)');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.lineCap = 'round'; arc(c, x, y, r, 0, TAU, 0.7, rgba(WHITE, 0.32)); arc(c, x, y, r - 0.4, -P * 0.8, -P * 0.2, 1, rgba(WHITE, 0.6));
}
// 速度計の最大：出せそうな最高速（馬力と空気の抵抗から）を包む、きりのよい値
export function topScale(spec) {
  const kw = (spec.info?.ps || 150) * 0.7355 * 0.85, v = Math.cbrt(kw * 1000 / (0.6 * (spec.cdA || 0.7))) * 3.6 * 0.97;
  return [140, 160, 180, 200, 240, 280, 320, 360, 400].find((m) => m >= v) || 400;
}
// 画面の大きさ → 1px の大きさ
const unit = (touch) => Math.min(innerHeight / 400 * (touch ? 1 : 0.92), innerWidth / (touch ? 770 : 640));
export class LensHud {
  constructor(canvas, timeCanvas, spec, course, touch) {
    Object.assign(this, { cv: canvas, tv: timeCanvas, spec, course, touch }); this.guide = 'map'; this.met = { id: null, list: [], paint() {} }; this.g = canvas.getContext('2d'); this.t = timeCanvas.getContext('2d'); this.bg = document.createElement('canvas');
    this.rpm = this.spd = this.gx = this.gz = 0; this.head = 0; this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.pts = [];
    this.extra = spec.hybrid ? 'soc' : spec.turbo ? 'boost' : ''; this.vmax = course.hwy ? topScale(spec) : Math.min(180, topScale(spec)); // 山道では使う速さの所が細かく読めるように 180 まで
    addEventListener('resize', () => this.size()); this.size(); document.fonts?.load('300 12px MN', '0').then(() => document.fonts.load('200 12px MN', '0')).then(() => { this.setRange(); }).catch(() => {});
  }
  size() {
    const u = unit(this.touch), d = Math.min(2, devicePixelRatio || 1); this.k = u * d;
    for (const [e, w, h] of [[this.cv, W, H], [this.tv, TW, TH]]) { e.width = Math.round(w * u * d); e.height = Math.round(h * u * d); e.style.width = w * u + 'px'; e.style.height = h * u + 'px'; }
    this.setRange();
  }
  // 目盛りなどの動かない絵。回転の上限が変わった時・画面の大きさが変わった時に作り直す
  setRange() {
    const s = this.spec, m = s.meter || {}, S = s.stockEngine || s; // 赤い所は、上限が上がった分だけ動く
    this.max = Math.max(m.tachMax || Math.ceil((S.limiter + 600) / 1000), Math.ceil((s.limiter + 200) / 1000)) * 1000; this.red = (m.red || S.redline) + s.redline - S.redline; this.extra = this.spec.hybrid ? 'soc' : this.spec.turbo ? 'boost' : '';
    const b = this.bg, c = b.getContext('2d'); b.width = this.cv.width; b.height = this.cv.height; c.setTransform(this.k, 0, 0, this.k, 0, 0);
    const X = W / 2, y = H - R - 11, my = H - M - 14, dial = (x, max, step, div, red, p0, p1) => {
      const at = (t) => R0 + (R1 - R0) * t / max; glass(c, x, y, R); c.lineCap = 'butt'; if (red < max) arc(c, x, y, R - 3, at(red), R1, 2.2, rgba(CORAL, 0.85));
      c.strokeStyle = rgba(WHITE, 0.75); c.lineWidth = 0.9; c.beginPath(); const n = Math.round(max / step) * 2; for (let i = 0; i <= n; i++) { const B = at(i * step / 2), r = R - (i % 2 ? 6 : 8.5); c.moveTo(x + Math.cos(B) * (R - 2.5), y + Math.sin(B) * (R - 2.5)); c.lineTo(x + Math.cos(B) * r, y + Math.sin(B) * r); } c.stroke();
      for (let t = 0; t <= max; t += step * 2) { const B = at(t); text(c, String(t / div), x + Math.cos(B) * (R - 15.5), y + Math.sin(B) * (R - 15.5), 8, 300, rgba(WHITE, 0.78)); }
      c.lineCap = 'round'; arc(c, x, y, R + 6, p0, p1, 3.6, rgba(INK, 0.34)); arc(c, x, y, R + 6, p0, p1, 0.7, rgba(WHITE, 0.35));
    };
    dial(X - OFF, this.max, 1000, 1000, this.red, P * 0.72, P * 1.5); dial(X + OFF, this.vmax, this.vmax > 200 ? 40 : 20, 1, 1e9, P * 0.28, -P * 0.5);
    glass(c, X, my, M); arc(c, X, my, M + 4, 0, TAU, 3, rgba(INK, 0.3)); arc(c, X + OFF, y + 24, 18, 0, TAU, 0.8, rgba(WHITE, 0.5)); arc(c, X + OFF, y + 24, 9, 0, TAU, 0.6, rgba(WHITE, 0.25));
    glass(c, X - 54, my - 53, 13); if (this.extra) glass(c, X + 54, my - 53, 13);
  }
  // 真ん中の円：map = 車の周りマップ、met = この走行で出会った生きもの（案内がペースノートだけの時。v0.154、yas 2026-12-30）
  setGuide(g) { if (g === this.guide) return; this.guide = g; this.setRange(); }
  // inp = ペダル、idx = 道の番号、ghost = ゴーストの位置、diff = ベストとの差（無ければ null）
  draw(car, dt, inp, idx, ghost, diff) {
    const c = this.g, q = car.quat, X = W / 2, y = H - R - 11, my = H - M - 14, L = X - OFF, S = X + OFF, k1 = 1 - Math.exp(-dt / 0.08);
    this.rpm += (car.rpm - this.rpm) * Math.min(1, dt / 0.04); this.spd += (car.speed * 3.6 - this.spd) * Math.min(1, dt / 0.1);
    const far = this.course.pads ? 60 : clamp(60 + car.speed * 5, 80, 400); this.far = this.far ? this.far + (far - this.far) * (1 - Math.exp(-dt / 0.9)) : far; // マップに出す先の距離 m：速いほど遠くまで [推]
    this.q.copy(q).invert(); this.v.copy(car.accNG).applyQuaternion(this.q); this.gx += (-this.v.x / 9.81 - this.gx) * k1; this.gz += (-this.v.z / 9.81 - this.gz) * k1; // 体が押される向き：右カーブ = 左、加速 = 下
    const fx = -2 * (q.x * q.z + q.w * q.y), fz = -(1 - 2 * (q.x * q.x + q.y * q.y)); if (Math.hypot(fx, fz) > 0.2) this.head = Math.atan2(fx, -fz);
    if (idx !== null && idx !== undefined) this.idx = idx;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); c.drawImage(this.bg, 0, 0); c.setTransform(this.k, 0, 0, this.k, 0, 0); c.lineCap = c.lineJoin = 'round';
    this.needle(c, L, y, this.rpm / this.max, !car.range && this.rpm > this.red); this.needle(c, S, y, this.spd / this.vmax, false);
    text(c, String(Math.round(this.rpm / 50) * 50), L, y - 13, 17.5, 200); text(c, String(Math.round(this.spd)), S, y - 13, 20.5, 200);
    const br = clamp(inp.brake || 0, 0, 1), th = clamp(inp.throttle || 0, 0, 1); if (br > 0.01) arc(c, L, y, R + 6, P * 0.72, P * (0.72 + 0.78 * br), 3.6, rgba(CORAL, 1)); if (th > 0.01) arc(c, S, y, R + 6, P * 0.28, P * (0.28 - 0.78 * th), 3.6, rgba(MINT, 1));
    this.tyres(c, L, y + 25, car); this.comet(c, S, y + 24); if (this.guide === 'map') this.map(c, X, my, car, ghost, diff); else { this.wild(c, X, my, dt); this.gap(c, X, my, diff); } this.gear(c, X - 54, my - 53, car, dt, br, th); if (this.extra) this.level(c, X + 54, my - 53, car);
  }
  needle(c, x, y, v, hot) {
    const A = R0 + (R1 - R0) * clamp(v, 0, 1), X = Math.cos(A), Y = Math.sin(A), col = hot ? CORAL : WHITE; c.lineCap = 'butt'; arc(c, x, y, R - 5.5, R0, A, 6, rgba(hot ? CORAL : WHITE, 0.16)); c.lineCap = 'round';
    c.lineWidth = 2; for (const [a, b, al] of [[0.52, 0.66, 0.35], [0.64, 0.975, 1]]) { c.strokeStyle = rgba(col, al); c.beginPath(); c.moveTo(x + X * R * a, y + Y * R * a); c.lineTo(x + X * R * b, y + Y * R * b); c.stroke(); }
  }
  // 満ちるタイヤ：太さ = 荷重（v0.151、yas「大小の幅は当初ぐらいに」＝ 0.66〜1.2倍、高さは同じ。グリップの量を読みやすく）、中 = グリップの使い具合、枠の色 = 温度、前輪の向き = 切れ角
  tyres(c, x, y, car) {
    const opt = this.spec.tire.tempOpt, f0 = (this.spec.stockMass ?? this.spec.mass) * 9.81 / 4;
    for (let n = 0; n < 4; n++) {
      const w = car.wheels[n], a = 9.7 * (12 + 6.25 * clamp(w.contact ? w.load / f0 : 0, 0, 1.6)) / 18.25, h = 17.5, use = w.contact ? w.sc : 0;
      c.save(); c.translate(x + (n % 2 ? 13.2 : -13.2), y + (n > 1 ? 13.2 : -13.2)); if (n < 2) c.rotate(w.steer); c.beginPath(); c.roundRect(-a / 2, -h / 2, a, h, a * 0.36); c.fillStyle = rgba(INK, 0.42); c.fill();
      const f = h * Math.sqrt(clamp(use / 1.1, 0, 1)); if (f > 0.4) { c.save(); c.clip(); c.fillStyle = gripCol(use); c.fillRect(-a / 2, h / 2 - f, a, f); c.restore(); }
      c.lineWidth = 1.05; c.strokeStyle = warmCol(w.temp - opt); c.stroke(); c.restore();
    }
  }
  comet(c, x, y) { // G：輪のふちで 0.8G
    const m = Math.min(1, Math.hypot(this.gx, this.gz) / 0.8), a = Math.atan2(this.gz, this.gx), X = Math.cos(a), Y = Math.sin(a), r = 15.5 * m, w = 2.7;
    if (m > 0.03) { c.fillStyle = rgba(GOLD, 0.4); c.beginPath(); c.moveTo(x, y); c.lineTo(x + X * r - Y * w, y + Y * r + X * w); c.lineTo(x + X * r + Y * w, y + Y * r - X * w); c.fill(); }
    c.fillStyle = rgba(GOLD, 1); c.beginPath(); c.arc(x + X * r, y + Y * r, w, 0, TAU); c.fill();
  }
  // 車の周りマップ：道の色 = 落とす速さ、0.5km ごとの測点、ふちの輪 = ベストとの差（右回り = 速い、1秒で4分の1周）
  map(c, x, y, car, ghost, diff) {
    const C = this.course, k = M * 1.42 / this.far, oy = y + M * 0.42, cs = Math.cos(this.head), sn = Math.sin(this.head), px = car.pos.x, pz = car.pos.z, d = C.reverse ? -1 : 1, n = C.loop ? C.lapN : C.n;
    const X = (a, b) => x + ((a - px) * cs + (b - pz) * sn) * k, Y = (a, b) => oy + (-(a - px) * sn + (b - pz) * cs) * k, dot = (a, b, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(X(a, b), Y(a, b), r, 0, TAU); c.fill(); };
    c.save(); c.beginPath(); c.arc(x, y, M - 1, 0, TAU); c.clip();
    if (this.idx !== undefined) {
      const Q = this.pts, v = car.speed, mid = this.idx; let m = 0; // 点を並べる（配列は使い回す）
      const step = this.far > 220 ? 4 : 2; // 点は2mおき。広く見せる時は間を広げる
      for (let j = -Math.ceil(this.far * 0.4 / 2 / step) * step; j <= this.far * 0.6; j += step) { let i = mid + d * j; if (C.loop) i = ((i % n) + n) % n; else if (i < 0 || i >= n) continue; const o = Q[m] || (Q[m] = [0, 0, 0]); o[0] = X(C.px[i], C.pz[i]); o[1] = Y(C.px[i], C.pz[i]); o[2] = j < 0 ? -1 : roadCol(v / Math.min(60, Math.sqrt(GLAT / Math.max(1e-4, Math.abs(C.curv[i]))))); m++; }
      c.lineWidth = 5.5; for (let i = 0; i + 1 < m;) { const g = Math.max(Q[i][2], Q[i + 1][2]); let e = i + 1; while (e + 1 < m && Math.max(Q[e][2], Q[e + 1][2]) === g) e++; c.strokeStyle = g < 0 ? rgba(WHITE, 0.24) : ROAD[g]; c.lineCap = g < 0 ? 'butt' : 'round'; c.beginPath(); c.moveTo(Q[i][0], Q[i][1]); for (let j = i + 1; j <= e; j++) c.lineTo(Q[j][0], Q[j][1]); c.stroke(); i = e; }
      if (this.stations && !C.pads) for (let s = 0; s < (C.stationIdx?.length || 0); s += 5) {
        const i = C.stationIdx[s], a = X(C.px[i], C.pz[i]), b = Y(C.px[i], C.pz[i]); if (Math.hypot(a - x, b - y) > M - 5) continue;
        const i1 = Math.min(C.n - 1, i + 2), i0 = Math.max(0, i - 2), tx = X(C.px[i1], C.pz[i1]) - X(C.px[i0], C.pz[i0]), ty = Y(C.px[i1], C.pz[i1]) - Y(C.px[i0], C.pz[i0]), l = Math.hypot(tx, ty) || 1; let nx = -ty / l, ny = tx / l; if (nx * (x - a) + ny * (y - b) < 0) { nx = -nx; ny = -ny; }
        c.strokeStyle = rgba(WHITE, 1); c.lineWidth = 1.2; c.beginPath(); c.moveTo(a - nx * 6, b - ny * 6); c.lineTo(a + nx * 6, b + ny * 6); c.stroke(); if (Math.hypot(a + nx * 16 - x, b + ny * 12 - y) < M - 9) text(c, (s / 10).toFixed(1), a + nx * 16, b + ny * 12, 8.6);
      }
      if (C.pads) for (const [a, b, e] of C.data.cones) if (e === C.data.event) dot(a, b, 1.7, rgba(SLOW, 1));
      for (const [i, col] of [[C.lineFinish, CORAL], [C.lineStart, MINT]]) dot(C.px[i], C.pz[i], 3, rgba(col, 1));
    }
    if (ghost) dot(ghost.x, ghost.z, 3, rgba(LILAC, 1)); c.restore();
    c.fillStyle = rgba(WHITE, 1); c.strokeStyle = rgba(INK, 0.55); c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, oy - 8); c.lineTo(x + 5.5, oy + 6); c.lineTo(x, oy + 3); c.lineTo(x - 5.5, oy + 6); c.closePath(); c.stroke(); c.fill();
    this.gap(c, x, y, diff);
  }
  // 出会った生きもの：絵 = いちばん新しい出会い、下のふちの点 = 出会った種類（色 = めずらしさ）。絵は変わった時に1回だけ作る。met = { id, list（めずらしさの並び）, paint(cv, id) } は main.js が入れる
  wild(c, x, y, dt) {
    const S = this.met, r = M - 1.5;
    if (S.id !== this.metId) { this.metId = S.id; this.metT = 0; if (S.id) { S.paint(this.metCv ||= document.createElement('canvas'), S.id); } }
    if (!S.id) { c.fillStyle = rgba(WHITE, 0.3); for (const [a, b, p, q, t] of [[0, 5, 8.5, 7, 0], [-11.5, -4, 3.4, 4.8, -0.5], [-4.3, -10.5, 3.6, 5.2, -0.15], [4.3, -10.5, 3.6, 5.2, 0.15], [11.5, -4, 3.4, 4.8, 0.5]]) { c.beginPath(); c.ellipse(x + a, y + b, p, q, t, 0, TAU); c.fill(); } return; } // まだ出会っていない = 足あと
    this.metT = Math.min(1, this.metT + dt / 0.6); const k = 1 - (1 - this.metT) ** 3, z = r * mix(0.8, 1, k);
    c.save(); c.globalAlpha = k * 0.94; c.beginPath(); c.arc(x, y, z, 0, TAU); c.clip(); const e = this.metCv, h = e.height; c.drawImage(e, (e.width - h) / 2, 0, h, h, x - z, y - z, z * 2, z * 2); c.restore();
    const n = S.list.length, st = Math.min(0.15, 2.6 / Math.max(1, n - 1)); for (let i = 0; i < n; i++) { const a = P / 2 + ((n - 1) / 2 - i) * st; c.fillStyle = rgba(STAR[S.list[i]] || WHITE, 1); c.beginPath(); c.arc(x + Math.cos(a) * (r - 5), y + Math.sin(a) * (r - 5), S.list[i] > 2 ? 2.3 : 1.7, 0, TAU); c.fill(); }
  }
  // ふちの輪 = ベストとの差
  gap(c, x, y, diff) {
    if (diff !== null) { const e = clamp(diff, -1.95, 1.95); arc(c, x, y, M + 4, -P / 2, -P / 2 - e * P / 2, 3, rgba(e <= 0 ? MINT : CORAL, 1)); c.strokeStyle = rgba(WHITE, 0.95); c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y - M - 1.5); c.lineTo(x, y - M - 7); c.stroke(); }
  }
  // 段の数字と、上げる・下げる印。手動変速 = 変えたほうがよい時、自動変速 = 変わった時に短く出す
  gear(c, x, y, car, dt, br, th) {
    if (this.gearN !== undefined && car.gear !== this.gearN) { this.dir = car.gear > this.gearN ? 1 : -1; this.dirT = car.gear < 2 || this.gearN < 2 ? 0 : 0.7; } this.gearN = car.gear; this.dirT = Math.max(0, (this.dirT || 0) - dt);
    let s = 0; if (!car.range) { if (car.autoShift) s = this.dirT > 0 ? this.dir : 0; else if (car.gear > 1) s = this.rpm > this.red - 300 && car.gear < this.spec.gears.length - 1 ? 1 : car.gear > 2 && (th > 0.5 && this.rpm < this.red * 0.3 || br > 0.3 && this.rpm < this.red * 0.45) ? -1 : 0; }
    text(c, car.gearLabel, x, y + 0.6, 16.5); this.sign = s; if (!s) return;
    const Y = y - s * 19; c.strokeStyle = rgba(s > 0 ? CORAL : AQUA, 1); c.lineWidth = 1.8; c.beginPath(); c.moveTo(x - 6, Y + s * 2.5); c.lineTo(x, Y - s * 3); c.lineTo(x + 6, Y + s * 2.5); c.stroke();
  }
  // 右の小さな円：過給の強さ、ハイブリッドは電池の残り（稲妻 = モーターだけで走行中）
  level(c, x, y, car) {
    const el = this.extra === 'soc', v = clamp((el ? car.soc : car.boost) || 0, 0, 1), col = el ? (v < 0.25 ? CORAL : MINT) : WHITE, Y = y + 11 - 22 * v;
    c.save(); c.beginPath(); c.arc(x, y, 11, 0, TAU); c.clip(); c.fillStyle = rgba(col, 0.55); c.fillRect(x - 12, Y, 24, y + 12 - Y); c.restore(); c.lineCap = 'round'; arc(c, x, y, 15.4, R0, R0 + (R1 - R0) * v, 2.4, rgba(col, 1));
    if (el) { if (!car.hevMode) { c.fillStyle = '#fff'; c.beginPath(); for (const [a, b] of [[1.5, -7], [-4, 1], [-0.5, 1], [-1.5, 7], [4, -1.5], [0.5, -1.5]]) c.lineTo(x + a, y + b); c.fill(); } }
    else { c.strokeStyle = '#fff'; c.lineWidth = 1.1; c.beginPath(); for (let i = 0; i < 3; i++) { const a = i * TAU / 3; c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5, x + Math.cos(a + 0.9) * 6.5, y + Math.sin(a + 0.9) * 6.5); } c.stroke(); } // 羽根車
  }
  // 上の中央：タイム・差・（周回と練習の時だけ）右の小さな字。下の線 = 進み具合
  time(t, d, cls, note, prog) {
    const p = Math.round(prog * 200), key = [t, d, cls, note, p, this.tv.width, document.fonts?.status].join('|'); if (key === this.tw) return; this.tw = key;
    const c = this.t, y = TH / 2; c.setTransform(this.k, 0, 0, this.k, 0, 0); c.clearRect(0, 0, TW, TH); c.font = FACE(300, 13.5); const wd = d ? c.measureText(d).width : 0, wn = note ? c.measureText(note).width * 0.8 : 0; c.font = FACE(200, 17); const wt = c.measureText(t).width, all = wt + (wd && wd + 11) + (wn && wn + 11), x = (TW - all) / 2;
    c.fillStyle = rgba(INK, 0.42); c.strokeStyle = rgba(WHITE, 0.28); c.lineWidth = 0.7; c.beginPath(); c.roundRect(x - 14, y - 11.5, all + 28, 23, 11.5); c.fill(); c.stroke();
    if (p > 0) { c.save(); c.clip(); c.fillStyle = rgba(MINT, 0.85); c.fillRect(x - 14, y + 9.9, (all + 28) * p / 200, 1.6); c.restore(); }
    text(c, t, x, y + 0.4, 17, 200, '#fff', 'left'); if (d) text(c, d, x + wt + 11, y + 0.8, 13.5, 300, rgba(cls === 'fast' ? MINT : cls === 'slow' ? SLOW : WHITE, cls ? 1 : 0.7), 'left'); if (note) text(c, note, x + all - wn, y + 0.8, 10.8, 300, rgba(WHITE, 0.8), 'left');
  }
}
// ペースノート（v0.153、yas 2026-12-30「画面中央上部に配置」）：タイムのすぐ下の1枚。左から、次のカーブの矢印・数字（1 きつい〜6 ゆるい）・始まりまでの距離、右にその先の2つ
// 色 = 今の速さが、そこまでに落とせる速さを越えている度合い（カーブは横 0.5G、減速は 2.5m/s² で計算 [推]）。見た目が変わる時だけ描き直す
const PW = 214, PH = 50;
export class PaceHud {
  constructor(canvas, course, touch) { Object.assign(this, { cv: canvas, course, touch }); this.g = canvas.getContext('2d'); this.on = false; this.drawn = 0; addEventListener('resize', () => this.size()); this.size(); }
  size() { const u = unit(this.touch), d = Math.min(2, devicePixelRatio || 1), e = this.cv; this.k = u * d; e.width = Math.round(PW * u * d); e.height = Math.round(PH * u * d); e.style.width = PW * u + 'px'; e.style.height = PH * u + 'px'; e.style.marginTop = (TH - 1) * u + 'px'; this.key = null; }
  show(on) { this.on = on; this.cv.style.display = on ? 'block' : 'none'; }
  draw(speed, idx) {
    if (!this.on) return; const C = this.course; if (this.rev !== C.reverse || !this.notes) { this.notes = paceNotes(C); this.rev = C.reverse; }
    if (idx !== null && idx !== undefined) this.idx = idx;
    const N = this.notes, L = N.list, p = this.idx === undefined ? 0 : N.d > 0 ? this.idx : N.n - 1 - this.idx, m = this.idx === undefined ? null : nextNote(N, C, C.loop ? (p % N.n + N.n) % N.n : p);
    const [i, dist, prog] = m || [-1, 0, 0], q = L[i], hot = !q || q.fin ? 0 : roadCol(speed / Math.min(70, Math.sqrt(GLAT * q.r + 5 * dist))), bar = !q ? 0 : Math.round((dist > 0 ? Math.min(1, dist / 200) : 1 - prog) * 60), far = dist > 300;
    const t = !q || dist < 5 ? '' : dist >= 1000 ? (dist / 1000).toFixed(1) + 'km' : String(Math.round(dist / 10) * 10 || 10), key = [i, t, hot, bar, far, this.rev, document.fonts?.status].join(); if (key === this.key) return; this.key = key; this.drawn++;
    const c = this.g, y = PH / 2, col = q?.fin ? rgba(CORAL, 1) : ROAD[hot]; c.setTransform(this.k, 0, 0, this.k, 0, 0); c.clearRect(0, 0, PW, PH); if (!q) return;
    c.fillStyle = rgba(INK, 0.42); c.strokeStyle = rgba(WHITE, 0.28); c.lineWidth = 0.7; c.beginPath(); c.roundRect(1, 1, PW - 2, PH - 2, 15); c.fill(); c.stroke();
    if (bar) { c.save(); c.clip(); c.fillStyle = col; c.globalAlpha = 0.9; c.fillRect(1, PH - 3.2, (PW - 2) * bar / 60, 2.2); c.restore(); } // 下の線：200m からカーブの始まりまで縮み、カーブの中では出口まで縮む
    c.globalAlpha = far ? 0.65 : 1; arrow(c, 31, y - 0.5, 0.78, q, 3.4, col);
    if (!q.fin) {
      text(c, String(q.n), 68, y - (q.long ? 4 : 0), 30, 200, col); if (q.long) text(c, 'LONG', 68, y + 15, 7.5, 300, rgba(WHITE, 0.92));
      if (q.tight) { const s = q.tight, Y = y - (q.long ? 4 : 0); c.strokeStyle = rgba(WHITE, 0.95); c.lineWidth = 1.5; c.beginPath(); c.moveTo(86 - 4 * s, Y - 5.5); c.lineTo(86 + 4 * s, Y); c.lineTo(86 - 4 * s, Y + 5.5); c.stroke(); }
    }
    if (t) text(c, t, 113, y, 14, 300, rgba(WHITE, 0.95)); c.globalAlpha = 1;
    const two = []; for (let j = 1; j <= 2; j++) { const n = C.loop ? (i + j) % L.length : i + j; if (n < L.length && n !== i) two.push(L[n]); }
    if (two.length) { c.strokeStyle = rgba(WHITE, 0.24); c.lineWidth = 0.8; c.beginPath(); c.moveTo(136, 13); c.lineTo(136, PH - 13); c.stroke(); }
    two.forEach((n, j) => { const x = 150 + j * 34, a = j ? 0.6 : 0.92; arrow(c, x, y - 0.5, 0.42, n, 1.7, rgba(WHITE, a)); if (!n.fin) text(c, String(n.n), x + 14, y, 13, 300, rgba(WHITE, a)); });
  }
}
