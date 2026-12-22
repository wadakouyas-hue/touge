// 車の諸元。出典の値と推定値を分けて書く。
// 出典: Honda 公式 FACT BOOK「CIVIC TYPE R 2001.10」主要諸元
//   https://www.honda.co.jp/factbook/auto/civic-r/200110/08.html
// [公] = 公式値、[推] = Claude の推定値（実測・資料が見つかれば差し替える）

export const EP3 = {
  id: 'ep3',
  cc: 1998, info: { ps: 215, psRpm: 8000, nm: 202, nmRpm: 7000, tire: '205/45R17' },  // 選択画面用 [公]
  name: 'Honda Civic Type R (EP3, 2001)',
  engineLayout: 'i4',            // エンジン音の種類
  vtecRpm: 5800,                 // VTEC の切り替え（音用）[推]
  color: 0xf2f2ee, frontOverhang: 0.86,
  rim: { spokes: 7, color: 0xeceae2, width: [0.03, 0.02], double: 0.036 }, // 白い7本（先が二また）。yas 提供の写真から
  // メーター（お手本）[推]：回転計を中央に大きく、速度計は左に針。黒い文字盤・白い数字・赤い針。実物の写真で未確認
  meter: { tachMax: 10, red: 8400, sweep: 240, speed: 'needle', speedMax: 180, face: '#121315', num: '#f4f4f4', needle: '#e3342a', light: '#ffffff' },
  // 排気系（音の合成用）。エキマニはデュアルエキゾーストマニホールド（2気筒ずつ集合 → 4-2-1）[公: Honda FACT BOOK 2001.10]
  // 管の長さ・太さ、タイコの大きさ、マフラーの本数と位置は [推]
  exhaust: { spread: 0.4, merge: '4-2-1', pipeLen: 1.85, pipeDia: 55, center: 0.6, rear: 'chamber', tips: 1, side: 'center' },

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
  tireWidth: 205,                // mm [公]
  tireType: 'sportRadial',       // 純正は POTENZA RE040 相当のスポーツラジアル [推]
  // キャンバー（度、マイナス = タイヤの上が内側へ倒れている）[推] 整備書の値は未入手
  camberF: 0.0, camberR: -1.0,
  // 車体が傾いた時にキャンバーが戻る量（度 / 縮み m）[推] ストラットは小さく、ダブルウィッシュボーンは大きい
  camberGainF: -20, camberGainR: -45,

  // サスペンション: 前ストラット / 後ダブルウィッシュボーン [公]
  // 出典: Honda FACT BOOK 2001.10 シャシー頁 https://www.honda.co.jp/factbook/auto/civic-r/200110/05.html
  //   ばね定数 [公] 前 2.4〜4.6 kgf/mm・後 3.8〜7.5 kgf/mm（どちらも不等ピッチの「プログレッシブ」）
  //   スタビライザー [公] 前 φ25.4×t4.0 中空・後 φ22 中実
  //   減衰力 0.3m/s [公] 前 伸び 245 / 縮み 164 kgf、後 伸び 192 / 縮み 95 kgf（表の新旧の対応は [推]）
  // 車輪の位置での値に直す。レバー比（ばねの動き÷車輪の動き）[推] 前 0.95（ストラット）、後 0.68（下側アームに付く）
  //   車輪でのばね = ばね定数 × レバー比²、減衰 = 減衰力÷0.3 × レバー比²
  //   スタビ: ねじり部の長さ 1.0m・腕の長さ 0.25m [推]、リンクのレバー比 前 0.95・後 0.70 [推]
  //   kMin〜kMax: 縮み 0 から travel までで硬さが直線的に増える。preload: 取付時の初期荷重 N [推]（1G で約 8cm 沈む）
  suspF: { rest: 0.30, travel: 0.17, kMin: 21240, kMax: 40710, preload: 1430, cBump: 4840, cReb: 7230, arb: 36000 },
  suspR: { rest: 0.30, travel: 0.17, kMin: 17230, kMax: 34010, preload: 400, cBump: 1430, cReb: 2900, arb: 14000 },
  hardpointY: 0.05,              // 重心から見た取付点の高さ [推]

  // ステアリング
  maxSteer: 0.58,                // 前輪最大切れ角 rad ≒ 33° [推] 最小回転半径 5.7 m [公] から
  steerRatio: 14.0,              // [推]
  steeringLockDeg: 470,          // 片側のハンドル回転角 [推] = 33°×14

  // エンジン K20A 215PS/8000rpm, 202Nm/7000rpm [公]。カーブの途中は [推]
  idleRpm: 850, redline: 8400, limiter: 8600,
  engineInertia: 0.13,           // kg·m² クラッチ・フライホイール一式 0.085 [公] + クランク等 [推]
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
