// AI の運転（お手本のゴースト作り）。ゲームと同じ物理（js/car/vehicle.js）で、道はばの中の走る線と速度を決めて走らせる
//   makeTrack(course, laps)  走る順に並べた点と、線を置ける左右の範囲
//   raceLine(T)              曲がりのゆるい線（曲率の変化が一番なめらかになる位置へ、点を少しずつ動かす）
//   speedPlan(T, car, m)     線の曲率・坂・路面の山から各点の速度。m = 場所ごとの「攻め具合」の倍率（学習で決める）
//   run(T, plan, opt)        実際に走らせる。計測は TimeAttack、パイロンは Cones をそのまま使う
globalThis.localStorage ||= { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; }, removeItem(k) { delete this.d[k]; }, key(i) { return Object.keys(this.d)[i]; }, get length() { return Object.keys(this.d).length; } };
const { Vehicle } = await import('../../js/car/vehicle.js'), { carById } = await import('../../js/car/cars.js'), { Course } = await import('../../js/world/course.js');
const { widthFor } = await import('../../js/car/tires.js'), { applyEngineParts } = await import('../../js/car/engineparts.js');
const { TimeAttack } = await import('../../js/game/timeattack.js'), { Cones } = await import('../../js/game/cones.js'), { loadCourse } = await import('../load_course.mjs');
const G = 9.81, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

const interp = (T, x) => { for (let i = 1; i < T.length; i++) if (x <= T[i][0]) return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * Math.max(0, (x - T[i - 1][0]) / (T[i][0] - T[i - 1][0])); return T.at(-1)[1]; };
export const CAR = process.env.AICAR || 'crx_ef8', HALF = CAR === 'nsx_na1' ? 0.905 : carById(CAR).width / 2; // 走らせる車（環境変数 AICAR）と、その半分の幅
export function makeCourse(file, rev) { const c = new Course(loadCourse(file)); c.setReverse(rev); c.setWeather('clear'); return c; }
export function makeCar(c, fit) {
  const spec = { ...carById(CAR) }; spec.stockTireWidth = spec.tireWidth; spec.abs = true;
  // 車体のかど8点と地面・壁の当たりは、離れている間は5回に1回だけ調べる（計算を速くするため。近づいたら毎回）
  const W = Object.create(c), far = { h: -1e9, nx: 0, ny: 1, nz: 0 }; W.skip = 0; W.near = false;
  const car = new Vehicle(spec, W);
  W.ground = (x, z, h) => { if (!h || h !== car._hullHint) return c.ground(x, z, h); if (W.skip) return far; const y = h._y, g = c.ground(x, z, h); if (y - g.h < 0.1) W.near = true; return g; };
  W.barrier = (x, z, h, y) => { if (W.skip) return null; const b = c.barrier(x, z, h, y); if (b) W.near = true; return b; };
  car.tick = () => { for (let j = 0; j < 5; j++) { W.skip = j && !W.near; if (!j) W.near = false; car.step(0.002); } };
  car.setTire(fit.tire, widthFor(spec, fit.width)); car.setWeight(fit.weight || 'stock'); car.setSuspension(fit.susp); applyEngineParts(spec, fit);
  car.autoShift = false; car.autoClutch = true; car.ambient = 22; if (c.circuit) car.startTemp = 50;
  return car;
}

export function makeTrack(c, laps = 1, mar = 0.18, gapP = 0.22) {
  const D = c.reverse ? -1 : 1, idx = [], loop = !!c.loop, pads = !!c.pads;
  if (loop) for (let k = 0, n = c.lapN * laps + 18 + 60; k < n; k++) idx.push((((c.lineStart - D * 18 + D * k) % c.lapN) + c.lapN) % c.lapN);
  else for (let i = c.spawnIdx; i >= 1 && i <= c.n - 2; i += D) idx.push(i);
  const n = idx.length, cx = new Float64Array(n), cz = new Float64Array(n), rx = new Float64Array(n), rz = new Float64Array(n), lo = new Float64Array(n), hi = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    const i = idx[k], a = loop && i === 0 ? c.lapN - 1 : i - 1, b = i + 1, dx = (c.px[b] - c.px[a]) * D, dz = (c.pz[b] - c.pz[a]) * D, L = Math.hypot(dx, dz) || 1;
    cx[k] = c.px[i]; cz[k] = c.pz[i]; rx[k] = -dz / L; rz[k] = dx / L; // 走る向きの右
    const lim = (side) => { let w = c.hw[i] - HALF - (pads ? 0.3 : mar); if (c.circuit) w -= 0.75 * c.leafWidth(c.s[i], side); return Math.max(0.15, w); }; // side 0 左 1 右（データの向き）
    lo[k] = -lim(D > 0 ? 0 : 1); hi[k] = lim(D > 0 ? 1 : 0);
  }
  // パイロンと切り株：線がある側に通す
  const obs = pads ? c.data.cones.filter((q) => q[2] === c.data.event).map(([x, z]) => [x, z, 0.17 + HALF + gapP, 0]) : (c.posts || []).map(([x, z, r]) => [x, z, r + HALF + 0.3, 1]);
  for (const [x, z, gap, post] of obs) {
    const near = []; for (let k = 0; k < n; k++) { const dx = x - cx[k], dz = z - cz[k], al = -dx * rz[k] + dz * rx[k]; if (Math.abs(al) < (post ? 5 : 2.6) && Math.hypot(dx, dz) < 9) near.push([k, dx * rx[k] + dz * rz[k]]); }
    for (const [k, o] of near) { const side = post ? (hi[k] - o >= o - lo[k] ? 1 : -1) : o > 0 ? -1 : 1; if (side > 0) lo[k] = Math.max(lo[k], Math.min(o + gap, hi[k])); else hi[k] = Math.min(hi[k], Math.max(o - gap, lo[k])); }
  }
  return { c, n, idx, D, laps, cx, cz, rx, rz, lo, hi, loop, pads };
}

export function raceLine(T, iters = 100) {
  const { n, cx, cz, rx, rz, lo, hi } = T, o = new Float64Array(n), X = new Float64Array(n), Z = new Float64Array(n);
  const put = (k, v) => { o[k] = clamp(v, lo[k], hi[k]); X[k] = cx[k] + rx[k] * o[k]; Z[k] = cz[k] + rz[k] * o[k]; };
  for (let k = 0; k < n; k++) put(k, 0); // 走り出しは道の中央
  const curv = (a, b, c) => { const ux = X[b] - X[a], uz = Z[b] - Z[a], vx = X[c] - X[b], vz = Z[c] - Z[b], wx = X[c] - X[a], wz = Z[c] - Z[a]; return 2 * (ux * vz - uz * vx) / (Math.hypot(ux, uz) * Math.hypot(vx, vz) * Math.hypot(wx, wz) || 1e-9); };
  // 前後の点の曲率の間になるように動かす（K1999 と呼ばれるレーシングラインの作り方）
  const adjust = (p, k, q, r) => {
    const x0 = X[p], z0 = Z[p], x1 = X[q], z1 = Z[q], den = (x1 - x0) * rz[k] - (z1 - z0) * rx[k]; if (Math.abs(den) < 1e-6) return;
    const base = -((x1 - x0) * (cz[k] - z0) - (z1 - z0) * (cx[k] - x0)) / den; o[k] = clamp(base, -60, 60); X[k] = cx[k] + rx[k] * o[k]; Z[k] = cz[k] + rz[k] * o[k];
    const h = 1e-3; X[k] += rx[k] * h; Z[k] += rz[k] * h; const dc = curv(p, k, q); if (Math.abs(dc) > 1e-9) put(k, o[k] + h / dc * r); else put(k, o[k]);
  };
  for (let step = T.pads ? 4 : 64; step >= 1; step >>= 1) {
    for (let it = 0; it < iters * Math.sqrt(step); it++) for (let k = 2 * step; k < n - 2 * step; k += step) {
      const a = k - 2 * step, p = k - step, q = k + step, b = k + 2 * step, l0 = Math.hypot(X[k] - X[p], Z[k] - Z[p]), l1 = Math.hypot(X[q] - X[k], Z[q] - Z[k]);
      adjust(p, k, q, (l1 * curv(a, p, k) + l0 * curv(k, q, b)) / (l0 + l1));
    }
    if (step > 1) for (let k = 0; k + step < n; k += step) for (let j = 1; j < step; j++) put(k + j, o[k] + (o[k + step] - o[k]) * j / step);
  }
  const ds = new Float64Array(n), s = new Float64Array(n), K = new Float64Array(n), th = new Float64Array(n);
  for (let k = 0; k < n - 1; k++) { ds[k] = Math.hypot(X[k + 1] - X[k], Z[k + 1] - Z[k]); s[k + 1] = s[k] + ds[k]; } ds[n - 1] = ds[n - 2];
  for (let k = 1; k < n - 1; k++) { K[k] = curv(k - 1, k, k + 1); th[k] = Math.atan2(X[k + 1] - X[k - 1], -(Z[k + 1] - Z[k - 1])); } th[0] = th[1]; th[n - 1] = th[n - 2]; // th：北 0、右回りが正
  const sm = (A, w) => { const B = new Float64Array(n); for (let k = 0; k < n; k++) { let q = 0, m = 0; for (let j = -w; j <= w; j++) if (A[k + j] !== undefined) { const g = w + 1 - Math.abs(j); q += A[k + j] * g; m += g; } B[k] = q / m; } return B; };
  Object.assign(T, { o, X, Z, ds, ls: s, K: sm(K, T.pads ? 1 : 2), th });
  // 坂・縦の曲がり（山を越える所は軽くなる）・横断勾配（右が下がる = 正）
  const y = sm(Float64Array.from(T.idx, (i, k) => T.c.py[i] + (T.c.cross && !T.pads ? T.c.cross(T.D * o[k], i) : 0)), 3); T.grade = new Float64Array(n); T.Kv = new Float64Array(n); T.bank = new Float64Array(n);
  for (let k = 1; k < n - 1; k++) { T.grade[k] = (y[k + 1] - y[k - 1]) / (ds[k] + ds[k - 1]); T.Kv[k] = ((y[k + 1] - y[k]) / ds[k] - (y[k] - y[k - 1]) / ds[k - 1]) / ds[k]; if (T.c.bank && !T.pads) { const i = T.idx[k], d = (T.c.cross(T.D * o[k] - 0.7, i) - T.c.cross(T.D * o[k] + 0.7, i)) / 1.4; T.bank[k] = T.D * d; } }
  T.Kv = sm(T.Kv, 3);
  return T;
}

// 加速できる力（N）。一番力の出る段で走る
export function engineForce(car) {
  const s = car.spec, F = [];
  const tq = (r) => { const T = s.torqueCurve; for (let i = 1; i < T.length; i++) if (r <= T[i][0]) return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * (r - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); return T.at(-1)[1]; };
  for (let v = 0; v <= 90; v++) { let b = 0; for (let g = 2; g < s.gears.length; g++) { const k = s.gears[g] * s.finalDrive, r = Math.max(3000, v / s.tireRadius * k * 30 / Math.PI); if (r < s.limiter - 60) b = Math.max(b, tq(r) * k * s.drivetrainEff / s.tireRadius); } F.push(b); }
  return (v) => { const i = Math.min(89, Math.floor(v)); return F[i] + (F[i + 1] - F[i]) * (v - i); };
}
export function speedPlan(T, car, m, mb, acc = 0.62) {
  const { n, K, Kv, bank, grade, ds } = T, v = new Float64Array(n), F = engineForce(car), M = car.spec.mass, mu = car.spec.tire.mu, cd = 0.6 * car.spec.cdA;
  const cap = (k, u) => { const N = Math.max(3, G + clamp(Kv[k], -0.03, 0.03) * u * u); return mu * m[k] * N; };
  for (let k = 0; k < n; k++) { const kk = Math.abs(K[k]) + 1e-6, b = Math.sign(K[k]) * bank[k] * G; let u = 75; for (let q = 0; q < 6; q++) u = Math.min(75, Math.sqrt(Math.max(4, (cap(k, u) + b) / kk))); v[k] = u; }
  const left = (k, u) => { const A = cap(k, u), l = Math.abs(u * u * K[k] - Math.sign(K[k]) * bank[k] * G * Math.sign(K[k]) * Math.sign(K[k])); return Math.sqrt(Math.max(0.02, 1 - Math.min(1, l / A) ** 2)) * A; };
  for (let k = n - 2; k >= 0; k--) { const u = v[k + 1], a = Math.max(0.5, left(k, u) * mb[k] + grade[k] * G + cd * u * u / M); v[k] = Math.min(v[k], Math.sqrt(u * u + 2 * a * ds[k])); }
  const vb = Float64Array.from(v); v[0] = 3; T.vMax = vb; // 走り出しは加速の計算に任せる
  for (let k = 0; k < n - 1; k++) { const u = v[k], a = Math.min(F(u) / M, left(k, u) * acc) - grade[k] * G - cd * u * u / M; v[k + 1] = Math.min(vb[k + 1], Math.sqrt(Math.max(9, u * u + 2 * a * ds[k]))); }
  return v;
}

export const P0 = { pre: 0.10, kpsi: 0.9, ke: 0.9, kd: 0.04, kus: 0.0, slip: 1.05, muF: 0.85, osA: 0.8, kos: 0.7, brR: 2.5, brA: 0.85, tr: 0.95, acc: 0.62, mar: 0.18, gap: 0.22 };
export function run(T, car, vt, opt = {}) {
  const c = T.c, P = { ...P0, ...opt.P }, s = car.spec, ta = new TimeAttack(c, 'ai', T.laps), cones = c.pads ? new Cones(c, { add() {} }) : null, hint = { _ri: c.spawnIdx };
  car.place(c.px[c.spawnIdx], c.pz[c.spawnIdx], c.runYawAt(c.spawnIdx));
  const { X, Z, K, th, ds, n } = T, DT = 0.01, tk = new Float64Array(n).fill(NaN), use = new Float32Array(n), err = new Float32Array(n), vv = new Float32Array(n);
  const Bmax = 2 * (s.brakeF + s.brakeR) / s.tireRadius / s.mass, F = engineForce(car), wn = Math.sqrt(1) && s.wheelbase;
  let k = 0, t = 0, off = 0, maxOff = 0, thr = 0, brk = 0, why = '', hold = 0;
  const at = (A, d) => { let j = k, q = d + frac * ds[k]; while (j < n - 2 && q > ds[j]) { q -= ds[j]; j++; } const u = Math.min(1, q / ds[j]); return A === th ? th[j] + wrap(th[j + 1] - th[j]) * u : A[j] + (A[j + 1] - A[j]) * u; };
  let last = 0; const fails = [], hitK = [], outK = []; let missN = 0;
  // 学習中は、失敗した所の少し手前から予定の7割の速さで走り直す（その走りは記録にしない）
  const again = () => { if (!opt.cont || fails.length > 60) return false; const rep = fails.filter((q) => Math.abs(q[0] - k) < 25).length; fails.push([k, why]); k = rep >= 2 ? Math.min(n - 5, k + 25 * rep) : Math.max(1, k - 12 - rep * 15); frac = 0; const u = Math.max(3, vt[k] * 0.7), i = T.idx[k];
    car.place(X[k], Z[k], -th[k], true); if (!c.pads) car.pos.y = c.py[i] + s.cgHeight + 0.03; car.vel.set(Math.sin(th[k]) * u, 0, -Math.cos(th[k]) * u); for (const w of car.wheels) { w.spin = u / s.tireRadius; w._ri = i; } if (car._hullHint) car._hullHint._ri = i;
    car.gear = 2; while (car.gear < s.gears.length - 1 && u / s.tireRadius * s.finalDrive * s.gears[car.gear] * 30 / Math.PI > s.limiter - 1500) car.gear++; car.engW = u / s.tireRadius * s.finalDrive * s.gears[car.gear]; car.shiftTimer = 0; car.clutchLocked = false; hint._ri = i; thr = brk = 0; why = ''; last = t; return true; };
  let frac = 0; const lim = opt.maxT || 1500;
  while (t < lim) {
    // 線の上の今の場所
    const px = car.pos.x, pz = car.pos.z;
    for (let q = 0; q < 12 && k < n - 2; q++) { const dx = X[k + 1] - X[k], dz = Z[k + 1] - Z[k]; frac = ((px - X[k]) * dx + (pz - Z[k]) * dz) / (dx * dx + dz * dz); if (frac < 1) break; k++; if (Number.isNaN(tk[k])) tk[k] = t; }
    frac = clamp(frac, 0, 1); if (k >= n - 3) { why = '終点'; break; }
    const v = Math.max(1, car.speed), t0 = at(th, 0), sn = Math.sin(t0), cs = -Math.cos(t0), lx = X[k] + (X[k + 1] - X[k]) * frac, lz = Z[k] + (Z[k + 1] - Z[k]) * frac;
    const e0 = (px - lx) * -cs + (pz - lz) * sn, e = e0 + (opt.corr ? at(opt.corr, v * 0.12) : 0); // 線より右が正。corr = 前の走りで出たずれの分だけ先に直す
    const q = car.quat, fx = -2 * (q.x * q.z + q.w * q.y), fz = -(1 - 2 * (q.x * q.x + q.y * q.y)), head = Math.atan2(fx, -fz);
    const vx = car.vel.x * fx + car.vel.z * fz, vy = car.vel.x * -fz + car.vel.z * fx, wy = -car.angVel.y; // 右回りが正
    const course = v > 3 ? Math.atan2(car.vel.x, -car.vel.z) : head, d = v * P.pre, kp = at(K, d), kn = at(K, 0);
    const dirF = Math.atan2(vy + wy * car.a, Math.max(2, vx)), psi = wrap(at(th, v * 0.12) - course - kn * 0), yawWant = v * kp;
    // 欲しい横の力 → 前輪の滑り角。前輪の進む向きを基準に切るので、後輪が流れると自然に逆へ切る
    const ay = v * v * kp + clamp(-e * 14 * P.ke - (vy * 0) + P.kpsi * v * 5 * wrap(at(th, v * 0.06) - course), -9, 9);
    // タイヤの力の式（vehicle.js tireCurve）を逆に解いて、その力が出る滑り角にする
    const want = clamp(ay / (s.tire.mu * G * P.muF), -1.3, 1.3), sa = Math.sign(want), C = s.tire.shapeC, sc0 = Math.tan(Math.asin(Math.min(0.97, Math.abs(want))) / C) / Math.tan(Math.PI / (2 * C)), al = sa * Math.min(P.slip, sc0 + Math.max(0, Math.abs(want) - 0.97) * 1.5) * s.tire.peakSlipAngle;
    // 後輪が流れ始めたら、その分だけ早めにカウンターを当てる
    const bR = Math.atan2(vy - wy * car.b, Math.max(2, vx)), ex = Math.sign(bR) * Math.max(0, Math.abs(bR) - P.osA * s.tire.peakSlipAngle);
    let st = v < 6 ? Math.atan(s.wheelbase * kp) * 1.15 + psi * 1.2 - e * 0.25 : dirF + clamp(al + P.kd * (yawWant - wy), -P.slip * s.tire.peakSlipAngle, P.slip * s.tire.peakSlipAngle) + clamp(P.kos * ex, -0.35, 0.35);
    if (v >= 6 && v < 10) { const g = (v - 6) / 4; st = st * g + (Math.atan(s.wheelbase * kp) * 1.15 + psi * 1.2 - e * 0.25) * (1 - g); }
    car.input.steer = clamp(st / s.maxSteer, -1, 1);
    // 速さ
    const goal = at(vt, v * 0.05), g2 = at(vt, v * 0.05 + 3), aff = (g2 * g2 - goal * goal) / 6 + (goal - v) * 4 + (T.grade[k] * G) + 0.6 * s.cdA * v * v / s.mass + 0.15;
    const W = car.wheels, rs = Math.max(W[2].sc || 0, W[3].sc || 0), fs = Math.max(W[0].sc || 0, W[1].sc || 0), ff = s.drive === 'FF', ds_ = ff ? fs : rs, rsx = ff ? Math.max(W[0].slipRatio, W[1].slipRatio) : Math.max(W[2].slipRatio, W[3].slipRatio); // ds_ = 駆動輪の使い具合
    let a = 0, b = 0; if (aff > -0.3) a = clamp(aff * s.mass / Math.max(500, F(v)), 0, 1); else b = clamp(-aff / Bmax, 0, 1);
    if (goal >= T.vMax[k] - 0.05 ? false : v < goal + 0.3) a = 1;
    if (v > 4) { const over = Math.max((ds_ - P.tr) * 2.2, (rsx - s.tire.peakSlipRatio * 0.9) * 9); if (over > 0) a *= clamp(1 - over, 0, 1); } else a = Math.min(a, 0.75);
    if (b > 0 && v > 3) b *= clamp(1 - Math.max((fs - 1) * 0.8, (rs - P.brA) * P.brR), 0.05, 1);
    if (b > 0 && Math.min(W[0].slipRatio, W[1].slipRatio, W[2].slipRatio, W[3].slipRatio) < -s.tire.peakSlipRatio * 1.05) b *= 0.7;
    thr += clamp(a - thr, -0.25, 0.09); brk += clamp(b - brk, -0.25, 0.2); car.input.throttle = brk > 0.02 && a === 0 ? 0 : thr; car.input.brake = brk;
    // 変速（手動）：回りきったら上げる。下げても回りすぎない時は下げる
    if (car.shiftTimer <= 0 && (hold -= DT) <= 0) {
      const wr = vx / s.tireRadius * s.finalDrive * 30 / Math.PI, r = wr * s.gears[car.gear];
      const tq = (g) => { const x = wr * s.gears[g]; return x > s.limiter - 80 ? 0 : interp(s.torqueCurve, x) * s.gears[g]; };
      if (car.gear < 2) car.gear = 2; else if (car.gear < s.gears.length - 1 && (car.rpm > s.limiter - 130 || (r > 6000 && tq(car.gear + 1) > tq(car.gear) * 1.02))) { car.shiftUp(); hold = 0.3; } else if (car.gear > 2 && wr * s.gears[car.gear - 1] < s.limiter - 1000 && tq(car.gear - 1) > tq(car.gear) * 1.08) { car.shiftDown(); hold = 0.25; }
    }
    car.tick(); t += DT;
    if (opt.trace) opt.trace({ k, t, v, e: e0, psi, steer: car.input.steer * s.maxSteer, dirF, al, ay, wy, vy, thr, brk, sc: W.map((w) => +(w.sc || 0).toFixed(2)), sr: W.map((w) => +w.slipRatio.toFixed(2)), load: W.map((w) => Math.round(w.load)), y: car.pos.y - c.py[T.idx[k]], hit: car.barrierHit || 0, gear: car.gear });
    if (!Number.isFinite(car.pos.x)) { why = 'NaN'; break; }
    const r = c.nearestRoad(car.pos.x, car.pos.z, hint, car.pos.y); if (!r) { why = '道を見失った'; break; }
    let h2 = 0; if (cones) { const h = cones.update(DT, car, ta.state === 'running' ? ta.time : null); if (h.own) { ta.addCone(h.own); h2 = h.own; } }
    ta.update(DT, car, r);
    if (h2 > 0) hitK.push(k); if (ta.miss > missN) { missN = ta.miss; hitK.push(k); }
    use[k] = Math.max(use[k], Math.min(3, (fs + rs) / 2)); if (Math.abs(e0) > Math.abs(err[k])) err[k] = e0; vv[k] = v;
    const o = Math.abs(r.lat) - (r.hw - 0.78); if (!c.pads && o > 0) { off += DT; if (o > 0.12) outK.push(k); maxOff = Math.max(maxOff, o); if (o > 1.2) { why = 'はみ出し'; if (again()) continue; break; } } if (c.pads && Math.abs(e0) > 4) { why = '線から外れた'; if (again()) continue; break; }
    if (1 - 2 * (q.x * q.x + q.z * q.z) < 0.6) { why = '転倒'; if (again()) continue; break; } if (t > last + 8 && v < 1.5) { why = '停止'; if (again()) continue; break; }
    if (ta.state === 'finished') { why = ''; break; }
  }
  return { ok: ta.state === 'finished' && !fails.length, why, fails, hitK, outK, k, s: T.ls[k], total: ta.total, time: ta.time, cones: ta.cones, miss: ta.miss, off, maxOff, tk, use, err, vv, t, ta, temps: car.wheels.map((w) => Math.round(w.temp)) };
}
