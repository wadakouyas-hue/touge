// 2026-12-23 追加の5台（v0.45、yas）。グレードは Claude が選んだ。出典は 車両諸元_5台_v0.45.csv
// 重量配分・重心・揺れの速さ・減衰・空気抵抗・ハンドルのギア比・回転の上限は、断りが無い限り [推]
import { make } from './make.js';

export const SKYLINE400R = make({
  id: 'skyline_rv37', name: 'Nissan Skyline 400R (RV37, 2020)', engineLayout: 'v6', cc: 2997,
  exhaust: { spread: 0.4, merge: 'dual', pipeLen: 2.0, pipeDia: 60, center: 0.8, rear: 'chamber', tips: 2, side: 'both' },
  length: 4.81, width: 1.82, height: 1.44, wheelbase: 2.85, trackF: 1.53, trackR: 1.56,
  mass: 1760, frontWeight: 0.56, cgHeight: 0.51, wheelMass: 23, tireSize: [245, 40, 19],
  hz: [1.45, 1.6], turnR: 5.6, steerRatio: 14.0,
  idleRpm: 700, redline: 6800, limiter: 7000, engineInertia: 0.2,
  power: { ps: 405, psRpm: 6400, nm: 475, nmRpm: 1600 },
  turbo: { naFrac: 0.6, spoolStart: 1200, spoolFull: 2000, lag: 0.3 },
  gears: [3.858, 0, 4.783, 3.102, 1.984, 1.371, 1.0, 0.87, 0.775], finalDrive: 3.133, drive: 'FR',
  lsd: { type: 'open', bias: 1 }, cdA: 0.6, automatic: true, tcs: true,
  meter: { tachMax: 9, red: 7000, sweep: 230, speed: 'needle', speedMax: 260, face: '#101114', num: '#ffffff', needle: '#ff3a2a', light: '#e8ecff', boost: true },
  frontOverhang: 0.845, color: 0x47626f, spoiler: null,
});

export const PAJEROEVO = make({
  // スーパーセレクト4WD は 4H（センターデフあり・ビスカス）で走る形。前後の配分は [推]
  id: 'pajero_v55w', name: 'Mitsubishi Pajero Evolution (V55W, 1997, 5MT)', engineLayout: 'v6', cc: 3497,
  exhaust: { spread: 0.45, merge: 'dual', pipeLen: 2.1, pipeDia: 60, center: 0.7, rear: 'chamber', tips: 2, side: 'both' },
  length: 4.075, width: 1.875, height: 1.915, wheelbase: 2.42, trackF: 1.59, trackR: 1.59,
  mass: 1970, frontWeight: 0.54, cgHeight: 0.7, wheelMass: 32, tireSize: [265, 70, 16],
  hz: [1.4, 1.5], travel: 0.24, rest: 0.36, arb: [1.1, 0.7], turnR: 5.3, steerRatio: 17.0,
  idleRpm: 750, redline: 6800, limiter: 7100, engineInertia: 0.24, vtecRpm: 5000,
  power: { ps: 280, psRpm: 6500, nm: 348, nmRpm: 3000 },
  gears: [3.553, 0, 3.952, 2.238, 1.398, 1.0, 0.819], finalDrive: 4.636, drive: 'AWD',
  awd: { split: 0.33, centerBias: 1.8, frontBias: 1.6 }, lsd: { type: 'torsen', bias: 2.0 }, cdA: 1.25,
  meter: { tachMax: 8, red: 7000, sweep: 220, speed: 'needle', speedMax: 180, face: '#111214', num: '#ffffff', needle: '#ff5a2a', light: '#ff9a5a' },
  frontOverhang: 0.735, color: 0xc8141c, spoiler: null,
});

export const PRELUDEBF1 = make({
  // e:HEV（gearless.js）。モーター 184PS/315N·m、エンジン 141PS/182N·m は公表値。S MODE = 実車の S+ シフト（仮想の8段）。power はモーターの値
  // 減速比・直結の比・電池・仮想の段の比（gears）は [推]。0-60mph の計測 6.5秒（S+ シフトでは 7.3秒、carscoops.com が伝えた Car and Driver の値）に合わせた
  hybrid: { virtual: true, nm: 315, kW: 135, maxRpm: 14500, ratio: 9.3, engNm: 182, engNmRpm: 4500, engKW: 104, engRpm: 6000, direct: 2.8, batKW: 32, kWh: 1.05, evKW: 14, spool: 3800, coast: 0.45, coastS: 1.0, J: 2.6 },
  id: 'prelude_bf1', name: 'Honda Prelude e:HEV (BF1, 2025)', engineLayout: 'i4', cc: 1993,
  exhaust: { spread: 0.4, merge: '4-1', pipeLen: 2.2, pipeDia: 50, center: 1.0, rear: 'chamber', tips: 1, side: 'right', pop: 0 },
  length: 4.52, width: 1.88, height: 1.355, wheelbase: 2.605, trackF: 1.625, trackR: 1.615,
  mass: 1460, frontWeight: 0.61, cgHeight: 0.48, wheelMass: 22, tireSize: [235, 40, 19],
  hz: [1.5, 1.65], turnR: 5.7, steerRatio: 12.0,
  idleRpm: 1000, redline: 6000, limiter: 6300, engineInertia: 0.13,
  power: { ps: 184, psRpm: 5000, nm: 315, nmRpm: 1500 },
  gears: [2.6, 0, 4.2, 3.0, 2.25, 1.78, 1.47, 1.23, 1.05, 0.89], finalDrive: 3.2, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.6, automatic: true, tcs: true,
  meter: { tachMax: 7, red: 6000, sweep: 240, speed: 'digital', face: '#0c0e12', num: '#ffffff', needle: '#3aa0ff', light: '#9fd0ff' },
  frontOverhang: 0.95, color: 0xeef0f1, spoiler: null,
});

export const KIZASHI = make({
  // CVT（gearless.js）。変速比 2.349〜0.394・最終減速比は公表値、後退は [推]
  id: 'kizashi_re91s', name: 'Suzuki Kizashi (RE91S, 2009, 2WD, CVT)', engineLayout: 'i4', cc: 2393,
  exhaust: { spread: 0.4, merge: '4-2-1', pipeLen: 2.2, pipeDia: 52, center: 0.9, rear: 'chamber', tips: 2, side: 'both', pop: 0.6 },
  length: 4.65, width: 1.82, height: 1.48, wheelbase: 2.7, trackF: 1.565, trackR: 1.565,
  mass: 1490, frontWeight: 0.6, cgHeight: 0.53, wheelMass: 21, tireSize: [235, 45, 18],
  hz: [1.45, 1.6], turnR: 5.5, steerRatio: 15.0,
  idleRpm: 700, redline: 6500, limiter: 6800, engineInertia: 0.15,
  power: { ps: 188, psRpm: 6500, nm: 230, nmRpm: 4000 },
  cvt: { ratio: [2.349, 0.394] }, drivetrainEff: 0.86, gears: [1.75, 0, 2.349], finalDrive: 5.798, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.67, automatic: true, tcs: true,
  meter: { tachMax: 8, red: 6500, sweep: 230, speed: 'needle', speedMax: 180, face: '#121316', num: '#ffffff', needle: '#ff3a2a', light: '#e6ecff' },
  frontOverhang: 0.93, color: 0x85878b, spoiler: null,
});

export const ELISE111R = make({
  // タイヤは前 175/55R16・後 225/45R17。6速・後退の比は記憶による値
  id: 'elise_111r', name: 'Lotus Elise 111R (Series 2, 2004, 6MT)', engineLayout: 'i4', cc: 1796,
  exhaust: { spread: 0.3, merge: '4-2-1', pipeLen: 0.9, pipeDia: 55, center: 0.2, rear: 'chamber', tips: 2, side: 'center' },
  length: 3.8, width: 1.72, height: 1.13, wheelbase: 2.3, trackF: 1.457, trackR: 1.503,
  mass: 880, frontWeight: 0.39, cgHeight: 0.43, wheelMass: 14, tireSize: [175, 55, 16], tireSizeR: [225, 45, 17],
  hz: [1.6, 1.8], arb: [1.0, 0.1], turnR: 5.2, steerRatio: 15.8,
  idleRpm: 850, redline: 8000, limiter: 8500, engineInertia: 0.09, vtecRpm: 6200,
  power: { ps: 192, psRpm: 7800, nm: 181, nmRpm: 6800 },
  gears: [3.25, 0, 3.166, 2.05, 1.481, 1.166, 0.916, 0.815], finalDrive: 4.529, drive: 'MR',
  lsd: { type: 'open', bias: 1 }, cdA: 0.65,
  meter: { tachMax: 10, red: 8000, sweep: 240, speed: 'needle', speedMax: 260, face: '#e9ebec', num: '#15171a', needle: '#e02a1e', light: '#c9e0ff' },
  frontOverhang: 0.74, color: 0x6e0f1e, spoiler: null,
});

// 2026-12-24 追加（v0.49、形は v0.50 で写真5枚に合わせた、車体は写真の赤、AI の CR-X だけ黒。yas「黒いCR-X」。EF8 SiR と読んだ）。出典は 車両諸元_CR-X_v0.49.csv。トレッドは記憶による値
export const CRX = make({
  id: 'crx_ef8', name: 'Honda CR-X SiR (EF8, 1989)', engineLayout: 'i4', cc: 1595,
  exhaust: { spread: 0.4, merge: '4-2-1', pipeLen: 1.7, pipeDia: 48, center: 0.6, rear: 'chamber', tips: 2, side: 'left' },
  length: 3.8, width: 1.675, height: 1.27, wheelbase: 2.3, trackF: 1.45, trackR: 1.455,
  mass: 970, frontWeight: 0.62, cgHeight: 0.46, wheelMass: 14, tireSize: [195, 60, 14],
  hz: [1.5, 1.7], turnR: 4.8, steerRatio: 16.0,
  idleRpm: 800, redline: 8000, limiter: 8200, engineInertia: 0.11, vtecRpm: 5500,
  power: { ps: 160, psRpm: 7600, nm: 152, nmRpm: 7000 },
  gears: [3.0, 0, 3.166, 2.052, 1.416, 1.103, 0.87], finalDrive: 4.266, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.57,
  meter: { tachMax: 9, red: 8000, sweep: 230, speed: 'needle', speedMax: 180, face: '#121212', num: '#f4f4f0', needle: '#ff5a1e', light: '#ffb070' },
  frontOverhang: 0.785, color: 0x8a0f1a, spoiler: null,
});

export const CARS6 = [SKYLINE400R, PAJEROEVO, PRELUDEBF1, KIZASHI, ELISE111R, CRX];
