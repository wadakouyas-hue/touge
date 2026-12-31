// 車ごとの声（v0.170 で3台の試作、v0.171 で全車、yas 2026-12-31「マフラー径と長さに応じるように」「全車にやってok」）
//   排気管を4つの区間（枝管 → 主管 → タイコ → 尾管）の長さ m と内径 mm で表し、engine-worklet.js が、
//   区間のつなぎ目と出口での圧力の波のはね返りを計算する。高さ・太さ・こもり方は、この寸法から自然に決まる。
//   長さは車の寸法（軸距・後ろの張り出し・エンジンの位置）から、内径は諸元の exhaust.pipeDia から。ほかの値は、排気量・回転の上限・
//   過給・車の種類（KIND）から決め、個性のある車は CARS_V で上書きする。諸元以外はすべて [推]
// 車を足した時：CARS_V に1行足す → `node tools/make_voice.mjs`（大きさをそろえる倍率 voicegain.js を作り直す）→ `node tools/test_voice.mjs <id>`
import { GAIN } from './voicegain.js';

// 車の種類：cab = 車内のこもり { hz: 高い音が残る上限, boom: 室内で膨らむ高さ Hz（室内が長いほど低い）, db: その量 }
//   quiet = 静かに作られている度合い（タイコが大きく、高い音を吸う）、intake / mech = 吸気・機械の音の大きさ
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
//   runner: 枝管 [長さ, 内径]、can: リアのタイコ [長さ m, 直径 mm]、tail: 尾管の長さ、cat: 触媒と中間タイコが高い音を吸う量 0〜1
//   sharp: 排気の立ち上がりの鋭さ、uneven: 1回ごとの強さのばらつき、inLen: 吸気管の長さ m（吸気の「クォー」の高さ）、tick: 機械の音の高さ Hz
const CARS_V = {
  // 試作の3台（yas「ok」）。値は v0.170 のまま
  ep3: ['hatch', { runner: [0.62, 42], can: [0.5, 190], tail: 0.35, cat: 0.45, sharp: 1.15, uneven: 0.05, inLen: 0.42, intake: 1.15, mech: 1, tick: 3600, quiet: 0.35, canHz: 2600, topHz: 6500, cab: { hz: 2900, boom: 92, db: 4 } }],
  sg9: ['wagon', { runner: [0.95, 45], can: [0.55, 210], tail: 0.4, cat: 0.7, sharp: 0.75, uneven: 0.12, inLen: 0.75, intake: 0.5, mech: 0.8, tick: 2500, canHz: 2600, topHz: 6500, cab: { hz: 2200, boom: 68, db: 5 } }],
  nsx_na1: ['exotic', { runner: [0.45, 43], can: [0.6, 200], tail: 0.25, cat: 0.35, sharp: 1.05, uneven: 0.04, inLen: 0.33, intake: 1.5, mech: 1.1, tick: 4300, canHz: 2600, topHz: 6500, cab: { hz: 3600, boom: 125, db: 3 } }],
  // 高回転まで回る4気筒：吸気管が短く、立ち上がりが鋭い
  ek9: ['hatch', { sharp: 1.25, intake: 1.35, mech: 1.15, inLen: 0.36, runner: [0.7, 38], cab: { hz: 3300, boom: 98, db: 5 } }],
  crx_ef8: ['coupe', { sharp: 1.2, intake: 1.3, mech: 1.2, inLen: 0.38, runner: [0.58, 38], can: [0.42, 160], cab: { hz: 3500, boom: 118, db: 5 } }],
  s2000_ap1: ['open', { sharp: 1.3, intake: 1.3, inLen: 0.31, runner: [0.5, 42], can: [0.48, 185], cab: { hz: 3700, boom: 120, db: 3 } }],
  accord_cl1: ['sedan', { sharp: 1.08, intake: 1.05, inLen: 0.45, quiet: 0.35 }],
  elise_111r: ['exotic', { sharp: 1.2, intake: 1.5, mech: 1.35, inLen: 0.34, can: [0.4, 170], cab: { hz: 4600, boom: 132, db: 3 } }],
  fielder_zze123: ['wagon', { sharp: 1.12, intake: 1.1, inLen: 0.4, quiet: 0.4 }],
  altezza_sxe10: ['sedan', { sharp: 1.08, intake: 1.15, inLen: 0.38, quiet: 0.35 }],
  primera_p10: ['sedan', { sharp: 1, uneven: 0.07, intake: 0.95, quiet: 0.35, runner: [0.75, 39] }],
  zn8: ['coupe', { uneven: 0.07, intake: 1.25, inLen: 0.46, runner: [0.6, 44] }],
  roadster_ncec: ['open', { intake: 1.15, can: [0.5, 175] }],
  swift_zc31s: ['hatch', { intake: 1.05, sharp: 1.05, can: [0.4, 165], quiet: 0.2 }],
  march_ak12: ['hatch', { can: [0.38, 150], quiet: 0.4, sharp: 0.85, uneven: 0.07, intake: 0.7 }],
  porsche_968: ['gt', { uneven: 0.08, sharp: 0.95, runner: [0.68, 49], can: [0.6, 215] }], // 1気筒が約750cc の大きな4気筒：太く低い
  fit_rs_gk5: ['hatch', { intake: 1, quiet: 0.3 }], crz_zf2: ['coupe', { quiet: 0.45, intake: 0.85 }],
  comfort_gtz: ['sedan', { quiet: 0.4, mech: 1, uneven: 0.08 }],
  // 過給の4気筒
  giulia: ['sedan', { quiet: 0.35, sharp: 0.85, topHz: 6200 }], a45_amg: ['hatch', { quiet: 0, sharp: 1, cat: 0.35, can: [0.5, 170], topHz: 9000 }],
  evo6_tme: ['rally', { sharp: 0.95, runner: [0.42, 44], can: [0.55, 175], uneven: 0.08 }], delta_evo2: ['rally', { sharp: 0.9, uneven: 0.12, mech: 1.4, tick: 2700, can: [0.42, 160], runner: [0.55, 41] }],
  fortis_cx4a: ['hatch', { quiet: 0.45, sharp: 0.8 }], arteon_3h: ['gt', { quiet: 0.55, sharp: 0.78 }], beetle_rline: ['hatch', { quiet: 0.4, sharp: 0.82, can: [0.48, 185] }],
  mini_jcw_f56: ['hatch', { quiet: 0, sharp: 0.98, can: [0.35, 140], topHz: 8800, cab: { hz: 2900, boom: 112, db: 5 } }], cx7_er3p: ['suv', { sharp: 0.75 }],
  // 水平対向
  crosstrek_tb: ['suv', { uneven: 0.05, quiet: 0.75 }], levorg_vmg: ['wagon', { uneven: 0.05, quiet: 0.6 }],
  legacy_bpe: ['sedan', { quiet: 0.65, intake: 0.85 }], lancaster_bhe: ['wagon', { quiet: 0.75, intake: 0.6 }], svx_cxw: ['gt', { quiet: 0.75, intake: 0.8 }],
  porsche_993t: ['exotic', { sharp: 0.85, mech: 1.7, tick: 2900, uneven: 0.08, quiet: 0.15, runner: [0.38, 45], cab: { hz: 3000, boom: 122, db: 4 } }], // 空冷：エンジンのまわりに水が無く、機械の音がよく聞こえる
  cayman_987: ['exotic', { sharp: 1.05, intake: 1.6, mech: 1.15, quiet: 0.15, inLen: 0.36, cab: { hz: 3400, boom: 128, db: 4 } }],
  // 6気筒
  er34: ['coupe', { sharp: 0.88, runner: [0.4, 42], can: [0.55, 195] }], supra_db02: ['coupe', { sharp: 0.92, cat: 0.5, topHz: 7500 }],
  m3_e36: ['coupe', { sharp: 1.15, intake: 1.6, inLen: 0.3, mech: 1.2, runner: [0.62, 43], can: [0.62, 215] }], // 気筒ごとの吸気の弁：踏むと吸気が大きい
  m635csi_e24: ['gt', { sharp: 1.05, intake: 1.55, inLen: 0.34, mech: 1.25, uneven: 0.07, quiet: 0.25, runner: [0.65, 45] }],
  cresta_jzx100: ['lux', { quiet: 0.8, intake: 0.5 }], mark2_jzx100: ['lux', { quiet: 0.75, intake: 0.55, can: [0.62, 215] }], aristo_jzs161: ['lux', { quiet: 0.65, sharp: 0.78 }],
  skyline_rv37: ['gt', { quiet: 0.35, sharp: 0.88 }], pajero_v55w: ['rally', { quiet: 0.45, sharp: 0.8, uneven: 0.08, can: [0.7, 230], inLen: 0.55, topHz: 5200, cab: { hz: 2500, boom: 86, db: 5 } }],
  alfa156_gta: ['sedan', { sharp: 1.15, intake: 1.55, inLen: 0.35, uneven: 0.07, quiet: 0.1, topHz: 8000 }], alfa156_sw: ['wagon', { sharp: 1.05, intake: 1.5, inLen: 0.35, uneven: 0.07, quiet: 0.15, topHz: 7600, can: [0.58, 205] }],
  gtv_916: ['coupe', { sharp: 1.28, intake: 1.5, inLen: 0.36, uneven: 0.08, quiet: 0.1, topHz: 8000, can: [0.45, 175] }], alfa155: ['sedan', { sharp: 1.1, intake: 1.35, inLen: 0.42, uneven: 0.09, quiet: 0.2 }],
  brera_939: ['gt', { quiet: 0.4, intake: 1.05 }], legend_ka7: ['lux', {}], elysion_rr5: ['van', { quiet: 0.7 }], fj_cruiser: ['suv', { quiet: 0.5, uneven: 0.07 }],
  // 8・12気筒
  alfa_8c: ['exotic', { sharp: 1.2, cat: 0.2, topHz: 11000, canHz: 5200, can: [0.5, 160] }], ferrari_roma: ['exotic', { sharp: 1.15, cat: 0.3, topHz: 9500, canHz: 4400, can: [0.5, 165], quiet: 0.1 }],
  celsior_ucf31: ['lux', {}], sequoia_xk60: ['suv', { quiet: 0.55, uneven: 0.08, can: [0.75, 240] }], century_gzg50: ['lux', { quiet: 1.1, mech: 0.2, intake: 0.25, cab: { hz: 1300, boom: 58, db: 1.5 },
    // v0.173（yas「実際はV12だけど低いV8っぽい」「マフラーを替えたら甲高い音に」、値は [推]）: 純正は5つの消音器で高い音が消え、低い音だけが残る。
    // pair = [左の列の聞こえ方, 列の中の1つおきの強さ]。左右の管の音がきれいに重ならず、1回転6回の細かい音より、3回の低い音が目立つ
    pair: [0.35, 0.8], runner: [0.66, 40], canHz: 650, topHz: 480, hush: 0.8,
    open: { pair: null, canHz: 6000, topHz: 11000, sharp: 1.8, cat: 0.2, runner: [0.49, 37], can: [0.6, 123], tail: 0.15, leak: 415, inHz: 4200, intake: 0.9, mech: 0.45, uneven: 0.03, gain: 10.2 } }],
  // ロータリー：吸気・排気の弁が無く、出口がいきなり開くので鋭い
  rx7_fd3s: ['coupe', { sharp: 1.45, uneven: 0.12, mech: 0.6, tick: 5200, runner: [0.35, 50], cat: 0.3, canHz: 4200, topHz: 9500, turbHz: 3000 }], cosmo_jcese: ['gt', { sharp: 1.15, uneven: 0.08, mech: 0.45, tick: 5000, runner: [0.38, 50], quiet: 0.55, turbHz: 2300 }],
  // 軽
  tocot_la550s: ['kei', { quiet: 0.4 }], alto_ha36s: ['kei', { quiet: 0.15 }], beat_pp1: ['open', { sharp: 1.15, intake: 1.6, inLen: 0.27, mech: 1.4, can: [0.35, 140] }], jimny_jb64: ['kei', { quiet: 0.6, sharp: 0.72, uneven: 0.1, can: [0.55, 190], mech: 1.4, cab: { hz: 3000, boom: 122, db: 5.5 } }],
  az1_pg6sa: ['kei', { sharp: 1.1, intake: 1.2, mech: 1.6, quiet: 0, can: [0.32, 130], cab: { hz: 4200, boom: 142, db: 4 } }], esse_l235s: ['kei', { mech: 1.4, can: [0.33, 135], uneven: 0.09 }],
  vivio_kk4: ['kei', { sharp: 1.05, intake: 1.1, runner: [0.5, 29] }], sambar_tt2: ['truck', { mech: 1.1, can: [0.35, 135], cab: { hz: 3200, boom: 135, db: 5 } }],
  // ふだん使いの車・ハイブリッド・ディーゼル
  probox_ncp160v: ['wagon', { mech: 1.05, quiet: 0.45, cab: { hz: 2600, boom: 66, db: 6 } }], yaris_mxpa10: ['hatch', { uneven: 0.09 }], kizashi_re91s: ['sedan', {}], alphard_agh40w: ['van', {}],
  vezel_rv5: ['suv', { quiet: 0.8 }], prelude_bf1: ['coupe', { quiet: 0.5, intake: 0.85 }], zrv_rz4: ['suv', { quiet: 0.75, can: [0.68, 225] }],
  cx5_kf: ['suv', {}], atenza_gj: ['wagon', { quiet: 0.6 }], cx60_kh3p: ['suv', { quiet: 0.6 }], defender_110: ['suv', { quiet: 0.35, mech: 1.4, uneven: 0.1, cab: { hz: 2700, boom: 72, db: 6 } }], canter_dump: ['truck', { mech: 1.6, tick: 2000 }],
};
const N = { i3: 3, i4: 4, b4: 4, i5: 5, r2: 2, r3: 3, v8: 8, v12: 12 }; // 気筒の数（ロータリーはローター）
export const hasVoice = (id) => id in CARS_V;

export function voiceOf(spec) {
  const [kind, own] = CARS_V[spec.id] || ['hatch', {}], K = KIND[kind], X = spec.exhaust || {}, lay = spec.engineLayout, red = spec.redline || 7000;
  const turbo = !!spec.turbo && !spec.turbo.sc, cc = (spec.cc || 2000) / (N[lay] || 6), size = cc / 500, D = X.diesel || 0, dia = X.pipeDia || 55, q = own.quiet ?? K.quiet;
  const at = spec.layout === 'MR' || spec.layout === 'RR' || spec.id === 'sambar_tt2' || spec.id === 'porsche_993t' ? 'mid' : 'front';
  const v = {
    // 過給のある車はタービンまでが短く、不等長の水平対向は長い
    runner: [((X.merge === '4-2-1' ? 0.68 : X.merge === '4-1' ? 0.55 : 0.46) - (turbo ? 0.14 : 0)) * (lay === 'b4' ? 1.4 : 1), Math.round(42 * Math.cbrt(size))],
    can: [0.38 + 0.12 * Math.sqrt((spec.cc || 2000) / 2000) + 0.1 * q, Math.round(145 + 45 * q + 0.5 * dia)], tail: at === 'mid' ? 0.25 : 0.33,
    cat: Math.min(0.95, 0.12 + 0.4 * (X.center ?? 0.6) + 0.15 * q + (turbo ? 0.12 : 0)),
    sharp: (0.92 + Math.max(-0.25, Math.min(0.3, (red - 6800) / 5500))) * (turbo ? 0.86 : 1) * (1 - 0.35 * D) * (1 - 0.12 * q), uneven: { i3: 0.08, b4: 0.09, v8: 0.06, i5: 0.07, v12: 0.02, i6: 0.03 }[lay] ?? 0.05,
    inLen: turbo ? 0.75 : Math.max(0.3, 0.45 * (6800 / red) ** 1.4), tick: Math.round(3500 * size ** -0.3), // 小さなエンジンほど、機械の音が高い
    canHz: 3500 - 1700 * Math.min(1, q), topHz: 7800 - 3400 * Math.min(1, q), intake: K.intake, mech: K.mech, cab: K.cab, quiet: q, ...own, gain: GAIN[spec.id] ?? 15,
  };
  const rear = (spec.length || 4.3) - (spec.wheelbase || 2.6) - (spec.frontOverhang || 0.85);
  // 主管：前にエンジンがある車は床下を通って後ろの端まで、中央・後ろの車は短い
  const run = at === 'mid' ? rear + 0.35 : (spec.wheelbase || 2.6) + rear - 0.1;
  return { ...v, at, main: Math.max(0.3, run - v.can[0] - v.tail), dia, turbo, diesel: D, cc };
}
