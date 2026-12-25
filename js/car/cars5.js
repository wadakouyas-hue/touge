// 5台（2026-12-23 追加、yas）。主な値は公表値（出典 /mnt/project-files/レースゲーム/車両諸元_5台_v0.42.csv）。
// 重量配分・重心・ばね下・揺れの速さ・ハンドルのギア比・過給の立ち上がり・エンジンの慣性・空気抵抗・回転の上限は、断りが無ければ [推]。
// 横の輪郭と窓・ホイールは looks.js（tools/car/cars.py が書く）
import { make } from './make.js';

export const CX60 = make({
  id: 'cx60_kh3p', name: 'Mazda CX-60 XD L Package (KH3P, 2023, 3.3ディーゼル 8AT 2WD)', engineLayout: 'i6', cc: 3283,
  exhaust: { spread: 0.6, merge: '6-1', pipeLen: 2.6, pipeDia: 65, center: 1.0, rear: 'chamber', tips: 2, side: 'both', diesel: 0.5 },
  length: 4.74, width: 1.89, height: 1.685, wheelbase: 2.87, trackF: 1.64, trackR: 1.645,
  mass: 1810, frontWeight: 1000 / 1840, cgHeight: 0.61, wheelMass: 24, tireSize: [235, 50, 20],  // 重量配分は同じ形の別グレードの前軸重・後軸重
  hz: [1.4, 1.55], travel: 0.2, rest: 0.33, turnR: 5.4, steerRatio: 15.0,
  idleRpm: 650, redline: 4800, limiter: 5200, engineInertia: 0.28,
  power: { ps: 231, psRpm: 4000, nm: 500, nmRpm: 1500 },
  turbo: { naFrac: 0.45, spoolStart: 1000, spoolFull: 1500, lag: 0.4 },
  gears: [4.034, 0, 5.258, 3.303, 2.129, 1.705, 1.300, 1.000, 0.822, 0.628], finalDrive: 3.307, drive: 'FR',
  lsd: { type: 'open', bias: 1 }, cdA: 0.87, automatic: true, tcs: true,
  meter: { tachMax: 6, red: 4800, sweep: 240, speed: 'needle', speedMax: 240, face: '#101012', num: '#ffffff', needle: '#e8e8e8', light: '#ffffff' },
  frontOverhang: 0.845, color: 0x1b2f63, spoiler: null,
});

export const YARIS15 = make({
  id: 'yaris_mxpa10', name: 'Toyota Yaris Z 1.5 (MXPA10, 2020, 6MT)', engineLayout: 'i3', cc: 1490,
  exhaust: { spread: 0.7, merge: '3-1', pipeLen: 2.2, pipeDia: 48, center: 0.8, rear: 'chamber', tips: 1, side: 'right' },
  length: 3.94, width: 1.695, height: 1.5, wheelbase: 2.55, trackF: 1.48, trackR: 1.475,
  mass: 1000, frontWeight: 0.62, cgHeight: 0.52, wheelMass: 15, tireSize: [185, 55, 16],
  hz: [1.45, 1.65], turnR: 5.1, steerRatio: 14.0,
  idleRpm: 750, redline: 6800, limiter: 7000, engineInertia: 0.11,
  power: { ps: 120, psRpm: 6600, nm: 145, nmRpm: 4800 },
  gears: [3.333, 0, 3.538, 2.045, 1.392, 1.029, 0.818, 0.658], finalDrive: 4.214, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.65, tcs: true,
  meter: { tachMax: 8, red: 6800, sweep: 230, speed: 'digital', face: '#0e0f12', num: '#ffffff', needle: '#ff5a3a', light: '#d8ecff' },
  frontOverhang: 0.815, color: 0xeeeeea, spoiler: null,
});

export const M3E36 = make({
  id: 'm3_e36', name: 'BMW M3 3.2 Coupe (E36, 1996, 6MT)', engineLayout: 'i6', cc: 3201,
  // タイヤは前 225/45ZR17・後 245/40ZR17。差動制限は 25%（公表値）を機械式として近似
  exhaust: { spread: 0.3, merge: '6-2-1', pipeLen: 1.9, pipeDia: 65, center: 0.7, rear: 'chamber', tips: 2, side: 'left' },
  length: 4.433, width: 1.71, height: 1.335, wheelbase: 2.7, trackF: 1.422, trackR: 1.444,
  mass: 1440, frontWeight: 0.5, cgHeight: 0.48, wheelMass: 20, tireSize: [225, 45, 17], tireSizeR: [245, 40, 17],
  hz: [1.6, 1.75], arb: [0.9, 0.5], turnR: 5.35, steerRatio: 15.0,
  idleRpm: 850, redline: 7600, limiter: 7700, engineInertia: 0.17,
  power: { ps: 321, psRpm: 7400, nm: 350, nmRpm: 3250 },
  gears: [3.746, 0, 4.227, 2.528, 1.669, 1.226, 1.000, 0.828], finalDrive: 3.23, drive: 'FR',
  lsd: { type: 'mechanical', bias: 1.7, preload: 40 }, cdA: 0.65,
  meter: { tachMax: 9, red: 7600, sweep: 240, speed: 'needle', speedMax: 280, face: '#0f0f0f', num: '#f4f4f4', needle: '#e8402a', light: '#ff8a2a' },
  frontOverhang: 0.76, color: 0x2a4c9c, spoiler: null,
});

// yas 2026-12-23「ワゴンではなくセダンのB4」。id は記録と開放を残すため legacy_bpe のまま（実車の型式は BLE）
export const LEGACY30R = make({
  id: 'legacy_bpe', name: 'Subaru Legacy B4 3.0R (BLE, 2006, 5AT)', engineLayout: 'b6', cc: 2999,
  exhaust: { spread: 0.4, merge: 'dual', pipeLen: 2.3, pipeDia: 55, center: 1.0, rear: 'chamber', tips: 2, side: 'both' },
  length: 4.635, width: 1.73, height: 1.425, wheelbase: 2.67, trackF: 1.495, trackR: 1.485,
  mass: 1470, frontWeight: 0.58, cgHeight: 0.50, wheelMass: 19, tireSize: [215, 45, 17],
  hz: [1.4, 1.5], arb: [0.9, 0.5], turnR: 5.4, steerRatio: 15.0,
  idleRpm: 700, redline: 7000, limiter: 7200, engineInertia: 0.18,
  power: { ps: 250, psRpm: 6600, nm: 304, nmRpm: 4200 },
  gears: [2.370, 0, 3.540, 2.264, 1.471, 1.000, 0.834], finalDrive: 3.272, drive: 'AWD',
  awd: { split: 0.45, centerBias: 1.8, frontBias: 1.0 },  // 前45:後55 の不等配分。差動制限の強さは [推]
  lsd: { type: 'viscous', bias: 1, visc: 15 }, cdA: 0.64, automatic: true, tcs: true,
  meter: { tachMax: 8, red: 7000, sweep: 240, speed: 'needle', speedMax: 180, face: '#101113', num: '#ffffff', needle: '#e8352b', light: '#ffffff' },
  frontOverhang: 0.95, color: 0x8a898e, spoiler: null,
});

export const ALTORS = make({
  id: 'alto_ha36s', name: 'Suzuki Alto Turbo RS (HA36S, 2015, 5AGS)', engineLayout: 'i3', cc: 658,
  // 5AGS = クラッチを機械が切るMT。変速の間に駆動が途切れる（shiftTime は [推]）
  exhaust: { spread: 0.8, merge: '3-1', pipeLen: 1.9, pipeDia: 42, center: 0.6, rear: 'chamber', tips: 1, side: 'right' },
  length: 3.395, width: 1.475, height: 1.5, wheelbase: 2.46, trackF: 1.295, trackR: 1.3,
  mass: 670, frontWeight: 0.63, cgHeight: 0.51, wheelMass: 12, tireSize: [165, 55, 15],
  hz: [1.65, 1.8], turnR: 4.6, steerRatio: 15.5,
  idleRpm: 850, redline: 7000, limiter: 7300, engineInertia: 0.06,
  power: { ps: 64, psRpm: 6000, nm: 98, nmRpm: 3000 },
  turbo: { naFrac: 0.55, spoolStart: 1800, spoolFull: 2800, lag: 0.35 },
  gears: [3.272, 0, 3.818, 2.277, 1.608, 1.161, 0.783], finalDrive: 4.705, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.62, automatic: true, shiftTime: 0.3, tcs: true,
  meter: { tachMax: 8, red: 7000, sweep: 230, speed: 'needle', speedMax: 140, face: '#121212', num: '#ffffff', needle: '#ff3a2a', light: '#ff5a4a', boost: true },
  frontOverhang: 0.56, color: 0xf1f1ed, spoiler: null,
});

export const CARS5 = [CX60, YARIS15, M3E36, LEGACY30R, ALTORS];
