// 車の一覧。EP3 は specs.js（公式資料を細かく反映）。ほかの5台は、ほかの AI が集めた表
// （/mnt/project-files/レースゲーム/データ集め/受領_2026-12-20_5車種/）の値を使う。
// 表の「公」は出典 URL が無いまま採用（yas 決定 2026-12-20）。表に無い値は下の関数で推定する [推]。
import { EP3 } from './specs.js';

const G = 9.807;
// タイヤサイズ "205/45R17" → 半径 m
const tireR = (w, ar, rim) => (rim * 25.4 / 2 + w * ar / 100) / 1000;

// トルク曲線を最大トルク・最高出力から作る [推]。turbo の時は「過給しきった時」の曲線
function torqueCurve({ ps, psRpm, nm, nmRpm, limiter, turbo, vtec }) {
  const Tpp = ps * 0.7355 * 1000 / (psRpm * Math.PI / 30);   // 最高出力の回転でのトルク
  const end = limiter + 300, out = [];
  const plateauEnd = turbo ? nmRpm + 0.35 * (psRpm - nmRpm) : nmRpm;
  const T = (r) => {
    if (r <= nmRpm) { const u = Math.max(0, (r - 800) / (nmRpm - 800)); return nm * ((turbo ? 0.55 : 0.64) + (turbo ? 0.45 : 0.36) * (1 - (1 - u) ** 2)); }
    if (r <= plateauEnd) return nm;
    if (r <= psRpm) return nm + (Tpp - nm) * (r - plateauEnd) / (psRpm - plateauEnd);
    return Tpp * (1 - 0.22 * ((r - psRpm) / (end - psRpm)) ** 1.4);
  };
  for (let r = 800; r <= end; r += 400) out.push([r, Math.round(T(r))]);
  // VTEC：切り替えの手前を少し細く（低回転カム）[推]
  if (vtec) for (const p of out) if (p[0] > 3000 && p[0] < vtec) p[1] = Math.round(p[1] * (0.93 + 0.07 * (p[0] - 3000) / (vtec - 3000)));
  return out;
}

// 足回り：ばね上の揺れの速さ（Hz）から ばね・減衰・スタビを推定 [推]。EP3 の値の傾向に合わせる
function suspension(mass, frontWeight, wheelMass, hzF, hzR, travel = 0.17, rest = 0.30, arbF = 1.0, arbR = 0.45) {
  const mk = (m, hz) => {
    const k = (2 * Math.PI * hz) ** 2 * m, kMin = 0.68 * k, kMax = 1.3 * k, c = 0.08;
    const preload = Math.max(0, m * G - (kMin * c + (kMax - kMin) * c * c / (2 * travel)));
    const cc = 2 * Math.sqrt(k * m);
    return { rest, travel, kMin: Math.round(kMin), kMax: Math.round(kMax), preload: Math.round(preload), cBump: Math.round(0.45 * cc), cReb: Math.round(0.8 * cc) };
  };
  const mF = mass * frontWeight / 2 - wheelMass, mR = mass * (1 - frontWeight) / 2 - wheelMass;
  const f = mk(mF, hzF), r = mk(mR, hzR);
  f.arb = Math.round(arbF * (f.kMin + f.kMax) / 2); r.arb = Math.round(arbR * (r.kMin + r.kMax) / 2);
  return { suspF: f, suspR: r };
}

// 寸法と重さから慣性モーメント（EP3 の値で係数を合わせた箱の式）[推]
const inertia = (m, L, W, H) => ({ pitch: Math.round(0.922 * m * (L * L + H * H) / 12), yaw: Math.round(0.985 * m * (L * L + W * W) / 12), roll: Math.round(0.861 * m * (W * W + H * H) / 12) });
// 最小回転半径から前輪の最大切れ角（EP3 と同じ換算）[推]
const steerFrom = (wb, R) => Math.asin(wb / R) * 1.24;

function make(o) {
  const s = Object.assign({}, EP3, {
    tire: Object.assign({}, EP3.tire), camberF: 0, camberR: -1, camberGainF: -20, camberGainR: -45,
    hardpointY: 0.05, drivetrainEff: o.drive === 'AWD' ? 0.85 : (o.drive === 'FR' ? 0.88 : 0.90), wheelInertia: 1.0,
    abs: true, turbo: null, awd: null, spoiler: null,
  }, o);
  s.tireRadius = tireR(...o.tireSize);
  s.tireWidth = o.tireSize[0];
  Object.assign(s, suspension(s.mass, s.frontWeight, s.wheelMass, o.hz[0], o.hz[1], o.travel, o.rest, o.arb ? o.arb[0] : 1.0, o.arb ? o.arb[1] : 0.45));
  s.inertia = inertia(s.mass, s.length, s.width, s.height);
  s.maxSteer = steerFrom(s.wheelbase, o.turnR);
  s.steeringLockDeg = Math.round(s.maxSteer * 180 / Math.PI * s.steerRatio);
  const brakeTotal = 2450 * (s.mass / 1190) * (s.tireRadius / 0.308);
  const fs = Math.min(0.75, s.frontWeight + 0.1);
  s.brakeF = Math.round(brakeTotal * fs); s.brakeR = Math.round(brakeTotal * (1 - fs));
  s.torqueCurve = torqueCurve({ ...o.power, limiter: s.limiter, turbo: !!o.turbo, vtec: o.vtecRpm });
  const k = o.cc / 2000;
  s.engineBrake = { base: 12 * k, perRpm: 0.0032 * k };
  delete s.hz; delete s.power; delete s.turnR; delete s.tireSize;
  return s;
}

export const EK9 = make({
  id: 'ek9', name: 'Honda Civic Type R (EK9, 1997)', engineLayout: 'i4', cc: 1595,
  exhaust: { spread: 0.4, merge: '4-2-1', pipeLen: 1.9, pipeDia: 50, center: 0.6, rear: 'chamber', tips: 1, side: 'right' },
  length: 4.185, width: 1.695, height: 1.360, wheelbase: 2.620, trackF: 1.480, trackR: 1.475,
  mass: 1050, frontWeight: 660 / 1050, cgHeight: 0.48, wheelMass: 16, tireSize: [195, 55, 15],
  hz: [1.6, 1.8], turnR: 5.5, steerRatio: 15.0,
  idleRpm: 850, redline: 8400, limiter: 8600, engineInertia: 0.11, vtecRpm: 6100,
  power: { ps: 185, psRpm: 8200, nm: 159.9, nmRpm: 7500 },
  gears: [3.000, 0, 3.230, 2.105, 1.458, 1.107, 0.848], finalDrive: 4.400, drive: 'FF',
  lsd: { type: 'helical', bias: 2.2 }, cdA: 0.66,
  meter: { tachMax: 10, red: 8400, sweep: 220, speed: 'needle', speedMax: 180, face: '#121212', num: '#f2f2f2', needle: '#f2c200', light: '#ffb347' },
  frontOverhang: 0.84, color: 0xf2f2ee, spoiler: [3.82, 1.33, 1.15],
  profile: [[0, 0.22], [0.04, 0.48], [0.15, 0.62], [0.55, 0.74], [1.10, 0.86], [1.35, 0.92], [2.05, 1.32], [2.35, 1.36], [3.45, 1.35], [3.80, 1.32], [4.02, 1.25], [4.10, 1.02], [4.16, 0.75], [4.185, 0.52], [4.15, 0.24]],
  glass: [[1.38, 0.93], [2.08, 1.30], [3.42, 1.31], [3.78, 1.28], [3.98, 0.98], [3.94, 0.94], [1.42, 0.91]],
});

export const SG9 = make({
  id: 'sg9', name: 'Subaru Forester STi Version (SG9, 2004)', engineLayout: 'b4', cc: 2457,
  // 表では「等長等爆」（本人も要確認）→ 等長として扱う（yas: 要確認の値もそのまま採用）
  exhaust: { spread: 0.25, merge: '4-2-1', pipeLen: 2.2, pipeDia: 60, center: 1.0, rear: 'chamber', tips: 1, side: 'right' },
  length: 4.455, width: 1.735, height: 1.550, wheelbase: 2.525, trackF: 1.495, trackR: 1.485,
  mass: 1490, frontWeight: 0.59, cgHeight: 0.56, wheelMass: 20, tireSize: [225, 45, 18],
  hz: [1.4, 1.5], travel: 0.20, rest: 0.33, arb: [0.8, 0.5], turnR: 5.4, steerRatio: 15.0,
  idleRpm: 750, redline: 6500, limiter: 6800, engineInertia: 0.20,
  power: { ps: 265, psRpm: 5600, nm: 377.6, nmRpm: 3600 },
  turbo: { naFrac: 0.55, spoolStart: 2000, spoolFull: 3400, lag: 0.55 },
  gears: [3.545, 0, 3.636, 2.235, 1.521, 1.137, 0.891, 0.707], finalDrive: 3.900, drive: 'AWD',
  awd: { split: 0.5, centerBias: 2.0, frontBias: 1.0 }, lsd: { type: 'torsen', bias: 2.0 }, cdA: 0.80,
  meter: { tachMax: 8, red: 6500, sweep: 220, speed: 'needle', speedMax: 180, face: '#111111', num: '#ffffff', needle: '#e02a1e', light: '#ff5a4a', boost: true },
  frontOverhang: 0.92, color: 0x1f3f8f, spoiler: [4.15, 1.50, 1.2],
  profile: [[0, 0.28], [0.05, 0.62], [0.18, 0.82], [0.65, 0.92], [1.25, 1.02], [1.50, 1.06], [2.08, 1.50], [2.35, 1.55], [3.85, 1.54], [4.20, 1.48], [4.35, 1.25], [4.42, 0.95], [4.455, 0.65], [4.42, 0.32]],
  glass: [[1.52, 1.07], [2.10, 1.48], [3.82, 1.49], [4.18, 1.44], [4.32, 1.12], [4.28, 1.05], [1.56, 1.04]],
});

export const ZN8 = make({
  id: 'zn8', name: 'Toyota GR86 RZ (ZN8, 2021)', engineLayout: 'b4', cc: 2387,
  exhaust: { spread: 0.25, merge: '4-2-1', pipeLen: 2.0, pipeDia: 60, center: 0.6, rear: 'chamber', tips: 2, side: 'both' },
  length: 4.265, width: 1.775, height: 1.310, wheelbase: 2.575, trackF: 1.520, trackR: 1.550,
  mass: 1270, frontWeight: 670 / 1270, cgHeight: 0.46, wheelMass: 19, tireSize: [215, 40, 18],
  hz: [1.6, 1.7], arb: [0.9, 0.55], turnR: 5.4, steerRatio: 13.5,
  idleRpm: 700, redline: 7400, limiter: 7500, engineInertia: 0.16,
  power: { ps: 235, psRpm: 7000, nm: 250, nmRpm: 3700 },
  gears: [3.437, 0, 3.626, 2.188, 1.541, 1.213, 1.000, 0.767], finalDrive: 4.100, drive: 'FR',
  lsd: { type: 'torsen', bias: 2.5 }, cdA: 0.62, tcs: true,
  meter: { tachMax: 9, red: 7400, sweep: 240, speed: 'digital', face: '#0c0c0e', num: '#ffffff', needle: '#ff3b30', light: '#ffffff' },
  frontOverhang: 0.85, color: 0xc8102e, spoiler: null,
  profile: [[0, 0.18], [0.05, 0.44], [0.18, 0.62], [0.65, 0.74], [1.25, 0.82], [1.55, 0.86], [2.25, 1.25], [2.55, 1.28], [3.15, 1.26], [3.55, 1.16], [3.95, 0.96], [4.20, 0.92], [4.265, 0.72], [4.24, 0.38], [4.18, 0.20]],
  glass: [[1.58, 0.88], [2.28, 1.23], [3.12, 1.24], [3.50, 1.14], [3.85, 0.95], [3.55, 0.89], [1.62, 0.86]],
});

export const GIULIA = make({
  id: 'giulia', name: 'Alfa Romeo Giulia 2.0 Turbo Ti (952)', engineLayout: 'i4', cc: 1995,
  exhaust: { spread: 0.6, merge: '4-2-1', pipeLen: 2.0, pipeDia: 60, center: 1.0, rear: 'chamber', tips: 2, side: 'both' },
  length: 4.645, width: 1.865, height: 1.435, wheelbase: 2.820, trackF: 1.555, trackR: 1.625,
  mass: 1630, frontWeight: 0.50, cgHeight: 0.52, wheelMass: 21, tireSize: [225, 45, 18],
  hz: [1.4, 1.5], arb: [0.9, 0.5], turnR: 5.4, steerRatio: 11.8,
  idleRpm: 750, redline: 5500, limiter: 5800, engineInertia: 0.15,
  power: { ps: 280, psRpm: 5250, nm: 400, nmRpm: 2250 },
  turbo: { naFrac: 0.5, spoolStart: 1300, spoolFull: 2200, lag: 0.35 },
  // 8速AT（トルクコンバーターは無く、変速の速い自動変速として扱う）[推]
  gears: [3.456, 0, 5.000, 3.200, 2.143, 1.720, 1.314, 1.000, 0.822, 0.640], finalDrive: 3.154, drive: 'FR',
  lsd: { type: 'open', bias: 1 }, cdA: 0.64, automatic: true, tcs: true,
  meter: { tachMax: 7, red: 5500, sweep: 240, speed: 'digital', face: '#0d0d0f', num: '#ffffff', needle: '#e4372c', light: '#ffffff', italic: true, boost: true },
  frontOverhang: 0.80, color: 0xa3141c, spoiler: null,
  profile: [[0, 0.22], [0.05, 0.52], [0.18, 0.72], [0.65, 0.82], [1.35, 0.92], [1.65, 0.96], [2.35, 1.38], [2.65, 1.435], [3.45, 1.42], [3.85, 1.35], [4.25, 1.08], [4.55, 1.02], [4.645, 0.82], [4.63, 0.45], [4.58, 0.25]],
  glass: [[1.68, 0.98], [2.38, 1.36], [3.42, 1.38], [3.82, 1.32], [4.18, 1.07], [3.85, 1.00], [1.72, 0.96]],
});

export const ER34 = make({
  id: 'er34', name: 'Nissan Skyline 25GT TURBO (ER34, 1998)', engineLayout: 'i6', cc: 2498,
  exhaust: { spread: 0.5, merge: '6-1', pipeLen: 2.2, pipeDia: 60, center: 1.0, rear: 'chamber', tips: 2, side: 'left' },
  length: 4.680, width: 1.725, height: 1.340, wheelbase: 2.665, trackF: 1.480, trackR: 1.470,
  mass: 1410, frontWeight: 0.55, cgHeight: 0.52, wheelMass: 20, tireSize: [225, 45, 17],
  hz: [1.4, 1.5], arb: [0.9, 0.5], turnR: 5.1, steerRatio: 15.0,
  idleRpm: 700, redline: 7000, limiter: 7200, engineInertia: 0.20,
  power: { ps: 280, psRpm: 6400, nm: 343.2, nmRpm: 3200 },
  turbo: { naFrac: 0.55, spoolStart: 2200, spoolFull: 3300, lag: 0.5 },
  gears: [3.369, 0, 3.214, 1.925, 1.302, 1.000, 0.752], finalDrive: 4.111, drive: 'FR',
  lsd: { type: 'viscous', bias: 1, visc: 25 }, cdA: 0.68,
  meter: { tachMax: 9, red: 7000, sweep: 220, speed: 'needle', speedMax: 180, face: '#101010', num: '#ffffff', needle: '#ff6a1e', light: '#ff7a3a', italic: true, boost: true },
  frontOverhang: 0.94, color: 0x1e4e9c, spoiler: [4.45, 1.05, 1.3],
  profile: [[0, 0.22], [0.04, 0.48], [0.14, 0.68], [0.65, 0.78], [1.40, 0.88], [1.65, 0.92], [2.35, 1.30], [2.65, 1.34], [3.45, 1.33], [3.85, 1.24], [4.25, 1.02], [4.62, 0.98], [4.68, 0.78], [4.66, 0.42], [4.62, 0.24]],
  glass: [[1.68, 0.94], [2.38, 1.28], [3.42, 1.29], [3.82, 1.22], [4.18, 1.01], [3.85, 0.94], [1.72, 0.92]],
});

export const CARS = [EP3, EK9, SG9, ZN8, GIULIA, ER34];
export const carById = (id) => CARS.find((c) => c.id === id) || EP3;
