// タイヤの種類・幅・温度・キャンバー
// 値はすべて [推]（一般的なタイヤの傾向から。メーカーの公表値は無い）

export const TIRE_TYPES = {
  // yas 2027-01-01「マッドテレーンタイヤ追加（スポーツカー以外に装着可）」。大きな溝の荒れ地用。舗装ではコンフォートより滑りやすく、反応が鈍く、音が大きい。loose = 砂利・草地での食いつきの上乗せ
  mud: {
    label: 'マッドテレーン（荒れ地用。砂利や草地に強く、舗装では滑りやすく音が大きい）',
    mu: 0.80, loadSens: 0.11, peakSlipRatio: 0.14, peakSlipAngle: 0.19, shapeC: 1.20,
    relaxX: 0.14, relaxY: 0.44, trail: 0.042, rolling: 0.017,
    tempOpt: 45, coldLoss: 0.03, hotLoss: 0.15, loose: 0.4,
  },
  comfort: {
    label: 'コンフォート（普通のタイヤ）',
    mu: 0.88, loadSens: 0.10, peakSlipRatio: 0.12, peakSlipAngle: 0.16, shapeC: 1.25,
    relaxX: 0.12, relaxY: 0.36, trail: 0.040, rolling: 0.011,
    tempOpt: 45, coldLoss: 0.03, hotLoss: 0.13,   // ちょうど良い温度 ℃、冷えている・熱すぎる時の落ち方
  },
  sportRadial: {
    label: 'スポーツラジアル（よくつかむタイヤ）',
    mu: 1.00, loadSens: 0.08, peakSlipRatio: 0.10, peakSlipAngle: 0.13, shapeC: 1.35,
    relaxX: 0.10, relaxY: 0.30, trail: 0.035, rolling: 0.012,
    tempOpt: 60, coldLoss: 0.06, hotLoss: 0.15,
  },
  sport: {
    label: 'スポーツ（ハイグリップ）',
    mu: 1.12, loadSens: 0.07, peakSlipRatio: 0.09, peakSlipAngle: 0.11, shapeC: 1.45,
    relaxX: 0.09, relaxY: 0.25, trail: 0.032, rolling: 0.014,
    tempOpt: 75, coldLoss: 0.16, hotLoss: 0.18,
  },
  // yas 2026-12-23「ハイグリップよりさらに上」。温まった時のグリップがいちばん高い代わりに、冷えていると落ち方が大きい
  flagship: {
    label: 'フラッグシップ（最上位）',
    mu: 1.23, loadSens: 0.06, peakSlipRatio: 0.08, peakSlipAngle: 0.10, shapeC: 1.50,
    relaxX: 0.08, relaxY: 0.22, trail: 0.030, rolling: 0.016,
    tempOpt: 85, coldLoss: 0.18, hotLoss: 0.20,
  },
};
// 幅は車の純正からの差 mm（v0.189、yas「変えられる幅を今より大きくする」。前は ±10mm だけ）。id は保存に残るので変えない
export const WIDTHS = { down2: -20, down: -10, auto: 0, up: 10, up2: 20, up3: 30, up4: 40, up6: 60 };
export const tireMm = (choice) => WIDTHS[choice] || 0;
export const widthFits = (spec, choice) => choice === 'auto' || (spec.id === 'canter_dump' ? Math.abs(tireMm(choice)) <= 10 : spec.stockTireWidth + tireMm(choice) >= 125); // キャンターは後輪が2本ずつで、太くすると当たる
export const widthFor = (spec, choice) => spec.stockTireWidth + (widthFits(spec, choice) ? tireMm(choice) : 0);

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
  return Math.max(0.8, 1 - T.hotLoss * (d / 35) ** 2);
}

// キャンバーによるグリップの倍率。c = 横の力の向きへ傾いている角度（度、正 = 力の向きに傾いている）
export function camberGripY(c) { return Math.max(0.8, Math.min(1.07, 1 + 0.035 * c - 0.005 * c * c)); }
export function camberGripX(gammaDeg) { return 1 - 0.012 * Math.abs(gammaDeg); }

// はじめに付いているタイヤ（yas 2027-01-01「普通の車はコンフォート、スポーツカーはスポーツラジアル」）。ここに無い車はコンフォート。分け方は Claude が決めた
const SPORT_CARS = new Set(`ep3 ek9 sg9 zn8 giulia er34 nsx_na1 supra_db02 roadster_ncec a45_amg swift_zc31s m3_e36 alto_ha36s skyline_rv37 prelude_bf1 elise_111r crx_ef8 beat_pp1 march_ak12
  alfa156_gta svx_cxw brera_939 accord_cl1 comfort_gtz s2000_ap1 alfa_8c m635csi_e24 gtv_916 evo6_tme rx7_fd3s az1_pg6sa cosmo_jcese delta_evo2 fortis_cx4a crz_zf2 levorg_vmg vivio_kk4 altezza_sxe10 alfa156_sw
  fit_rs_gk5 mini_jcw_f56 ferrari_roma porsche_993t porsche_968 cayman_987 impreza_22b roadster_na6 evo7_ct9a z3m_coupe none_rs_jg3 peugeot_106 z32_300zx ae86_trueno ferrari_f40 ferrari_360 silvia_s15 ferrari_f355 ferrari_550`.split(/\s+/));
export const mudFits = (id) => !SPORT_CARS.has(id); // マッドテレーンは、スポーツカー以外（yas）
export const stockTire = (id) => (SPORT_CARS.has(id) ? 'sportRadial' : 'comfort');
