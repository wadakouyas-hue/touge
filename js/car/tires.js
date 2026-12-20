// タイヤの種類・幅・温度・キャンバー
// 値はすべて [推]（一般的なタイヤの傾向から。メーカーの公表値は無い）

export const TIRE_TYPES = {
  comfort: {
    label: 'コンフォート（普通のタイヤ）',
    mu: 0.88, loadSens: 0.10, peakSlipRatio: 0.12, peakSlipAngle: 0.16, shapeC: 1.25,
    relaxX: 0.12, relaxY: 0.36, trail: 0.040, rolling: 0.011,
    tempOpt: 45, coldLoss: 0.03, hotLoss: 0.25,   // ちょうど良い温度 ℃、冷えている・熱すぎる時の落ち方
  },
  sportRadial: {
    label: 'スポーツラジアル（純正相当）',
    mu: 1.00, loadSens: 0.08, peakSlipRatio: 0.10, peakSlipAngle: 0.13, shapeC: 1.35,
    relaxX: 0.10, relaxY: 0.30, trail: 0.035, rolling: 0.012,
    tempOpt: 60, coldLoss: 0.06, hotLoss: 0.30,
  },
  sport: {
    label: 'スポーツ（ハイグリップ）',
    mu: 1.12, loadSens: 0.07, peakSlipRatio: 0.09, peakSlipAngle: 0.11, shapeC: 1.45,
    relaxX: 0.09, relaxY: 0.25, trail: 0.032, rolling: 0.014,
    tempOpt: 75, coldLoss: 0.16, hotLoss: 0.35,
  },
};
export const TIRE_WIDTHS = [195, 205, 215, 225];

// 種類と幅から、計算に使うタイヤの値を作る。base = 車の元のタイヤ（縦ばねなど種類に関係ない値を引き継ぐ）
//   幅が広いほど：限界が少し高い、反応が速い（最大グリップの滑り角が小さい）、転がり抵抗と温まりにくさが増える
export function makeTire(base, type, width, stdWidth) {
  const T = TIRE_TYPES[type] || TIRE_TYPES.sportRadial;
  const wf = width / stdWidth;
  return {
    ...base, ...T,
    mu: T.mu * (1 + 0.4 * (wf - 1)),
    peakSlipAngle: T.peakSlipAngle * Math.pow(wf, -0.6),
    relaxY: T.relaxY * Math.pow(wf, -0.3),
    rolling: T.rolling * Math.sqrt(wf),
    heatCap: 3500 * wf,          // J/K 表面のゴムが温まりにくさ
    type, width,
  };
}

// 温度によるグリップの倍率
export function tempGrip(T, temp) {
  const d = temp - T.tempOpt;
  if (d < 0) return Math.max(0.75, 1 - T.coldLoss * (d / 40) ** 2);
  return Math.max(0.7, 1 - T.hotLoss * (d / 35) ** 2);
}

// キャンバーによるグリップの倍率。c = 横の力の向きへ傾いている角度（度、正 = 力の向きに傾いている）
export function camberGripY(c) { return Math.max(0.8, Math.min(1.07, 1 + 0.035 * c - 0.005 * c * c)); }
export function camberGripX(gammaDeg) { return 1 - 0.012 * Math.abs(gammaDeg); }
