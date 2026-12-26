// 選択画面に出す車の名前など。check = 出典で確かめていない値が残っている車に出す注意書き
export const CAR_INFO = {
  ep3: { maker: 'ホンダ', jp: 'シビック タイプR', sub: 'EP3・2001年' },
  ek9: { maker: 'ホンダ', jp: 'シビック タイプR', sub: 'EK9・1997年' },
  sg9: { maker: 'スバル', jp: 'フォレスター STi', sub: 'SG9・2004年' },
  zn8: { maker: 'トヨタ', jp: 'GR86 RZ', sub: 'ZN8・2021年' },
  giulia: { maker: 'アルファロメオ', jp: 'ジュリア 2.0 ターボ Ti', sub: '952' },
  er34: { maker: '日産', jp: 'スカイライン 25GT ターボ', sub: 'ER34・1998年' },
  nsx_na1: { maker: 'ホンダ', jp: 'NSX', sub: 'NA1・1990年' },
  supra_db02: { maker: 'トヨタ', jp: 'GR スープラ RZ', sub: '2020年' },
  roadster_ncec: { maker: 'マツダ', jp: 'ロードスター RS', sub: 'NCEC・2005年' },
  a45_amg: { maker: 'メルセデスAMG', jp: 'A45 S 4MATIC+', sub: 'W177', check: '変速比は推定' },
  swift_zc31s: { maker: 'スズキ', jp: 'スイフトスポーツ', sub: 'ZC31S・2005年', check: '変速比は要確認' },
  cx5_kf: { maker: 'マツダ', jp: 'CX-5 XD', sub: 'KF・2017年 ディーゼル', gear: '6速AT', check: '変速比は推定' },
  vezel_rv5: { maker: 'ホンダ', jp: 'ヴェゼル e:HEV Z', sub: 'RV5・2022年', gear: '電気式CVT', check: '出力はモーターの値。変速は近似' },
  probox_ncp160v: { maker: 'トヨタ', jp: 'プロボックス F', sub: 'NCP160V・2014年', gear: 'CVT', check: '変速は近似' },
  tocot_la550s: { maker: 'ダイハツ', jp: 'ミラトコット X', sub: 'LA550S・2018年', gear: 'CVT', check: '変速は近似' },
  alphard_agh40w: { maker: 'トヨタ', jp: 'アルファード Z', sub: 'AGH40W・2023年', gear: 'CVT', check: '変速は近似' },
  sambar_tt2: { maker: 'スバル', jp: 'サンバートラック TC', sub: 'TT2・2009年', check: '変速比は推定' },
  cx60_kh3p: { maker: 'マツダ', jp: 'CX-60 XD', sub: 'KH3P・2023年 ディーゼル' },
  yaris_mxpa10: { maker: 'トヨタ', jp: 'ヤリス Z 1.5', sub: 'MXPA10・2020年' },
  m3_e36: { maker: 'BMW', jp: 'M3 クーペ 3.2', sub: 'E36・1996年' },
  legacy_bpe: { maker: 'スバル', jp: 'レガシィ B4 3.0R', sub: 'BLE・2006年' },
  alto_ha36s: { maker: 'スズキ', jp: 'アルト ターボRS', sub: 'HA36S・2015年', gear: '5速AGS' },
  skyline_rv37: { maker: '日産', jp: 'スカイライン 400R', sub: 'RV37・2020年' },
  pajero_v55w: { maker: '三菱', jp: 'パジェロ エボリューション', sub: 'V55W・1997年' },
  prelude_bf1: { maker: 'ホンダ', jp: 'プレリュード e:HEV', sub: 'BF1・2025年', gear: '電気式CVT', check: '出力はモーターの値。変速は近似' },
  kizashi_re91s: { maker: 'スズキ', jp: 'キザシ', sub: 'RE91S・2009年 2WD', gear: 'CVT', check: '変速は近似' },
  elise_111r: { maker: 'ロータス', jp: 'エリーゼ 111R', sub: 'シリーズ2・2004年' },
  crx_ef8: { maker: 'ホンダ', jp: 'CR-X SiR', sub: 'EF8・1989年' },
  beat_pp1: { maker: 'ホンダ', jp: 'ビート', sub: 'PP1・1991年' },
  march_ak12: { maker: '日産', jp: 'マーチ 12SR', sub: 'AK12・2004年' },
  svx_cxw: { maker: 'スバル', jp: 'アルシオーネ SVX', sub: 'CXW・1993年' },
  comfort_gtz: { maker: 'トヨタ', jp: 'コンフォート GT-Z', sub: 'SXS13Y・2003年', check: '変速比は同じ車体の5速MTの値、回転の上限は推定' },
  fielder_zze123: { maker: 'トヨタ', jp: 'カローラフィールダー Z', sub: 'ZZE123G・2002年・エアロツアラー', check: '回転の上限は推定、左右のタイヤの間隔は同じ土台の車の値' },
  primera_p10: { maker: '日産', jp: 'プリメーラ 2.0Te', sub: 'P10・1990年', check: '前後の重さの配分と回転の上限は推定' },
  gtv_916: { maker: 'アルファロメオ', jp: 'GTV 3.0 V6 24V', sub: '916・1999年', check: '変速比は後の3.2Lの値' },
  crosstrek_tb: { maker: 'スバル', jp: 'クロストレック tb', sub: '1.8Lターボ・2027年発表予定', gear: 'CVT', check: '発表前の試作車の値。変速は近似' },
  century_gzg50: { maker: 'トヨタ', jp: 'センチュリー', sub: '2代目 V12・1997年', gear: '4AT', check: '変速比は同じ系統の変速機の値' },
  m635csi_e24: { maker: 'BMW', jp: 'M635CSi', sub: 'E24・1985年', check: '変速比は推定' },
  alfa_8c: { maker: 'アルファロメオ', jp: '8C コンペティツィオーネ', sub: '2007年', check: '変速比・最終減速比は公表値が見つからず推定' },
  s2000_ap1: { maker: 'ホンダ', jp: 'S2000', sub: 'AP1・1999年', check: 'カムの切り替わる回転は推定' },
  accord_cl1: { maker: 'ホンダ', jp: 'アコード ユーロR', sub: 'CL1・2000年', check: 'LSD の種類と回転の上限は推定' },
  brera_939: { maker: 'アルファロメオ', jp: 'ブレラ 3.2 Q4', sub: '939・2006年' },
  alfa156_gta: { maker: 'アルファロメオ', jp: '156 GTA', sub: '932・2002年' },
  canter_dump: { maker: '三菱ふそう', jp: 'キャンター 2t ダンプ', sub: 'FBA60・2010年', gear: '6速DUONIC', check: '変速比は推定' },
};
const ENGINE = { i3: '直列3気筒', i4: '直列4気筒', i6: '直列6気筒', v6: 'V型6気筒', b4: '水平対向4気筒', b6: '水平対向6気筒', v8: 'V型8気筒', v12: 'V型12気筒' };
// 表示用にまとめる
const kg = (spec) => spec.stockMass ?? spec.mass; // 一覧には純正の重さを出す（いまの車だけ軽量化で変わるため）
export function carCard(spec) {
  const c = CAR_INFO[spec.id] || { maker: '', jp: spec.name, sub: '' }, p = spec.info;
  const n = spec.gears.length - 2;
  return {
    ...c, id: spec.id, ps: p.ps, nm: p.nm, mass: kg(spec), pwr: kg(spec) / p.ps, drive: spec.drive,
    rows: [
      ['エンジン', `${ENGINE[spec.engineLayout]}${(spec.stockEngine || spec).turbo ? (spec.turbo.sc ? '＋スーパーチャージャー' : ' ターボ') : ''} ${spec.cc.toLocaleString()}cc`],
      ['最高出力', `${p.ps}PS / ${p.psRpm.toLocaleString()}rpm`],
      ['最大トルク', `${p.nm}N·m / ${p.nmRpm.toLocaleString()}rpm`],
      ['車両重量', `${kg(spec).toLocaleString()}kg`],
      ['1馬力あたり', `${(kg(spec) / p.ps).toFixed(1)}kg`],
      ['駆動方式', spec.drive === 'AWD' ? '4WD' : spec.drive],
      ['変速機', c.gear || `${n}速${spec.automatic ? (spec.id === 'a45_amg' ? 'DCT' : 'AT') : 'MT'}`],
      ['タイヤ', p.tire],
      ['全長×全幅×全高', [spec.length, spec.width, spec.height].map((v) => Math.round(v * 1000).toLocaleString()).join('×') + 'mm'],
    ],
  };
}
