// 車ごとの声（v0.170 で3台の試作、v0.171 で全車、v0.175 で排気音だけ前の作りに戻した。yas 2026-12-31「機械の音や吸気、反響とかは新しい音のままで」）
//   ここで決めるのは、吸気の音・エンジンの機械の音・車内のこもり。排気音は諸元の exhaust から engine-worklet.js が作る。諸元以外はすべて [推]
// 車を足した時：CARS_V に1行足す → `node tools/test_voice.mjs <id>`
// 車の種類：cab = 車内のこもり { hz: 高い音が残る上限, boom: 室内で膨らむ高さ Hz（室内が長いほど低い）, db: その量 }
//   quiet = 静かに作られている度合い（吸気の音の立ち上がりが丸くなる）、intake / mech = 吸気・機械の音の大きさ
const KIND = {
  kei: { cab: { hz: 3300, boom: 128, db: 5 }, quiet: 0.3, intake: 0.9, mech: 1.25 },
  hatch: { cab: { hz: 2700, boom: 100, db: 4.5 }, quiet: 0.35, intake: 0.9, mech: 0.9 },
  sedan: { cab: { hz: 2200, boom: 78, db: 4 }, quiet: 0.5, intake: 0.75, mech: 0.7 },
  wagon: { cab: { hz: 2150, boom: 62, db: 5 }, quiet: 0.55, intake: 0.7, mech: 0.7 },
  lux: { cab: { hz: 1500, boom: 66, db: 2 }, quiet: 1, intake: 0.35, mech: 0.3 },
  suv: { cab: { hz: 2000, boom: 64, db: 4.5 }, quiet: 0.65, intake: 0.6, mech: 0.75 },
  van: { cab: { hz: 1800, boom: 52, db: 5 }, quiet: 0.85, intake: 0.4, mech: 0.5 },
  truck: { cab: { hz: 2900, boom: 112, db: 6 }, quiet: 0.45, intake: 0.7, mech: 1.4 },
  coupe: { cab: { hz: 2800, boom: 104, db: 4 }, quiet: 0.25, intake: 1.1, mech: 0.9 },
  gt: { cab: { hz: 2300, boom: 92, db: 3 }, quiet: 0.45, intake: 0.9, mech: 0.6 },
  exotic: { cab: { hz: 3300, boom: 116, db: 3 }, quiet: 0, intake: 1.35, mech: 1.05 },
  open: { cab: { hz: 5200, boom: 90, db: 1.5 }, quiet: 0.2, intake: 1.2, mech: 1.1 },
  rally: { cab: { hz: 3000, boom: 94, db: 5 }, quiet: 0.15, intake: 0.9, mech: 1.15 },
};
// 1台ずつの個性：[種類, 上書きする値]
//   sharp: 吸気の脈の立ち上がりの鋭さ、inLen: 吸気管の長さ m（吸気の「クォー」の高さ）、tick: 機械の音の高さ Hz、quiet: 上書き
//   pair・drum: 左右の排気管の長さが違う水平対向の「ドロドロ」（v0.184、yas）。pair = [左の列の強さ, 1つおきの強さ]、drum = 低い音の量。長さの差は諸元の exhaust.spread（1 = 不等長）
//     フォレスターSH型は設計上は等長とされるが、yas が乗った時の「低域が結構ドロドロ」に合わせた。量は `node tools/test_boxer.mjs` で測る
const CARS_V = {
  // 試作の3台（yas「ok」）。値は v0.170 のまま（排気の分は外した）
  ae86_trueno: ['coupe', { sharp: 1.02, intake: 1.35, inLen: 0.36, mech: 1.15, tick: 3900, quiet: 0.2, cab: { hz: 3300, boom: 112, db: 5.5 } }],
  ep3: ['hatch', { sharp: 1.15, inLen: 0.42, intake: 1.15, mech: 1, tick: 3600, quiet: 0.35, cab: { hz: 2900, boom: 92, db: 4 } }],
  sg9: ['wagon', { sharp: 0.75, inLen: 0.75, intake: 0.5, mech: 0.8, tick: 2500, cab: { hz: 2200, boom: 68, db: 5 }, pair: [0.78, 0.86], drum: 1.25, hush: 1.1 }],
  nsx_na1: ['exotic', { sharp: 1.05, inLen: 0.33, intake: 1.5, mech: 1.1, tick: 4300, cab: { hz: 3600, boom: 125, db: 3 } }],
  // 高回転まで回る4気筒：吸気管が短く、立ち上がりが鋭い
  ek9: ['hatch', { sharp: 1.25, intake: 1.35, mech: 1.15, inLen: 0.36, cab: { hz: 3300, boom: 98, db: 5 } }],
  crx_ef8: ['coupe', { sharp: 1.2, intake: 1.3, mech: 1.2, inLen: 0.38, cab: { hz: 3500, boom: 118, db: 5 } }],
  s2000_ap1: ['open', { sharp: 1.3, intake: 1.3, inLen: 0.31, cab: { hz: 3700, boom: 120, db: 3 } }],
  accord_cl1: ['sedan', { sharp: 1.08, intake: 1.05, inLen: 0.45, quiet: 0.35 }],
  elise_111r: ['exotic', { sharp: 1.2, intake: 1.5, mech: 1.35, inLen: 0.34, cab: { hz: 4600, boom: 132, db: 3 } }],
  fielder_zze123: ['wagon', { sharp: 1.12, intake: 1.1, inLen: 0.4, quiet: 0.4 }],
  altezza_sxe10: ['sedan', { sharp: 1.08, intake: 1.15, inLen: 0.38, quiet: 0.35 }],
  primera_p10: ['sedan', { sharp: 1, intake: 0.95, quiet: 0.35 }],
  zn8: ['coupe', { intake: 1.25, inLen: 0.46 }],
  roadster_na6: ['open', { sharp: 0.98, intake: 0.95, mech: 1.1, inLen: 0.42, cab: { hz: 3400, boom: 108, db: 3 } }],
  roadster_ncec: ['open', { intake: 1.15 }],
  swift_zc31s: ['hatch', { intake: 1.05, sharp: 1.05, quiet: 0.2 }],
  march_ak12: ['hatch', { quiet: 0.4, sharp: 0.85, intake: 0.7 }],
  porsche_968: ['gt', { sharp: 0.95 }], // 1気筒が約750cc の大きな4気筒：太く低い
  peugeot_106: ['hatch', { sharp: 1.12, intake: 1.25, mech: 1.2, inLen: 0.4, tick: 3500, quiet: 0.25, cab: { hz: 3200, boom: 110, db: 5 } }],
  fit_rs_gk5: ['hatch', { intake: 1, quiet: 0.3 }], crz_zf2: ['coupe', { quiet: 0.45, intake: 0.85 }],
  comfort_gtz: ['sedan', { quiet: 0.4, mech: 1 }],
  // 過給の4気筒
  giulia: ['sedan', { quiet: 0.35, sharp: 0.85 }], a45_amg: ['hatch', { quiet: 0, sharp: 1 }],
  forester_sh5: ['wagon', { sharp: 0.72, inLen: 0.68, intake: 0.55, mech: 0.75, tick: 2400, cab: { hz: 2100, boom: 64, db: 5 }, pair: [0.72, 0.88], drum: 1.5, hush: 1.1 }], none_rs_jg3: ['kei', { quiet: 0.35, sharp: 0.95, intake: 1.05, mech: 1.1 }],
  evo7_ct9a: ['rally', { sharp: 0.88, inLen: 0.52, mech: 0.95, intake: 0.95, cab: { hz: 2800, boom: 92, db: 4 } }],
  evo6_tme: ['rally', { sharp: 0.95 }], delta_evo2: ['rally', { sharp: 0.9, mech: 1.4, tick: 2700 }],
  fortis_cx4a: ['hatch', { quiet: 0.45, sharp: 0.8 }], arteon_3h: ['gt', { quiet: 0.55, sharp: 0.78 }], beetle_rline: ['hatch', { quiet: 0.4, sharp: 0.82 }],
  mini_jcw_f56: ['hatch', { quiet: 0, sharp: 0.98, cab: { hz: 2900, boom: 112, db: 5 } }], cx7_er3p: ['suv', { sharp: 0.75 }],
  // 水平対向
  crosstrek_tb: ['suv', { quiet: 0.75 }], levorg_vmg: ['wagon', { quiet: 0.6 }],
  legacy_bpe: ['sedan', { quiet: 0.65, intake: 0.85 }], lancaster_bhe: ['wagon', { quiet: 0.75, intake: 0.6 }], svx_cxw: ['gt', { quiet: 0.75, intake: 0.8 }],
  porsche_993t: ['exotic', { sharp: 0.85, mech: 1.7, tick: 2900, quiet: 0.15, cab: { hz: 3000, boom: 122, db: 4 } }], // 空冷：エンジンのまわりに水が無く、機械の音がよく聞こえる
  cayman_987: ['exotic', { sharp: 1.05, intake: 1.6, mech: 1.15, quiet: 0.15, inLen: 0.36, cab: { hz: 3400, boom: 128, db: 4 } }],
  impreza_22b: ['rally', { sharp: 0.82, inLen: 0.6, intake: 0.9, cab: { hz: 3000, boom: 98, db: 5 }, pair: [0.78, 0.86], drum: 1.2, hush: 1.1 }],
  gino_l700: ['kei', { quiet: 0.3, sharp: 0.9, intake: 1.05, mech: 1.15, cab: { hz: 3300, boom: 126, db: 4.5 } }], hijet_s321: ['van', { quiet: 0.45, sharp: 0.85, mech: 1.45, intake: 1.05, cab: { hz: 3100, boom: 138, db: 5.5 } }], spacia_base: ['kei', { quiet: 0.6, mech: 0.85, sharp: 0.82, cab: { hz: 2500, boom: 112, db: 5 } }],
  silvia_s15: ['coupe', { quiet: 0.25, sharp: 0.9, intake: 0.9, inLen: 0.55, mech: 1.1, tick: 3300, cab: { hz: 3000, boom: 96, db: 5 } }],
  // 6気筒
  er34: ['coupe', { sharp: 0.88 }], supra_db02: ['coupe', { sharp: 0.92 }],
  m3_e36: ['coupe', { sharp: 1.15, intake: 1.6, inLen: 0.3, mech: 1.2 }], // 気筒ごとの吸気の弁：踏むと吸気が大きい
  z3m_coupe: ['coupe', { sharp: 1.22, intake: 1.5, inLen: 0.28, mech: 1.3, cab: { hz: 3500, boom: 112, db: 6 } }],
  peugeot_406c: ['gt', { quiet: 0.6, intake: 0.9, sharp: 0.9, inLen: 0.44, cab: { hz: 2600, boom: 82, db: 4 } }], z32_300zx: ['coupe', { quiet: 0.3, sharp: 0.84, intake: 0.85, inLen: 0.5, mech: 1.05, cab: { hz: 2900, boom: 90, db: 4 } }],
  m635csi_e24: ['gt', { sharp: 1.05, intake: 1.55, inLen: 0.34, mech: 1.25, quiet: 0.25 }],
  cresta_jzx100: ['lux', { quiet: 0.8, intake: 0.5 }], mark2_jzx100: ['lux', { quiet: 0.75, intake: 0.55 }], aristo_jzs161: ['lux', { quiet: 0.65, sharp: 0.78 }],
  skyline_rv37: ['gt', { quiet: 0.35, sharp: 0.88 }], pajero_v55w: ['rally', { quiet: 0.45, sharp: 0.8, inLen: 0.55, cab: { hz: 2500, boom: 86, db: 5 } }],
  alfa156_gta: ['sedan', { sharp: 1.15, intake: 1.55, inLen: 0.35, quiet: 0.1 }], alfa156_sw: ['wagon', { sharp: 1.05, intake: 1.5, inLen: 0.35, quiet: 0.15 }],
  gtv_916: ['coupe', { sharp: 1.28, intake: 1.5, inLen: 0.36, quiet: 0.1 }], alfa155: ['sedan', { sharp: 1.1, intake: 1.35, inLen: 0.42, quiet: 0.2 }],
  brera_939: ['gt', { quiet: 0.4, intake: 1.05 }], legend_ka7: ['lux', {}], elysion_rr5: ['van', { quiet: 0.7 }], fj_cruiser: ['suv', { quiet: 0.5 }], lc76_grj: ['suv', { quiet: 0.45, mech: 1.15 }], voxy_zrr80: ['van', { quiet: 0.5 }],
  // 8・12気筒
  ferrari_f355: ['exotic', { sharp: 1.42, intake: 1.7, inLen: 0.25, mech: 1.2, tick: 4500, quiet: 0.05, cab: { hz: 4000, boom: 126, db: 4 } }],
  ferrari_550: ['gt', { sharp: 1.1, intake: 1.25, inLen: 0.34, mech: 1.0, tick: 3800, quiet: 0.25, cab: { hz: 3000, boom: 88, db: 3.5 } }],
  ferrari_f40: ['exotic', { sharp: 0.95, intake: 1.1, inLen: 0.38, mech: 1.35, quiet: 0, cab: { hz: 4200, boom: 128, db: 5 } }], ferrari_360: ['exotic', { sharp: 1.32, intake: 1.5, inLen: 0.28, mech: 1.1, tick: 4200, cab: { hz: 3500, boom: 120, db: 3 } }],
  alfa_8c: ['exotic', { sharp: 1.2 }], ferrari_roma: ['exotic', { sharp: 1.15, quiet: 0.1 }],
  celsior_ucf31: ['lux', {}], sequoia_xk60: ['suv', { quiet: 0.55 }], century_gzg50: ['lux', { quiet: 1.1, mech: 0.2, intake: 0.25, cab: { hz: 1300, boom: 58, db: 1.5 },
    // v0.173（yas「実際はV12だけど低いV8っぽい」「マフラーを替えたら甲高い音に」、値は [推]）: 純正は5つの消音器で高い音が消え、低い音だけが残る。
    // pair = [左の列の聞こえ方, 列の中の1つおきの強さ]。左右の管の音がきれいに重ならず、1回転6回の細かい音より、3回の低い音が目立つ
    // low・high = 排気管の響きの高さと、高い音の抜け方の倍率、cabHz = 車内で高い音が残る上限（v0.175 で前の作りの排気音に合わせた）
    pair: [0.25, 0.8], low: 0.8, high: 0.55, hush: 0.9,
    open: { pair: null, low: 1.3, high: 1.8, hush: 1, sharp: 1.8, intake: 0.9, mech: 0.45, cabHz: 2600 } }],
  // ロータリー：吸気・排気の弁が無く、出口がいきなり開くので鋭い
  rx7_fd3s: ['coupe', { sharp: 1.45, mech: 0.6, tick: 5200 }], cosmo_jcese: ['gt', { sharp: 1.15, mech: 0.45, tick: 5000, quiet: 0.55 }],
  // 軽
  tocot_la550s: ['kei', { quiet: 0.4 }], alto_ha36s: ['kei', { quiet: 0.15 }], beat_pp1: ['open', { sharp: 1.15, intake: 1.6, inLen: 0.27, mech: 1.4 }], jimny_jb64: ['kei', { quiet: 0.6, sharp: 0.72, mech: 1.4, cab: { hz: 3000, boom: 122, db: 5.5 } }],
  az1_pg6sa: ['kei', { sharp: 1.1, intake: 1.2, mech: 1.6, quiet: 0, cab: { hz: 4200, boom: 142, db: 4 } }], esse_l235s: ['kei', { mech: 1.4 }],
  vivio_kk4: ['kei', { sharp: 1.05, intake: 1.1 }], sambar_tt2: ['truck', { mech: 1.1, cab: { hz: 3200, boom: 135, db: 5 } }],
  // ふだん使いの車・ハイブリッド・ディーゼル
  probox_ncp160v: ['wagon', { mech: 1.05, quiet: 0.45, cab: { hz: 2600, boom: 66, db: 6 } }], yaris_mxpa10: ['hatch', {}], kizashi_re91s: ['sedan', {}], alphard_agh40w: ['van', {}],
  vezel_rv5: ['suv', { quiet: 0.8 }], prelude_bf1: ['coupe', { quiet: 0.5, intake: 0.85 }], zrv_rz4: ['suv', { quiet: 0.75 }],
  cx5_kf: ['suv', {}], atenza_gj: ['wagon', { quiet: 0.6 }], cx60_kh3p: ['suv', { quiet: 0.6 }], defender_110: ['suv', { quiet: 0.35, mech: 1.4, cab: { hz: 2700, boom: 72, db: 6 } }], canter_dump: ['truck', { mech: 1.6, tick: 2000 }],
};
const N = { i3: 3, i4: 4, b4: 4, i5: 5, r2: 2, r3: 3, v8: 8, v12: 12 }; // 気筒の数（ロータリーはローター）
export const hasVoice = (id) => id in CARS_V;

export function voiceOf(spec) {
  const [kind, own] = CARS_V[spec.id] || ['hatch', {}], K = KIND[kind], X = spec.exhaust || {}, red = spec.redline || 7000;
  const turbo = !!spec.turbo && !spec.turbo.sc, size = (spec.cc || 2000) / (N[spec.engineLayout] || 6) / 500, q = own.quiet ?? K.quiet;
  return {
    at: spec.layout === 'MR' || spec.layout === 'RR' || spec.id === 'sambar_tt2' || spec.id === 'hijet_s321' || spec.id === 'porsche_993t' ? 'mid' : 'front', turbo,
    sharp: (0.92 + Math.max(-0.25, Math.min(0.3, (red - 6800) / 5500))) * (turbo ? 0.86 : 1) * (1 - 0.35 * (X.diesel || 0)) * (1 - 0.12 * q),
    inLen: turbo ? 0.75 : Math.max(0.3, 0.45 * (6800 / red) ** 1.4), tick: Math.round(3500 * size ** -0.3), // 小さなエンジンほど、機械の音が高い
    intake: K.intake, mech: K.mech, cab: K.cab, ...own,
  };
}
