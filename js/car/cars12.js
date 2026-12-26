// 12台（2026-12-21 追加）。主な値はメーカー公表値（出典 /mnt/project-files/レースゲーム/車両諸元_12台_v0.19.csv）。
// 表に無い値と記憶による値は [推]（各車の note に書く）。3Dモデルは models/<id>.glb、横の輪郭と窓はモデルから取り出した。
import { make } from './make.js';

export const NSXNA1 = make({
  id: 'nsx_na1', name: 'Honda NSX (NA1, 1990, 5MT)', engineLayout: 'v6', cc: 2977,
  // タイヤは前 205/50ZR15・後 225/50ZR16。重量配分・切れ角・ばねは [推]
  exhaust: { spread: 0.5, merge: 'dual', pipeLen: 1.4, pipeDia: 55, center: 0.5, rear: 'chamber', tips: 2, side: 'both' },
  length: 4.43, width: 1.81, height: 1.17, wheelbase: 2.53, trackF: 1.51, trackR: 1.53,
  mass: 1350, frontWeight: 0.42, cgHeight: 0.44, wheelMass: 18, tireSize: [205, 50, 15], tireSizeR: [225, 50, 16],  // 重量配分・重心・ばね下 [推]
  hz: [1.7, 1.9], turnR: 5.8, steerRatio: 15.2,  // 揺れの速さ・ギア比 [推]
  idleRpm: 800, redline: 8000, limiter: 8200, engineInertia: 0.16,
  power: { ps: 280, psRpm: 7300, nm: 294, nmRpm: 5400 },
  gears: [3.186, 0, 3.071, 1.952, 1.4, 1.033, 0.771], finalDrive: 4.062, drive: 'MR',
  lsd: { type: 'mechanical', bias: 2.0, preload: 60 }, cdA: 0.62,
  meter: { tachMax: 9, red: 8000, sweep: 240, speed: 'needle', speedMax: 300, face: '#0e0e0e', num: '#f4f4f4', needle: '#ff7a1a', light: '#ffb060' },
  frontOverhang: 0.945, color: 0xc8102e, spoiler: null,
  profile: [[0,0.15],[0.248,0.571],[0.496,0.649],[0.745,0.695],[0.993,0.74],[1.241,0.817],[1.489,0.942],[1.737,1.068],[1.985,1.149],[2.234,1.167],[2.482,1.168],[2.73,1.162],[2.978,1.152],[3.226,1.042],[3.474,0.948],[3.723,0.839],[3.971,0.818],[4.219,0.818],[4.467,0.781],[4.447,0.211]],
  glass: [[1.261,0.744],[1.973,1.126],[2.21,1.143],[2.448,1.145],[2.685,1.138],[2.923,1.131],[3.16,1.093],[3.398,0.994],[3.635,0.893],[3.635,0.798],[3.398,0.791],[3.16,0.785],[2.923,0.781],[2.685,0.775],[2.448,0.769],[2.21,0.763],[1.973,0.756],[1.736,0.75],[1.498,0.744]],
});

export const SUPRADB02 = make({
  id: 'supra_db02', name: 'Toyota GR Supra RZ (DB, 2020, 8AT)', engineLayout: 'i6', cc: 2997,
  // タイヤは前 255/35R19・後 275/35R19。変速比・重さはトヨタの諸元表 2020.4 で確認
  exhaust: { spread: 0.4, merge: '6-2-1', pipeLen: 2.0, pipeDia: 70, center: 0.8, rear: 'chamber', tips: 2, side: 'both' },
  length: 4.38, width: 1.865, height: 1.290, wheelbase: 2.47, trackF: 1.595, trackR: 1.59,
  mass: 1530, frontWeight: 0.5, cgHeight: 0.46, wheelMass: 22, tireSize: [255, 35, 19], tireSizeR: [275, 35, 19],  // 重量配分・重心・ばね下 [推]
  hz: [1.8, 1.9], turnR: 5.2, steerRatio: 15.0,  // 揺れの速さ・ギア比 [推]
  idleRpm: 700, redline: 6500, limiter: 7000, engineInertia: 0.17,
  power: { ps: 387, psRpm: 5800, nm: 500, nmRpm: 1800 },
  turbo: { naFrac: 0.55, spoolStart: 1200, spoolFull: 1800, lag: 0.3 },  // [推]
  gears: [3.712, 0, 5.250, 3.360, 2.172, 1.720, 1.316, 1.000, 0.822, 0.640], finalDrive: 3.154, drive: 'FR',
  lsd: { type: 'mechanical', bias: 2.2, preload: 40 }, cdA: 0.67, automatic: true, tcs: true,
  meter: { tachMax: 8, red: 6500, sweep: 240, speed: 'digital', face: '#0b0b0d', num: '#ffffff', needle: '#ff3b30', light: '#ffffff', boost: true },
  frontOverhang: 0.975, color: 0xd5d5d0, spoiler: null,
  profile: [[0,0.15],[0.247,0.659],[0.494,0.725],[0.74,0.762],[0.987,0.793],[1.234,0.817],[1.481,0.842],[1.727,0.881],[1.974,1.01],[2.221,1.14],[2.468,1.263],[2.714,1.284],[2.961,1.289],[3.208,1.281],[3.455,1.27],[3.702,1.126],[3.948,1.013],[4.195,0.935],[4.442,0.843],[4.422,0.195]],
  glass: [[1.767,0.825],[2.435,1.24],[2.658,1.261],[2.881,1.265],[3.104,1.262],[3.327,1.253],[3.549,1.201],[3.772,1.093],[3.995,0.959],[3.995,0.9],[3.772,0.9],[3.549,0.895],[3.327,0.883],[3.104,0.874],[2.881,0.867],[2.658,0.854],[2.435,0.846],[2.213,0.835],[1.99,0.825]],
});

export const ROADSTERNCEC = make({
  id: 'roadster_ncec', name: 'Mazda Roadster RS (NCEC, 2005, 6MT)', engineLayout: 'i4', cc: 1998,
  // 変速比・最終減速比はマツダの諸元表（後期型）の値
  exhaust: { spread: 0.5, merge: '4-2-1', pipeLen: 1.7, pipeDia: 55, center: 0.6, rear: 'chamber', tips: 2, side: 'both' },
  length: 3.995, width: 1.72, height: 1.245, wheelbase: 2.33, trackF: 1.49, trackR: 1.495,
  mass: 1100, frontWeight: 0.52, cgHeight: 0.44, wheelMass: 17, tireSize: [205, 45, 17],  // 重量配分・重心・ばね下 [推]
  hz: [1.7, 1.8], turnR: 4.7, steerRatio: 15.0,  // 揺れの速さ・ギア比 [推]
  idleRpm: 750, redline: 7000, limiter: 7200, engineInertia: 0.12,
  power: { ps: 170, psRpm: 6700, nm: 189, nmRpm: 5000 },
  gears: [3.603, 0, 3.815, 2.260, 1.640, 1.177, 1.000, 0.787], finalDrive: 4.100, drive: 'FR',
  lsd: { type: 'torsen', bias: 2.0 }, cdA: 0.6,
  meter: { tachMax: 8, red: 7000, sweep: 240, speed: 'needle', speedMax: 180, face: '#111111', num: '#ffffff', needle: '#ff5a2a', light: '#ff9a50' },
  frontOverhang: 0.835, color: 0x8a1a1f, spoiler: null,
  profile: [[0,0.15],[0.225,0.652],[0.45,0.707],[0.674,0.745],[0.899,0.777],[1.124,0.805],[1.349,0.828],[1.573,0.973],[1.798,1.123],[2.023,1.226],[2.248,1.24],[2.472,1.245],[2.697,1.233],[2.922,1.224],[3.147,1.059],[3.372,0.868],[3.596,0.868],[3.821,0.868],[4.046,0.83],[4.026,0.197]],
  glass: [[1.468,0.802],[1.997,1.199],[2.174,1.212],[2.35,1.221],[2.527,1.221],[2.703,1.21],[2.88,1.203],[3.056,1.118],[3.233,0.955],[3.233,0.837],[3.056,0.834],[2.88,0.829],[2.703,0.826],[2.527,0.821],[2.35,0.818],[2.174,0.814],[1.997,0.81],[1.821,0.807],[1.644,0.802]],
});

export const A45AMG = make({
  id: 'a45_amg', name: 'Mercedes-AMG A45 S 4MATIC+ (W177, 8DCT)', engineLayout: 'i4', cc: 1991,
  // 重さは公表値1670kg（webCG）。8速DCTの変速比・最終減速比・前後配分は [推]
  exhaust: { spread: 0.4, merge: '4-1', pipeLen: 1.9, pipeDia: 70, center: 0.5, rear: 'chamber', tips: 4, side: 'both', popStock: 0.3 },
  length: 4.419, width: 1.796, height: 1.44, wheelbase: 2.729, trackF: 1.567, trackR: 1.567,
  mass: 1670, frontWeight: 0.59, cgHeight: 0.5, wheelMass: 21, tireSize: [245, 35, 19],  // 重量配分・重心・ばね下 [推]
  hz: [1.8, 1.9], turnR: 5.6, steerRatio: 13.5,  // 揺れの速さ・ギア比 [推]
  idleRpm: 800, redline: 7200, limiter: 7300, engineInertia: 0.13,
  power: { ps: 421, psRpm: 6750, nm: 500, nmRpm: 5000 },
  turbo: { naFrac: 0.45, spoolStart: 2500, spoolFull: 4200, lag: 0.4 },  // [推]
  gears: [3.75, 0, 3.92, 2.86, 2.06, 1.55, 1.2, 0.97, 0.8, 0.67], finalDrive: 3.47, drive: 'AWD',
  awd: { split: 0.6, centerBias: 2.0, frontBias: 1.5 },  // [推]
  lsd: { type: 'mechanical', bias: 2.0, preload: 40 }, cdA: 0.7, automatic: true, tcs: true,
  meter: { tachMax: 8, red: 7200, sweep: 240, speed: 'digital', face: '#0a0a0c', num: '#ffffff', needle: '#e0e0e0', light: '#ffd23a', boost: true },
  frontOverhang: 0.921, color: 0xd9d9d6, spoiler: null,
  profile: [[0,0.15],[0.25,0.725],[0.501,0.793],[0.751,0.838],[1.001,0.885],[1.252,0.93],[1.502,0.999],[1.752,1.14],[2.002,1.281],[2.253,1.386],[2.503,1.402],[2.753,1.409],[3.004,1.404],[3.254,1.396],[3.504,1.39],[3.755,1.382],[4.005,1.266],[4.255,1.45],[4.506,0.895],[4.486,0.201]],
  glass: [[1.54,0.924],[2.08,1.356],[2.35,1.373],[2.62,1.385],[2.89,1.385],[3.16,1.378],[3.43,1.371],[3.7,1.361],[3.97,1.31],[4.24,1.123],[4.24,0.981],[3.97,0.981],[3.7,0.987],[3.43,0.977],[3.16,0.969],[2.89,0.961],[2.62,0.951],[2.35,0.943],[2.08,0.935],[1.81,0.924]],
});

export const SWIFTZC31S = make({
  id: 'swift_zc31s', name: 'Suzuki Swift Sport (ZC31S, 2005, 5MT)', engineLayout: 'i4', cc: 1586,
  // 変速比・最終減速比は記憶による値で要確認 [推]
  exhaust: { spread: 0.5, merge: '4-2-1', pipeLen: 1.6, pipeDia: 50, center: 0.6, rear: 'chamber', tips: 2, side: 'both' },
  length: 3.765, width: 1.69, height: 1.51, wheelbase: 2.39, trackF: 1.460, trackR: 1.470,
  mass: 1060, frontWeight: 0.62, cgHeight: 0.52, wheelMass: 16, tireSize: [195, 50, 16],  // 重量配分・重心・ばね下 [推]
  hz: [1.6, 1.8], turnR: 5.2, steerRatio: 14.5,  // 揺れの速さ・ギア比 [推]
  idleRpm: 800, redline: 7000, limiter: 7200, engineInertia: 0.11,
  power: { ps: 125, psRpm: 6800, nm: 148, nmRpm: 4800 },
  gears: [3.272, 0, 3.454, 2.05, 1.476, 1.12, 0.865], finalDrive: 4.235, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.63,
  meter: { tachMax: 9, red: 7000, sweep: 240, speed: 'needle', speedMax: 200, face: '#101010', num: '#ffffff', needle: '#ff6a1e', light: '#ff8a3a' },
  frontOverhang: 0.789, color: 0xf0c20a, spoiler: null,
  profile: [[0,0.153],[0.212,0.757],[0.424,0.83],[0.636,0.871],[0.848,0.922],[1.06,0.984],[1.272,1.19],[1.484,1.356],[1.696,1.484],[1.908,1.499],[2.12,1.509],[2.332,1.509],[2.544,1.503],[2.756,1.498],[2.968,1.492],[3.18,1.485],[3.393,1.48],[3.605,1.51],[3.817,1.494],[3.797,0.197]],
  glass: [[1.122,0.946],[1.627,1.459],[1.88,1.475],[2.132,1.485],[2.385,1.485],[2.638,1.478],[2.891,1.471],[3.143,1.466],[3.396,1.459],[3.649,1.227],[3.649,1.001],[3.396,1.011],[3.143,1.003],[2.891,0.996],[2.638,0.986],[2.385,0.978],[2.132,0.971],[1.88,0.961],[1.627,0.953],[1.374,0.946]],
});

export const CX5KF = make({
  id: 'cx5_kf', name: 'Mazda CX-5 XD (KF, 2017, 2.2ディーゼル 6AT)', engineLayout: 'i4', cc: 2188,
  // 6ATの変速比・最終減速比は [推]。ディーゼルの音は直4で回転を低く
  exhaust: { spread: 0.6, merge: '4-1', pipeLen: 2.3, pipeDia: 55, center: 1.0, rear: 'chamber', tips: 2, side: 'both', diesel: 0.6 },
  length: 4.545, width: 1.84, height: 1.69, wheelbase: 2.7, trackF: 1.595, trackR: 1.595,
  mass: 1680, frontWeight: 0.6, cgHeight: 0.62, wheelMass: 22, tireSize: [225, 55, 19],  // 重量配分・重心・ばね下 [推]
  hz: [1.3, 1.45], travel: 0.2, rest: 0.33, turnR: 5.5, steerRatio: 15.0,  // 揺れの速さ・ギア比 [推]
  idleRpm: 750, redline: 4800, limiter: 5200, engineInertia: 0.22,
  power: { ps: 175, psRpm: 4500, nm: 420, nmRpm: 2000 },
  turbo: { naFrac: 0.45, spoolStart: 1300, spoolFull: 2000, lag: 0.45 },  // [推]
  gears: [3.893, 0, 3.552, 2.022, 1.452, 1.0, 0.708, 0.599], finalDrive: 3.735, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.92, automatic: true, tcs: true,
  meter: { tachMax: 6, red: 4800, sweep: 240, speed: 'needle', speedMax: 220, face: '#121212', num: '#ffffff', needle: '#ff3020', light: '#ffffff' },
  frontOverhang: 0.96, color: 0x7a0f14, spoiler: null,
  profile: [[0,0.24],[0.256,0.92],[0.513,0.974],[0.769,1.016],[1.025,1.048],[1.282,1.09],[1.538,1.154],[1.794,1.351],[2.051,1.549],[2.307,1.669],[2.563,1.687],[2.82,1.689],[3.076,1.685],[3.332,1.677],[3.589,1.67],[3.845,1.664],[4.101,1.619],[4.358,1.317],[4.614,1.075],[4.594,0.304]],
  glass: [[1.63,1.085],[2.186,1.639],[2.464,1.657],[2.742,1.665],[3.02,1.663],[3.298,1.655],[3.576,1.649],[3.854,1.643],[4.132,1.598],[4.41,1.317],[4.41,1.134],[4.132,1.143],[3.854,1.136],[3.576,1.129],[3.298,1.123],[3.02,1.114],[2.742,1.107],[2.464,1.099],[2.186,1.091],[1.908,1.085]],
});

export const VEZELRV5 = make({
  id: 'vezel_rv5', name: 'Honda Vezel e:HEV Z (RV5, 2021)', engineLayout: 'i4', cc: 1496,
  // e:HEV（gearless.js）。モーターとエンジンの出力・トルク・その回転は公表値。power はモーターの値（表示と、パーツで増える割合に使う）
  // 減速比 ratio・直結の比 direct・電池・発電の始まりは [推]（最高速 169km/h と 0-100km/h 10.6秒の公表値に合わせた）。gears は強い加速の時に回転を段のように見せる比 [推]
  hybrid: { nm: 253, kW: 96, maxRpm: 13000, ratio: 9.9, engNm: 127, engNmRpm: 4500, engKW: 78, engRpm: 6000, direct: 2.9, batKW: 9, kWh: 1.0, evKW: 10, spool: 2200, coast: 0.45, coastS: 0.9, J: 2.4 },
  exhaust: { spread: 0.6, merge: '4-1', pipeLen: 2.2, pipeDia: 45, center: 1.0, rear: 'chamber', tips: 1, side: 'right', pop: 0 },
  length: 4.33, width: 1.79, height: 1.59, wheelbase: 2.61, trackF: 1.535, trackR: 1.54,
  mass: 1380, frontWeight: 0.6, cgHeight: 0.58, wheelMass: 19, tireSize: [225, 50, 18],  // 重量配分・重心・ばね下 [推]
  hz: [1.4, 1.55], turnR: 5.5, steerRatio: 15.0,  // 揺れの速さ・ギア比 [推]
  idleRpm: 1000, redline: 6000, limiter: 6300, engineInertia: 0.12,
  power: { ps: 131, psRpm: 5000, nm: 253, nmRpm: 1500 },
  gears: [2.6, 0, 4.2, 2.8, 2.05, 1.6, 1.3], finalDrive: 3.2, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.8, automatic: true, tcs: true,
  meter: { red: 6000, sweep: 240, speed: 'digital', face: '#0c0e12', num: '#ffffff', needle: '#3aa0ff', light: '#9fd0ff' },
  frontOverhang: 0.9, color: 0x5a6e3a, spoiler: null,
  profile: [[0,0.219],[0.243,0.887],[0.486,0.945],[0.729,0.969],[0.972,1.004],[1.214,1.034],[1.457,1.138],[1.7,1.318],[1.943,1.498],[2.186,1.571],[2.429,1.588],[2.672,1.588],[2.915,1.582],[3.158,1.57],[3.4,1.562],[3.643,1.553],[3.886,1.397],[4.129,1.193],[4.372,1.0],[4.352,0.284]],
  glass: [[1.48,1.024],[2.016,1.539],[2.284,1.559],[2.552,1.564],[2.82,1.561],[3.088,1.553],[3.356,1.544],[3.624,1.532],[3.892,1.447],[4.16,1.193],[4.16,1.063],[3.892,1.07],[3.624,1.069],[3.356,1.061],[3.088,1.056],[2.82,1.05],[2.552,1.043],[2.284,1.036],[2.016,1.029],[1.748,1.024]],
});

export const PROBOXNCP160V = make({
  id: 'probox_ncp160v', name: 'Toyota Probox F (NCP160V, 2014, CVT)', engineLayout: 'i4', cc: 1496,
  // CVT（gearless.js）。変速比 2.480〜0.396・後退 2.604・最終減速比は公表値（toyota.jp の諸元表 2015年）。商用タイヤ（グリップは少し低め）
  exhaust: { spread: 0.7, merge: '4-1', pipeLen: 2.3, pipeDia: 42, center: 1.0, rear: 'chamber', tips: 1, side: 'right', pop: 0.5 },
  length: 4.245, width: 1.69, height: 1.525, wheelbase: 2.55, trackF: 1.47, trackR: 1.465,
  mass: 1090, frontWeight: 0.6, cgHeight: 0.56, wheelMass: 13, tireSize: [155, 80, 14],  // 重量配分・重心・ばね下 [推]
  hz: [1.3, 1.6], turnR: 4.9, steerRatio: 16.5,  // 揺れの速さ・ギア比 [推]
  idleRpm: 700, redline: 6000, limiter: 6300, engineInertia: 0.12,
  power: { ps: 109, psRpm: 6000, nm: 136, nmRpm: 4800 },
  cvt: { ratio: [2.480, 0.396] }, drivetrainEff: 0.86, gears: [2.604, 0, 2.480], finalDrive: 5.698, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.78, automatic: true,
  meter: { red: 6000, sweep: 220, speed: 'needle', speedMax: 180, face: '#181818', num: '#ffffff', needle: '#ff7a2a', light: '#ffffff' },
  frontOverhang: 0.868, color: 0xe8e8e4, spoiler: null,
  profile: [[0,0.165],[0.238,0.805],[0.476,0.858],[0.714,0.888],[0.952,0.923],[1.19,0.97],[1.428,1.183],[1.666,1.397],[1.905,1.509],[2.143,1.524],[2.381,1.524],[2.619,1.523],[2.857,1.521],[3.095,1.518],[3.333,1.516],[3.571,1.514],[3.809,1.512],[4.047,1.488],[4.285,1.028],[4.265,0.202]],
  glass: [[1.33,0.941],[1.896,1.485],[2.179,1.5],[2.461,1.5],[2.744,1.498],[3.027,1.496],[3.31,1.494],[3.593,1.491],[3.875,1.489],[4.158,1.403],[4.158,0.959],[3.875,0.957],[3.593,0.955],[3.31,0.953],[3.027,0.951],[2.744,0.949],[2.461,0.947],[2.179,0.945],[1.896,0.943],[1.613,0.941]],
});

export const TOCOTLA550S = make({
  id: 'tocot_la550s', name: 'Daihatsu Mira Tocot X (LA550S, 2018, CVT)', engineLayout: 'i3', cc: 658,
  // CVT（gearless.js）。変速比・後退・最終減速比は公表値、トレッドは [推]
  exhaust: { spread: 1, merge: '3-1', pipeLen: 2.0, pipeDia: 40, center: 0.6, rear: 'chamber', tips: 1, side: 'right', pop: 0.5 },
  length: 3.395, width: 1.475, height: 1.53, wheelbase: 2.455, trackF: 1.3, trackR: 1.295,
  mass: 720, frontWeight: 0.62, cgHeight: 0.55, wheelMass: 11, tireSize: [155, 65, 14],  // 重量配分・重心・ばね下 [推]
  hz: [1.4, 1.6], turnR: 4.4, steerRatio: 16.0,  // 揺れの速さ・ギア比 [推]
  idleRpm: 800, redline: 7000, limiter: 7300, engineInertia: 0.06,
  power: { ps: 52, psRpm: 6800, nm: 60, nmRpm: 5200 },
  cvt: { ratio: [3.327, 0.628] }, drivetrainEff: 0.86, gears: [2.230, 0, 3.327], finalDrive: 4.272, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 0.66, automatic: true,
  meter: { red: 7000, sweep: 220, speed: 'needle', speedMax: 140, face: '#f2efe8', num: '#202020', needle: '#e05030', light: '#ffffff' },
  frontOverhang: 0.555, color: 0xb6c8b0, spoiler: null,
  profile: [[0,0.15],[0.191,0.802],[0.381,0.848],[0.572,0.89],[0.763,0.935],[0.953,1.129],[1.144,1.333],[1.335,1.502],[1.525,1.516],[1.716,1.529],[1.907,1.529],[2.097,1.527],[2.288,1.524],[2.479,1.52],[2.669,1.517],[2.86,1.515],[3.051,1.512],[3.241,1.379],[3.432,0.957],[3.412,0.188]],
  glass: [[0.915,0.921],[1.392,1.488],[1.631,1.501],[1.869,1.505],[2.108,1.503],[2.346,1.5],[2.585,1.497],[2.824,1.493],[3.062,1.489],[3.301,1.306],[3.301,0.939],[3.062,0.937],[2.824,0.935],[2.585,0.933],[2.346,0.932],[2.108,0.929],[1.869,0.927],[1.631,0.925],[1.392,0.923],[1.154,0.921]],
});

export const ALPHARDAGH40W = make({
  id: 'alphard_agh40w', name: 'Toyota Alphard Z (AGH40W, 2023, 2.5 CVT)', engineLayout: 'i4', cc: 2487,
  // CVT（gearless.js）。変速比・後退・最終減速比は公表値、トレッドは [推]
  exhaust: { spread: 0.7, merge: '4-1', pipeLen: 2.8, pipeDia: 55, center: 1.0, rear: 'chamber', tips: 2, side: 'both', pop: 0.5 },
  length: 4.995, width: 1.85, height: 1.935, wheelbase: 3.0, trackF: 1.6, trackR: 1.615,
  mass: 2060, frontWeight: 0.56, cgHeight: 0.72, wheelMass: 23, tireSize: [225, 60, 18],  // 重量配分・重心・ばね下 [推]
  hz: [1.2, 1.35], travel: 0.2, rest: 0.33, turnR: 5.9, steerRatio: 15.5,  // 揺れの速さ・ギア比 [推]
  idleRpm: 650, redline: 6000, limiter: 6300, engineInertia: 0.17,
  power: { ps: 182, psRpm: 6000, nm: 235, nmRpm: 4100 },
  cvt: { ratio: [2.517, 0.390] }, drivetrainEff: 0.86, gears: [1.751, 0, 2.517], finalDrive: 5.791, drive: 'FF',
  lsd: { type: 'open', bias: 1 }, cdA: 1.15, automatic: true, tcs: true,
  meter: { red: 6000, sweep: 240, speed: 'digital', face: '#0c0c10', num: '#ffffff', needle: '#cfd6e0', light: '#bcd2ff' },
  frontOverhang: 1.009, color: 0xecebe6, spoiler: null,
  profile: [[0,0.184],[0.281,1.094],[0.563,1.172],[0.844,1.236],[1.126,1.326],[1.407,1.594],[1.689,1.811],[1.97,1.914],[2.251,1.935],[2.533,1.935],[2.814,1.933],[3.096,1.931],[3.377,1.929],[3.658,1.927],[3.94,1.926],[4.221,1.924],[4.503,1.922],[4.784,1.92],[5.066,1.332],[5.046,0.242]],
  glass: [[1.166,1.241],[1.914,1.89],[2.289,1.911],[2.663,1.91],[3.037,1.908],[3.412,1.906],[3.786,1.904],[4.16,1.901],[4.534,1.899],[4.909,1.897],[4.909,1.245],[4.534,1.257],[4.16,1.255],[3.786,1.253],[3.412,1.251],[3.037,1.249],[2.663,1.247],[2.289,1.245],[1.914,1.243],[1.54,1.241]],
});

export const SAMBARTT2 = make({
  id: 'sambar_tt2', name: 'Subaru Sambar Truck TC (TT2, 2009, 4WD, 5MT)', engineLayout: 'i4', cc: 658,
  // 4気筒 EN07 を後ろに積む4輪駆動。出力とトルクの回転数・変速比は [推]
  exhaust: { spread: 0.8, merge: '4-1', pipeLen: 0.9, pipeDia: 38, center: 0.4, rear: 'chamber', tips: 1, side: 'left', pop: 0.5 },
  length: 3.395, width: 1.475, height: 1.86, wheelbase: 1.885, trackF: 1.295, trackR: 1.3,
  mass: 810, frontWeight: 0.45, cgHeight: 0.62, wheelMass: 11, tireSize: [145, 80, 12],  // 重量配分・重心・ばね下 [推]
  hz: [1.5, 1.7], turnR: 3.9, steerRatio: 17.0,  // 揺れの速さ・ギア比 [推]
  idleRpm: 900, redline: 6500, limiter: 6800, engineInertia: 0.07,
  power: { ps: 48, psRpm: 6000, nm: 58, nmRpm: 4000 },
  gears: [4.4, 0, 5.0, 2.9, 1.85, 1.27, 0.94], finalDrive: 5.125, drive: 'AWD',
  awd: { split: 0.5, centerBias: 4.0, frontBias: 1.0 },  // [推]
  lsd: { type: 'open', bias: 1 }, cdA: 1.05,
  meter: { red: 6500, sweep: 200, speed: 'needle', speedMax: 140, face: '#161616', num: '#ffffff', needle: '#ff6a1e', light: '#7fe07f' },
  frontOverhang: 0.64, color: 0xf4f4f0, spoiler: null,
  profile: [[0,0.34],[0.19,0.78],[0.379,1.815],[0.569,1.815],[0.759,1.815],[0.949,1.815],[1.138,1.815],[1.328,1.815],[1.518,1.0],[1.707,0.717],[1.897,0.7],[2.087,0.717],[2.277,0.717],[2.466,0.717],[2.656,0.717],[2.846,0.7],[3.036,0.717],[3.225,0.7],[3.415,1.0],[3.395,0.355]],
  glass: [[0.064,1.253],[0.439,1.795],[0.564,1.795],[0.69,1.795],[0.815,1.795],[0.94,1.795],[1.065,1.795],[1.19,1.795],[1.315,1.662],[1.315,1.301],[1.19,1.12],[1.065,1.12],[0.94,1.12],[0.815,1.12],[0.69,1.12],[0.564,1.12],[0.439,1.12],[0.314,1.545],[0.189,1.34]],
});

export const CANTERDUMP = make({
  id: 'canter_dump', name: 'Mitsubishi Fuso Canter Dump 2t (FBA60, 2010, DUONIC)', engineLayout: 'i4', cc: 2998,
  // 変速比（6速 DUONIC）・最終減速比は [推]。後輪は2本ずつ：グリップは1本として計算し、傾いた時の支えだけ外側のタイヤで計算（dualR、間隔は [推]）
  exhaust: { spread: 0.7, merge: '4-1', pipeLen: 3.0, pipeDia: 65, center: 1.0, rear: 'chamber', tips: 1, side: 'left', diesel: 1 },
  length: 4.690, width: 1.695, height: 1.985, wheelbase: 2.5, trackF: 1.39, trackR: 1.24,
  mass: 2750, frontWeight: 0.55, cgHeight: 0.85, wheelMass: 30, tireSize: [205, 70, 16],  // 重量配分・重心・ばね下 [推]
  dualR: 0.235, hz: [1.5, 1.6], travel: 0.15, rest: 0.3, arb: [0.6, 0.6], turnR: 5.1, steerRatio: 20.0,  // 揺れの速さ・ギア比 [推]
  idleRpm: 650, redline: 3500, limiter: 3700, engineInertia: 0.45,
  power: { ps: 150, psRpm: 3500, nm: 370, nmRpm: 1600 },
  turbo: { naFrac: 0.5, spoolStart: 1100, spoolFull: 1600, lag: 0.5 },  // [推]
  gears: [5.397, 0, 5.397, 3.788, 2.310, 1.474, 1.000, 0.701], finalDrive: 4.875, drive: 'FR',
  lsd: { type: 'open', bias: 1 }, cdA: 2.6, automatic: true,
  meter: { tachMax: 4, red: 3500, sweep: 240, speed: 'needle', speedMax: 140, face: '#151515', num: '#ffffff', needle: '#ff7a1a', light: '#ffffff' },
  frontOverhang: 1.05, color: 0xe6e6e0, spoiler: null,
  profile: [[0,0.42],[0.262,0.42],[0.523,1.99],[0.785,1.99],[1.047,1.99],[1.308,1.99],[1.57,1.99],[1.832,1.99],[2.093,0.94],[2.355,0.94],[2.617,0.94],[2.878,0.94],[3.14,0.94],[3.402,0.94],[3.663,0.94],[3.925,0.94],[4.187,0.94],[4.448,0.94],[4.71,1.36],[4.69,0.46]],
  glass: [[0.076,1.427],[0.392,1.95],[0.55,1.97],[0.708,1.97],[0.865,1.97],[1.023,1.97],[1.181,1.97],[1.339,1.97],[1.497,1.97],[1.655,1.834],[1.655,1.465],[1.497,1.28],[1.339,1.28],[1.181,1.28],[1.023,1.28],[0.865,1.28],[0.708,1.28],[0.55,1.28],[0.392,1.28],[0.234,1.522]],
});

export const CARS12 = [NSXNA1, SUPRADB02, ROADSTERNCEC, A45AMG, SWIFTZC31S, CX5KF, VEZELRV5, PROBOXNCP160V, TOCOTLA550S, ALPHARDAGH40W, SAMBARTT2, CANTERDUMP];
