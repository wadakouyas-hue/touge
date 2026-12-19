// 車の諸元。出典の値と推定値を分けて書く。
// 出典: Honda 公式 FACT BOOK「CIVIC TYPE R 2001.10」主要諸元
//   https://www.honda.co.jp/factbook/auto/civic-r/200110/08.html
// [公] = 公式値、[推] = Claude の推定値（実測・資料が見つかれば差し替える）

export const EP3 = {
  id: 'ep3',
  name: 'Honda Civic Type R (EP3, 2001)',
  engineLayout: 'i4',            // エンジン音の種類

  // 寸法 [公]
  length: 4.135, width: 1.695, height: 1.430,
  wheelbase: 2.570,
  trackF: 1.470, trackR: 1.470,
  mass: 1190,                    // kg [公] (エアコン付 1210)
  frontWeight: 0.62,             // 前輪荷重比 [推] FF ハッチの一般値
  cgHeight: 0.50,                // m [推]
  // 慣性モーメント kg·m² [推] 箱モデルから
  inertia: { pitch: 1750, yaw: 1950, roll: 420 },

  // タイヤ 205/45R17 [公] → 半径 0.308 m
  tireRadius: 0.308,
  wheelMass: 18,                 // 1輪のバネ下 kg [推]
  wheelInertia: 1.0,             // kg·m² [推]
  tire: {
    mu: 1.00,                    // 乾いた舗装での最大摩擦係数 [推] 純正相当のスポーツタイヤ
    loadSens: 0.08,              // 荷重が増えると摩擦係数が下がる割合 [推]
    peakSlipRatio: 0.10,         // [推]
    peakSlipAngle: 0.13,         // rad ≒ 7.5° [推]
    shapeC: 1.35,                // 限界を越えた後のグリップの残り方 [推]
    relaxX: 0.10, relaxY: 0.30,  // 緩和長 m [推]
    vertStiff: 220000,           // タイヤ縦ばね N/m [推]
    vertDamp: 400,
    rolling: 0.012,
    trail: 0.035,                // ニューマチックトレール m [推]（ハンドルの手ごたえ用）
  },

  // サスペンション: 前ストラット / 後ダブルウィッシュボーン [公]
  // ばね・減衰は固有振動数から [推] 前 1.7 Hz / 後 1.9 Hz
  suspF: { rest: 0.30, travel: 0.17, k: 38000, cBump: 2600, cReb: 4200, arb: 18000 },
  suspR: { rest: 0.30, travel: 0.17, k: 27000, cBump: 2000, cReb: 3400, arb: 14000 },
  hardpointY: 0.05,              // 重心から見た取付点の高さ [推]

  // ステアリング
  maxSteer: 0.58,                // 前輪最大切れ角 rad ≒ 33° [推] 最小回転半径 5.7 m [公] から
  steerRatio: 14.0,              // [推]
  steeringLockDeg: 470,          // 片側のハンドル回転角 [推] = 33°×14

  // エンジン K20A 215PS/8000rpm, 202Nm/7000rpm [公]。カーブの途中は [推]
  idleRpm: 850, redline: 8400, limiter: 8600,
  engineInertia: 0.13,
  torqueCurve: [ // rpm, Nm
    [800, 110], [1500, 140], [2500, 158], [3500, 170], [4500, 177], [5500, 178],
    [5800, 182], [6200, 194], [7000, 202], [7600, 198], [8000, 189], [8400, 178], [8800, 150],
  ],
  engineBrake: { base: 12, perRpm: 0.0032 },  // Nm [推]

  // 変速比 [公]
  gears: [3.583, 0, 3.266, 2.130, 1.517, 1.212, 0.972, 0.780], // [R, N, 1..6]
  finalDrive: 4.764,
  drivetrainEff: 0.90,           // [推]
  drive: 'FF',
  lsd: { type: 'helical', bias: 2.2 },   // ヘリカルLSD [公: 装備] 、効き具合 [推]

  // ブレーキ（1輪あたり最大トルク Nm）[推] 最大減速 約1.1G・前7:後3
  brakeF: 1750, brakeR: 700,
  abs: true,

  // 空力 [推]
  cdA: 0.68,
};
