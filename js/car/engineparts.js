// マフラー・ECU・吸気による出力特性の変化。純正のトルク曲線に、低い回転と高い回転で違う倍率を掛ける。数値はすべて [推]
//   lo / hi = 低回転・高回転のトルクの増減。ターボ車は排気と吸気の抜けがよいと過給が早く立ち上がる（spool = 立ち上がる回転、lag = 遅れの倍率）
export const KIT = {
  muffler: {
    sport: { lo: -0.02, hi: 0.035, spool: 0.96, lag: 0.92 },
    straight: { lo: -0.06, hi: 0.06, spool: 0.92, lag: 0.85 },   // 高回転は伸びるが、低回転は細くなる
  },
  intake: { sport: { lo: -0.005, hi: 0.025, spool: 0.98, lag: 0.92 } },
  boost: { up: { lo: 0.03, hi: 0.12, turbo: 0.14, spool: 1.05, lag: 1.15, only: true } },  // ブーストアップ（ターボ車だけ）：過給を上げる。立ち上がりは少し遅くなる
  // 排気量アップ・ハイカム・過給機（v0.110、yas 2026-12-26「次のチューニングメニューも」）
  disp: { up: { lo: 0.09, hi: 0.07 } },                                    // 全体に太くなる
  // 高回転化：回転の上限を上げる。力の山も高い回転へずれるので最高出力が増え、低い回転は細くなる。shift = 山を上限と同じだけ右へずらす
  rev: {
    mid: { lo: -0.05, hi: 0.01, rev: 500, shift: true },   // カムとバルブのばね
    high: { lo: -0.11, hi: 0.02, rev: 1200, shift: true }, // さらに軽いピストン・コンロッドも
  },
  charger: {
    big: { lo: -0.04, hi: 0.2, spool: 1.25, lag: 1.4, only: true },        // 大きいタービン（ターボ車だけ）：高回転の力が大きく増えるが、立ち上がりが遅い
    turbo: { add: { k: [1.36, 1.3], na: 0.93, start: 0.28, full: 0.5, lag: 0.45 } }, // 後付け（純正が過給なしの車だけ）。k = 過給しきった時の低・高回転の倍率、na = 過給 0 の時（圧縮比を下げるので純正より少し弱い）、start・full = 立ち上がる回転（レッドゾーンに対する割合）
    sc: { add: { k: [1.27, 1.2], na: 0.97, start: 0.05, full: 0.26, lag: 0.05, sc: true } },
  },
  ecu: { sport: { lo: 0.02, hi: 0.03, turbo: 0.09, rev: 200 } },  // ターボ車は過給を上げる。ガソリン車は回転の上限も +200rpm
};
const smooth = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const peak = (curve) => { let ps = 0, nm = 0; for (const [r, t] of curve) { ps = Math.max(ps, t * r * Math.PI / 30 / 735.5); nm = Math.max(nm, t); } return { ps, nm }; };

// エンジンのパーツが付けられる車か（driveparts.js の partFits から）。モーターで走るハイブリッドには、中身を変える物を出さない
const HYBRID = ['prelude_bf1', 'vezel_rv5', 'zrv_rz4'];
export function engineFits(spec, kind, id) {
  const T = (spec.stockEngine || spec).turbo;
  if (kind === 'boost') return !!T;
  if (HYBRID.includes(spec.id)) return false;
  if (kind === 'rev') return !spec.exhaust?.diesel;
  if (kind === 'charger') return id === 'big' ? !!T && !T.sc : !T && !spec.exhaust?.diesel;
  return true;
}
// p = { muffler, ecu, intake, boost, disp, rev, charger }。spec を書き換える（純正の値は spec.stockEngine に残す）
export function applyEngineParts(spec, p) {
  const S = spec.stockEngine ||= { torqueCurve: spec.torqueCurve, limiter: spec.limiter, redline: spec.redline, turbo: spec.turbo };
  const kits = ['muffler', 'intake', 'ecu', 'boost', 'disp', 'rev', 'charger'].filter((k) => !['boost', 'disp', 'rev', 'charger'].includes(k) || engineFits(spec, k, p[k])).map((k) => KIT[k][p[k]]).filter(Boolean), diesel = !!spec.exhaust?.diesel;
  const add = kits.find((q) => q.add)?.add, up = diesel ? 0 : kits.reduce((a, q) => a + (q.shift ? q.rev : 0), 0);
  spec.torqueCurve = S.torqueCurve.map(([r, t]) => {
    const u = smooth(((r - spec.idleRpm) / (S.redline - spec.idleRpm) - 0.25) / 0.5);
    let k = add ? add.k[0] * (1 - u) + add.k[1] * u : 1; for (const q of kits) if (!q.add) k *= 1 + (S.turbo && q.turbo ? q.turbo : (S.turbo && q.lo < 0 ? q.lo * 0.5 : q.lo) * (1 - u) + q.hi * u);
    return [r + up * u, t * k];
  });
  const rev = diesel ? 0 : kits.reduce((a, q) => a + (q.rev || 0), 0);
  spec.limiter = S.limiter + rev; spec.redline = S.redline + rev;
  if (S.turbo) { const m = (k) => kits.reduce((a, q) => a * (q[k] || 1), 1); spec.turbo = { ...S.turbo, spoolStart: S.turbo.spoolStart * m('spool'), spoolFull: S.turbo.spoolFull * m('spool'), lag: S.turbo.lag * m('lag') }; }
  else spec.turbo = add ? { sc: !!add.sc, naFrac: add.na / add.k[0], spoolStart: S.redline * add.start, spoolFull: S.redline * add.full, lag: add.lag } : S.turbo;
}
// 画面に出す最高出力・最大トルク（公表値に、曲線の山の伸びを掛ける）
export function enginePower(spec) {
  const a = peak((spec.stockEngine || spec).torqueCurve), b = peak(spec.torqueCurve);
  return { ps: Math.round(spec.info.ps * b.ps / a.ps), nm: Math.round(spec.info.nm * b.nm / a.nm) };
}

// バブリング（アクセルを戻した時のマフラーのパラパラ音）の量。純正はタイコと触媒で消えるので鳴らない。数値は [推]
//   車ごとの出やすさは spec.exhaust.pop（無い車はターボ 1.25・自然吸気 1）、純正でも鳴る車は popStock。ディーゼルは鳴らない
export function popAmount(spec, p) {
  const X = spec.exhaust || {}; if (X.diesel) return 0;
  const k = { sport: 0.5, straight: 1 }[p.muffler] ?? (X.popStock || 0);
  return k * (X.pop ?? (spec.turbo ? 1.25 : 1)) * (p.ecu === 'sport' ? 1.25 : 1);
}
