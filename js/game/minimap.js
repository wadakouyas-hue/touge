// 走行中のマップ：コース全体（北が上）と、車のまわりの拡大（進む向きが上）
const SZ = 150, PAD = 14, SPAN = 320; // 1枚の大きさ px、余白、拡大の方に入る範囲 m
export class MiniMap {
  // mode: both / all / near / off
  constructor(canvas, course, mode = 'both') {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.course = course;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    const n = this.n = course.loop ? course.lapN + 1 : course.n;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < n; i++) { x0 = Math.min(x0, course.px[i]); x1 = Math.max(x1, course.px[i]); z0 = Math.min(z0, course.pz[i]); z1 = Math.max(z1, course.pz[i]); }
    const k = (SZ - PAD * 2) / Math.max(x1 - x0, z1 - z0);
    this.toMap = (x, z) => [SZ / 2 + (x - (x0 + x1) / 2) * k, SZ / 2 + (z - (z0 + z1) / 2) * k];
    // 全体図は変わらないので1回だけ描いておく
    this.bg = document.createElement('canvas'); this.bg.width = this.bg.height = SZ * this.dpr;
    const c = this.bg.getContext('2d'); c.scale(this.dpr, this.dpr);
    c.lineJoin = c.lineCap = 'round';
    for (const [w, col] of [[4.5, 'rgba(0,0,0,0.55)'], [2.2, '#fff']]) {
      c.lineWidth = w; c.strokeStyle = col; c.beginPath();
      for (let i = 0; i < n; i += 3) { const [x, y] = this.toMap(course.px[i], course.pz[i]); i ? c.lineTo(x, y) : c.moveTo(x, y); }
      const [ex, ey] = this.toMap(course.px[n - 1], course.pz[n - 1]); c.lineTo(ex, ey); c.stroke();
    }
    if (course.section) { // 区間アタック：走る区間を太く、ほかは薄く
      const a = Math.min(course.lineStart, course.lineFinish), b = Math.max(course.lineStart, course.lineFinish);
      c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(70,76,82,0.75)'; c.fillRect(0, 0, SZ, SZ); c.globalCompositeOperation = 'source-over';
      c.lineWidth = 3; c.strokeStyle = '#fff'; c.beginPath(); for (let i = a; i <= b; i++) c.lineTo(...this.toMap(course.px[i], course.pz[i])); c.stroke();
    }
    if (!course.loop || course.section) this.dot(c, ...this.toMap(course.px[course.lineFinish], course.pz[course.lineFinish]), 3.5, '#ff5a40');
    this.dot(c, ...this.toMap(course.px[course.lineStart], course.pz[course.lineStart]), 3.5, '#2fe07a');
    c.fillStyle = 'rgba(255,255,255,0.6)'; c.font = '9px sans-serif'; c.fillText('北↑', 17, 13);
    this.setMode(mode);
  }
  setMode(mode) {
    this.mode = mode; this.parts = mode === 'both' ? ['all', 'near'] : mode === 'off' ? [] : [mode];
    const m = Math.max(1, this.parts.length), long = SZ * m + 8 * (m - 1);
    const w = SZ, h = long;
    this.cv.width = w * this.dpr; this.cv.height = h * this.dpr;
    this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
    this.cv.style.display = this.parts.length ? 'block' : 'none';
  }
  dot(c, x, y, r, col) { c.fillStyle = col; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke(); }
  // 車の印（ang = 0 で上向き、時計回り）
  arrow(c, x, y, ang) {
    c.save(); c.translate(x, y); c.rotate(ang);
    c.beginPath(); c.moveTo(0, -7); c.lineTo(5, 5.5); c.lineTo(0, 2.5); c.lineTo(-5, 5.5); c.closePath();
    c.fillStyle = '#2fe07a'; c.strokeStyle = 'rgba(0,0,0,0.7)'; c.lineWidth = 1; c.fill(); c.stroke(); c.restore();
  }
  // 測点の番号（細いふち付きの字）
  label(c, x, y, t, px = 9) { c.font = `italic 700 ${px + 3}px BC, sans-serif`; c.textAlign = x > SZ * 0.72 ? 'right' : 'left'; c.textBaseline = 'middle'; const X = x + (c.textAlign === 'left' ? 6 : -6); c.lineWidth = 2.5; c.strokeStyle = 'rgba(0,0,0,0.75)'; c.strokeText(t, X, y); c.fillStyle = '#cfe8d8'; c.fillText(t, X, y); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; }
  // idx = 車のいる所の道の番号、ghost = ゴーストの位置（無ければ null）
  draw(car, idx, ghost) {
    if (!this.parts.length) return;
    if (idx !== null && idx !== undefined) this.idx = idx;
    const c = this.ctx, q = car.quat;
    const fx = -2 * (q.x * q.z + q.w * q.y), fz = -(1 - 2 * (q.x * q.x + q.y * q.y));
    if (Math.hypot(fx, fz) > 0.2) this.head = Math.atan2(fx, -fz); // 北 = 0、時計回り
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height);
    this.parts.forEach((p, i) => {
      c.save(); if (i) c.translate(0, (SZ + 8) * i);
      c.fillStyle = 'rgba(13,15,18,0.55)'; c.beginPath(); c.moveTo(14, 0); c.lineTo(SZ, 0); c.lineTo(SZ - 14, SZ); c.lineTo(0, SZ); c.closePath(); c.fill(); c.clip();
      if (p === 'all') this.drawAll(c, car, ghost); else this.drawNear(c, car, ghost);
      c.restore();
    });
  }
  drawAll(c, car, ghost) {
    c.drawImage(this.bg, 0, 0, SZ, SZ);
    if (this.idx !== undefined) { // 走った所を緑に
      const C = this.course, L = C.loop ? C.lapN : C.n, d = C.reverse ? -1 : 1, st = C.lineStart % L; let len = d * ((this.idx % L) - st), done = false; if (C.section) { const m = Math.abs(C.lineFinish - C.lineStart); done = len > m; len = Math.min(len, m); } else if (C.loop) len = (len + L) % L;
      if (len > 0) { const e = Math.max(3, Math.round(L / 250)); c.lineWidth = 2.4; c.strokeStyle = '#2fe07a'; c.lineJoin = 'round'; c.beginPath(); for (let k = 0; k <= len; k += e) { const i = ((st + d * k) % L + L) % L; c.lineTo(...this.toMap(C.px[i], C.pz[i])); } if (!done) c.lineTo(...this.toMap(car.pos.x, car.pos.z)); c.stroke(); }
    }
    if (this.stations && this.course.stationIdx) { // 長いコースは 2km、短いコースは 500m ごと
      const C = this.course, st = C.ptMax > 6000 ? 20 : 5;
      for (let k = st; k < C.stationIdx.length; k += st) { const i = C.stationIdx[k], [x, y] = this.toMap(C.px[i], C.pz[i]); this.dot(c, x, y, 1.8, '#cfe8d8'); this.label(c, x, y, String(k * 100), 8); }
    }
    if (ghost) this.dot(c, ...this.toMap(ghost.x, ghost.z), 3, '#9fd0ff');
    this.arrow(c, ...this.toMap(car.pos.x, car.pos.z), this.head || 0);
  }
  drawNear(c, car, ghost) {
    const C = this.course, k = SZ / (C.pads ? 110 : SPAN), h = this.head || 0, cs = Math.cos(h), sn = Math.sin(h), ox = SZ / 2, oy = SZ * 0.72;
    const to = (x, z) => { const dx = (x - car.pos.x) * k, dz = (z - car.pos.z) * k; return [ox + dx * cs + dz * sn, oy - dx * sn + dz * cs]; };
    const at = (i) => (C.loop ? ((i % C.lapN) + C.lapN) % C.lapN : i);
    const mid = this.idx || 0, a = C.loop ? mid - 300 : Math.max(0, mid - 300), b = C.loop ? mid + 300 : Math.min(C.n - 1, mid + 300);
    c.lineJoin = c.lineCap = 'round';
    for (const [w, col] of C.pads ? [[3, 'rgba(47,224,122,0.6)']] : [[8, 'rgba(0,0,0,0.55)'], [5, '#fff']]) {
      c.lineWidth = w; c.strokeStyle = col; c.beginPath();
      for (let i = a; i <= b; i += 2) { const j = at(i), [x, y] = to(C.px[j], C.pz[j]); i === a ? c.moveTo(x, y) : c.lineTo(x, y); }
      c.stroke();
    }
    if (this.stations && C.stationIdx) C.stationIdx.forEach((i, k) => {
      const [x, y] = to(C.px[i], C.pz[i]);
      if (k && x > 0 && x < SZ && y > 4 && y < SZ - 4) { this.dot(c, x, y, 2.5, '#cfe8d8'); this.label(c, x, y, String(k * 100)); }
    });
    if (C.pads) for (const [x, z, e] of C.data.cones) if (e === C.data.event) { const [X, Y] = to(x, z); if (X > 0 && X < SZ && Y > 0 && Y < SZ) this.dot(c, X, Y, 2, '#ff7a3c'); }
    // スタートとゴールの線
    for (const [i, col] of [[C.lineFinish, '#ff5a40'], [C.lineStart, '#2fe07a']]) this.dot(c, ...to(C.px[i], C.pz[i]), 4, col);
    if (ghost) this.dot(c, ...to(ghost.x, ghost.z), 3.5, '#9fd0ff');
    this.arrow(c, ox, oy, 0);
  }
}
