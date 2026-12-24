// マフラー・ECU・吸気による出力特性の変化。純正のトルク曲線に、低い回転と高い回転で違う倍率を掛ける。数値はすべて [推]
//   lo / hi = 低回転・高回転のトルクの増減。ターボ車は排気と吸気の抜けがよいと過給が早く立ち上がる（spool = 立ち上がる回転、lag = 遅れの倍率）
const KIT = {
  muffler: {
    sport: { lo: -0.02, hi: 0.035, spool: 0.96, lag: 0.92 },
    straight: { lo: -0.06, hi: 0.06, spool: 0.92, lag: 0.85 },   // 高回転は伸びるが、低回転は細くなる
  },
  intake: { sport: { lo: -0.005, hi: 0.025, spool: 0.98, lag: 0.92 } },
  boost: { up: { lo: 0.03, hi: 0.12, turbo: 0.14, spool: 1.05, lag: 1.15, only: true } },  // ブーストアップ（ターボ車だけ）：過給を上げる。立ち上がりは少し遅くなる
  ecu: { sport: { lo: 0.02, hi: 0.03, turbo: 0.09, rev: 200 } },  // ターボ車は過給を上げる。ガソリン車は回転の上限も +200rpm
};
const smooth = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const peak = (curve) => { let ps = 0, nm = 0; for (const [r, t] of curve) { ps = Math.max(ps, t * r * Math.PI / 30 / 735.5); nm = Math.max(nm, t); } return { ps, nm }; };

// p = { muffler, ecu, intake, boost }。spec を書き換える（純正の値は spec.stockEngine に残す）
export function applyEngineParts(spec, p) {
  const S = spec.stockEngine ||= { torqueCurve: spec.torqueCurve, limiter: spec.limiter, redline: spec.redline, turbo: spec.turbo };
  const kits = ['muffler', 'intake', 'ecu', 'boost'].map((k) => KIT[k][p[k]]).filter((q) => q && (!q.only || S.turbo)), diesel = !!spec.exhaust?.diesel;
  spec.torqueCurve = S.torqueCurve.map(([r, t]) => {
    const u = smooth(((r - spec.idleRpm) / (S.redline - spec.idleRpm) - 0.25) / 0.5);
    let k = 1; for (const q of kits) k *= 1 + (S.turbo && q.turbo ? q.turbo : (S.turbo && q.lo < 0 ? q.lo * 0.5 : q.lo) * (1 - u) + q.hi * u);
    return [r, t * k];
  });
  const rev = diesel ? 0 : kits.reduce((a, q) => a + (q.rev || 0), 0);
  spec.limiter = S.limiter + rev; spec.redline = S.redline + rev;
  if (S.turbo) { const m = (k) => kits.reduce((a, q) => a * (q[k] || 1), 1); spec.turbo = { ...S.turbo, spoolStart: S.turbo.spoolStart * m('spool'), spoolFull: S.turbo.spoolFull * m('spool'), lag: S.turbo.lag * m('lag') }; }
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
