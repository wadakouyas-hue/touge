// 選択画面に出す車の名前など。check = 出典で確かめていない値が残っている車に出す注意書き
//   メーカー名と車名は、公開用にもじった架空の名前（yas 2026-12-27、v0.129。グレード名はそのまま、型式は出さない）。
//   元の車との対応は /mnt/project-files/レースゲーム/車名対応表_v0.137.csv（13台は yas が冗談の強い案から選んだ、v0.131）。車の id は記録と開放のキーなので変えない
export const CAR_INFO = {
  ep3: { maker: 'ホンマ', jp: 'シビッコ タイプR', sub: '2001年' },
  ek9: { maker: 'ホンマ', jp: 'シビッコ タイプR', sub: '1997年' },
  sg9: { maker: 'スパル', jp: 'フォレスタン STi', sub: '2004年' },
  zn8: { maker: 'トヨカ', jp: 'RG68 RZ', sub: '2021年' },
  giulia: { maker: 'アルファロミオ', jp: 'ジュリヤン 2.0 ターボ Ti', sub: 'セダン' },
  er34: { maker: 'ニッサソ', jp: 'スカイランナー 25GT ターボ', sub: '1998年' },
  nsx_na1: { maker: 'ホンマ', jp: 'NSZ', sub: '1990年' },
  supra_db02: { maker: 'トヨカ', jp: 'RG スープレ RZ', sub: '2020年' },
  roadster_ncec: { maker: 'マツナ', jp: 'ロードスカー RS', sub: '2005年' },
  a45_amg: { maker: 'メルセデヌANG', jp: 'A54 S 4MATIC+', sub: 'ハッチバック', check: '変速比は推定' },
  swift_zc31s: { maker: 'スズカ', jp: 'スイーツ スポーツ', sub: '2005年', check: '変速比は要確認' },
  cx5_kf: { maker: 'マツナ', jp: 'シックリ5 XD', sub: '2017年・ディーゼル', gear: '6速AT', check: '変速比は推定' },
  vezel_rv5: { maker: 'ホンマ', jp: 'ナゼル e:HEV Z', sub: '2022年', gear: '電気式CVT', check: '出力はモーターの値。減速比と電池は推定' },
  probox_ncp160v: { maker: 'トヨカ', jp: 'プロボクサー F', sub: '2014年', gear: 'CVT' },
  tocot_la550s: { maker: 'ダイハチ', jp: 'ミラトコトコ X', sub: '2018年', gear: 'CVT' },
  alphard_agh40w: { maker: 'トヨカ', jp: 'アルハード Z', sub: '2023年', gear: 'CVT' },
  sambar_tt2: { maker: 'スパル', jp: 'サンバルトラック TC', sub: '2009年', check: '変速比は推定' },
  cx60_kh3p: { maker: 'マツナ', jp: 'シックリ60 XD', sub: '2023年・ディーゼル' },
  yaris_mxpa10: { maker: 'トヨカ', jp: 'ヤリスギ Z 1.5', sub: '2020年' },
  m3_e36: { maker: 'BNW', jp: 'N3 クーペ 3.2', sub: '1996年' },
  legacy_bpe: { maker: 'スパル', jp: 'オレガシィ B4 3.0R', sub: '2006年' },
  alto_ha36s: { maker: 'スズカ', jp: 'アルトイイナ ターボRS', sub: '2015年', gear: '5速AGS' },
  skyline_rv37: { maker: 'ニッサソ', jp: 'スカイランナー 400R', sub: '2020年' },
  pajero_v55w: { maker: '三葉', jp: 'バチェラ エボリューション', sub: '1997年' },
  prelude_bf1: { maker: 'ホンマ', jp: 'プレリューダ e:HEV', sub: '2025年', gear: '電気式CVT', check: '出力はモーターの値。減速比と電池は推定' },
  jimny_jb64: { maker: 'スズカ', jp: 'ジムニイク XC', sub: '2018年', check: '重心の高さなどは推定' },
  evo6_tme: { maker: '三葉', jp: 'ダンサーレボリューションVI GSR', sub: '2000年', check: '変速比と前後の力の配分は推定' },
  rx7_fd3s: { maker: 'マツナ', jp: 'RY-7 タイプRS', sub: '1999年・ロータリー', check: '5速の変速比と左右のタイヤの間隔は推定' },
  az1_pg6sa: { maker: 'オートザワ', jp: 'AZ-ワン', sub: '1992年', check: '前後の重さの配分と回転の上限は推定' },
  cosmo_jcese: { maker: 'ユーナス', jp: 'コスメ 20B タイプE', sub: '1990年・ロータリー', check: '前後の重さの配分と回転の上限は推定' },
  delta_evo2: { maker: 'ランチャ', jp: 'ダルテ HF インテグラーレ エヴォルツィオーネII', sub: '1993年', check: '前後の重さの配分と回転の上限は推定' },
  fortis_cx4a: { maker: '三葉', jp: 'ガラン フォルテシモ ラリーアート', sub: '2012年・スポーツバック', gear: '6速ツインクラッチ', check: '重心の高さなどは推定' },
  zrv_rz4: { maker: 'ホンマ', jp: 'ZR-W e:HEV Z', sub: '2023年', gear: '電気式CVT', check: '出力はモーターの値。電池と重さの配分は推定' },
  crz_zf2: { maker: 'ホンマ', jp: 'CR-ZZZ α', sub: '2015年・ハイブリッド', check: '出力はエンジンとモーターの合計。電池の減りは計算していない' },
  esse_l235s: { maker: 'ダイハチ', jp: 'エンソ D', sub: '2010年', check: '重さの配分と左右のタイヤの間隔は推定' },
  atenza_gj: { maker: 'マツナ', jp: 'アテンションワゴン XD Lパッケージ', sub: '2015年・ディーゼル', gear: '6速AT', check: '重心の高さなどは推定' },
  cx7_er3p: { maker: 'マツナ', jp: 'シックリ7', sub: '2006年・4WD', gear: '6速AT', check: '前後の力の配分などは推定' },
  levorg_vmg: { maker: 'スパル', jp: 'レヴォーノ 2.0GT-S アイサイト', sub: '2014年・ワゴン', gear: 'CVT', check: '最終減速比の読み取りと前後の力の配分は要確認' },
  vivio_kk4: { maker: 'スパル', jp: 'ヴィヴィリオ RX-R', sub: '1996年・4WD', check: '重さの配分と前後の力の配分は推定' },
  lancaster_bhe: { maker: 'スパル', jp: 'ランカスタード6', sub: '2001年・ワゴン', gear: '4AT', check: '重さの配分と前後の力の配分は推定' },
  arteon_3h: { maker: 'ホルクスワーゲン', jp: 'アルデンテ R-Line 4MOTION', sub: '2022年・北米仕様', gear: '7速DSG', check: '変速比と重さの配分は推定' },
  kizashi_re91s: { maker: 'スズカ', jp: 'キザミ', sub: '2009年・2WD', gear: 'CVT' },
  elise_111r: { maker: 'ロータヌ', jp: 'エリーゾ 111R', sub: '2004年' },
  crx_ef8: { maker: 'ホンマ', jp: 'CR-Y SiR', sub: '1989年' },
  beat_pp1: { maker: 'ホンマ', jp: 'ビーン', sub: '1991年' },
  march_ak12: { maker: 'ニッサソ', jp: 'マーチョ 12SR', sub: '2004年' },
  svx_cxw: { maker: 'スパル', jp: 'アルシオーナ SVZ', sub: '1993年' },
  comfort_gtz: { maker: 'トヨカ', jp: 'コンポタージュ GT-Z', sub: '2003年', check: '変速比は同じ車体の5速MTの値、回転の上限は推定' },
  fielder_zze123: { maker: 'トヨカ', jp: 'カロリーヒカエルダー Z', sub: '2002年・エアロツアラー', check: '回転の上限は推定、左右のタイヤの間隔は同じ土台の車の値' },
  primera_p10: { maker: 'ニッサソ', jp: 'プリメーロ 2.0Te', sub: '1990年', check: '前後の重さの配分と回転の上限は推定' },
  gtv_916: { maker: 'アルファロミオ', jp: 'GTW 3.0 V6 24V', sub: '1999年', check: '変速比は後の3.2Lの値' },
  crosstrek_tb: { maker: 'スパル', jp: 'クロストロク tb', sub: '1.8Lターボ', gear: 'CVT', check: '発表前の試作車の値' },
  century_gzg50: { maker: 'トヨカ', jp: 'センチメンタリー', sub: '1997年・V12', gear: '4AT', check: '変速比は同じ系統の変速機の値' },
  m635csi_e24: { maker: 'BNW', jp: 'N635CSi', sub: '1985年', check: '変速比は推定' },
  alfa_8c: { maker: 'アルファロミオ', jp: '8D コンペティツィオーナ', sub: '2007年', check: '変速比・最終減速比は公表値が見つからず推定' },
  s2000_ap1: { maker: 'ホンマ', jp: 'S2001', sub: '1999年', check: 'カムの切り替わる回転は推定' },
  accord_cl1: { maker: 'ホンマ', jp: 'アコーディオン ユーロR', sub: '2000年', check: 'LSD の種類と回転の上限は推定' },
  brera_939: { maker: 'アルファロミオ', jp: 'アンブレラ 3.2 Q4', sub: '2006年' },
  alfa156_gta: { maker: 'アルファロミオ', jp: '165 GTA', sub: '2002年' },
  canter_dump: { maker: '三葉ふとう', jp: 'キャンタロー 2t ダンプ', sub: '2010年', gear: '6速デュアルクラッチ', check: '変速比は推定' },
};
// 一覧に出さない車（形の保護期間を考えて公開版から外した。yas 2026-12-27）。デベロッパーモードの間だけ選べる
export const HIDDEN = ['prelude_bf1', 'crosstrek_tb'];
const ENGINE = { i3: '直列3気筒', i4: '直列4気筒', i6: '直列6気筒', v6: 'V型6気筒', b4: '水平対向4気筒', b6: '水平対向6気筒', v8: 'V型8気筒', v12: 'V型12気筒', r2: 'ロータリー2ローター', r3: 'ロータリー3ローター' };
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
