// 走りのパーツ（v0.62、yas 2026-12-24）：LSD・変速比・フライホイール・ブレーキ・空力・切れ角・オーバーフェンダー。数値はすべて [推]
//   ブーストアップ（ターボとスーパーチャージャーの車だけ）はエンジンの出力なので engineparts.js にある
import { mudFits, widthFits, tireMm } from './tires.js';
import { sizeMass, rimRadius, rimOut } from './wheelsize.js';
import { DRESSUP, dressFits, dressOf } from './dressparts.js';
import { STOCK_WING } from './stockwing.js';
import { WIDE_LIP, FACE } from './widefit.js';
import { tuned, pct } from './tuning.js';
import { engineFits } from './engineparts.js';
// 空気の押しつける力 = 0.6 × clA × 速度²（N）。clA は m²、[前輪側, 後輪側]、正 = 路面へ押しつける、負 = 浮き上がる。
// 普通の車は屋根の上を流れる空気で少し浮く。背の高い車ほど大きく、羽の付いた車は小さい。表に無い車は DEFAULT
const DEFAULT = [-0.08, -0.08];
const STOCK_CLA = {
  beetle_rline: [-0.10, -0.06], alfa155: [-0.07, -0.05], alfa156_sw: [-0.07, -0.06],
  fit_rs_gk5: [-0.07, -0.05], elysion_rr5: [-0.12, -0.10], mini_jcw_f56: [-0.05, -0.03],
  legend_ka7: [-0.07, -0.06], cayman_987: [-0.04, -0.02], fj_cruiser: [-0.17, -0.15], lc76_grj: [-0.18, -0.16], voxy_zrr80: [-0.15, -0.13], impreza_22b: [-0.02, 0.08],
  ferrari_roma: [0.02, 0.05], porsche_993t: [-0.02, 0.01], porsche_968: [-0.04, -0.02],
  defender_110: [-0.18, -0.16], sequoia_xk60: [-0.14, -0.12],
  celsior_ucf31: [-0.06, -0.05], mark2_jzx100: [-0.08, -0.05],
  altezza_sxe10: [-0.05, -0.02], aristo_jzs161: [-0.06, -0.04], cresta_jzx100: [-0.09, -0.08],
  levorg_vmg: [-0.07, -0.05], vivio_kk4: [-0.09, -0.06], lancaster_bhe: [-0.10, -0.09],
  esse_l235s: [-0.10, -0.10], atenza_gj: [-0.07, -0.06], cx7_er3p: [-0.12, -0.10],
  fortis_cx4a: [-0.06, -0.03], zrv_rz4: [-0.10, -0.10], crz_zf2: [-0.05, -0.05],
  az1_pg6sa: [-0.05, -0.05], cosmo_jcese: [-0.06, -0.06], delta_evo2: [-0.09, -0.05],
  gino_l700: [-0.10, -0.10], hijet_s321: [-0.16, -0.14], spacia_base: [-0.14, -0.13], silvia_s15: [-0.08, 0.02], ferrari_f355: [0.03, 0.08], ferrari_550: [0.00, 0.04], ae86_trueno: [-0.10, -0.03], ferrari_f40: [0.06, 0.22], ferrari_360: [0.05, 0.10], peugeot_106: [-0.08, -0.05], peugeot_406c: [-0.07, -0.05], z32_300zx: [-0.04, 0.00], forester_sh5: [-0.12, -0.10], none_rs_jg3: [-0.09, -0.08], evo6_tme: [0.00, 0.10], evo7_ct9a: [0.00, 0.10], roadster_na6: [-0.09, -0.09], z3m_coupe: [-0.05, -0.05], rx7_fd3s: [-0.02, 0.06], arteon_3h: [-0.06, -0.05],
  ep3: [-0.06, -0.02], ek9: [-0.06, -0.02], crx_ef8: [-0.09, -0.06], swift_zc31s: [-0.08, -0.06], yaris_mxpa10: [-0.09, -0.07], alto_ha36s: [-0.10, -0.08], a45_amg: [-0.05, -0.02],
  zn8: [-0.03, -0.03], supra_db02: [-0.02, 0.00], nsx_na1: [-0.05, -0.02], elise_111r: [-0.02, 0.02], roadster_ncec: [-0.08, -0.10], m3_e36: [-0.04, -0.05], prelude_bf1: [-0.04, -0.05],
  er34: [-0.08, -0.08], giulia: [-0.06, -0.06], skyline_rv37: [-0.05, -0.05], legacy_bpe: [-0.07, -0.09], kizashi_re91s: [-0.07, -0.08],
  sg9: [-0.11, -0.09], cx5_kf: [-0.12, -0.12], cx60_kh3p: [-0.12, -0.11], vezel_rv5: [-0.10, -0.10], pajero_v55w: [-0.15, -0.10], jimny_jb64: [-0.15, -0.13],
  probox_ncp160v: [-0.13, -0.13], march_ak12: [-0.08, -0.05], beat_pp1: [-0.06, -0.07], alfa156_gta: [-0.07, -0.07], svx_cxw: [-0.05, -0.06], brera_939: [-0.06, -0.07], accord_cl1: [-0.07, -0.03], primera_p10: [-0.07, -0.04], m635csi_e24: [-0.06, -0.05], gtv_916: [-0.06, -0.05], century_gzg50: [-0.09, -0.09], crosstrek_tb: [-0.09, -0.08], comfort_gtz: [-0.08, -0.07], fielder_zze123: [-0.07, -0.09], alfa_8c: [0.02, 0.05], s2000_ap1: [-0.05, -0.05],
  tocot_la550s: [-0.12, -0.12], alphard_agh40w: [-0.18, -0.16], sambar_tt2: [-0.15, -0.12], canter_dump: [-0.20, -0.15],
};
// 純正の羽が後ろを押さえている分 [推]。外した時・ほかの羽に替えた時に、上の表の値から引く。表に無い車は 0.03
const WING_CLA = { silvia_s15: 0.05, ferrari_f40: 0.16, evo6_tme: 0.09, evo7_ct9a: 0.09, impreza_22b: 0.08, rx7_fd3s: 0.06, er34: 0.05, pajero_v55w: 0.05, delta_evo2: 0.05, accord_cl1: 0.04, altezza_sxe10: 0.04 };
// オーバーフェンダー（v0.189 から、見た目と空気抵抗だけ。タイヤの幅は変えない、yas 2027-01-02）とツライチ（v0.188 から、オーバーフェンダーだけでは車輪を外へ出さない、yas 2027-01-02）：gap = フェンダーの面からタイヤの面までの引っ込み、max = 片側に出す上限
export const STEER_K = 1.3, WIDE = { cd: 0.015, gap: 0.003, max: 0.16 }, FLYWHEEL = 0.72, FINAL = 1.1;
const MAX_STEER = 0.9; // 切れ角の上限 rad（約52°）

// ブレーキの熱。円盤が熱くなりすぎると効きが落ちる。cap = 1輪の熱のたまる量 J/K（車重1190kg の時）、cool = 冷え方 W/K（止まっている時、速さ m/s ごと）
//   fade = 効きが落ち始める温度と、いちばん落ちる温度 ℃、low = その時に残る効き、k = 効きの強さ
export const BRAKES = {
  stock: { k: 1, cap: [3100, 2000], cool: [5, 0.6], fade: [450, 800], low: 0.6 },
  big: { k: 1.25, cap: [5200, 3100], cool: [8, 1.0], fade: [750, 1050], low: 0.85 }, // 大径（v0.110）
  sport: { k: 1.15, cap: [3900, 2300], cool: [6, 0.75], fade: [650, 950], low: 0.75 },
};
export const brakeGrip = (B, t) => 1 - (1 - B.low) * Math.max(0, Math.min(1, (t - B.fade[0]) / (B.fade[1] - B.fade[0])));

// v0.110（yas 2026-12-26）の3つ。数値はすべて [推]
//   車体補強：車体のねじれで逃げていた分が減る想定。relax = タイヤに力が出るまでの遅れの倍率、roll = 車体の傾きでタイヤの角度がくずれる量の倍率、arb = スタビの効き、kg = 重くなる分
export const BODY = { bar: { relax: 0.95, roll: 0.93, arb: 1.06, kg: 6 }, full: { relax: 0.89, roll: 0.85, arb: 1.14, kg: 20 } };
//   軽量ホイール：1本の重さ（タイヤ・ブレーキなどを含むばね下）と、回りにくさの倍率
export const WHEEL = { mass: 0.86, inertia: 0.8 };
//   クイックシフト（手で変速する車だけ）：変速にかかる時間の倍率
export const SHIFT_K = 0.7;

// その車に付けられるパーツか
export function partFits(spec, kind, id) {
  if (id === 'stock') return true; if (DRESSUP[kind]) return dressFits(spec, kind, id);
  if (['boost', 'disp', 'rev', 'charger'].includes(kind)) return engineFits(spec, kind, id);
  if (kind === 'tire') return id !== 'mud' || mudFits(spec.id);
  if (kind === 'shift') return !spec.automatic;
  if (kind === 'flywheel') return !spec.hybrid; // エンジンが車輪とつながっていない
  if (kind === 'gear' && id === 'cross') return !spec.automatic;
  return true;
}

// p = { lsd, gear, flywheel, brake, steer, wide, body, wheel, shift }（無い物は純正）。純正の値は spec.stockDrive に残すので、何度呼んでもよい
export function applyDriveParts(car, p = {}) {
  const s = car.spec, on = (k) => (p[k] && partFits(s, k, p[k]) ? p[k] : 'stock');
  const S = s.stockDrive ||= { lsd: s.lsd, gears: s.gears, finalDrive: s.finalDrive, engineInertia: s.engineInertia, brakeF: s.brakeF, brakeR: s.brakeR, cdA: s.cdA, maxSteer: s.maxSteer, trackF: s.trackF, trackR: s.trackR, wheelMass: s.wheelMass, wheelInertia: s.wheelInertia };
  const heavy = s.mass / 1190, t = car.tune; // t = 細かい調整（tuning.js）
  s.lsd = on('lsd') === 'sport' ? { type: 'mechanical', bias: Math.max(3.2, S.lsd?.bias || 1), preload: Math.round(70 * heavy) } : S.lsd;
  if (tuned(t, 'lsd') && s.lsd && s.lsd.type !== 'open') { const q = pct(t, 'lsd'); s.lsd = { ...s.lsd, bias: 1 + (s.lsd.bias - 1) * q, preload: (s.lsd.preload || 0) * q, visc: (s.lsd.visc || 0) * q }; }
  // クロス：いちばん上の段はそのまま、段と段の間を詰める。どちらも最終減速比を1割加速寄りにする
  const g = on('gear'), top = S.gears.at(-1);
  s.gears = g === 'cross' ? S.gears.map((r, i) => (i < 2 ? r : +(top * (r / top) ** 0.85).toFixed(3))) : S.gears;
  s.finalDrive = S.finalDrive * (g === 'stock' ? 1 : FINAL); if (tuned(t, 'final')) s.finalDrive *= pct(t, 'final');
  s.engineInertia = S.engineInertia * (on('flywheel') === 'light' ? FLYWHEEL : 1);
  const B = BRAKES[on('brake')]; car.brakeKit = B; s.brakeF = S.brakeF * B.k; s.brakeR = S.brakeR * B.k;
  if (tuned(t, 'bias')) { const all = s.brakeF + s.brakeR; s.brakeF = all * Math.min(0.95, s.brakeF / all + t.bias / 100); s.brakeR = all - s.brakeF; } // 合計の強さは同じで、前後の割合だけ変える
  s.maxSteer = on('steer') === 'wide' ? Math.min(Math.max(S.maxSteer, MAX_STEER), S.maxSteer * STEER_K) : S.maxSteer;
  s.frame = BODY[on('body')] || null; // 使う所: vehicle.js の setTire・setSuspension・setWeight・step
  const lw = on('wheel') === 'light'; s.wheelMass = lw ? S.wheelMass * WHEEL.mass : S.wheelMass; s.wheelInertia = lw ? S.wheelInertia * WHEEL.inertia : S.wheelInertia;
  s.inchUp = dressOf('inch', on('inch'))?.up || 0; s.rimJ = dressOf('rimw', on('rimw'))?.j || 0; s.tireMm = s.stockTireWidth && widthFits(s, p.width || 'auto') ? tireMm(p.width) : 0; // タイヤとリムの大きさ（wheelsize.js）
  if (s.inchUp || s.rimJ || s.tireMm > 10) { const [m, i] = sizeMass(s.inchUp, s.rimJ, s.tireMm); s.wheelMass *= m; s.wheelInertia *= i; } // 車の重さは setWeight で合わせる
  s.shiftK = on('shift') === 'quick' ? SHIFT_K : 1;
  const w = on('wide') === 'wide'; s.wideBody = w; // 車輪を外へ出すのはハブスペーサー
  s.spacer = on('spacer'); s.camX = dressOf('camber', on('camber'))?.deg || 0; s.camK = 1 + 0.012 * s.camX; // 傾けた分、路面に触れる面が減る [推] // 外見の「足元」（v0.187）。キャンバーは setSuspension で足す
  fitTrack(car);
  // エアロ（v0.190）：フロント・サイド・リア・ウイングの分を足す。調整の「前の板」はフロント、「後ろの羽」はウイングの効きだけを変える
  const A = ['lip', 'skirt', 'under', 'wing'].map((k) => dressOf(k, on(k))), q = [pct(t, 'wingF'), 1, 1, pct(t, 'wingR')], c = STOCK_CLA[s.id] || DEFAULT, sum = (v) => A.reduce((a, p, i) => a + (p?.[v] || 0) * q[i], 0);
  s.aeroF = !!A[0]; s.aeroR = !!A[3]?.r;
  s.clA = A.some(Boolean) ? [c[0] + sum('f'), c[1] + sum('r') - (A[3] && STOCK_WING[s.id] ? WING_CLA[s.id] ?? 0.03 : 0)] : [c[0], c[1]];
  s.cdA = S.cdA + sum('cd') + (w ? WIDE.cd : 0);
}
// 左右のタイヤの間（トレッド）。見た目の車輪もこの値（車輪の取り付け点 hp）に置くので、見た目と走りの計算はいつも同じ。
// タイヤの幅・車高・キャンバーが変わった時も呼ぶ（vehicle.js の setTire と setSuspension）
export function fitTrack(car) {
  const s = car.spec; if (!s.stockDrive) return;
  [s.trackF, s.trackR] = trackWith(s, s.spacer);
  for (const q of car.wheels) q.hp.x = (q.left ? -1 : 1) * (q.front ? s.trackF : s.trackR) / 2;
}
// spacer = ハブスペーサー（dressparts.js）を付けた時のトレッド [前, 後]。lean = 足したキャンバー °、drop = 車体を下げた量 m
//   ツライチ（v0.188 で直した、yas「ホイールの上側がフェンダーの面に合うように」）：車輪の上側で、ホイールのふちがフェンダーの面の 3mm 内側に来る所まで出す。
//   傾けた時は上側が内へ入る分だけ余計に外へ出す。車高を下げてフェンダーの縁がふちより低くなった時は、縁の高さで合わせる（それより上は、フェンダーの中に隠れる）
//   面の位置は純正のフェンダー（FACE）、オーバーフェンダーの時はその縁（WIDE_LIP）。v0.187 までは、いつもオーバーフェンダーの縁に合わせていて3〜5cm出すぎていた
export function trackWith(s, spacer, lean = s.camX || 0, drop = (s.stockCgHeight ?? s.cgHeight) - s.cgHeight) {
  const S = s.stockDrive, P = dressOf('spacer', spacer), F = P?.flush && FACE[s.id], L = F && (s.wideBody ? WIDE_LIP[s.id] : F), a = Math.abs(lean) * Math.PI / 180;
  const one = (t, i) => { if (!L) return t;
    const R = (i && s.tireRadiusR) || s.tireRadius, rim = rimRadius(s)[i], edge = (s.wideBody ? 2 * R + 0.045 : F[2 + i] / 1000) - drop - R, r = Math.max(R * 0.3, Math.min(rim, edge)), w = (s.tireWidth + (i ? s.tireStagger || 0 : 0)) / 2000 + Math.max(0, rimOut(s.rimJ || 0)); // 広いリムは、ふちがタイヤより外へ出る
    // リムの幅で出っぱった分は、中へも戻す（実車ではホイールの「オフセット」で合わせる所）
    return t + 2 * Math.max(-0.07, Math.min(WIDE.max, L[i] / 1000 - WIDE.gap - (w * Math.cos(a) - r * Math.sin(a)) - t / 2)); };
  return [S.trackF, S.trackR].map((t, i) => one(t, i) + 2 * (P?.m || 0));
}
// 画面に出す、空気が押す力（150km/h、kg）。正 = 押しつける
export const downforceAt150 = (spec) => 0.6 * (spec.clA[0] + spec.clA[1]) * (150 / 3.6) ** 2 / 9.807;
