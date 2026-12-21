// 選択画面に出す車の名前など。画面に出す名前は、実車名をもじった架空の名前（グレード名はそのまま、yas 2026-12-22）。実車の型式は画面に出さない。
// check = 出典で確かめていない値が残っている車に出す注意書き
export const CAR_INFO = {
  ep3: { maker: 'ホンマ', jp: 'シビッコ タイプR', sub: '2001年式' },
  ek9: { maker: 'ホンマ', jp: 'シビッコ タイプR', sub: '1997年式' },
  sg9: { maker: 'スパル', jp: 'フォレスタン STi', sub: '2004年式' },
  zn8: { maker: 'トヨカ', jp: 'GR68 RZ', sub: '2021年式' },
  giulia: { maker: 'アルファロミオ', jp: 'ジュリヤン 2.0 ターボ Ti', sub: '8速AT' },
  er34: { maker: 'ニッサソ', jp: 'スカイランナー 25GT ターボ', sub: '1998年式' },
  nsx_na1: { maker: 'ホンマ', jp: 'NSZ', sub: '1990年式' },
  supra_db02: { maker: 'トヨカ', jp: 'GR スープレ RZ', sub: '2020年式' },
  roadster_ncec: { maker: 'マツナ', jp: 'ロードスカー RS', sub: '2005年式' },
  a45_amg: { maker: 'メルセデヌAMG', jp: 'A54 S 4MATIC+', sub: '8速DCT', check: '重さ・変速比は推定' },
  swift_zc31s: { maker: 'スズカ', jp: 'スイフド スポーツ', sub: '2005年式', check: '変速比は要確認' },
  cx5_kf: { maker: 'マツナ', jp: 'CZ-5 XD', sub: '2017年式 ディーゼル', gear: '6速AT', check: '変速比は推定' },
  vezel_rv5: { maker: 'ホンマ', jp: 'ヴェゼロ e:HEV Z', sub: '2022年式', gear: '電気式CVT', check: '出力はモーターの値。変速は近似' },
  probox_ncp160v: { maker: 'トヨカ', jp: 'プロボッコス F', sub: '2014年式', gear: 'CVT', check: '変速は近似' },
  tocot_la550s: { maker: 'ダイハチ', jp: 'ミラトコトコ X', sub: '2018年式', gear: 'CVT', check: '変速は近似' },
  alphard_agh40w: { maker: 'トヨカ', jp: 'アルハード Z', sub: '2023年式', gear: 'CVT', check: '変速は近似' },
  sambar_tt2: { maker: 'スパル', jp: 'サンバルトラック TC', sub: '2009年式', check: '変速比は推定' },
  canter_dump: { maker: '三葉ふとう', jp: 'キャンタロー 2t ダンプ', sub: '2010年式', gear: '6速DCT', check: '変速比は推定' },
};
const ENGINE = { i3: '直列3気筒', i4: '直列4気筒', i6: '直列6気筒', v6: 'V型6気筒', b4: '水平対向4気筒', v8: 'V型8気筒' };
// 表示用にまとめる
export function carCard(spec) {
  const c = CAR_INFO[spec.id] || { maker: '', jp: spec.name, sub: '' }, p = spec.info;
  const n = spec.gears.length - 2;
  return {
    ...c, id: spec.id, ps: p.ps, nm: p.nm, mass: spec.mass, pwr: spec.mass / p.ps, drive: spec.drive,
    rows: [
      ['エンジン', `${ENGINE[spec.engineLayout]}${spec.turbo ? ' ターボ' : ''} ${spec.cc.toLocaleString()}cc`],
      ['最高出力', `${p.ps}PS / ${p.psRpm.toLocaleString()}rpm`],
      ['最大トルク', `${p.nm}N·m / ${p.nmRpm.toLocaleString()}rpm`],
      ['車両重量', `${spec.mass.toLocaleString()}kg`],
      ['1馬力あたり', `${(spec.mass / p.ps).toFixed(1)}kg`],
      ['駆動方式', spec.drive === 'AWD' ? '4WD' : spec.drive],
      ['変速機', c.gear || `${n}速${spec.automatic ? (spec.id === 'a45_amg' ? 'DCT' : 'AT') : 'MT'}`],
      ['タイヤ', p.tire],
      ['全長×全幅×全高', [spec.length, spec.width, spec.height].map((v) => Math.round(v * 1000).toLocaleString()).join('×') + 'mm'],
    ],
  };
}
