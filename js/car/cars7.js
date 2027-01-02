// 2026-12-24 追加の3台（v0.68、yas のリスト100台から「ビートとマーチ12SR、156GTAからいこうかな」）。出典は 車両諸元_3台_v0.68.csv
// 重量配分（156 以外）・重心・揺れの速さ・減衰・空気抵抗・ハンドルのギア比・回転の上限・前の張り出しは、断りが無い限り [推]
import { make } from './make.js';

export const BEAT = make({
  // タイヤは前 155/65R13・後 165/60R14
  id: 'beat_pp1', name: 'Honda Beat (PP1, 1991, 5MT)', engineLayout: 'i3', cc: 656,
  exhaust: { spread: 0.8, merge: '3-1', pipeLen: 0.9, pipeDia: 42, center: 0.3, rear: 'chamber', tips: 1, side: 'center' },
  length: 3.295, width: 1.395, height: 1.175, wheelbase: 2.28, trackF: 1.21, trackR: 1.21,
  mass: 760, frontWeight: 0.43, cgHeight: 0.44, wheelMass: 11, tireSize: [155, 65, 13], tireSizeR: [165, 60, 14],
  hz: [1.55, 1.75], turnR: 4.6, steerRatio: 17.0,
  idleRpm: 900, redline: 8500, limiter: 8800, engineInertia: 0.05,
  power: { ps: 64, psRpm: 8100, nm: 60, nmRpm: 7000 },
  gears: [4.3, 0, 3.428, 2.166, 1.576, 1.172, 0.941], finalDrive: 5.714, drive: 'MR',
  lsd: { type: 'open', bias: 1 }, cdA: 0.53,
  meter: { tachMax: 10, red: 8500, sweep: 240, speed: 'needle', speedMax: 140, face: '#e8e6dc', num: '#17191b', needle: '#e0341e', light: '#fff2c8' },
  open: true, frontOverhang: 0.53, color: 0xf2c40a, spoiler: null,
});

export const MARCH12SR = make({
  id: 'march_ak12', name: 'Nissan March 12SR (AK12, 2004, 5MT)', engineLayout: 'i4', cc: 1240,
  exhaust: { spread: 0.4, merge: '4-2-1', pipeLen: 1.8, pipeDia: 48, center: 0.5, rear: 'chamber', tips: 1, side: 'right' },
  length: 3.695, width: 1.67, height: 1.505, wheelbase: 2.43, trackF: 1.46, trackR: 1.445,
  mass: 920, frontWeight: 0.64, cgHeight: 0.52, wheelMass: 15, tireSize: [185, 55, 15],
  hz: [1.65, 1.85], turnR: 4.4, steerRatio: 15.5,
  idleRpm: 800, redline: 7000, limiter: 7300, engineInertia: 0.08,
  power: { ps: 108, psRpm: 6900, nm: 134, nmRpm: 3600 },
  gears: [3.545, 0, 3.727, 2.047, 1.392, 1.029, 0.82], finalDrive: 4.066, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.65,
  meter: { tachMax: 8, red: 7000, sweep: 230, speed: 'needle', speedMax: 180, face: '#f0efe9', num: '#1b1d20', needle: '#e0341e', light: '#ffffff' },
  frontOverhang: 0.69, color: 0xb3b7bd, spoiler: null,
});

export const ALFA156GTA = make({
  // 重量配分は試乗記の前軸 930kg / 1420kg から。ハンドルは端から端まで 1.75 回転（同じ試乗記）に合わせたギア比。LSD は注文装備なので無し
  id: 'alfa156_gta', name: 'Alfa Romeo 156 GTA (932, 2002, 6MT)', engineLayout: 'v6', cc: 3179,
  exhaust: { spread: 0.45, merge: 'dual', pipeLen: 2.1, pipeDia: 58, center: 0.6, rear: 'chamber', tips: 2, side: 'left' },
  length: 4.43, width: 1.765, height: 1.4, wheelbase: 2.595, trackF: 1.52, trackR: 1.51,
  mass: 1420, frontWeight: 0.655, cgHeight: 0.5, wheelMass: 20, tireSize: [225, 45, 17],
  hz: [1.6, 1.75], turnR: 5.8, steerRatio: 9.6,
  idleRpm: 800, redline: 7000, limiter: 7200, engineInertia: 0.18,
  power: { ps: 250, psRpm: 6200, nm: 300, nmRpm: 4800 },
  gears: [3.545, 0, 3.5, 2.235, 1.52, 1.161, 0.971, 0.818], finalDrive: 3.733, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.65, tcs: true,
  meter: { tachMax: 8, red: 7000, sweep: 230, speed: 'needle', speedMax: 280, face: '#141416', num: '#ffffff', needle: '#ff3a2a', light: '#ffb070' },
  frontOverhang: 0.935, color: 0xc01520, spoiler: null,
});

// 2026-12-25 追加（v0.70、yas「アルシオーネいってみよう」、写真からアルシオーネ SVX と読んだ）。出典は 車両諸元_SVX_v0.70.csv
export const SVX = make({
  // 変速比と前後の重さの配分は米国の愛好家サイトの表、4速 0.694 は Wikipedia の変速機一覧で確認。前36:後64 の不等配分（VTD）
  id: 'svx_cxw', name: 'Subaru Alcyone SVX (CXW, 1993, 4AT)', engineLayout: 'b6', cc: 3318,
  exhaust: { spread: 0.4, merge: 'dual', pipeLen: 2.4, pipeDia: 54, center: 1.0, rear: 'chamber', tips: 2, side: 'both' },
  length: 4.625, width: 1.77, height: 1.3, wheelbase: 2.61, trackF: 1.5, trackR: 1.48,
  mass: 1580, frontWeight: 0.59, cgHeight: 0.49, wheelMass: 20, tireSize: [225, 50, 16],
  hz: [1.35, 1.45], arb: [0.9, 0.5], turnR: 5.4, steerRatio: 16.0,
  idleRpm: 700, redline: 6800, limiter: 7000, engineInertia: 0.2,
  power: { ps: 240, psRpm: 6000, nm: 309, nmRpm: 4800 },
  gears: [2.272, 0, 2.785, 1.545, 1.000, 0.694], finalDrive: 3.545, drive: 'AWD',
  awd: { split: 0.36, centerBias: 1.8, frontBias: 1.0 },
  lsd: { type: 'viscous', bias: 1, visc: 15 }, cdA: 0.57, automatic: true,
  meter: { tachMax: 8, red: 6800, sweep: 240, speed: 'needle', speedMax: 180, face: '#17181b', num: '#f3f3ee', needle: '#ff5a2a', light: '#ffe2b0' },
  frontOverhang: 1.015, color: 0xb4b8c0, spoiler: null,
});

// アルファロメオ ブレラ 3.2 JTS Q4 スカイウインドウ（2006年、日本仕様、6MT）。yas 2026-12-25、グレードは Claude が選んだ
  // 変速比・トレッド・前43:後57 の配分（トルセンC）・タイヤはメーカーの報道資料（2006年）、重さは国内のカタログ値。前後の重さの配分 0.60 は [推]
const BRERA = make({
  id: 'brera_939', name: 'Alfa Romeo Brera 3.2 JTS Q4 (939, 2006, 6MT)', engineLayout: 'v6', cc: 3195,
  exhaust: { spread: 0.35, merge: 'dual', pipeLen: 2.3, pipeDia: 56, center: 0.8, rear: 'chamber', tips: 4, side: 'both' },
  length: 4.415, width: 1.83, height: 1.38, wheelbase: 2.53, trackF: 1.58, trackR: 1.56,
  mass: 1750, frontWeight: 0.60, cgHeight: 0.51, wheelMass: 23, tireSize: [235, 45, 18],
  hz: [1.45, 1.6], turnR: 5.35, steerRatio: 12.7,
  idleRpm: 750, redline: 6800, limiter: 7000, engineInertia: 0.2,
  power: { ps: 260, psRpm: 6300, nm: 322, nmRpm: 4500 },
  gears: [3.749, 0, 3.917, 2.040, 1.365, 1.048, 0.846, 0.740], finalDrive: 3.895, drive: 'AWD',
  awd: { split: 0.43, centerBias: 2.5, frontBias: 1.0 },
  lsd: { type: 'open', bias: 1 }, cdA: 0.71,
  meter: { tachMax: 8, red: 6800, sweep: 240, speed: 'needle', speedMax: 260, face: '#141417', num: '#f3f3ee', needle: '#e8252a', light: '#ffd9d0' },
  frontOverhang: 0.94, color: 0xa3101f, spoiler: null,
});

// アコード ユーロR（CL1、2000〜2002年、yas 2026-12-25「アコードユーロr」）。長さ・重さ・出力・変速比・トレッド・最小回転半径は、同じ中身のトルネオ ユーロR のメーカー諸元表と国内カタログの値。
// 前後の重さの配分・重心・ばね・回転の上限・LSD の種類と効き・空気抵抗は [推]。出典は 車両諸元_アコードユーロR_v0.72.csv
const ACCORD_CL1 = make({
  id: 'accord_cl1', name: 'Honda Accord Euro R (CL1, 2000, 5MT)', engineLayout: 'i4', cc: 2156,
  exhaust: { spread: 0.35, merge: '4-2-1', pipeLen: 2.4, pipeDia: 56, center: 0.8, rear: 'chamber', tips: 2, side: 'both' },
  length: 4.68, width: 1.72, height: 1.405, wheelbase: 2.665, trackF: 1.485, trackR: 1.485,
  mass: 1330, frontWeight: 0.625, cgHeight: 0.49, wheelMass: 19, tireSize: [205, 50, 16],
  hz: [1.6, 1.75], turnR: 5.6, steerRatio: 15.0,
  idleRpm: 800, redline: 7600, limiter: 7900, engineInertia: 0.15, vtecRpm: 5200,
  power: { ps: 220, psRpm: 7200, nm: 221, nmRpm: 6700 },
  gears: [3.0, 0, 3.285, 2.090, 1.481, 1.071, 0.812], finalDrive: 4.266, drive: 'FF',
  lsd: { type: 'helical', bias: 2.2 }, cdA: 0.63,
  meter: { tachMax: 9, red: 7600, sweep: 230, speed: 'needle', speedMax: 180, face: '#e9e9e4', num: '#1c1c1c', needle: '#e03020', light: '#ffb070' },
  frontOverhang: 0.945, color: 0xeef0ee, spoiler: null,
});
// 変速比は同じ車体の 5MT（メーカーの諸元表）の値で、GT-Z と同じかは未確認 [推]。前後の重さの配分・重心・ばね・回転の上限・過給の割合・空気抵抗も [推]
// タイヤは前 205/60R15・後 215/60R15。LSD は注文品なので純正は「なし」。出典は 車両諸元_コンフォートGT-Z_v0.77.csv
// turbo.sc = スーパーチャージャー（エンジンの力で直接回すので、遅れがほとんど無く低い回転から効く）
const COMFORT_GTZ = make({
  id: 'comfort_gtz', name: 'Toyota Comfort GT-Z Supercharger (SXS13Y, 2003, 5MT)', engineLayout: 'i4', cc: 1998,
  exhaust: { spread: 0.45, merge: '4-2-1', pipeLen: 2.7, pipeDia: 50, center: 0.8, rear: 'chamber', tips: 1, side: 'left', pop: 1 },
  length: 4.59, width: 1.695, height: 1.48, wheelbase: 2.68, trackF: 1.475, trackR: 1.45,
  mass: 1320, frontWeight: 0.55, cgHeight: 0.53, wheelMass: 18, tireSize: [205, 60, 15], tireSizeR: [215, 60, 15],
  hz: [1.55, 1.65], turnR: 4.9, steerRatio: 17.5,
  idleRpm: 750, redline: 6400, limiter: 6600, engineInertia: 0.16,
  turbo: { sc: true, naFrac: 0.80, spoolStart: 300, spoolFull: 1800, lag: 0.04 },
  power: { ps: 160, psRpm: 6100, nm: 221, nmRpm: 3300 },
  gears: [4.091, 0, 3.954, 2.141, 1.384, 1.000, 0.850], finalDrive: 3.583, drive: 'FR',
  lsd: { type: 'open', bias: 1 }, cdA: 0.78,
  meter: { tachMax: 8, red: 6400, sweep: 240, speed: 'needle', speedMax: 180, face: '#121314', num: '#f2f2f0', needle: '#ff5a2a', light: '#ffc070', boost: true },
  frontOverhang: 0.76, color: 0xf1f2f0, spoiler: null,
});

// カローラフィールダー Z エアロツアラー（v0.78、yas 2026-12-25、写真5枚）。出典は 車両諸元_カローラフィールダーZ_v0.78.csv。190PS の 2ZZ-GE（6200rpm で高回転用のカムに切り替わる）＋6速MT。2002年の試乗記事の車（1190kg、195/55R16）に合わせた。見た目のホイールは写真の網目で、16インチより少し大きい
const FIELDER = make({
  id: 'fielder_zze123', name: 'Toyota Corolla Fielder Z Aero Tourer (ZZE123G, 2002, 6MT)', engineLayout: 'i4', cc: 1795,
  exhaust: { spread: 0.4, merge: '4-2-1', pipeLen: 2.7, pipeDia: 50, center: 0.7, rear: 'chamber', tips: 1, side: 'right' },
  length: 4.41, width: 1.695, height: 1.52, wheelbase: 2.6, trackF: 1.48, trackR: 1.46,
  mass: 1190, frontWeight: 0.61, cgHeight: 0.54, wheelMass: 17, tireSize: [195, 55, 16],
  hz: [1.5, 1.65], turnR: 5.1, steerRatio: 16.0,
  idleRpm: 800, redline: 7800, limiter: 8200, engineInertia: 0.11, vtecRpm: 6200,
  power: { ps: 190, psRpm: 7600, nm: 180, nmRpm: 6800 },
  gears: [3.25, 0, 3.166, 2.05, 1.481, 1.166, 0.916, 0.725], finalDrive: 4.529, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.72,
  meter: { tachMax: 9, red: 7800, sweep: 240, speed: 'needle', speedMax: 180, face: '#101214', num: '#f4f4f2', needle: '#ff4a2a', light: '#ffb060' },
  frontOverhang: 0.86, color: 0xb9bdc1, spoiler: null,
});
// S2000（AP1、1999年、6MT。v0.79、yas 2026-12-25「S2000」）。寸法・重さ・出力・トルク・変速比・トレッド・タイヤはホンダの主要諸元（1999年4月）。前後の重さは 50:50（同社の発表）
// 最終減速比は 1次 1.160 × 2次 4.100 = 4.756。タイヤは前 205/55R16・後 225/50R16。重心の高さ・ばね・回転の限界・カムの切り替わる回転・空気抵抗は [推]
const S2000 = make({
  id: 's2000_ap1', name: 'Honda S2000 (AP1, 1999, 6MT)', engineLayout: 'i4', cc: 1997,
  exhaust: { spread: 0.25, merge: '4-1', pipeLen: 2.6, pipeDia: 60, center: 0.65, rear: 'chamber', tips: 2, side: 'both' },
  length: 4.135, width: 1.75, height: 1.285, wheelbase: 2.4, trackF: 1.47, trackR: 1.51,
  mass: 1240, frontWeight: 0.50, cgHeight: 0.45, wheelMass: 19, tireSize: [205, 55, 16], tireSizeR: [225, 50, 16],
  hz: [1.7, 1.8], turnR: 5.4, steerRatio: 14.9,
  idleRpm: 850, redline: 9000, limiter: 9200, engineInertia: 0.10, vtecRpm: 5850,
  power: { ps: 250, psRpm: 8300, nm: 218, nmRpm: 7500 },
  gears: [2.8, 0, 3.133, 2.045, 1.481, 1.161, 0.97, 0.81], finalDrive: 4.756, drive: 'FR',
  lsd: { type: 'torsen', bias: 2.4 }, cdA: 0.72,
  meter: { tachMax: 10, red: 9000, sweep: 180, speed: 'digital', speedMax: 180, face: '#0c0b0a', num: '#ff9a3c', needle: '#ff7a1e', light: '#ff9a3c' },
  frontOverhang: 0.71, color: 0xb4b7bc, spoiler: null,
});
// アルファロメオ 8C コンペティツィオーネ（2007年、6段のパドル変速）。V8 は同じ系列のマセラティと共通の設計で、変速機は後輪側にある
//   公表値: 寸法・重さ・出力・トルク・タイヤ・最高速 292km/h・0-100km/h 4.2秒。変速比と最終減速比は見つからず、同じ変速機の系統の値を参考にした [推]
const ALFA8C = make({
  id: 'alfa_8c', name: 'Alfa Romeo 8C Competizione (2007, 6AT)', engineLayout: 'v8', cc: 4691,
  exhaust: { spread: 0.8, merge: 'dual', pipeLen: 2.9, pipeDia: 64, center: 0.45, rear: 'straight', tips: 4, side: 'both' },
  length: 4.381, width: 1.894, height: 1.341, wheelbase: 2.646, trackF: 1.61, trackR: 1.58,
  mass: 1585, frontWeight: 0.49, cgHeight: 0.47, wheelMass: 25, tireSize: [245, 35, 20], tireSizeR: [285, 35, 20],
  hz: [1.75, 1.85], turnR: 6.0, steerRatio: 13.5,
  idleRpm: 850, redline: 7300, limiter: 7500, engineInertia: 0.2,
  power: { ps: 450, psRpm: 7000, nm: 480, nmRpm: 4750 },
  gears: [2.9, 0, 3.21, 2.05, 1.43, 1.11, 0.91, 0.76], finalDrive: 3.73, drive: 'FR', automatic: true, shiftTime: 0.18,
  lsd: { type: 'mechanical', bias: 2.5 }, cdA: 0.72, tcs: true,
  meter: { tachMax: 9, red: 7300, sweep: 240, speed: 'needle', speedMax: 320, face: '#121214', num: '#f3f3ee', needle: '#e8252a', light: '#ffd9d0' },
  frontOverhang: 0.868, color: 0xa8101a, spoiler: null,
});
// 日産 プリメーラ 2.0Te（P10、5MT）。寸法・重さ・出力・変速比は公表値（カタログ）、cdA は輸出仕様の最高速 220km/h に合わせた [推]、前後の重さの配分・重心の高さ・ばね・回転の上限は [推]
const PRIMERA_P10 = make({
  id: 'primera_p10', name: 'Nissan Primera 2.0Te (P10, 1990, 5MT)', engineLayout: 'i4', cc: 1998,
  exhaust: { spread: 0.35, merge: '4-2-1', pipeLen: 2.5, pipeDia: 50, center: 0.85, rear: 'chamber', tips: 1, side: 'right' },
  length: 4.4, width: 1.695, height: 1.385, wheelbase: 2.55, trackF: 1.47, trackR: 1.46,
  mass: 1180, frontWeight: 0.625, cgHeight: 0.49, wheelMass: 16, tireSize: [195, 60, 14],
  hz: [1.45, 1.6], turnR: 5.4, steerRatio: 16.0,
  idleRpm: 800, redline: 7200, limiter: 7400, engineInertia: 0.15,
  power: { ps: 150, psRpm: 6400, nm: 186.3, nmRpm: 4800 },
  gears: [3.153, 0, 3.063, 1.826, 1.207, 0.926, 0.756], finalDrive: 4.176, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.6,
  meter: { tachMax: 8, red: 7200, sweep: 240, speed: 'needle', speedMax: 180, face: '#17181a', num: '#f0efe8', needle: '#e8502a', light: '#ffc890' },
  frontOverhang: 0.905, color: 0x464953, spoiler: null,
});

// BMW M635CSi（E24、1985年・5MT、v0.87、yas 2026-12-25）。出典は 車両諸元_M635CSi_v0.87.csv
// 変速比（後退も）は公表値が見つからず記憶による値 [推]。最高速255km/h・6500rpm と、当時の試乗記事の各段の速度におおよそ合う。cdA は Cd 0.39（公表）× 前面の面積 [推]
const M635CSI = make({
  id: 'm635csi_e24', name: 'BMW M635CSi (E24, 1985, 5MT)', engineLayout: 'i6', cc: 3453,
  exhaust: { spread: 0.28, merge: '6-2-1', pipeLen: 2.4, pipeDia: 65, center: 0.75, rear: 'chamber', tips: 2, side: 'right' },
  length: 4.755, width: 1.725, height: 1.355, wheelbase: 2.625, trackF: 1.43, trackR: 1.464,
  mass: 1500, frontWeight: 0.57, cgHeight: 0.5, wheelMass: 21, tireSize: [240, 45, 16.34],  // 注文品の TRX 240/45VR415（415mm = 16.34インチ）
  hz: [1.45, 1.55], turnR: 5.6, steerRatio: 16.5,
  idleRpm: 850, redline: 6800, limiter: 6900, engineInertia: 0.2,
  power: { ps: 286, psRpm: 6500, nm: 340, nmRpm: 4500 },
  gears: [3.71, 0, 3.51, 2.08, 1.35, 1.0, 0.81], finalDrive: 3.73, drive: 'FR',
  lsd: { type: 'mechanical', bias: 1.7, preload: 40 }, cdA: 0.76,
  meter: { tachMax: 8, red: 6500, sweep: 240, speed: 'needle', speedMax: 280, face: '#101112', num: '#f4f4f4', needle: '#e8402a', light: '#ff8a2a' },
  frontOverhang: 0.96, color: 0x4e6c88, spoiler: null,
});
M635CSI.info.tire = '240/45VR415';
// アルファロメオ GTV 3.0 V6 24V（916、v0.88.0、yas 2026-12-26「色は赤でいこう」）: 寸法・重さ・出力・回転直径・Cd は公表値、変速比は後の 3.2 V6 24V（6MT）の公表値で 3.0 と同じかは未確認 [推]。出典は 車両諸元_GTV_v0.88.csv。重心・ばね・音は [推]
const GTV916 = make({
  id: 'gtv_916', name: 'Alfa Romeo GTV 3.0 V6 24V (916, 1999, 6MT)', engineLayout: 'v6', cc: 2959,
  exhaust: { spread: 0.45, merge: 'dual', pipeLen: 2.2, pipeDia: 56, center: 0.65, rear: 'chamber', tips: 2, side: 'left' },
  length: 4.285, width: 1.78, height: 1.318, wheelbase: 2.54, trackF: 1.499, trackR: 1.506,
  mass: 1415, frontWeight: 0.63, cgHeight: 0.49, wheelMass: 20, tireSize: [225, 45, 17],
  hz: [1.55, 1.7], turnR: 5.4, steerRatio: 11.3,
  idleRpm: 800, redline: 7000, limiter: 7100, engineInertia: 0.17,
  power: { ps: 220, psRpm: 6300, nm: 270, nmRpm: 5000 },
  gears: [3.909, 0, 3.5, 2.235, 1.52, 1.156, 0.971, 0.818], finalDrive: 3.733, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.6,
  meter: { tachMax: 8, red: 7000, sweep: 240, speed: 'needle', speedMax: 260, face: '#121214', num: '#f6f2ea', needle: '#ff5a2a', light: '#ffc9a0' },
  frontOverhang: 0.925, color: 0xb30f1e, spoiler: null,
});
// クロストレック tb（v0.89、yas 2026-12-26「まだ発売前だけど笑 色は黒で」）: 試作車の発表値（全長・全幅・全高・軸距・重さ・出力・トルク・最低地上高・回転半径・タイヤ）。
// 変速比・後退・最終減速比・ハンドルの比は同じエンジンのレヴォーグ／レイバック（CB18）の公表値、トレッドは今のクロストレックの公表値で、tb と同じかは未発表 [推]
// CVT（gearless.js）。変速比の幅 4.066〜0.559 と手動の8段は CB18 の車の値、S MODE で深く踏むと、この8段で段のように上がる [推]。重量配分・重心・ばね・前後の力の配分（60:40）・過給の始まり・cdA は [推]
export const CROSSTREK_TB = make({
  id: 'crosstrek_tb', name: 'Subaru Crosstrek tb (2027, prototype, CVT)', engineLayout: 'b4', cc: 1795,
  exhaust: { spread: 0.1, merge: '4-2-1', pipeLen: 2.3, pipeDia: 54, center: 1.0, rear: 'chamber', tips: 1, side: 'left' },
  length: 4.515, width: 1.82, height: 1.55, wheelbase: 2.67, trackF: 1.56, trackR: 1.57,
  mass: 1510, frontWeight: 0.6, cgHeight: 0.57, wheelMass: 21, tireSize: [225, 60, 17],
  hz: [1.4, 1.5], travel: 0.20, rest: 0.33, turnR: 5.4, steerRatio: 13.5,
  idleRpm: 700, redline: 5900, limiter: 6100, engineInertia: 0.16,
  power: { ps: 177, psRpm: 5600, nm: 300, nmRpm: 1600 },
  turbo: { naFrac: 0.6, spoolStart: 1100, spoolFull: 1700, lag: 0.35 },
  cvt: { ratio: [4.066, 0.559], steps: [4.066, 2.600, 1.827, 1.377, 1.061, 0.836, 0.667, 0.559] }, drivetrainEff: 0.82, gears: [3.900, 0, 4.066], finalDrive: 4.379, drive: 'AWD',
  awd: { split: 0.6, centerBias: 2.0, frontBias: 1.0 }, lsd: { type: 'open', bias: 1 }, cdA: 0.80, automatic: true, tcs: true,
  meter: { tachMax: 7, red: 6000, sweep: 240, speed: 'needle', speedMax: 260, face: '#0c0d10', num: '#f4f6f8', needle: '#e8402e', light: '#ffffff', boost: true },
  frontOverhang: 0.965, color: 0x2b2e34, spoiler: null,
});
// トヨタ センチュリー（2代目 GZG50、1997年・標準仕様・フロアシフト）: 寸法・重さ・出力・最終減速比・最小回転半径は公表値。前進の変速比（トヨタ A340 系の値、後退 1.880 が同じ）、重さの配分・重心・ばね・ハンドルの比・cdA は [推]
export const CENTURY = make({
  id: 'century_gzg50', name: 'Toyota Century (GZG50, 1997, 4AT)', engineLayout: 'v12', cc: 4996,
  exhaust: { spread: 0.3, merge: 'dual', pipeLen: 2.9, pipeDia: 54, center: 1.0, rear: 'chamber', tips: 2, side: 'both' },
  length: 5.27, width: 1.89, height: 1.475, wheelbase: 3.025, trackF: 1.575, trackR: 1.575,
  mass: 1990, frontWeight: 0.54, cgHeight: 0.55, wheelMass: 23, tireSize: [225, 60, 16],
  hz: [1.1, 1.2], travel: 0.20, rest: 0.33, turnR: 5.7, steerRatio: 17.5,
  idleRpm: 600, redline: 5800, limiter: 6000, engineInertia: 0.32,
  power: { ps: 280, psRpm: 5200, nm: 480.5, nmRpm: 4000 },
  gears: [1.880, 0, 2.531, 1.531, 1.000, 0.705], finalDrive: 3.615, drive: 'FR',
  lsd: { type: 'open', bias: 1 }, cdA: 0.80, automatic: true, tcs: true,
  meter: { tachMax: 7, red: 5800, sweep: 240, speed: 'needle', speedMax: 180, face: '#14140f', num: '#f1ecd8', needle: '#f08a3a', light: '#f6e6b4' },
  frontOverhang: 0.86, color: 0x2b2e34, spoiler: null,
});
// スズキ ジムニー XC（JB64W、2018年・5MT、v0.132、yas 2026-12-27）: 寸法・重さ・出力・変速比・最小回転半径はスズキの諸元表（2018年7月〜）、トレッドは中古車情報の諸元。出典は 車両諸元_ジムニー_v0.132.csv
// 駆動は、舗装で使う 2WD（後輪、パートタイム4WD の 2H）。最終減速比 = 3.818 × 副変速機の高速側 1.320。重さの配分・重心・ばね・ハンドルのギア比・過給の始まり・cdA・回転の上限は [推]
export const JIMNY = make({
  id: 'jimny_jb64', name: 'Suzuki Jimny XC (JB64W, 2018, 5MT)', engineLayout: 'i3', cc: 658,
  exhaust: { spread: 0.8, merge: '3-1', pipeLen: 2.3, pipeDia: 42, center: 0.9, rear: 'chamber', tips: 1, side: 'right' },
  length: 3.395, width: 1.475, height: 1.725, wheelbase: 2.25, trackF: 1.265, trackR: 1.275,
  mass: 1030, frontWeight: 0.54, cgHeight: 0.65, wheelMass: 24, tireSize: [175, 80, 16],
  hz: [1.4, 1.5], travel: 0.22, rest: 0.34, arb: [1.3, 0.6], turnR: 4.8, steerRatio: 18.0,
  idleRpm: 900, redline: 7000, limiter: 7200, engineInertia: 0.08,
  power: { ps: 64, psRpm: 6000, nm: 96, nmRpm: 3500 },
  turbo: { naFrac: 0.55, spoolStart: 1900, spoolFull: 3000, lag: 0.35 },
  gears: [5.861, 0, 5.809, 3.433, 2.171, 1.354, 1.000], finalDrive: 5.040, drive: 'FR',
  lsd: { type: 'open', bias: 1 }, cdA: 1.0, tcs: true,
  meter: { tachMax: 8, red: 7000, sweep: 230, speed: 'needle', speedMax: 140, face: '#0d0e10', num: '#ffffff', needle: '#ff5a2a', light: '#ffb060' },
  frontOverhang: 0.525, color: 0xf1f1ed, spoiler: null,
});
// ランサーエボリューションVI GSR トミー・マキネン・エディション（CP9A、2000年、v0.133、yas 2026-12-27）: 寸法・重さ・出力・トルク・タイヤは中古車情報の諸元。出典は 車両諸元_3台_v0.133.csv
// 変速比は GSR の値、トレッド・前後の重さ・重心・ばね・センターデフの配分・過給の回り方・cdA は [推]。後ろの左右の力の配分（AYC）は入れていない
export const EVO6 = make({
  id: 'evo6_tme', name: 'Mitsubishi Lancer GSR Evolution VI TME (CP9A, 2000, 5MT)', engineLayout: 'i4', cc: 1997,
  exhaust: { spread: 0.7, merge: '4-1', pipeLen: 2.1, pipeDia: 70, center: 0.45, rear: 'chamber', tips: 1, side: 'left', popStock: 0.2 },
  length: 4.35, width: 1.77, height: 1.405, wheelbase: 2.51, trackF: 1.51, trackR: 1.505,
  mass: 1360, frontWeight: 0.60, cgHeight: 0.48, wheelMass: 20, tireSize: [225, 45, 17],
  hz: [1.8, 1.9], turnR: 5.5, steerRatio: 13.0,
  idleRpm: 850, redline: 7000, limiter: 7500, engineInertia: 0.14,
  power: { ps: 280, psRpm: 6500, nm: 372.6, nmRpm: 2750 },
  turbo: { naFrac: 0.45, spoolStart: 2200, spoolFull: 3300, lag: 0.45 },
  gears: [3.416, 0, 2.785, 1.950, 1.407, 1.031, 0.720], finalDrive: 4.529, drive: 'AWD',
  awd: { split: 0.5, centerBias: 2.2, frontBias: 1.5 },
  lsd: { type: 'mechanical', bias: 2.2, preload: 40 }, cdA: 0.74,
  meter: { tachMax: 9, red: 7000, sweep: 240, speed: 'needle', speedMax: 180, face: '#101113', num: '#ffffff', needle: '#ff3b30', light: '#ff7a3a', boost: true },
  frontOverhang: 0.89, color: 0xf1f1ed, spoiler: null,
});
// RX-7 タイプRS（FD3S 5型、v0.133）: 寸法・重さ・出力・トルク・タイヤ・変速比（1〜4速と後退）・最終減速比は中古車・車種情報の諸元。出典は 車両諸元_3台_v0.133.csv
// 5速の変速比・トレッド・重心・ばね・過給の回り方・cdA は [推]。ロータリー（13B-REW、654cc×2）の音は engineLayout 'r2'
export const RX7 = make({
  id: 'rx7_fd3s', name: 'Mazda RX-7 Type RS (FD3S, 1999, 5MT)', engineLayout: 'r2', cc: 1308,
  exhaust: { spread: 0.5, merge: '2-1', pipeLen: 2.2, pipeDia: 75, center: 0.55, rear: 'chamber', tips: 2, side: 'right', popStock: 0.25 },
  length: 4.285, width: 1.76, height: 1.23, wheelbase: 2.425, trackF: 1.46, trackR: 1.46,
  mass: 1280, frontWeight: 0.50, cgHeight: 0.45, wheelMass: 19, tireSize: [235, 45, 17], tireSizeR: [255, 40, 17],
  hz: [1.8, 1.9], turnR: 5.1, steerRatio: 15.0,
  idleRpm: 850, redline: 8000, limiter: 8200, engineInertia: 0.11,
  power: { ps: 280, psRpm: 6500, nm: 314, nmRpm: 5000 },
  turbo: { naFrac: 0.6, spoolStart: 1800, spoolFull: 3600, lag: 0.3 },
  gears: [3.288, 0, 3.483, 2.015, 1.391, 1.000, 0.719], finalDrive: 4.300, drive: 'FR',
  lsd: { type: 'torsen', bias: 2.5, preload: 20 }, cdA: 0.60,
  meter: { tachMax: 9, red: 8000, sweep: 250, speed: 'needle', speedMax: 180, face: '#0c0c0e', num: '#ffffff', needle: '#ff4a2a', light: '#ff8a3a', boost: true },
  frontOverhang: 0.94, color: 0x2160b8, spoiler: null,
});
// アルテオン SEL R-Line 4MOTION（3H、北米 2022年、v0.133。写真の車が北米仕様）: 寸法・重さ・出力・トルク・タイヤは北米の車種情報。出典は 車両諸元_3台_v0.133.csv
// 7速DSG の変速比は1つの最終減速比にまとめた値 [推]、前後の重さ・重心・ばね・前後の力の配分・過給の回り方は [推]
export const ARTEON = make({
  id: 'arteon_3h', name: 'Volkswagen Arteon SEL R-Line 4MOTION (3H, US 2022)', engineLayout: 'i4', cc: 1984,
  exhaust: { spread: 0.4, merge: '4-1', pipeLen: 2.4, pipeDia: 65, center: 0.85, rear: 'chamber', tips: 2, side: 'both' },
  length: 4.864, width: 1.871, height: 1.443, wheelbase: 2.842, trackF: 1.588, trackR: 1.577,
  mass: 1785, frontWeight: 0.58, cgHeight: 0.54, wheelMass: 24, tireSize: [245, 35, 20],
  hz: [1.5, 1.6], turnR: 5.9, steerRatio: 14.5,
  idleRpm: 750, redline: 6500, limiter: 6700, engineInertia: 0.15,
  power: { ps: 304, psRpm: 5350, nm: 400, nmRpm: 2000 },
  turbo: { naFrac: 0.5, spoolStart: 1600, spoolFull: 2600, lag: 0.35 },
  gears: [3.40, 0, 3.40, 2.22, 1.48, 1.08, 0.85, 0.71, 0.59], finalDrive: 4.17, drive: 'AWD',
  awd: { split: 0.7, centerBias: 1.8, frontBias: 1.3 },
  lsd: { type: 'open', bias: 1 }, cdA: 0.65, automatic: true, tcs: true,
  meter: { tachMax: 8, red: 6500, sweep: 240, speed: 'digital', face: '#0a0c10', num: '#ffffff', needle: '#5ab4ff', light: '#5ab4ff' },
  frontOverhang: 0.975, color: 0xaeb0b2, spoiler: null,
});
// オートザム AZ-1（PG6SA、v0.134）: 寸法・重さ・出力・トルク・タイヤは中古車の諸元、変速比・最終減速比・左右のタイヤの間隔は同じ車の兄弟車（スズキ PG6SS）のメーカー諸元表。出典は 車両諸元_3台_v0.134.csv
// 前後の重さ・重心・ばね・過給の回り方・cdA・回転の上限は [推]。ハンドルの比は端から端まで2.2回転の値から計算
export const AZ1 = make({
  id: 'az1_pg6sa', name: 'Autozam AZ-1 (PG6SA, 1992, 5MT)', engineLayout: 'i3', cc: 657,
  exhaust: { spread: 0.8, merge: '3-1', pipeLen: 0.9, pipeDia: 45, center: 0.35, rear: 'chamber', tips: 1, side: 'center' },
  length: 3.295, width: 1.395, height: 1.15, wheelbase: 2.235, trackF: 1.20, trackR: 1.195,
  mass: 720, frontWeight: 0.44, cgHeight: 0.42, wheelMass: 11, tireSize: [155, 65, 13],
  hz: [1.65, 1.85], turnR: 4.7, steerRatio: 11.5,
  idleRpm: 950, redline: 9000, limiter: 9200, engineInertia: 0.045,
  power: { ps: 64, psRpm: 6500, nm: 85.3, nmRpm: 4000 },
  turbo: { naFrac: 0.55, spoolStart: 2200, spoolFull: 3700, lag: 0.35 },
  gears: [3.583, 0, 3.818, 2.277, 1.521, 1.030, 0.837], finalDrive: 4.705, drive: 'MR',
  lsd: { type: 'open', bias: 1 }, cdA: 0.52,
  meter: { tachMax: 11, red: 9000, sweep: 250, speed: 'needle', speedMax: 140, face: '#121214', num: '#ffffff', needle: '#ff4a2a', light: '#ff8a3a' },
  frontOverhang: 0.56, color: 0xd42417, spoiler: null,
});
// ユーノスコスモ 20B タイプE（JCESE、v0.134）: 寸法・重さ・出力・トルク・タイヤ・変速比・最終減速比・左右のタイヤの間隔は車種情報の諸元。出典は 車両諸元_3台_v0.134.csv
// 前後の重さ・重心・ばね・過給の回り方・cdA・ハンドルの比・回転の上限は [推]。3ローター（654cc×3）の音は engineLayout 'r3'
export const COSMO = make({
  id: 'cosmo_jcese', name: 'Eunos Cosmo 20B Type E (JCESE, 1990, 4AT)', engineLayout: 'r3', cc: 1962,
  exhaust: { spread: 0.4, merge: '3-1', pipeLen: 2.7, pipeDia: 72, center: 0.8, rear: 'chamber', tips: 4, side: 'both' },
  length: 4.815, width: 1.795, height: 1.305, wheelbase: 2.75, trackF: 1.52, trackR: 1.51,
  mass: 1610, frontWeight: 0.55, cgHeight: 0.48, wheelMass: 20, tireSize: [215, 60, 15],
  hz: [1.35, 1.45], turnR: 5.6, steerRatio: 15.5,
  idleRpm: 750, redline: 7000, limiter: 7300, engineInertia: 0.16,
  power: { ps: 280, psRpm: 6500, nm: 402, nmRpm: 3000 },
  turbo: { naFrac: 0.6, spoolStart: 1500, spoolFull: 2800, lag: 0.35 },
  gears: [2.275, 0, 2.784, 1.544, 1.000, 0.694], finalDrive: 3.909, drive: 'FR',
  lsd: { type: 'viscous', bias: 1.6, preload: 20 }, cdA: 0.66, automatic: true,
  meter: { tachMax: 9, red: 7000, sweep: 240, speed: 'needle', speedMax: 180, face: '#0c0e10', num: '#e8f4ff', needle: '#ff5a3a', light: '#7fd0ff', boost: true },
  frontOverhang: 0.96, color: 0x77727d, spoiler: null,
});
// デルタ HF インテグラーレ エヴォルツィオーネII（831、v0.134）: 寸法・重さ・出力・トルク・タイヤ・変速比・最終減速比・前後の力の配分 47:53 は車種情報の諸元。出典は 車両諸元_3台_v0.134.csv
// 前後の重さ・重心・ばね・過給の回り方・cdA・回転の上限は [推]。ハンドルの比は端から端まで2.8回転の値から計算
export const DELTA = make({
  id: 'delta_evo2', name: 'Lancia Delta HF Integrale Evoluzione II (831, 1993, 5MT)', engineLayout: 'i4', cc: 1995,
  exhaust: { spread: 0.7, merge: '4-2-1', pipeLen: 2.0, pipeDia: 60, center: 0.5, rear: 'chamber', tips: 1, side: 'left', popStock: 0.1 },
  length: 3.898, width: 1.767, height: 1.365, wheelbase: 2.479, trackF: 1.506, trackR: 1.504,
  mass: 1340, frontWeight: 0.61, cgHeight: 0.50, wheelMass: 19, tireSize: [205, 45, 16],
  hz: [1.75, 1.85], turnR: 5.2, steerRatio: 14.0,
  idleRpm: 850, redline: 6500, limiter: 6900, engineInertia: 0.15,
  power: { ps: 215, psRpm: 5750, nm: 308, nmRpm: 2500 },
  turbo: { naFrac: 0.5, spoolStart: 1800, spoolFull: 2900, lag: 0.45 },
  gears: [3.545, 0, 3.500, 2.176, 1.523, 1.156, 0.916], finalDrive: 3.111, drive: 'AWD',
  awd: { split: 0.47, centerBias: 1.3, frontBias: 1 },
  lsd: { type: 'torsen', bias: 2.0, preload: 5 }, cdA: 0.80,
  meter: { tachMax: 8, red: 6500, sweep: 240, speed: 'needle', speedMax: 240, face: '#111213', num: '#f6d23a', needle: '#ff5a2a', light: '#ffc23a', boost: true },
  frontOverhang: 0.762, color: 0xc2161c, spoiler: null,
});
// ギャランフォルティス スポーツバック ラリーアート（CX4A、2012年、v0.135）: 寸法・重さ・出力・タイヤ・変速比は中古車の諸元とメーカー（米国）の諸元。出典は 車両諸元_3台_v0.135.csv
// 重心・ばね・過給の回り方・前後の配分の効き・cdA・変速の途切れは [推]。前後の重さは 58:42、ハンドルの比は同じ車体の米国仕様の値
export const FORTIS = make({
  id: 'fortis_cx4a', name: 'Mitsubishi Galant Fortis Sportback Ralliart (CX4A, 2012, 6-speed SST)', engineLayout: 'i4', cc: 1998,
  exhaust: { spread: 0.35, merge: '4-1', pipeLen: 2.2, pipeDia: 60, center: 0.7, rear: 'chamber', tips: 2, side: 'both', popStock: 0.1 },
  length: 4.585, width: 1.76, height: 1.515, wheelbase: 2.635, trackF: 1.53, trackR: 1.53,
  mass: 1580, frontWeight: 0.58, cgHeight: 0.54, wheelMass: 22, tireSize: [215, 45, 18],
  hz: [1.55, 1.65], turnR: 5.0, steerRatio: 15.2,
  idleRpm: 800, redline: 6500, limiter: 6900, engineInertia: 0.15,
  power: { ps: 240, psRpm: 6000, nm: 343, nmRpm: 3000 },
  turbo: { naFrac: 0.5, spoolStart: 1700, spoolFull: 2800, lag: 0.4 },
  gears: [4.011, 0, 3.655, 2.368, 1.754, 1.322, 0.983, 0.731], finalDrive: 4.062, drive: 'AWD',
  awd: { split: 0.5, centerBias: 1.9, frontBias: 1.4 },
  lsd: { type: 'mechanical', bias: 1.6, preload: 15 }, cdA: 0.76, automatic: true, tcs: true,
  meter: { tachMax: 9, red: 6500, sweep: 240, speed: 'needle', speedMax: 180, face: '#0e0f12', num: '#ffffff', needle: '#ff3b30', light: '#ff5a4a' },
  frontOverhang: 0.95, color: 0x1b4fa0, spoiler: null,
});
// ZR-V e:HEV Z（RZ4、2023年、v0.135）: 寸法・重さ・モーターとエンジンの出力・減速比（モーター 2.454・直結 0.805・最終 3.888）はメーカーの諸元表
// 電池・発電の決め方・重心・ばね・cdA は [推]（欧州仕様の公表値 0-100km/h 7.8秒・最高速 173km/h に合わせた）。gears は強い加速の時に回転を段のように見せる比 [推]
export const ZRV = make({
  hybrid: { nm: 315, kW: 135, maxRpm: 12650, ratio: 9.54, engNm: 182, engNmRpm: 4500, engKW: 104, engRpm: 6000, direct: 3.13, batKW: 24, kWh: 1.05, evKW: 14, spool: 3800, coast: 0.45, coastS: 1.0, J: 3.6 },
  id: 'zrv_rz4', name: 'Honda ZR-V e:HEV Z (RZ4, 2023)', engineLayout: 'i4', cc: 1993,
  exhaust: { spread: 0.4, merge: '4-1', pipeLen: 2.2, pipeDia: 50, center: 1.0, rear: 'chamber', tips: 2, side: 'both', pop: 0 },
  length: 4.57, width: 1.84, height: 1.62, wheelbase: 2.655, trackF: 1.59, trackR: 1.605,
  mass: 1580, frontWeight: 0.59, cgHeight: 0.58, wheelMass: 23, tireSize: [225, 55, 18],
  hz: [1.4, 1.55], turnR: 5.5, steerRatio: 13.0,
  idleRpm: 1000, redline: 6000, limiter: 6300, engineInertia: 0.13,
  power: { ps: 184, psRpm: 5000, nm: 315, nmRpm: 1500 },
  gears: [2.6, 0, 4.2, 2.8, 2.05, 1.6, 1.3], finalDrive: 3.2, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.8, automatic: true, tcs: true,
  meter: { tachMax: 7, red: 6000, sweep: 240, speed: 'digital', face: '#0c0e12', num: '#ffffff', needle: '#3aa0ff', light: '#9fd0ff' },
  frontOverhang: 0.975, color: 0xeef0f1, spoiler: null,
});
// CR-Z α（ZF2、2015年・6MT、v0.135）: 寸法・重さ・出力・トルク・変速比・タイヤはメーカーの諸元表。モーターがエンジンの軸に付く方式なので、
// エンジンとモーターを合わせた値（137PS・190N·m）の普通の 6MT として計算する（電池の減りは計算しない）。前後の重さ・重心・ばね・cdA・ハンドルの比は [推]
export const CRZ = make({
  id: 'crz_zf2', name: 'Honda CR-Z alpha (ZF2, 2015, 6MT)', engineLayout: 'i4', cc: 1496,
  exhaust: { spread: 0.5, merge: '4-1', pipeLen: 2.0, pipeDia: 48, center: 0.9, rear: 'chamber', tips: 1, side: 'right' },
  length: 4.105, width: 1.74, height: 1.395, wheelbase: 2.435, trackF: 1.515, trackR: 1.51,
  mass: 1150, frontWeight: 0.60, cgHeight: 0.48, wheelMass: 17, tireSize: [205, 45, 17],
  hz: [1.65, 1.8], turnR: 5.0, steerRatio: 13.5,
  idleRpm: 850, redline: 6600, limiter: 6900, engineInertia: 0.17, drivetrainEff: 0.86,
  power: { ps: 137, psRpm: 6600, nm: 190, nmRpm: 1500 },
  gears: [3.307, 0, 3.142, 1.869, 1.303, 1.054, 0.853, 0.688], finalDrive: 4.111, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.62, tcs: true,
  meter: { tachMax: 8, red: 6600, sweep: 240, speed: 'digital', face: '#0b0d14', num: '#ffffff', needle: '#5ab4ff', light: '#5ab4ff' },
  frontOverhang: 0.925, color: 0x1a2fa4, spoiler: null,
});
// エッセ D（L235S、2010年・5MT、v0.136）: 寸法・重さ・出力・トルク・タイヤは中古車の諸元、変速比・最終減速比は純正の値を載せた個人の改造記録。出典は 車両諸元_3台_v0.136.csv
// 左右のタイヤの間隔・前後の重さ・重心・ばね・cdA・ハンドルの比・回転の上限は [推]
export const ESSE = make({
  id: 'esse_l235s', name: 'Daihatsu Esse D (L235S, 2010, 5MT)', engineLayout: 'i3', cc: 658,
  exhaust: { spread: 0.6, merge: '3-1', pipeLen: 2.0, pipeDia: 38, center: 0.9, rear: 'chamber', tips: 1, side: 'right' },
  length: 3.395, width: 1.475, height: 1.47, wheelbase: 2.39, trackF: 1.30, trackR: 1.29,
  mass: 710, frontWeight: 0.62, cgHeight: 0.50, wheelMass: 11, tireSize: [145, 80, 13],
  hz: [1.45, 1.6], turnR: 4.2, steerRatio: 17.0,
  idleRpm: 850, redline: 7500, limiter: 7700, engineInertia: 0.05,
  power: { ps: 58, psRpm: 7200, nm: 65, nmRpm: 4000 },
  gears: [3.250, 0, 3.416, 1.947, 1.250, 0.916, 0.750], finalDrive: 4.933, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.65,
  meter: { tachMax: 9, red: 7500, sweep: 240, speed: 'needle', speedMax: 140, face: '#17181a', num: '#ffffff', needle: '#ff6a2a', light: '#ffb060' },
  frontOverhang: 0.54, color: 0xb7bec7, spoiler: null,
});
// アテンザワゴン XD Lパッケージ（GJ2FW、2015年、v0.136）: 寸法・重さ・出力・トルク・タイヤは中古車の諸元、変速比・最終減速比・左右のタイヤの間隔は豪州仕様の同じ機関と変速機の値。出典は 車両諸元_3台_v0.136.csv
// 前後の重さ・重心・ばね・過給の回り方・cdA・ハンドルの比は [推]
export const ATENZA = make({
  id: 'atenza_gj', name: 'Mazda Atenza Wagon XD L Package (GJ2FW, 2015, 6AT)', engineLayout: 'i4', cc: 2188,
  exhaust: { spread: 0.6, merge: '4-1', pipeLen: 2.5, pipeDia: 55, center: 1.0, rear: 'chamber', tips: 2, side: 'both', diesel: 0.6 },
  length: 4.805, width: 1.84, height: 1.48, wheelbase: 2.75, trackF: 1.595, trackR: 1.585,
  mass: 1520, frontWeight: 0.60, cgHeight: 0.54, wheelMass: 23, tireSize: [225, 45, 19],
  hz: [1.45, 1.6], turnR: 5.5, steerRatio: 15.0,
  idleRpm: 750, redline: 5000, limiter: 5300, engineInertia: 0.22,
  power: { ps: 175, psRpm: 4500, nm: 420, nmRpm: 2000 },
  // 最高出力 175PS を越えないように、回転ごとの力を直接書く（最高出力と最大トルク以外の点は [推]）
  torqueCurve: [[800, 200], [1200, 300], [1600, 390], [2000, 420], [2400, 420], [2800, 398], [3200, 366], [3600, 334], [4000, 304], [4500, 273], [5000, 225], [5600, 160]],
  turbo: { naFrac: 0.40, spoolStart: 1300, spoolFull: 2000, lag: 0.7 },
  gears: [3.990, 0, 3.487, 1.992, 1.449, 1.000, 0.707, 0.600], finalDrive: 3.804, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.66, automatic: true, tcs: true,
  meter: { tachMax: 6, red: 5000, sweep: 240, speed: 'needle', speedMax: 240, face: '#101113', num: '#ffffff', needle: '#ff3020', light: '#ffffff' },
  frontOverhang: 0.917, color: 0x9c0d1a, spoiler: null,
});
// CX-7 クルージングパッケージ（ER3P、2006年・4WD、v0.136）: 寸法・重さ・出力・トルク・タイヤ・左右のタイヤの間隔・最終減速比はカタログの諸元、変速比は豪州仕様の値。出典は 車両諸元_3台_v0.136.csv
// 前後の重さ・重心・ばね・過給の回り方・前後の力の配分・cdA・ハンドルの比・回転の上限は [推]
export const CX7 = make({
  id: 'cx7_er3p', name: 'Mazda CX-7 Cruising Package (ER3P, 2006, 4WD 6AT)', engineLayout: 'i4', cc: 2260,
  exhaust: { spread: 0.45, merge: '4-1', pipeLen: 2.4, pipeDia: 62, center: 0.85, rear: 'chamber', tips: 2, side: 'both' },
  length: 4.68, width: 1.87, height: 1.645, wheelbase: 2.75, trackF: 1.615, trackR: 1.61,
  mass: 1740, frontWeight: 0.60, cgHeight: 0.62, wheelMass: 25, tireSize: [235, 60, 18],
  hz: [1.4, 1.5], turnR: 5.7, steerRatio: 16.0,
  idleRpm: 750, redline: 6300, limiter: 6600, engineInertia: 0.17,
  power: { ps: 238, psRpm: 5000, nm: 350, nmRpm: 2500 },
  // 最高出力 238PS（5000回転）の後は力が落ちる形を直接書く（最高出力と最大トルク以外の点は [推]）
  torqueCurve: [[800, 193], [1200, 258], [1600, 306], [2000, 336], [2500, 350], [3000, 350], [3500, 350], [4000, 347], [4500, 342], [5000, 334], [5400, 308], [5800, 282], [6300, 248], [6900, 200]],
  turbo: { naFrac: 0.5, spoolStart: 1500, spoolFull: 2500, lag: 0.4 },
  gears: [3.393, 0, 4.148, 2.370, 1.555, 1.154, 0.859, 0.685], finalDrive: 3.749, drive: 'AWD',
  awd: { split: 0.75, centerBias: 1.6, frontBias: 1 },
  lsd: { type: 'open', bias: 1 }, cdA: 0.92, automatic: true, tcs: true,
  meter: { tachMax: 8, red: 6300, sweep: 240, speed: 'needle', speedMax: 180, face: '#0e0f12', num: '#ffffff', needle: '#ff4a2a', light: '#ff7a4a' },
  frontOverhang: 1.022, color: 0xf0f1f1, spoiler: null,
});
// レヴォーグ 2.0GT-S アイサイト（VMG、2014年、v0.137）: 寸法・重さ・出力・トルク・タイヤは中古車の諸元、変速比の幅・左右のタイヤの間隔・ハンドルの比は発売時の主要諸元表。出典は 車両諸元_3台_v0.137.csv
// 最終減速比 4.111 は表の並びからの読み取り。段のように変える時の比（同じ機関の WRX の8段を幅に合わせて縮めた）・前後の重さ・重心・ばね・過給の回り方・cdA は [推]
export const LEVORG = make({
  id: 'levorg_vmg', name: 'Subaru Levorg 2.0GT-S EyeSight (VMG, 2014, CVT)', engineLayout: 'b4', cc: 1998,
  exhaust: { spread: 0.1, merge: '4-2-1', pipeLen: 2.4, pipeDia: 60, center: 0.95, rear: 'chamber', tips: 2, side: 'both' },
  length: 4.69, width: 1.78, height: 1.49, wheelbase: 2.65, trackF: 1.53, trackR: 1.54,
  mass: 1560, frontWeight: 0.60, cgHeight: 0.52, wheelMass: 21, tireSize: [225, 45, 18],
  hz: [1.55, 1.7], turnR: 5.5, steerRatio: 14.5,
  idleRpm: 750, redline: 6300, limiter: 6500, engineInertia: 0.16,
  power: { ps: 300, psRpm: 5600, nm: 400, nmRpm: 2000 },
  // 公表の最大トルクは 2000〜4800回転で同じ。最高出力 300PS を越えないように直接書く（ほかの点は [推]）
  torqueCurve: [[800, 210], [1200, 270], [1600, 345], [2000, 400], [2800, 400], [3600, 400], [4400, 400], [4800, 400], [5200, 393], [5600, 376], [6000, 340], [6500, 285], [6800, 250]],
  turbo: { naFrac: 0.5, spoolStart: 1400, spoolFull: 2000, lag: 0.4 },
  cvt: { ratio: [3.105, 0.482], steps: [3.105, 2.131, 1.643, 1.368, 1.114, 0.914, 0.758, 0.634] }, drivetrainEff: 0.68, brakeK: [1.4, 0.7], gears: [2.077, 0, 3.105], finalDrive: 4.111, drive: 'AWD',
  awd: { split: 0.45, centerBias: 1.8, frontBias: 1.0 }, lsd: { type: 'open', bias: 1 }, cdA: 0.68, automatic: true, tcs: true,
  meter: { tachMax: 8, red: 6500, sweep: 240, speed: 'needle', speedMax: 260, face: '#0c0d10', num: '#f4f6f8', needle: '#e8402e', light: '#ff5a4a', boost: true },
  frontOverhang: 0.942, color: 0x6f86a4, spoiler: null,
});
// ヴィヴィオ RX-R（KK4、1996年・4WD・5MT、v0.137）: 寸法・重さ・出力・トルク・タイヤ・変速比・左右のタイヤの間隔は中古車の諸元、最終減速比は諸元サイト1件。出典は 車両諸元_3台_v0.137.csv
// 前後の重さ・重心・ばね・過給の回り方・前後の力の配分・cdA・ハンドルの比・回転の上限は [推]
export const VIVIO = make({
  id: 'vivio_kk4', name: 'Subaru Vivio RX-R 4WD (KK4, 1996, 5MT)', engineLayout: 'i4', cc: 658,
  exhaust: { spread: 0.45, merge: '4-2-1', pipeLen: 1.9, pipeDia: 40, center: 0.75, rear: 'chamber', tips: 2, side: 'right' },
  length: 3.295, width: 1.395, height: 1.375, wheelbase: 2.31, trackF: 1.22, trackR: 1.20,
  mass: 760, frontWeight: 0.60, cgHeight: 0.48, wheelMass: 11, tireSize: [155, 65, 13],
  hz: [1.7, 1.85], turnR: 4.9, steerRatio: 17.0,
  idleRpm: 900, redline: 8500, limiter: 9000, engineInertia: 0.045,
  power: { ps: 64, psRpm: 7200, nm: 88, nmRpm: 4000 },
  // 最高出力 64PS を越えないように直接書く（最高出力と最大トルク以外の点は [推]）
  torqueCurve: [[800, 55], [1600, 69], [2400, 79], [3200, 85.5], [4000, 88], [4400, 87.5], [5000, 85], [5600, 79], [6400, 70], [7200, 62.4], [8000, 53], [8600, 46], [9300, 37]],
  turbo: { sc: true, naFrac: 0.68, spoolStart: 900, spoolFull: 2200, lag: 0.08 },
  gears: [3.461, 0, 3.307, 2.050, 1.322, 0.972, 0.738], finalDrive: 5.29, drive: 'AWD',
  awd: { split: 0.70, centerBias: 1.5, frontBias: 1 },
  lsd: { type: 'open', bias: 1 }, cdA: 0.60,
  meter: { tachMax: 11, red: 9000, sweep: 240, speed: 'needle', speedMax: 140, face: '#141518', num: '#ffffff', needle: '#ff5a2a', light: '#ffb060' },
  frontOverhang: 0.497, color: 0x1c4fa8, spoiler: null,
});
// レガシィ ランカスター6（BHE、2001年・4AT、v0.137）: 寸法・重さ・出力・トルク・タイヤ・変速比・最終減速比・左右のタイヤの間隔は中古車の諸元。出典は 車両諸元_3台_v0.137.csv
// 前後の重さ・重心・ばね・cdA・ハンドルの比・回転の上限は [推]
export const LANCASTER = make({
  id: 'lancaster_bhe', name: 'Subaru Legacy Lancaster 6 (BHE, 2001, 4AT)', engineLayout: 'b6', cc: 2999,
  exhaust: { spread: 0.4, merge: 'dual', pipeLen: 2.6, pipeDia: 54, center: 1.0, rear: 'chamber', tips: 1, side: 'left' },
  length: 4.72, width: 1.745, height: 1.55, wheelbase: 2.65, trackF: 1.47, trackR: 1.465,
  mass: 1570, frontWeight: 0.57, cgHeight: 0.58, wheelMass: 21, tireSize: [215, 60, 16],
  hz: [1.3, 1.4], travel: 0.20, rest: 0.33, turnR: 5.6, steerRatio: 16.5,
  idleRpm: 700, redline: 6500, limiter: 6700, engineInertia: 0.18,
  power: { ps: 220, psRpm: 6000, nm: 289, nmRpm: 4400 },
  drivetrainEff: 0.73, brakeK: [1.2, 1.2], gears: [2.272, 0, 2.785, 1.545, 1.000, 0.694], finalDrive: 4.111, drive: 'AWD',
  awd: { split: 0.45, centerBias: 1.8, frontBias: 1.0 }, lsd: { type: 'open', bias: 1 }, cdA: 0.78, automatic: true, tcs: true,
  meter: { tachMax: 8, red: 6500, sweep: 240, speed: 'needle', speedMax: 180, face: '#101113', num: '#ffffff', needle: '#ff5a2a', light: '#ffffff' },
  frontOverhang: 0.94, color: 0x23493a, spoiler: null,
});
const ALTEZZA = make({ // アルテッツァ RS200（1998年、6MT）。出典と推定は 車両諸元_3台_v0.138.csv。5・6速の比・重さの配分・ばね・cdA は [推]
  id: 'altezza_sxe10', name: 'Toyota Altezza RS200 (SXE10, 1998, 6MT)', engineLayout: 'i4', cc: 1998,
  exhaust: { spread: 0.35, merge: '4-2-1', pipeLen: 2.5, pipeDia: 57, center: 0.75, rear: 'chamber', tips: 1, side: 'right' },
  length: 4.40, width: 1.725, height: 1.41, wheelbase: 2.67, trackF: 1.495, trackR: 1.485,
  mass: 1340, frontWeight: 0.53, cgHeight: 0.49, wheelMass: 19, tireSize: [215, 45, 17],
  hz: [1.65, 1.75], turnR: 5.1, steerRatio: 14.8,
  idleRpm: 800, redline: 7800, limiter: 8000, engineInertia: 0.13,
  power: { ps: 210, psRpm: 7600, nm: 216, nmRpm: 6400 },
  gears: [3.672, 0, 3.874, 2.175, 1.484, 1.223, 1.000, 0.869], finalDrive: 4.100, drive: 'FR',
  lsd: { type: 'torsen', bias: 2.0, preload: 20 }, cdA: 0.63,
  meter: { tachMax: 9, red: 7800, sweep: 240, speed: 'needle', speedMax: 180, face: '#0f1113', num: '#ffffff', needle: '#ff4a2a', light: '#ff8a4a' },
  frontOverhang: 0.725, color: 0xb9bdc0, spoiler: null,
});
const ARISTO = make({ // アリスト V300（1997年、4AT）。トレッド・重さの配分・ばね・cdA は [推]
  id: 'aristo_jzs161', name: 'Toyota Aristo V300 (JZS161, 1997, 4AT)', engineLayout: 'i6', cc: 2997,
  exhaust: { spread: 0.3, merge: 'dual', pipeLen: 2.9, pipeDia: 65, center: 0.9, rear: 'chamber', tips: 2, side: 'both' },
  length: 4.805, width: 1.80, height: 1.435, wheelbase: 2.80, trackF: 1.535, trackR: 1.51,
  mass: 1680, frontWeight: 0.54, cgHeight: 0.52, wheelMass: 22, tireSize: [235, 45, 17],
  hz: [1.45, 1.5], turnR: 5.5, steerRatio: 15.0,
  idleRpm: 700, redline: 6400, limiter: 6600, engineInertia: 0.20,
  torqueCurve: [[800, 250], [1200, 310], [1600, 365], [2000, 405], [2400, 430], [2800, 444], [3200, 450], [3600, 451], [4000, 444], [4400, 426], [4800, 401], [5200, 376], [5600, 351], [6000, 322], [6400, 290], [6800, 250]],
  power: { ps: 280, psRpm: 5600, nm: 451, nmRpm: 3600 },
  turbo: { naFrac: 0.6, spoolStart: 1600, spoolFull: 2800, lag: 0.4 },
  gears: [2.393, 0, 2.804, 1.531, 1.000, 0.705], finalDrive: 3.769, drive: 'FR',
  lsd: { type: 'open', bias: 1 }, cdA: 0.64, automatic: true, tcs: true,
  meter: { tachMax: 8, red: 6400, sweep: 240, speed: 'needle', speedMax: 180, face: '#101214', num: '#ffffff', needle: '#ff5a2a', light: '#ffffff' },
  frontOverhang: 0.815, color: 0xc6cccd, spoiler: null,
});
const CRESTA = make({ // クレスタ 2.5 エクシード（1996年、4AT）。前進の変速比は1つ前の型の同じエンジンの車の値、重さの配分・ばね・cdA は [推]
  id: 'cresta_jzx100', name: 'Toyota Cresta 2.5 Exceed (JZX100, 1996, 4AT)', engineLayout: 'i6', cc: 2491,
  exhaust: { spread: 0.3, merge: 'dual', pipeLen: 2.9, pipeDia: 50, center: 1.0, rear: 'chamber', tips: 1, side: 'left' },
  length: 4.75, width: 1.755, height: 1.42, wheelbase: 2.73, trackF: 1.485, trackR: 1.495,
  mass: 1400, frontWeight: 0.55, cgHeight: 0.52, wheelMass: 18, tireSize: [195, 65, 15],
  hz: [1.3, 1.35], turnR: 5.1, steerRatio: 16.5,
  idleRpm: 700, redline: 6400, limiter: 6600, engineInertia: 0.17,
  power: { ps: 200, psRpm: 6000, nm: 255, nmRpm: 4000 },
  gears: [2.393, 0, 2.804, 1.531, 1.000, 0.705], finalDrive: 4.300, drive: 'FR',
  lsd: { type: 'open', bias: 1 }, cdA: 0.65, automatic: true,
  meter: { tachMax: 8, red: 6400, sweep: 240, speed: 'needle', speedMax: 180, face: '#121315', num: '#f4f4f0', needle: '#ff5a2a', light: '#bfe0ff' },
  frontOverhang: 0.822, color: 0xeff1f1, spoiler: null,
});
const CELSIOR = make({ // セルシオ C仕様（2000年、5AT）。諸元は公表値、変速比と最終減速比は海外の同じ型の値（変速比は資料が2つあり食い違う）。重さの配分・ばね・駆動の効率は [推]
  id: 'celsior_ucf31', name: 'Toyota Celsior C (UCF31, 2000, 5AT)', engineLayout: 'v8', cc: 4292,
  exhaust: { spread: 0.25, merge: 'dual', pipeLen: 3.1, pipeDia: 58, center: 1.2, rear: 'chamber', tips: 2, side: 'both' },
  length: 4.995, width: 1.83, height: 1.47, wheelbase: 2.925, trackF: 1.575, trackR: 1.575,
  mass: 1800, frontWeight: 0.54, cgHeight: 0.54, wheelMass: 23, tireSize: [225, 60, 16],
  hz: [1.2, 1.25], turnR: 5.2, steerRatio: 16.0,
  idleRpm: 650, redline: 6200, limiter: 6400, engineInertia: 0.26,
  power: { ps: 280, psRpm: 5600, nm: 430, nmRpm: 3400 }, drivetrainEff: 0.785, // 北米の同じ型の 0-60mph 6.3秒に合わせた [推]
  torqueCurve: [[800, 300], [1200, 336], [1600, 366], [2000, 390], [2400, 409], [2800, 422], [3400, 430], [4000, 412], [4400, 399], [4800, 385], [5200, 369], [5600, 351], [6000, 322], [6400, 282], [6700, 250]],
  gears: [3.431, 0, 3.357, 2.180, 1.424, 1.000, 0.753], finalDrive: 3.266, drive: 'FR',
  lsd: { type: 'open', bias: 1 }, cdA: 0.57, automatic: true, tcs: true,
  meter: { tachMax: 8, red: 6200, sweep: 240, speed: 'needle', speedMax: 180, face: '#0d0e10', num: '#ffffff', needle: '#ffffff', light: '#ffffff' },
  frontOverhang: 0.787, color: 0xf1f2f2, spoiler: null,
});
const MARK2 = make({ // マークII グランデ 2.5（1996年、4AT）。前進の変速比は1つ前の型の同じエンジンの車の値、重さの配分・ばね・cdA は [推]
  id: 'mark2_jzx100', name: 'Toyota Mark II Grande 2.5 (JZX100, 1996, 4AT)', engineLayout: 'i6', cc: 2491,
  exhaust: { spread: 0.3, merge: 'dual', pipeLen: 2.9, pipeDia: 50, center: 1.0, rear: 'chamber', tips: 1, side: 'right' },
  length: 4.76, width: 1.755, height: 1.4, wheelbase: 2.73, trackF: 1.485, trackR: 1.495,
  mass: 1400, frontWeight: 0.55, cgHeight: 0.51, wheelMass: 18, tireSize: [195, 65, 15],
  hz: [1.3, 1.35], turnR: 5.1, steerRatio: 16.5,
  idleRpm: 700, redline: 6400, limiter: 6600, engineInertia: 0.17,
  power: { ps: 200, psRpm: 6000, nm: 255, nmRpm: 4000 },
  gears: [2.393, 0, 2.804, 1.531, 1.000, 0.705], finalDrive: 4.100, drive: 'FR',
  lsd: { type: 'open', bias: 1 }, cdA: 0.63, automatic: true,
  meter: { tachMax: 8, red: 6400, sweep: 240, speed: 'needle', speedMax: 180, face: '#101113', num: '#f6f4ec', needle: '#ff5a2a', light: '#ffd9a0' },
  frontOverhang: 0.88, color: 0xf0f1f1, spoiler: null,
});
// 2026-12-28 追加の3台（v0.140、yas「ビートル2.0Rライン、155、156のワゴン」）。出典は 車両諸元_3台_v0.140.csv
const BEETLE = make({ // ザ・ビートル 2.0 R-Line（2018年、6速DSG）。最終減速比は 1〜4速 4.058・5、6速 3.136 なので、5・6速の変速比に 3.136/4.058 を掛けて1つにまとめた。重さの配分・ばね・cdA・過給の回り方は [推]
  id: 'beetle_rline', name: 'Volkswagen The Beetle 2.0 R-Line (16, 2018, 6DSG)', engineLayout: 'i4', cc: 1984,
  exhaust: { spread: 0.4, merge: '4-1', pipeLen: 2.2, pipeDia: 60, center: 0.8, rear: 'chamber', tips: 2, side: 'both' },
  length: 4.285, width: 1.825, height: 1.495, wheelbase: 2.535, trackF: 1.57, trackR: 1.535,
  mass: 1380, frontWeight: 0.62, cgHeight: 0.54, wheelMass: 23, tireSize: [235, 40, 19],
  hz: [1.5, 1.6], turnR: 5.0, steerRatio: 14.5,
  idleRpm: 750, redline: 6500, limiter: 6700, engineInertia: 0.14,
  torqueCurve: [[800, 130], [1200, 190], [1700, 280], [2400, 280], [3200, 280], [4200, 280], [5200, 280], [5300, 279], [5600, 264], [5900, 251], [6200, 239], [6500, 214], [6800, 180]],
  power: { ps: 211, psRpm: 5600, nm: 280, nmRpm: 3000 },
  drivetrainEff: 0.75, // 海外の同じ型（210PS）の 0-100km/h 7.3秒に合わせた [推]
  turbo: { naFrac: 0.5, spoolStart: 1400, spoolFull: 2200, lag: 0.35 },
  gears: [3.083, 0, 3.461, 2.150, 1.464, 1.078, 0.845, 0.712], finalDrive: 4.058, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.80, automatic: true, tcs: true,
  meter: { tachMax: 8, red: 6500, sweep: 240, speed: 'needle', speedMax: 260, face: '#0f1012', num: '#ffffff', needle: '#ff3a2a', light: '#ffffff', boost: true },
  frontOverhang: 0.885, color: 0xeef0f0, spoiler: null,
});
const ALFA155 = make({ // アルファロメオ 155 2.5 V6（1997年、5MT）。変速比は 1993年の競技の公認書。重さの配分・重心・ばね・ハンドルの比は [推]。タイヤの大きさは写真の車（17インチ、注文品のホイール）
  id: 'alfa155', name: 'Alfa Romeo 155 2.5 V6 (167A1E, 1997, 5MT)', engineLayout: 'v6', cc: 2492,
  exhaust: { spread: 0.5, merge: 'dual', pipeLen: 2.3, pipeDia: 52, center: 0.7, rear: 'chamber', tips: 2, side: 'left' },
  length: 4.445, width: 1.73, height: 1.425, wheelbase: 2.54, trackF: 1.493, trackR: 1.427,
  mass: 1370, frontWeight: 0.63, cgHeight: 0.51, wheelMass: 19, tireSize: [205, 45, 17],
  hz: [1.5, 1.6], turnR: 5.5, steerRatio: 13.5,
  idleRpm: 800, redline: 6500, limiter: 6700, engineInertia: 0.17,
  power: { ps: 166, psRpm: 5800, nm: 216, nmRpm: 4500 },
  gears: [3.545, 0, 3.500, 2.176, 1.524, 1.156, 0.917], finalDrive: 3.412, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.62,
  meter: { tachMax: 8, red: 6500, sweep: 230, speed: 'needle', speedMax: 240, face: '#111214', num: '#ffffff', needle: '#ff4a2a', light: '#ffc060' },
  frontOverhang: 0.92, color: 0xb8141c, spoiler: null,
});
const ALFA156SW = make({ // アルファロメオ 156 スポーツワゴン GTA（2002年、6MT）。変速比はセダンの GTA（上）と同じ。重さの配分・重心・ばねは、セダンの値から後ろを重くした [推]
  id: 'alfa156_sw', name: 'Alfa Romeo 156 Sportwagon GTA (932, 2002, 6MT)', engineLayout: 'v6', cc: 3179,
  exhaust: { spread: 0.45, merge: 'dual', pipeLen: 2.1, pipeDia: 58, center: 0.6, rear: 'chamber', tips: 2, side: 'left' },
  length: 4.43, width: 1.765, height: 1.411, wheelbase: 2.595, trackF: 1.522, trackR: 1.509,
  mass: 1460, frontWeight: 0.64, cgHeight: 0.51, wheelMass: 20, tireSize: [225, 45, 17],
  hz: [1.6, 1.75], turnR: 5.8, steerRatio: 9.6,
  idleRpm: 800, redline: 7000, limiter: 7200, engineInertia: 0.18,
  power: { ps: 250, psRpm: 6200, nm: 300, nmRpm: 4800 },
  gears: [3.545, 0, 3.5, 2.235, 1.52, 1.161, 0.971, 0.818], finalDrive: 3.733, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.67, tcs: true,
  meter: { tachMax: 8, red: 7000, sweep: 230, speed: 'needle', speedMax: 280, face: '#141416', num: '#ffffff', needle: '#ff3a2a', light: '#ffb070' },
  frontOverhang: 0.935, color: 0xaab2ba, spoiler: null,
});
// 2026-12-28 追加の2台（v0.141、yas「ディフェンダー、セコイア。ディフェンダーは緑で、セコイアは黒でいこう」）。出典は 車両諸元_2台_v0.141.csv
const DEFENDER = make({ // ランドローバー ディフェンダー 110 ステーションワゴン Td5（2002年、5MT、常時四駆）。最終減速比 = 前後の軸 3.54 × 副変速機の高速側 1.41。1〜4速・後退は同じ変速機（R380）の値で Td5 と同じかは未確認。重さの配分・重心・ばね・cdA・過給の回り方・トルク曲線は [推]
  id: 'defender_110', name: 'Land Rover Defender 110 Td5 (LT15, 2002, 5MT)', engineLayout: 'i5', cc: 2495,
  exhaust: { spread: 0.8, merge: '5-1', pipeLen: 3.6, pipeDia: 60, center: 0.8, rear: 'chamber', tips: 1, side: 'left', diesel: 0.85, pop: 0 },
  length: 4.565, width: 1.785, height: 2.07, wheelbase: 2.794, trackF: 1.486, trackR: 1.486,
  mass: 2020, frontWeight: 0.47, cgHeight: 0.76, wheelMass: 38, tireSize: [235, 85, 16],
  hz: [1.4, 1.6], travel: 0.26, rest: 0.38, arb: [1.1, 0.8], turnR: 6.3, steerRatio: 19.0,
  idleRpm: 760, redline: 4600, limiter: 4850, engineInertia: 0.32,
  torqueCurve: [[700, 130], [1000, 185], [1400, 255], [1950, 300], [2400, 297], [2800, 285], [3200, 256], [3600, 231], [4200, 204], [4600, 172], [5000, 120]],
  power: { ps: 122, psRpm: 4200, nm: 300, nmRpm: 1950 },
  turbo: { naFrac: 0.5, spoolStart: 1200, spoolFull: 1950, lag: 0.5 },
  gears: [3.429, 0, 3.321, 2.132, 1.397, 1.0, 0.770], finalDrive: 4.99, drive: 'AWD',
  awd: { split: 0.5, centerBias: 1.2, frontBias: 1 }, lsd: { type: 'open', bias: 1 }, cdA: 1.9, drivetrainEff: 0.74,
  meter: { tachMax: 6, red: 4600, sweep: 230, speed: 'needle', speedMax: 160, face: '#101112', num: '#ffffff', needle: '#ff6a2a', light: '#c8e8b0' },
  frontOverhang: 0.62, color: 0x2f5a40, spoiler: null,
});
const SEQUOIA = make({ // トヨタ セコイア SR5 5.7 4WD（2代目、2008年、6AT）。中央の差動はトルセン。変速比・重さの配分・重心・ばね・cdA は [推]
  id: 'sequoia_xk60', name: 'Toyota Sequoia SR5 5.7 4WD (XK60, 2008, 6AT)', engineLayout: 'v8', cc: 5663,
  exhaust: { spread: 0.5, merge: 'dual', pipeLen: 3.6, pipeDia: 62, center: 0.9, rear: 'chamber', tips: 1, side: 'right' },
  length: 5.21, width: 2.03, height: 1.955, wheelbase: 3.1, trackF: 1.725, trackR: 1.755,
  mass: 2715, frontWeight: 0.52, cgHeight: 0.74, wheelMass: 38, tireSize: [275, 55, 20],
  hz: [1.3, 1.4], travel: 0.24, rest: 0.36, arb: [1.2, 0.7], turnR: 5.8, steerRatio: 16.5,
  idleRpm: 650, redline: 5800, limiter: 6000, engineInertia: 0.34,
  power: { ps: 386, psRpm: 5600, nm: 544, nmRpm: 3600 },
  gears: [3.061, 0, 3.333, 1.960, 1.353, 1.0, 0.728, 0.588], finalDrive: 3.92, drive: 'AWD',
  awd: { split: 0.4, centerBias: 1.6, frontBias: 1 }, lsd: { type: 'open', bias: 1 }, cdA: 1.3, drivetrainEff: 0.89, automatic: true, tcs: true,
  meter: { tachMax: 8, red: 5800, sweep: 230, speed: 'needle', speedMax: 240, face: '#111316', num: '#ffffff', needle: '#ff4a2a', light: '#9fd8ff' },
  frontOverhang: 0.9, color: 0x2b2e34, spoiler: null,
});
const FIT_RS = make({ // ホンダ フィット RS（GK5、2014年、6MT）。変速比・トレッドはホンダの資料。重さの配分・重心・ばね・cdA は [推]
  id: 'fit_rs_gk5', name: 'Honda Fit RS (GK5, 2014, 6MT)', engineLayout: 'i4', cc: 1496,
  exhaust: { spread: 0.3, merge: '4-1', pipeLen: 2.1, pipeDia: 48, center: 0.8, rear: 'chamber', tips: 1, side: 'right' },
  length: 3.955, width: 1.695, height: 1.525, wheelbase: 2.53, trackF: 1.475, trackR: 1.465,
  mass: 1050, frontWeight: 0.63, cgHeight: 0.53, wheelMass: 17, tireSize: [185, 55, 16],
  hz: [1.55, 1.65], turnR: 5.2, steerRatio: 14.5,
  idleRpm: 700, redline: 6800, limiter: 7000, engineInertia: 0.095,
  power: { ps: 132, psRpm: 6600, nm: 155, nmRpm: 4600 },
  gears: [3.307, 0, 3.461, 1.869, 1.303, 1.054, 0.853, 0.727], finalDrive: 4.625, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.72, drivetrainEff: 0.84, tcs: true,
  meter: { tachMax: 8, red: 6800, sweep: 240, speed: 'needle', speedMax: 180, face: '#0e0f12', num: '#ffffff', needle: '#ff4a2a', light: '#ff7a3a' },
  frontOverhang: 0.785, color: 0xd9481c, spoiler: null,
});
const ELYSION = make({ // ホンダ エリシオン プレステージ SG 3.5（RR5、2010年、5AT、FF）。変速比・トレッドはホンダの諸元表。重さの配分・重心・ばね・cdA は [推]
  id: 'elysion_rr5', name: 'Honda Elysion Prestige SG 3.5 (RR5, 2010, 5AT)', engineLayout: 'v6', cc: 3471,
  exhaust: { spread: 0.3, merge: 'dual', pipeLen: 3.1, pipeDia: 58, center: 0.9, rear: 'chamber', tips: 4, side: 'both' },
  length: 4.92, width: 1.845, height: 1.79, wheelbase: 2.9, trackF: 1.59, trackR: 1.59,
  mass: 1960, frontWeight: 0.57, cgHeight: 0.66, wheelMass: 26, tireSize: [225, 50, 18],
  hz: [1.35, 1.45], turnR: 5.8, steerRatio: 16,
  idleRpm: 650, redline: 6500, limiter: 6700, engineInertia: 0.22,
  power: { ps: 300, psRpm: 6200, nm: 353, nmRpm: 5000 },
  gears: [1.888, 0, 2.697, 1.606, 1.071, 0.693, 0.490], finalDrive: 4.533, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.98, drivetrainEff: 0.88, automatic: true, tcs: true,
  meter: { tachMax: 8, red: 6500, sweep: 230, speed: 'needle', speedMax: 180, face: '#0f1116', num: '#ffffff', needle: '#ff5a3a', light: '#8fc8ff' },
  frontOverhang: 0.92, color: 0xf0f0ec, spoiler: null,
});
const MINI_JCW = make({ // ミニ ジョン・クーパー・ワークス（F56 後期、2021年、6MT）。変速比は同じ車体のクーパー S の公表値で、JCW と同じかは [推]。重さの配分・重心・ばね・過給の回り方は [推]
  id: 'mini_jcw_f56', name: 'MINI John Cooper Works (F56, 2021, 6MT)', engineLayout: 'i4', cc: 1998,
  exhaust: { spread: 0.3, merge: '4-1', pipeLen: 2.0, pipeDia: 62, center: 0.6, rear: 'straight', tips: 2, side: 'center' },
  length: 3.872, width: 1.727, height: 1.414, wheelbase: 2.495, trackF: 1.485, trackR: 1.485,
  mass: 1245, frontWeight: 0.63, cgHeight: 0.51, wheelMass: 21, tireSize: [205, 45, 17],
  hz: [1.75, 1.85], turnR: 5.4, steerRatio: 14.2,
  idleRpm: 800, redline: 6500, limiter: 6700, engineInertia: 0.14,
  torqueCurve: [[800, 140], [1200, 230], [1450, 320], [2400, 320], [3600, 320], [4800, 320], [5000, 318], [5200, 312], [5600, 289], [6000, 270], [6200, 261], [6500, 235], [6800, 195]],
  power: { ps: 231, psRpm: 5200, nm: 320, nmRpm: 1450 },
  turbo: { naFrac: 0.5, spoolStart: 1300, spoolFull: 2100, lag: 0.3 },
  gears: [3.727, 0, 3.923, 2.136, 1.393, 1.088, 0.892, 0.756], finalDrive: 3.588, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.69, drivetrainEff: 0.92, tcs: true,
  meter: { tachMax: 8, red: 6500, sweep: 220, speed: 'digital', speedMax: 260, face: '#101114', num: '#f4f4f0', needle: '#ff3a2a', light: '#ff6a4a', boost: true },
  frontOverhang: 0.765, color: 0x514f66, spoiler: null,
});
// v0.144（yas 2026-12-28）の3台。出典は 車両諸元_3台_v0.144.csv
const ROMA = make({ // フェラーリ ローマ（2020年、8速DCT、FR）。寸法・重さ・出力・トルク・タイヤは公表値。変速比・最終減速比は見つからず、最高速 320km/h に届くように決めた [推]。重心・ばね・過給の回り方・cdA も [推]
  id: 'ferrari_roma', name: 'Ferrari Roma (2020, 8DCT)', engineLayout: 'v8', cc: 3855,
  exhaust: { spread: 0.25, merge: 'dual', pipeLen: 2.7, pipeDia: 64, center: 0.55, rear: 'straight', tips: 4, side: 'both', popStock: 0.25 },
  length: 4.656, width: 1.974, height: 1.301, wheelbase: 2.67, trackF: 1.652, trackR: 1.679,
  mass: 1570, frontWeight: 0.50, cgHeight: 0.46, wheelMass: 25, tireSize: [245, 35, 20], tireSizeR: [285, 35, 20],
  hz: [1.75, 1.85], turnR: 5.8, steerRatio: 12.5,
  idleRpm: 800, redline: 7500, limiter: 7600, engineInertia: 0.17,
  torqueCurve: [[800, 260], [1500, 430], [2200, 620], [3000, 760], [4000, 760], [5000, 760], [5750, 757], [6200, 702], [6600, 660], [7000, 622], [7500, 580], [7900, 500]],
  power: { ps: 620, psRpm: 7500, nm: 760, nmRpm: 3000 },
  turbo: { naFrac: 0.5, spoolStart: 1500, spoolFull: 2900, lag: 0.25 },
  gears: [2.9, 0, 3.40, 2.19, 1.63, 1.29, 1.03, 0.84, 0.72, 0.60], finalDrive: 4.30, drive: 'FR', automatic: true, shiftTime: 0.05,
  lsd: { type: 'mechanical', bias: 2.5 }, cdA: 0.78, tcs: true,
  meter: { tachMax: 10, red: 7500, sweep: 240, speed: 'digital', speedMax: 340, face: '#0e0f12', num: '#ffffff', needle: '#e8252a', light: '#ff5a4a', boost: true },
  frontOverhang: 0.94, color: 0xeceeec, spoiler: null,
});
const P993T = make({ // ポルシェ911ターボ（993、1995年、6MT、四輪駆動）。寸法・重さ・出力・トルク・タイヤ・回転半径は車種情報の諸元。変速比は記憶による値、重さの配分・重心・ばね・前後の力の配分・過給の回り方・cdA は [推]
  id: 'porsche_993t', name: 'Porsche 911 Turbo (993, 1995, 6MT)', engineLayout: 'b6', cc: 3600,
  exhaust: { spread: 0.25, merge: 'dual', pipeLen: 1.6, pipeDia: 60, center: 0.7, rear: 'chamber', tips: 4, side: 'both', popStock: 0.15 },
  length: 4.245, width: 1.795, height: 1.285, wheelbase: 2.272, trackF: 1.411, trackR: 1.504,
  mass: 1500, frontWeight: 0.40, cgHeight: 0.46, wheelMass: 22, tireSize: [225, 40, 18], tireSizeR: [285, 30, 18],
  hz: [1.75, 1.95], turnR: 5.85, steerRatio: 16.5,
  idleRpm: 850, redline: 6600, limiter: 6800, engineInertia: 0.17,
  torqueCurve: [[800, 190], [1500, 290], [2200, 400], [3000, 490], [3800, 528], [4500, 540], [5000, 533], [5750, 498], [6200, 450], [6800, 375], [7100, 320]],
  power: { ps: 408, psRpm: 5750, nm: 540, nmRpm: 4500 },
  turbo: { naFrac: 0.5, spoolStart: 1900, spoolFull: 3300, lag: 0.35 },
  gears: [2.86, 0, 3.818, 2.150, 1.560, 1.212, 0.937, 0.750], finalDrive: 3.444, drive: 'AWD',
  awd: { split: 0.22, centerBias: 1.3, frontBias: 1 },
  lsd: { type: 'mechanical', bias: 1.8, preload: 10 }, cdA: 0.66,
  meter: { tachMax: 8, red: 6600, sweep: 240, speed: 'needle', speedMax: 320, face: '#0f1011', num: '#f4f4f0', needle: '#ff5a2a', light: '#ffd9b0', boost: true },
  frontOverhang: 0.93, color: 0xeef0f1, spoiler: null,
});
const P968 = make({ // ポルシェ968 クーペ（1992年、6MT、FR・変速機は後ろ）。寸法・出力・トルク・タイヤ・変速比・回転半径は車種の資料。重さは資料で 1,370〜1,470kg と分かれるため 1,370kg にした。重心・ばね・cdA は [推]
  id: 'porsche_968', name: 'Porsche 968 Coupe (1992, 6MT)', engineLayout: 'i4', cc: 2990,
  exhaust: { spread: 0.25, merge: '4-2-1', pipeLen: 2.7, pipeDia: 60, center: 0.75, rear: 'chamber', tips: 1, side: 'left' },
  length: 4.32, width: 1.735, height: 1.275, wheelbase: 2.4, trackF: 1.477, trackR: 1.451,
  mass: 1370, frontWeight: 0.50, cgHeight: 0.46, wheelMass: 19, tireSize: [205, 55, 16], tireSizeR: [225, 50, 16],
  hz: [1.6, 1.7], turnR: 5.85, steerRatio: 17,
  idleRpm: 850, redline: 6600, limiter: 6800, engineInertia: 0.2,
  power: { ps: 240, psRpm: 6200, nm: 305, nmRpm: 4100 },
  gears: [3.455, 0, 3.182, 2.000, 1.435, 1.111, 0.912, 0.778], finalDrive: 3.778, drive: 'FR',
  lsd: { type: 'open', bias: 1 }, cdA: 0.64,
  meter: { tachMax: 8, red: 6600, sweep: 240, speed: 'needle', speedMax: 280, face: '#0f1011', num: '#f4f4f0', needle: '#ff5a2a', light: '#ffc89a' },
  frontOverhang: 0.90, color: 0xb4b9bf, spoiler: null,
});
const LEGEND = make({ // ホンダ レジェンド α（KA7、1990年、4AT、縦置きエンジンの前輪駆動）。寸法・出力・トルク・変速比・タイヤ・回転半径はホンダの発表資料。最終減速は 1.394×3.133。重さの配分・重心・ばね・cdA は [推]
  id: 'legend_ka7', name: 'Honda Legend Alpha (KA7, 1990, 4AT)', engineLayout: 'v6', cc: 3206,
  exhaust: { spread: 0.35, merge: 'dual', pipeLen: 3.3, pipeDia: 54, center: 1.0, rear: 'chamber', tips: 1, side: 'right' },
  length: 4.94, width: 1.81, height: 1.405, wheelbase: 2.91, trackF: 1.55, trackR: 1.54,
  mass: 1590, frontWeight: 0.60, cgHeight: 0.52, wheelMass: 19, tireSize: [205, 65, 15],
  hz: [1.25, 1.35], turnR: 5.3, steerRatio: 16,
  idleRpm: 700, redline: 6200, limiter: 6400, engineInertia: 0.22,
  power: { ps: 215, psRpm: 5500, nm: 299, nmRpm: 4500 },
  gears: [1.809, 0, 2.476, 1.451, 0.973, 0.630], finalDrive: 4.367, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.70, drivetrainEff: 0.785, automatic: true,
  meter: { tachMax: 8, red: 6200, sweep: 240, speed: 'needle', speedMax: 180, face: '#111213', num: '#f2f2ec', needle: '#ff6a3a', light: '#ffd9a8' },
  frontOverhang: 0.835, color: 0x56535c, spoiler: null,
});
const CAYMAN = make({ // ポルシェ ケイマン 2.9（987後期、2009年、6MT、MR）。寸法・重さ・出力・トルク・変速比・タイヤ・回転直径はメーカーの諸元表。重さの配分・重心・ばね・cdA（Cd 0.29 は公表値）は [推]
  id: 'cayman_987', name: 'Porsche Cayman 2.9 (987, 2009, 6MT)', engineLayout: 'b6', cc: 2893,
  exhaust: { spread: 0.2, merge: 'dual', pipeLen: 1.7, pipeDia: 56, center: 0.7, rear: 'chamber', tips: 1, side: 'center' },
  length: 4.347, width: 1.801, height: 1.304, wheelbase: 2.415, trackF: 1.49, trackR: 1.534,
  mass: 1330, frontWeight: 0.45, cgHeight: 0.46, wheelMass: 20, tireSize: [205, 55, 17], tireSizeR: [235, 50, 17],
  hz: [1.6, 1.75], turnR: 5.55, steerRatio: 15.5,
  idleRpm: 750, redline: 7400, limiter: 7500, engineInertia: 0.13,
  power: { ps: 265, psRpm: 7200, nm: 300, nmRpm: 4800 },
  gears: [3.333, 0, 3.667, 2.050, 1.407, 1.133, 0.972, 0.841], finalDrive: 3.875, drive: 'MR',
  lsd: { type: 'open', bias: 1 }, cdA: 0.57, drivetrainEff: 0.81, tcs: true,
  meter: { tachMax: 9, red: 7300, sweep: 240, speed: 'needle', speedMax: 300, face: '#0f1011', num: '#f4f4f0', needle: '#ff4a2a', light: '#ffffff' },
  frontOverhang: 0.98, color: 0xeef0f1, spoiler: null,
});
const FJ_CRUISER = make({ // トヨタ FJクルーザー（GSJ15W、2010年、5AT）。舗装で使う 2WD（後輪駆動）で走る。寸法・重さ・出力・トルク・回転半径はトヨタの諸元表、変速比は同じ変速機の資料。重さの配分・重心・ばね・cdA は [推]
  id: 'fj_cruiser', name: 'Toyota FJ Cruiser (GSJ15W, 2010, 5AT)', engineLayout: 'v6', cc: 3955,
  exhaust: { spread: 0.45, merge: 'dual', pipeLen: 3.2, pipeDia: 57, center: 0.95, rear: 'chamber', tips: 1, side: 'right' },
  length: 4.635, width: 1.905, height: 1.84, wheelbase: 2.69, trackF: 1.605, trackR: 1.605,
  mass: 1940, frontWeight: 0.54, cgHeight: 0.72, wheelMass: 34, tireSize: [265, 70, 17],
  hz: [1.4, 1.5], travel: 0.24, rest: 0.36, arb: [1.1, 0.6], turnR: 6.2, steerRatio: 17,
  idleRpm: 650, redline: 5800, limiter: 6000, engineInertia: 0.26,
  power: { ps: 276, psRpm: 5600, nm: 380, nmRpm: 4400 },
  gears: [3.224, 0, 3.520, 2.042, 1.400, 1.000, 0.716], finalDrive: 3.727, drive: 'FR',
  lsd: { type: 'open', bias: 1 }, cdA: 1.15, drivetrainEff: 0.78, automatic: true, tcs: true,
  meter: { tachMax: 7, red: 5800, sweep: 230, speed: 'needle', speedMax: 180, face: '#17181a', num: '#ffffff', needle: '#ff5a2a', light: '#ffc27a' },
  frontOverhang: 0.88, color: 0xc9b48c, spoiler: null,
});
const LC76 = make({ // トヨタ ランドクルーザー70 4枚ドア（GRJ76K、2014年、5MT）。舗装で使う 2WD（後輪駆動）で走る。寸法・重さ・出力・トルク・回転半径は中古車の型録、変速比と最終減速比は海外の同じ変速機の資料。トレッド・重さの配分・重心・ばね・cdA は [推]
  id: 'lc76_grj', name: 'Toyota Land Cruiser 70 (GRJ76K, 2014, 5MT)', engineLayout: 'v6', cc: 3955,
  exhaust: { spread: 0.45, merge: 'dual', pipeLen: 3.4, pipeDia: 57, center: 0.95, rear: 'chamber', tips: 1, side: 'left' },
  length: 4.81, width: 1.87, height: 1.92, wheelbase: 2.73, trackF: 1.515, trackR: 1.46,
  mass: 2120, frontWeight: 0.52, cgHeight: 0.72, wheelMass: 36, tireSize: [265, 70, 16],
  hz: [1.45, 1.6], travel: 0.24, rest: 0.36, arb: [1.2, 0.5], turnR: 6.3, steerRatio: 18,
  idleRpm: 650, redline: 5500, limiter: 5700, engineInertia: 0.27,
  power: { ps: 231, psRpm: 5200, nm: 360, nmRpm: 3800 },
  gears: [4.313, 0, 4.529, 2.464, 1.490, 1.000, 0.881], finalDrive: 4.100, drive: 'FR',
  lsd: { type: 'open', bias: 1 }, cdA: 1.45, drivetrainEff: 0.82,
  meter: { tachMax: 7, red: 5500, sweep: 230, speed: 'needle', speedMax: 180, face: '#16171a', num: '#ffffff', needle: '#ff5a2a', light: '#c8f0c0' },
  frontOverhang: 0.8, color: 0xc2b184, spoiler: null,
});
const VOXY = make({ // トヨタ ヴォクシー ZS 煌（ZRR80W、2016年、CVT、FF）。寸法・重さ・出力は中古車の型録、トレッド・変速比はトヨタの諸元表。重さの配分・重心・ばね・cdA は [推]
  id: 'voxy_zrr80', name: 'Toyota Voxy ZS Kirameki (ZRR80W, 2016, CVT)', engineLayout: 'i4', cc: 1986,
  exhaust: { spread: 0.3, merge: '4-2-1', pipeLen: 3.0, pipeDia: 48, center: 1.0, rear: 'chamber', tips: 1, side: 'left' },
  length: 4.71, width: 1.735, height: 1.825, wheelbase: 2.85, trackF: 1.5, trackR: 1.48,
  mass: 1600, frontWeight: 0.58, cgHeight: 0.66, wheelMass: 21, tireSize: [205, 60, 16],
  hz: [1.35, 1.5], turnR: 5.5, steerRatio: 16,
  idleRpm: 650, redline: 6300, limiter: 6500, engineInertia: 0.14,
  power: { ps: 152, psRpm: 6100, nm: 193, nmRpm: 3800 },
  cvt: { ratio: [2.517, 0.390] }, drivetrainEff: 0.86, gears: [1.751, 0, 2.517], finalDrive: 5.182, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.92, automatic: true, tcs: true,
  meter: { tachMax: 8, red: 6300, sweep: 230, speed: 'needle', speedMax: 180, face: '#101217', num: '#ffffff', needle: '#ff4a3a', light: '#6ab4ff' },
  frontOverhang: 0.915, color: 0xf2f2ef, spoiler: null,
});
const IMPREZA_22B = make({ // スバル インプレッサ 22B（GC8改、1998年、5MT、AWD）。寸法・重さ・出力は中古車の型録、トレッド・変速比・ハンドルの比は資料サイト。重さの配分・重心・ばね・過給の回り方・cdA は [推]
  id: 'impreza_22b', name: 'Subaru Impreza 22B (GC8, 1998, 5MT)', engineLayout: 'b4', cc: 2212,
  exhaust: { spread: 1, merge: '4-2-1', pipeLen: 2.3, pipeDia: 64, center: 0.8, rear: 'chamber', tips: 1, side: 'left' },
  length: 4.365, width: 1.77, height: 1.39, wheelbase: 2.52, trackF: 1.48, trackR: 1.5,
  mass: 1270, frontWeight: 0.58, cgHeight: 0.5, wheelMass: 20, tireSize: [235, 40, 17],
  hz: [1.75, 1.8], turnR: 5.2, steerRatio: 13,
  idleRpm: 800, redline: 7900, limiter: 8100, engineInertia: 0.15,
  power: { ps: 280, psRpm: 6000, nm: 362.8, nmRpm: 3200 },
  torqueCurve: [[500, 110], [1000, 165], [2000, 262], [2800, 342], [3200, 362.8], [4000, 361], [5000, 352], [5500, 342], [6000, 327.7], [6500, 300], [7000, 268], [7900, 205]], // 自動の曲線は 311PS になり公表の 280PS を越えるので直接書く [推]
  turbo: { naFrac: 0.6, spoolStart: 2200, spoolFull: 3200, lag: 0.5 },
  gears: [3.416, 0, 3.083, 2.062, 1.545, 1.151, 0.825], finalDrive: 4.444, drive: 'AWD',
  awd: { split: 0.4, centerBias: 1.5, frontBias: 1 },
  lsd: { type: 'mechanical', bias: 1.7, preload: 20 }, cdA: 0.72, drivetrainEff: 0.9,
  meter: { tachMax: 9, red: 7900, sweep: 240, speed: 'needle', speedMax: 180, face: '#f2f2ec', num: '#15161a', needle: '#e8402a', light: '#ff6a5a' },
  frontOverhang: 0.88, color: 0x2160b8, spoiler: null,
});
const ROADSTER_NA = make({ // ユーノス ロードスター（NA6CE、1989年、5MT、FR、硬い屋根つき）。寸法・重さ・出力・変速比・cd は資料サイト。トレッド・重さの配分・重心・ばね・後退の比・回転半径は [推]。差動制限は注文品なので純正は「なし」
  id: 'roadster_na6', name: 'Eunos Roadster (NA6CE, 1989, 5MT)', engineLayout: 'i4', cc: 1597,
  exhaust: { spread: 0.45, merge: '4-2-1', pipeLen: 1.9, pipeDia: 48, center: 0.6, rear: 'chamber', tips: 1, side: 'right' },
  length: 3.97, width: 1.675, height: 1.235, wheelbase: 2.265, trackF: 1.405, trackR: 1.42,
  mass: 940, frontWeight: 0.52, cgHeight: 0.45, wheelMass: 14, tireSize: [185, 60, 14],
  hz: [1.55, 1.65], turnR: 4.6, steerRatio: 15,
  idleRpm: 850, redline: 7000, limiter: 7200, engineInertia: 0.10,
  power: { ps: 120, psRpm: 6500, nm: 137, nmRpm: 5500 },
  gears: [3.758, 0, 3.136, 1.888, 1.330, 1.000, 0.814], finalDrive: 4.300, drive: 'FR',
  lsd: { type: 'open', bias: 1 }, cdA: 0.64,
  meter: { tachMax: 8, red: 7000, sweep: 240, speed: 'needle', speedMax: 180, face: '#0d0d0d', num: '#f4f4f0', needle: '#ff5a2a', light: '#ffb060' },
  frontOverhang: 0.8, color: 0xb9bbbd, spoiler: null,
});
const EVO7 = make({ // 三菱 ランサーエボリューションVII GSR（CT9A、2001年、5MT、AWD）。寸法・重さ・出力・変速比は諸元のサイト。電子制御の前後の差動（ACD・AYC）は、ほどほどの効きの機械式で近似。重さの配分・重心・ばね・過給の回り方・cdA は [推]
  id: 'evo7_ct9a', name: 'Mitsubishi Lancer Evolution VII GSR (CT9A, 2001, 5MT)', engineLayout: 'i4', cc: 1997,
  exhaust: { spread: 0.7, merge: '4-1', pipeLen: 2.2, pipeDia: 72, center: 0.45, rear: 'chamber', tips: 1, side: 'right', popStock: 0.2 },
  length: 4.455, width: 1.77, height: 1.45, wheelbase: 2.625, trackF: 1.515, trackR: 1.515,
  mass: 1400, frontWeight: 0.60, cgHeight: 0.49, wheelMass: 20, tireSize: [235, 45, 17],
  hz: [1.75, 1.85], turnR: 5.9, steerRatio: 13.0,
  idleRpm: 850, redline: 7000, limiter: 7500, engineInertia: 0.14,
  power: { ps: 280, psRpm: 6500, nm: 383, nmRpm: 3500 },
  torqueCurve: [[500, 120], [800, 185], [1200, 235], [1600, 280], [2000, 318], [2700, 362], [3500, 383], [4500, 366], [5500, 332], [6000, 317], [6500, 302.5], [7000, 268], [7500, 222]], // 公表の最高出力を越えないよう直接書く [推]
  turbo: { naFrac: 0.45, spoolStart: 2200, spoolFull: 3300, lag: 0.45 },
  gears: [3.416, 0, 2.928, 1.950, 1.407, 1.031, 0.720], finalDrive: 4.529, drive: 'AWD',
  awd: { split: 0.5, centerBias: 1.8, frontBias: 1.3 },
  lsd: { type: 'mechanical', bias: 2.0, preload: 30 }, cdA: 0.74,
  meter: { tachMax: 9, red: 7000, sweep: 240, speed: 'needle', speedMax: 180, face: '#111216', num: '#ffffff', needle: '#ff3b30', light: '#ff5a4a', boost: true },
  frontOverhang: 0.925, color: 0xf2f3f1, spoiler: null,
});
const Z3M = make({ // BMW Z3 Mクーペ 3.2（1999年、S50、5MT、FR）。寸法・重さ・出力・タイヤは日本仕様の型録、変速比は同じ S50 の Mロードスターの値、最終減速比 3.15 は 100km/h の回転数からの [推]。差動制限は 25%（機械式で近似）。重さの配分・重心・ばね・cdA は [推]
  id: 'z3m_coupe', name: 'BMW Z3 M Coupe 3.2 (E36/8, 1999, 5MT)', engineLayout: 'i6', cc: 3201,
  exhaust: { spread: 0.3, merge: '6-2-1', pipeLen: 1.8, pipeDia: 65, center: 0.7, rear: 'chamber', tips: 4, side: 'both' },
  length: 4.025, width: 1.74, height: 1.28, wheelbase: 2.459, trackF: 1.422, trackR: 1.492,
  mass: 1410, frontWeight: 0.51, cgHeight: 0.47, wheelMass: 20, tireSize: [225, 45, 17], tireSizeR: [245, 40, 17],
  hz: [1.7, 1.8], turnR: 4.7, steerRatio: 15.4,
  idleRpm: 850, redline: 7600, limiter: 7700, engineInertia: 0.17,
  power: { ps: 321, psRpm: 7400, nm: 350, nmRpm: 3250 },
  gears: [3.746, 0, 4.21, 2.49, 1.66, 1.24, 1.00], finalDrive: 3.15, drive: 'FR',
  lsd: { type: 'mechanical', bias: 1.7, preload: 40 }, cdA: 0.72,
  meter: { tachMax: 9, red: 7600, sweep: 240, speed: 'needle', speedMax: 280, face: '#14161a', num: '#f4f4f4', needle: '#e8402a', light: '#ff8a2a' },
  frontOverhang: 0.7, color: 0x1f4fb4, spoiler: null,
});
const FORESTER_SH5 = make({ // スバル フォレスター 2.0XT（SH5、2007年、5MT、AWD）。寸法・重さ・出力・変速比・トレッド・回転半径は中古車の型録。重さの配分・重心・ばね・ハンドルの比・過給の回り方・cdA は [推]
  id: 'forester_sh5', name: 'Subaru Forester 2.0XT (SH5, 2007, 5MT)', engineLayout: 'b4', cc: 1994,
  exhaust: { spread: 0.8, merge: '4-2-1', pipeLen: 2.4, pipeDia: 57, center: 1.0, rear: 'chamber', tips: 2, side: 'both' },
  length: 4.56, width: 1.78, height: 1.675, wheelbase: 2.615, trackF: 1.53, trackR: 1.53,
  mass: 1460, frontWeight: 0.58, cgHeight: 0.6, wheelMass: 21, tireSize: [225, 55, 17],
  hz: [1.35, 1.45], turnR: 5.3, steerRatio: 16.5,
  idleRpm: 700, redline: 6500, limiter: 6700, engineInertia: 0.18,
  power: { ps: 230, psRpm: 5600, nm: 319, nmRpm: 2800 },
  torqueCurve: [[500, 105], [800, 150], [1200, 195], [1600, 245], [2000, 284], [2400, 308], [2800, 319], [3600, 317], [4400, 308], [5000, 300], [5600, 288.5], [6000, 262], [6500, 222], [6800, 190]], // 公表の最高出力を越えないよう直接書く [推]
  turbo: { naFrac: 0.58, spoolStart: 1600, spoolFull: 2700, lag: 0.4 },
  gears: [3.333, 0, 3.454, 1.947, 1.296, 0.972, 0.738], finalDrive: 4.444, drive: 'AWD',
  awd: { split: 0.5, centerBias: 1.6, frontBias: 1.0 }, lsd: { type: 'viscous', bias: 1.5 }, cdA: 0.88,
  meter: { tachMax: 8, red: 6500, sweep: 230, speed: 'needle', speedMax: 180, face: '#101216', num: '#ffffff', needle: '#ff3b30', light: '#ff6a4a' },
  frontOverhang: 0.9, color: 0x31353d, spoiler: null,
});
const NONE_RS = make({ // ホンダ N-ONE RS（JG3、2020年、6MT、FF）。寸法・重さ・出力・変速比・トレッド・回転半径は中古車の型録。重さの配分・重心・ばね・ハンドルの比・過給の回り方・cdA は [推]
  id: 'none_rs_jg3', name: 'Honda N-ONE RS (JG3, 2020, 6MT)', engineLayout: 'i3', cc: 658,
  exhaust: { spread: 0.1, merge: '3-1', pipeLen: 1.9, pipeDia: 42, center: 1.0, rear: 'chamber', tips: 1, side: 'right' },
  length: 3.395, width: 1.475, height: 1.545, wheelbase: 2.52, trackF: 1.295, trackR: 1.295,
  mass: 840, frontWeight: 0.63, cgHeight: 0.53, wheelMass: 14, tireSize: [165, 55, 15],
  hz: [1.55, 1.65], turnR: 4.8, steerRatio: 16,
  idleRpm: 850, redline: 7000, limiter: 7200, engineInertia: 0.06,
  power: { ps: 64, psRpm: 6000, nm: 104, nmRpm: 2600 },
  torqueCurve: [[500, 34], [1000, 56], [1500, 76], [2000, 95], [2600, 104], [3500, 102], [4300, 96], [5000, 86], [5500, 80.5], [6000, 74.9], [6500, 68], [7000, 60.5], [7200, 56]], // 公表の最高出力を越えないよう直接書く [推]
  turbo: { naFrac: 0.58, spoolStart: 1600, spoolFull: 2500, lag: 0.35 },
  gears: [4.454, 0, 3.571, 2.227, 1.529, 1.150, 0.869, 0.686], finalDrive: 4.875, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.66, tcs: true,
  meter: { tachMax: 8, red: 7000, sweep: 230, speed: 'needle', speedMax: 140, face: '#101114', num: '#ffffff', needle: '#ff4a3a', light: '#ff7a5a' },
  frontOverhang: 0.455, color: 0xf3f3f0, spoiler: null,
});
// 106 S16（E-S2S、1998年ごろ、5MT、v0.193、yas 2027-01-02）: 出典と推定は 車両諸元_3台_v0.193.csv。重さの配分・重心・ばね・ハンドルの比・cdA は [推]
const P106 = make({
  id: 'peugeot_106', name: 'Peugeot 106 S16 (S2S, 1998, 5MT)', engineLayout: 'i4', cc: 1587,
  exhaust: { spread: 0.3, merge: '4-2-1', pipeLen: 2.3, pipeDia: 45, center: 0.7, rear: 'chamber', tips: 1, side: 'left' },
  length: 3.69, width: 1.62, height: 1.37, wheelbase: 2.385, trackF: 1.40, trackR: 1.355,
  mass: 960, frontWeight: 0.62, cgHeight: 0.50, wheelMass: 14, tireSize: [185, 55, 14],
  hz: [1.6, 1.75], turnR: 5.25, steerRatio: 17.0,
  idleRpm: 850, redline: 7200, limiter: 7300, engineInertia: 0.10,
  power: { ps: 118, psRpm: 6600, nm: 142, nmRpm: 5200 },
  gears: [3.584, 0, 3.417, 1.950, 1.357, 1.054, 0.854], finalDrive: 3.939, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.60,
  meter: { tachMax: 8, red: 7200, sweep: 230, speed: 'needle', speedMax: 220, face: '#111214', num: '#ffffff', needle: '#ff5a2a', light: '#ffb060' },
  frontOverhang: 0.73, color: 0xf5b800, spoiler: null,
});
// 406 クーペ 3.0 V6（D9CPV、4AT、v0.193）: 出力・寸法・重さは日本の型録値、変速比は同じ年代の 406 V6 セダン（日本・4AT）の値。重さの配分・重心・ばね・cdA は [推]
const P406C = make({
  id: 'peugeot_406c', name: 'Peugeot 406 Coupe 3.0 V6 (D9CPV, 4AT)', engineLayout: 'v6', cc: 2946,
  exhaust: { spread: 0.35, merge: 'dual', pipeLen: 3.0, pipeDia: 55, center: 1.0, rear: 'chamber', tips: 1, side: 'left' },
  length: 4.615, width: 1.78, height: 1.365, wheelbase: 2.70, trackF: 1.511, trackR: 1.525,
  mass: 1500, frontWeight: 0.63, cgHeight: 0.51, wheelMass: 19, tireSize: [215, 55, 16],
  hz: [1.35, 1.4], turnR: 5.7, steerRatio: 16.0,
  idleRpm: 700, redline: 6300, limiter: 6500, engineInertia: 0.18,
  power: { ps: 206, psRpm: 6000, nm: 285, nmRpm: 3750 },
  gears: [3.166, 0, 2.940, 1.602, 1.082, 0.778], finalDrive: 3.450, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.64, automatic: true, drivetrainEff: 0.69,
  meter: { tachMax: 7, red: 6300, sweep: 230, speed: 'needle', speedMax: 260, face: '#101114', num: '#ffffff', needle: '#ff5a2a', light: '#ffb060' },
  frontOverhang: 0.99, color: 0x2c2f35, spoiler: null,
});
// フェアレディZ 300ZX ツインターボ 2by2 Tバールーフ（GCZ32、1997年、5MT、v0.193）: タイヤは日本の型録で前後とも 225/50R16。重さの配分・重心・ばね・cdA・過給の回り方は [推]
const Z32 = make({
  id: 'z32_300zx', name: 'Nissan Fairlady Z 300ZX Twin Turbo 2by2 (GCZ32, 1997, 5MT)', engineLayout: 'v6', cc: 2960,
  exhaust: { spread: 0.35, merge: 'dual', pipeLen: 2.9, pipeDia: 60, center: 0.8, rear: 'chamber', tips: 4, side: 'both' },
  length: 4.525, width: 1.80, height: 1.255, wheelbase: 2.57, trackF: 1.495, trackR: 1.535,
  mass: 1570, frontWeight: 0.55, cgHeight: 0.47, wheelMass: 20, tireSize: [225, 50, 16],
  hz: [1.45, 1.5], turnR: 5.6, steerRatio: 15.5,
  idleRpm: 750, redline: 7000, limiter: 7200, engineInertia: 0.19,
  power: { ps: 280, psRpm: 6400, nm: 388, nmRpm: 3600 },
  turbo: { naFrac: 0.62, spoolStart: 1700, spoolFull: 2900, lag: 0.35 },
  gears: [3.369, 0, 3.214, 1.925, 1.302, 1.000, 0.752], finalDrive: 3.692, drive: 'FR',
  lsd: { type: 'viscous', bias: 1.3, visc: 25 }, cdA: 0.60,
  meter: { tachMax: 9, red: 7000, sweep: 240, speed: 'needle', speedMax: 180, face: '#0e0f12', num: '#ffffff', needle: '#ff5a2a', light: '#ff9a50' },
  frontOverhang: 0.91, color: 0xb9bcc0, spoiler: null,
});
// --- v0.194（yas 2027-01-02「86、F40、360モデナF1」）。出典と推定は 車両諸元_3台_v0.194.csv ---
const TRUENO = make({
  id: 'ae86_trueno', name: 'Toyota Sprinter Trueno GT-APEX (AE86, 1986, 5MT)', engineLayout: 'i4', cc: 1587,
  exhaust: { spread: 0.45, merge: '4-2-1', pipeLen: 2.4, pipeDia: 48, center: 0.6, rear: 'chamber', tips: 1, side: 'left' },
  length: 4.215, width: 1.625, height: 1.335, wheelbase: 2.40, trackF: 1.355, trackR: 1.345,
  mass: 940, frontWeight: 0.53, cgHeight: 0.49, wheelMass: 15, tireSize: [185, 60, 14],
  hz: [1.45, 1.55], turnR: 4.8, steerRatio: 15.5,
  idleRpm: 850, redline: 7600, limiter: 7700, engineInertia: 0.10,
  power: { ps: 130, psRpm: 6600, nm: 149, nmRpm: 5200 },
  gears: [3.484, 0, 3.587, 2.022, 1.384, 1.000, 0.861], finalDrive: 4.300, drive: 'FR',
  lsd: { type: 'mechanical', bias: 1.8 }, cdA: 0.66,
  meter: { tachMax: 8, red: 7600, sweep: 230, speed: 'needle', speedMax: 180, face: '#0e0e10', num: '#f4f4f0', needle: '#ff6a2a', light: '#ffa050' },
  frontOverhang: 0.86, color: 0xf0f0ea, spoiler: null,
});
const F40 = make({
  id: 'ferrari_f40', name: 'Ferrari F40 (1990, 5MT)', engineLayout: 'v8', cc: 2936,
  exhaust: { spread: 0.25, merge: 'dual', pipeLen: 2.3, pipeDia: 72, center: 0.4, rear: 'straight', tips: 3, side: 'center', popStock: 0.25 },
  length: 4.358, width: 1.970, height: 1.124, wheelbase: 2.45, trackF: 1.594, trackR: 1.606,
  mass: 1254, frontWeight: 0.41, cgHeight: 0.43, wheelMass: 22, tireSize: [245, 40, 17], tireSizeR: [335, 35, 17],
  hz: [2.06, 1.87], turnR: 5.7, steerRatio: 15,
  idleRpm: 1000, redline: 7750, limiter: 7800, engineInertia: 0.13,
  torqueCurve: [[800, 240], [1500, 310], [2200, 370], [3000, 470], [3600, 560], [4000, 577], [4600, 574], [5400, 560], [6200, 526], [7000, 479], [7400, 448], [7800, 408], [8100, 370]],
  power: { ps: 478, psRpm: 7000, nm: 577, nmRpm: 4000 },
  turbo: { naFrac: 0.46, spoolStart: 2500, spoolFull: 4000, lag: 0.7 },
  gears: [2.50, 0, 2.77, 1.71, 1.23, 0.96, 0.77], finalDrive: 2.90, drive: 'MR',
  lsd: { type: 'mechanical', bias: 1.8 }, cdA: 0.63, drivetrainEff: 0.83,
  meter: { tachMax: 10, red: 7750, sweep: 250, speed: 'needle', speedMax: 360, face: '#0c0c0e', num: '#ff8a3a', needle: '#ff6a2a', light: '#ff8a3a', boost: true },
  frontOverhang: 1.06, color: 0xc81a1c, spoiler: null,
});
const F360 = make({
  id: 'ferrari_360', name: 'Ferrari 360 Modena F1 (1999, 6AMT)', engineLayout: 'v8', cc: 3586,
  // F1 = クラッチと変速を機械が動かす 6MT。変速の間に駆動が途切れる（shiftTime は [推]）
  exhaust: { spread: 0.25, merge: 'dual', pipeLen: 1.6, pipeDia: 60, center: 0.35, rear: 'chamber', tips: 4, side: 'both', popStock: 0.15 },
  length: 4.477, width: 1.922, height: 1.214, wheelbase: 2.60, trackF: 1.669, trackR: 1.617,
  mass: 1400, frontWeight: 0.43, cgHeight: 0.45, wheelMass: 21, tireSize: [215, 45, 18], tireSizeR: [275, 40, 18],
  hz: [1.75, 1.8], turnR: 5.4, steerRatio: 13,
  idleRpm: 950, redline: 8500, limiter: 8650, engineInertia: 0.12,
  power: { ps: 400, psRpm: 8500, nm: 373, nmRpm: 4750 },
  gears: [2.90, 0, 3.29, 2.16, 1.61, 1.27, 1.03, 0.85], finalDrive: 4.44, drive: 'MR', automatic: true, shiftTime: 0.2,
  lsd: { type: 'mechanical', bias: 2.0 }, cdA: 0.64, tcs: true, drivetrainEff: 0.85,
  meter: { tachMax: 10, red: 8500, sweep: 250, speed: 'needle', speedMax: 340, face: '#0e0f12', num: '#ffffff', needle: '#ff3a2a', light: '#ff6a4a' },
  frontOverhang: 1.07, color: 0xcc1a1a, spoiler: null,
});
// --- v0.195（yas 2027-01-02「S15シルビアとF355ベルリネッタと550マラネロ」）。出典と推定は 車両諸元_3台_v0.195.csv ---
const CAR_A95 = make({
  id: 'silvia_s15', name: 'Nissan Silvia Spec R (S15, 1999, 6MT)', engineLayout: 'i4', cc: 1998,
  exhaust: { spread: 0.35, merge: '4-1', pipeLen: 2.6, pipeDia: 62, center: 0.6, rear: 'chamber', tips: 2, side: 'left' },
  length: 4.445, width: 1.695, height: 1.285, wheelbase: 2.525, trackF: 1.470, trackR: 1.460,
  mass: 1240, frontWeight: 0.56, cgHeight: 0.47, wheelMass: 18, tireSize: [205, 55, 16],
  hz: [1.55, 1.65], turnR: 4.9, steerRatio: 15,
  idleRpm: 800, redline: 7200, limiter: 7300, engineInertia: 0.13,
  power: { ps: 250, psRpm: 6400, nm: 274.6, nmRpm: 4800 },
  torqueCurve: [[500, 120], [800, 155], [1200, 184], [1600, 210], [2000, 228], [2400, 240], [2800, 250], [3200, 258], [3600, 264], [4000, 270], [4800, 274.6], [5600, 274.6], [6000, 274], [6400, 274], [6800, 259], [7200, 238], [7600, 212]], // 低い回転を少し厚く（小回りで止まらないように）[推]
  turbo: { naFrac: 0.70, spoolStart: 2000, spoolFull: 3400, lag: 0.4 },
  gears: [3.437, 0, 3.626, 2.200, 1.541, 1.213, 1.000, 0.767], finalDrive: 3.692, drive: 'FR',
  lsd: { type: 'helical', bias: 2.0 }, cdA: 0.65,
  meter: { tachMax: 9, red: 7200, sweep: 240, speed: 'needle', speedMax: 180, face: '#0e0f12', num: '#f4f4f4', needle: '#ff5a2a', light: '#ff8a5a', boost: true },
  frontOverhang: 0.90, color: 0xeef0f0, spoiler: null,
});
const CAR_B95 = make({
  id: 'ferrari_f355', name: 'Ferrari F355 Berlinetta (1995, 6MT)', engineLayout: 'v8', cc: 3495,
  exhaust: { spread: 0.25, merge: 'dual', pipeLen: 1.5, pipeDia: 58, center: 0.3, rear: 'chamber', tips: 4, side: 'both', popStock: 0.15 },
  length: 4.250, width: 1.900, height: 1.170, wheelbase: 2.45, trackF: 1.514, trackR: 1.615,
  mass: 1396, frontWeight: 0.42, cgHeight: 0.45, wheelMass: 21, tireSize: [225, 40, 18], tireSizeR: [265, 40, 18],
  hz: [1.75, 1.8], turnR: 5.8, steerRatio: 14,
  idleRpm: 1000, redline: 8500, limiter: 8700, engineInertia: 0.115,
  power: { ps: 380, psRpm: 8250, nm: 363, nmRpm: 6000 },
  gears: [2.80, 0, 3.07, 2.16, 1.61, 1.27, 1.03, 0.84], finalDrive: 4.35, drive: 'MR',
  lsd: { type: 'mechanical', bias: 2.0 }, cdA: 0.65,
  meter: { tachMax: 10, red: 8500, sweep: 250, speed: 'needle', speedMax: 320, face: '#0c0c0e', num: '#ffffff', needle: '#ff4a2a', light: '#ffa050' },
  frontOverhang: 1.01, color: 0xc4181c, spoiler: null,
});
const CAR_C95 = make({
  id: 'ferrari_550', name: 'Ferrari 550 Maranello (1997, 6MT)', engineLayout: 'v12', cc: 5474,
  exhaust: { spread: 0.2, merge: 'dual', pipeLen: 2.9, pipeDia: 64, center: 0.45, rear: 'chamber', tips: 4, side: 'both', popStock: 0.1 },
  length: 4.550, width: 1.935, height: 1.277, wheelbase: 2.50, trackF: 1.632, trackR: 1.586,
  mass: 1690, frontWeight: 0.50, cgHeight: 0.47, wheelMass: 23, tireSize: [255, 40, 18], tireSizeR: [295, 35, 18],
  hz: [1.55, 1.6], turnR: 5.8, steerRatio: 14,
  idleRpm: 850, redline: 7600, limiter: 7700, engineInertia: 0.19,
  power: { ps: 485, psRpm: 7000, nm: 569, nmRpm: 5000 },
  gears: [2.60, 0, 3.15, 2.18, 1.57, 1.19, 0.94, 0.76], finalDrive: 3.91, drive: 'FR',
  lsd: { type: 'mechanical', bias: 2.0 }, cdA: 0.67, tcs: true,
  meter: { tachMax: 10, red: 7600, sweep: 250, speed: 'needle', speedMax: 340, face: '#0e0f12', num: '#ffffff', needle: '#ff3a2a', light: '#ff8a50' },
  frontOverhang: 1.00, color: 0xb4b9bd, spoiler: null,
});
// 軽自動車3台（v0.196、yas 2027-01-02）: 出典と推定は 車両諸元_3台_v0.196.csv。重さの配分・重心・ばね・ハンドルの比・cdA・過給の回り方は [推]
const CAR_A96 = make({
  id: 'gino_l700', name: 'Daihatsu Mira Gino Minilite Special Turbo (L700S, 2001, 5MT)', engineLayout: 'i3', cc: 659,
  exhaust: { spread: 0.4, merge: '3-1', pipeLen: 2.0, pipeDia: 40, center: 0.9, rear: 'chamber', tips: 1, side: 'right' },
  length: 3.395, width: 1.475, height: 1.425, wheelbase: 2.36, trackF: 1.30, trackR: 1.28,
  mass: 770, frontWeight: 0.63, cgHeight: 0.50, wheelMass: 12, tireSize: [165, 55, 14],
  hz: [1.5, 1.65], turnR: 4.5, steerRatio: 17.0,
  idleRpm: 900, redline: 7500, limiter: 7700, engineInertia: 0.055,
  power: { ps: 64, psRpm: 6400, nm: 107, nmRpm: 3600 },
  torqueCurve: [[500, 34], [1000, 54], [1500, 70], [2000, 84], [2800, 101], [3600, 107], [4400, 101], [5000, 89], [5600, 79.5], [6000, 74.5], [6400, 70.2], [7000, 62], [7700, 50]], // 公表の最高出力を越えないよう直接書く [推]
  turbo: { naFrac: 0.58, spoolStart: 1900, spoolFull: 3000, lag: 0.35 },
  gears: [3.142, 0, 3.416, 1.947, 1.250, 0.916, 0.750], finalDrive: 5.545, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.66,
  meter: { tachMax: 9, red: 7500, sweep: 230, speed: 'needle', speedMax: 140, face: '#efe9d6', num: '#1c1a16', needle: '#d8382a', light: '#ffb060' },
  frontOverhang: 0.56, color: 0xefece0, spoiler: null,
});
const CAR_B96 = make({
  id: 'hijet_s321', name: 'Daihatsu Hijet Cargo Deluxe High Roof (S321V, 2008, 5MT, 2WD)', engineLayout: 'i3', cc: 658,
  exhaust: { spread: 0.5, merge: '3-1', pipeLen: 2.2, pipeDia: 36, center: 1.0, rear: 'chamber', tips: 1, side: 'left' },
  length: 3.395, width: 1.475, height: 1.875, wheelbase: 2.45, trackF: 1.305, trackR: 1.30,
  mass: 880, frontWeight: 0.54, cgHeight: 0.62, wheelMass: 11, tireSize: [145, 80, 12],
  hz: [1.5, 1.8], turnR: 4.2, steerRatio: 18.0,
  idleRpm: 850, redline: 7000, limiter: 7200, engineInertia: 0.055,
  power: { ps: 50, psRpm: 5700, nm: 64, nmRpm: 4000 },
  torqueCurve: [[500, 30], [800, 41], [1200, 47], [1600, 52], [2000, 56], [3000, 61.5], [4000, 64], [5000, 63], [5700, 61.6], [6200, 56], [7000, 46], [7300, 41]], // 公表の最高出力を越えないよう直接書く [推]
  gears: [4.128, 0, 3.769, 2.389, 1.636, 1.000, 0.838], finalDrive: 5.571, drive: 'FR',
  lsd: { type: 'open', bias: 1 }, cdA: 0.92, drivetrainEff: 0.86,
  meter: { tachMax: 8, red: 7000, sweep: 230, speed: 'needle', speedMax: 140, face: '#17181b', num: '#f2f2f2', needle: '#ff6a2a', light: '#ffb060' },
  frontOverhang: 0.405, color: 0xf0f1ef, spoiler: null,
});
const CAR_C96 = make({
  id: 'spacia_base', name: 'Suzuki Spacia Base XF (MK33V, 2022, CVT, 2WD)', engineLayout: 'i3', cc: 658,
  exhaust: { spread: 0.3, merge: '3-1', pipeLen: 2.3, pipeDia: 38, center: 1.0, rear: 'chamber', tips: 1, side: 'left' },
  length: 3.395, width: 1.475, height: 1.80, wheelbase: 2.46, trackF: 1.295, trackR: 1.30,
  mass: 870, frontWeight: 0.60, cgHeight: 0.60, wheelMass: 13, tireSize: [155, 65, 14],
  hz: [1.45, 1.65], turnR: 4.4, steerRatio: 17.0,
  idleRpm: 800, redline: 7000, limiter: 7200, engineInertia: 0.055,
  power: { ps: 52, psRpm: 6500, nm: 60, nmRpm: 4000 },
  cvt: { ratio: [2.562, 0.392] }, drivetrainEff: 0.85, gears: [3.116, 0, 2.562], finalDrive: 5.643, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.84, automatic: true, tcs: true,
  meter: { tachMax: 8, red: 7000, sweep: 230, speed: 'needle', speedMax: 140, face: '#101217', num: '#ffffff', needle: '#ff8a2a', light: '#ffc070' },
  frontOverhang: 0.518, color: 0x8b8c82, spoiler: null,
});
export const CARS7 = [BEAT, MARCH12SR, ALFA156GTA, SVX, BRERA, ACCORD_CL1, COMFORT_GTZ, FIELDER, S2000, ALFA8C, PRIMERA_P10, M635CSI, GTV916, CROSSTREK_TB, CENTURY, JIMNY, EVO6, RX7, ARTEON, AZ1, COSMO, DELTA, FORTIS, ZRV, CRZ, ESSE, ATENZA, CX7, LEVORG, VIVIO, LANCASTER, ALTEZZA, ARISTO, CRESTA, CELSIOR, MARK2, BEETLE, ALFA155, ALFA156SW, DEFENDER, SEQUOIA, FIT_RS, ELYSION, MINI_JCW, ROMA, P993T, P968, LEGEND, CAYMAN, FJ_CRUISER, LC76, VOXY, IMPREZA_22B, ROADSTER_NA, EVO7, Z3M, FORESTER_SH5, NONE_RS, P106, P406C, Z32, TRUENO, F40, F360, CAR_A95, CAR_B95, CAR_C95, CAR_A96, CAR_B96, CAR_C96];
