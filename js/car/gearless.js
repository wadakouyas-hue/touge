// 段の無い変速機の車（v0.111、yas 2026-12-26「CVTの車にちゃんとCVTをつけたい。ハイブリッドも今どうなってる？」）
//   ・CVT（spec.cvt）: 変速比の幅は公表値。回転の決め方・変わる速さは [推]
//   ・ハイブリッド（spec.hybrid、ホンダ e:HEV）: 車輪はモーターが回す。エンジンは発電と、高い速度での直結だけ。仕組みは公表資料、数値の多くは [推]
// 手動変速の車・ふつうの AT・AI の走りは、ここを通らない
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), RPM = 30 / Math.PI;

export const gearless = (s) => !!(s.cvt || s.hybrid);

// いちばん力が出る回転。パーツで曲線が変わったら計算し直す
function peakRpm(car) {
  const s = car.spec; if (car.peakFor === s.torqueCurve) return car.peakAt;
  let best = 0; for (const [r, t] of s.torqueCurve) if (r <= s.redline && r * t > best) { best = r * t; car.peakAt = r; }
  car.peakFor = s.torqueCurve; car.peakAt = Math.min(car.peakAt, s.redline - 100); return car.peakAt;
}
// 踏む時はすぐ、戻す時はゆっくり追うアクセルの量
function follow(car, dt) { const t = car.input.throttle; car.foot += (t - car.foot) * Math.min(1, dt / (t > car.foot ? 0.1 : 0.7)); return car.foot; }
// 段のように動かす時の段：回りきったら上へ、回転が低すぎたら下へ。at(k) = その段での回転
function stage(k, n, at, hi, lo) { while (k < n - 1 && at(k) > hi) k++; while (k > 0 && at(k) < lo && at(k - 1) < hi - 250) k--; return k; }

// ---- CVT ----
// 今の変速比 car.cvtR を、目標の回転へ向けて少しずつ変える。down = 進む向きの傾き（下りがマイナス）
//   D: アクセルが少ないと低い回転のまま速度が上がる。踏むほど回転を上げ、力の出る回転に保ったまま加速する
//   S（Sモード）: いつも高めの回転。アクセルを離した時のエンジンブレーキも強い
// 戻り値 = 回転を変えるためにエンジンが使う力 N·m（回転を上げる間は、そのぶん加速が弱い）
export function stepCvt(car, dt, fwd, wheelW, R, down) {
  const s = car.spec, C = s.cvt, inp = car.input, S = car.sMode, [lo, hi] = C.ratio, F = s.finalDrive;
  if (car.gear !== 2) { car.cvtR = lo; return 0; }
  const p = follow(car, dt), v = Math.abs(fwd), top = peakRpm(car), low = Math.max(1150, s.idleRpm * 1.6), off = inp.throttle < 0.04;
  const full = top * (S ? 0.92 : 0.8) + top * (S ? 0.08 : 0.2) * clamp(v / 24, 0, 1), base = S ? s.redline * 0.42 : low;
  let rpm = base + (full - base) * clamp((p - 0.12) / 0.76, 0, 1) ** (S ? 0.9 : 1.6);
  if (inp.brake > 0.1) rpm = Math.max(rpm, s.redline * (S ? 0.45 + 0.25 * inp.brake : 0.22 + 0.28 * inp.brake)); // ブレーキ中は回転を上げて待つ
  if (off && S) rpm = Math.max(rpm, s.redline * 0.55);
  if (off && !S) rpm = Math.max(rpm, low + s.redline * clamp((-down - 0.025) * 5, 0, 0.3)); // 下り坂ではエンジンブレーキを強める
  const w = Math.max(1, Math.min(Math.abs(wheelW), v / R * 1.15 + 2)); // 空転で回った分は見ない
  let want = rpm / RPM / (w * F), rate = (S ? 1.9 : 1.35);
  if (C.steps && S && p > 0.7) { // 深く踏んだ時だけ、段のように上げる車
    car.cvtStage = stage(car.cvtStage ?? 0, C.steps.length, (k) => w * C.steps[k] * F * RPM, top + 150, top * 0.6); want = C.steps[car.cvtStage]; rate = 6;
  } else car.cvtStage = 0;
  want = clamp(want, hi, lo);
  const r0 = car.cvtR, d = clamp(Math.log(want / r0), -rate * dt, rate * dt); car.cvtR = clamp(r0 * Math.exp(d), hi, lo);
  return car.clutchLocked ? s.engineInertia * (car.cvtR - r0) * F * wheelW / dt : 0;
}

// ---- ハイブリッド ----
export const HEV = ['EV', 'HYBRID', 'ENGINE'];
const REGEN = 60; // ブレーキで電池に戻せる電力の上限 kW
const KEEP = 0.6; // 電池の残りの目標。これより減るほど、発電を増やして戻す（v0.124、yas「減るの速すぎ、充電間に合わない」。数値は [推]）
export function resetHybrid(car) { if (!car.spec.hybrid) return; Object.assign(car, { soc: 0.6, hevMode: 0, engOn: false, engT: 0, hevRpm: 0, hevNeed: 0, motorT: 0, regen: 0, hevStage: 0, engLoad: 0 }); car.rpm = car.engW = 0; }
// エンジンが発電できる電力 kW（回転 r の時）
const genKW = (H, r, k) => { const T = r < H.engNmRpm ? H.engNm * (0.8 + 0.2 * r / H.engNmRpm) : H.engNm + (H.engKW * 1000 / (H.engRpm / RPM) - H.engNm) * (r - H.engNmRpm) / (H.engRpm - H.engNmRpm); return r < 900 ? 0 : T * r / RPM / 1000 * 0.9 * k; };
// 仮想の段（プレリュードの S+ シフト）：回転だけを、段があるように動かす。変速の瞬間は、モーターの力もわずかに抜ける
function virtualGear(car, dt, w, v) {
  const s = car.spec, inp = car.input, top = s.gears.length - 1, at = (g) => w * s.gears[g] * s.finalDrive * RPM, p = car.foot;
  if (car.shiftWait > 0) car.shiftWait -= dt; if (car.upWait > 0) car.upWait -= dt; if (car.shiftTimer > 0 || car.shiftWait > 0) return;
  const bend = Math.abs(car.angVel.y * v) > 3.5, brake = inp.brake > 0.05, r = at(car.gear);
  const up = p > 0.85 ? s.redline - 150 : s.redline * (0.42 + 0.45 * p);
  if (car.gear < top && r > up && !brake && (r > s.redline - 150 || !bend && inp.throttle > 0.04 && !(car.upWait > 0))) { car.gear++; car.shiftTimer = 0.28; car.shiftWait = p > 0.85 ? 0.2 : 0.8; return; }
  let g = car.gear; const lo = inp.brake > 0.3 ? 0.48 : p > 0.6 ? 0.55 : 0.26, cap = s.redline * (inp.brake > 0.3 ? 0.78 : p > 0.6 ? 0.88 : 0.5);
  if (g > 2 && at(g) < s.redline * lo && at(g - 1) < cap) { car.gear--; car.shiftTimer = 0.14; car.upWait = 3; car.shiftWait = inp.brake > 0.3 || p > 0.6 ? 0.12 : 0.5; }
}
// 1刻み。戻り値 = 駆動輪にかかる力 N·m（左右・前後の合計）
export function stepHybrid(car, dt, fwd, wheelW, thr, brakeTq) {
  const s = car.spec, H = s.hybrid, inp = car.input, S = car.sMode, w = Math.abs(wheelW), v = Math.abs(fwd), fk = s.finalDrive / s.stockDrive.finalDrive, mr = H.ratio * fk;
  if (car.hevFor !== s.torqueCurve) { car.hevFor = s.torqueCurve; const P = (c) => Math.max(...c.map(([r, t]) => r * t)); car.hevK = s.stockEngine ? P(s.torqueCurve) / P(s.stockEngine.torqueCurve) : 1; } // マフラーなどで増えた分
  const K = car.hevK, p = follow(car, dt), step8 = H.virtual && S;
  if (car.gear >= 2 && !step8) car.gear = 2; else if (car.gear >= 2) virtualGear(car, dt, w, v);
  // モーター：低い速度では力が一定、そこからは出力が一定
  const mRpm = w * mr * RPM, kwM = H.kW * K, Tm = Math.min(H.nm * K, kwM * 1000 / Math.max(1, w * mr)) * clamp((H.maxRpm - mRpm) / 250, 0, 1);
  const t = car.gear === 1 ? 0 : car.shiftTimer > 0 && step8 ? thr * 0.15 : thr;
  const bat = H.batKW * clamp((car.soc - 0.12) / 0.13, 0, 1), gen = car.engOn ? genKW(H, car.hevRpm, K) : 0;
  let T = t * Tm * mr * 0.95, kw = T * w / 1000; const can = bat + gen; if (kw > can) { T *= can / kw; kw = can; }
  // アクセルを離した時の回生（D は軽く、S は強め）。ゆっくり走る時は弱める
  if (car.gear >= 2 && fwd > 0) T -= s.mass * (S ? H.coastS : H.coast) * s.tireRadius * clamp(1 - inp.throttle / 0.08, 0, 1) * clamp((v - 1) / 4, 0, 1);
  if (car.gear === 0) T = -T * 0.5;
  car.motorT += (T - car.motorT) * Math.min(1, dt / 0.05);
  // ブレーキの一部を発電で受け持つ（止まる力の合計は同じ。摩擦のブレーキが熱くなりにくい）
  const room = clamp((0.9 - car.soc) / 0.06, 0, 1), rT = Math.min(brakeTq * inp.brake, H.nm * mr, REGEN * 1000 / Math.max(3, w)) * room * clamp((v - 1.5) / 3, 0, 1) * (inp.handbrake > 0.1 ? 0 : 1);
  car.regen = brakeTq * inp.brake > 1 ? rT / (brakeTq * inp.brake) : 0;

  // エンジン：止める・発電する・車輪に直結する
  const pull = Math.max(0, car.motorT * w / 1000), kwE = genKW(H, H.engRpm, K);
  car.hevNeed += (Math.max(0, t * Tm * mr * w / 1000) - car.hevNeed) * Math.min(1, dt / 0.35);
  const need = car.hevNeed / 0.95 + clamp((KEEP - car.soc) * 130, -6, 30), ev = S ? 3 : H.evKW; car.engT += dt;
  if (!car.engOn) { if (need > ev || p > 0.6 || car.soc < 0.32 || step8 && v > 1) { car.engOn = true; car.engT = 0; } }
  else if (!step8 && need < ev * 0.5 && car.soc > 0.42 && p < 0.35 && car.engT > 3 || step8 && v < 0.5 && car.engT > 6 && inp.throttle < 0.04) { car.engOn = false; car.engT = 0; }
  const dRpm = w * H.direct * fk * RPM, dirNow = car.hevMode === 2;
  const direct = car.engOn && car.gear >= 2 && !S && v > (dirNow ? 18 : 20) && inp.throttle > 0.03 && p < (dirNow ? 0.55 : 0.45) && need < genKW(H, dRpm, K) * (dirNow ? 0.95 : 0.8);
  let rpm = 0, rate = H.spool, load = 0;
  if (car.engOn) {
    const at = (k) => w * s.gears[k + 2] * s.finalDrive * RPM;
    if (direct) { rpm = dRpm; rate = 9000; }
    else if (step8) { rpm = clamp(w * s.gears[car.gear] * s.finalDrive * RPM, s.idleRpm, s.redline); rate = 16000; }
    else if (p > 0.7) { car.hevStage = stage(car.hevStage, s.gears.length - 2, at, s.redline - 100, s.redline * 0.7); rpm = Math.max(s.redline * 0.7, Math.min(s.redline, at(car.hevStage))); if (car.hevRpm > rpm) rate = 11000; } // 強い加速では、速さに合わせて段のように回す（リニアシフトコントロール）
    else rpm = 1200 + (s.redline * 0.82 - 1200) * clamp(need / kwE, 0, 1) ** 0.8;
    if (p <= 0.7) car.hevStage = 0;
    load = step8 ? (inp.throttle > 0.04 ? Math.max(0.3, p) : -0.4) : clamp(need / Math.max(1, genKW(H, car.hevRpm, K)), 0.12, 1);
  } else rate = 2600;
  car.hevRpm += clamp(rpm - car.hevRpm, -rate * dt, rate * dt); car.hevMode = !car.engOn ? 0 : direct ? 2 : 1; car.engLoad = car.engOn ? load : 0;
  // S MODE でアクセルを離している間も、回っているエンジンで発電する（音の大きさ engLoad は変えない）
  const gl = step8 && car.engOn ? Math.max(load, clamp((KEEP - car.soc) * 5, 0, 0.8)) : load;
  const made = car.engOn ? genKW(H, car.hevRpm, K) * Math.max(0, gl) * (car.soc > 0.85 ? 0.2 : 1) : 0, used = car.motorT * w / 1000;
  car.soc = clamp(car.soc + (Math.min(made, pull + 30) - (used > 0 ? used / 0.93 : used * 0.85) + rT * w / 1000 * 0.85 - 0.3) * dt / (H.kWh * 3600), 0.1, 0.92);
  return car.motorT * Math.sign(car.gear === 1 ? 0 : 1);
}
