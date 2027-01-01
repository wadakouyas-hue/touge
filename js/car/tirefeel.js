// タイヤの滑りの様子を、音（sound.js）と手ごたえ（ffb.js・コントローラーの振動）で使う形にまとめる（v0.57、数値はすべて [推]）
// 物理の計算には使わない（車の動きは変わらない）。リプレイでも同じ値になるよう、記録に残る値だけから作る
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const TYPE_PITCH = { mud: 0.92, comfort: 1.04, sportRadial: 1, sport: 0.98, flagship: 0.96 }; // やわらかいゴムほど低く鳴く

// 戻り値 F・R = 前輪・後輪 { sq 鳴きの強さ 0〜1.6, level = sq＋限界の手前の鳴き, grip, brake・spin 鳴きのうちブレーキ・空転の割合, hz 高さ, use グリップの使い具合 }
//   grind = 限界の手前の「ゴー」（ブレーキで路面をこする音）、abs = ABS が効いている度合い、warn = 前輪がブレーキの限界に近い度合い、
//   under = 前輪が横へ逃げている度合い、loose = 砂利・草で滑っている度合い、hum = 路面の細かい模様の強さ、humHz = その振動の速さ
export function tireFeel(car, dt, prev) {
  const v = car.speed, W = car.wheels, T = car.spec.tire, spd = clamp01(v / 4), brake = car.input.brake || 0;
  const axle = (a) => {
    let edge = 0, um = 0, ul = 1e-6, sq = 0, b = 0, s = 0, hz = 0, use = 0, wt = 1e-6, lon = 0, lat = 0;
    for (const w of a) {
      if (!w.contact || !w.surface) continue;
      const sc = w.sc || 0, long = (w.slipRatio || 0) / T.peakSlipRatio, kl = sc > 0.05 ? Math.max(-1, Math.min(1, long / sc)) : 0;
      const name = w.surface.name, pave = w.surface.rough < 0.3;
      use = Math.max(use, sc); lon = Math.max(lon, -kl * sc); lat = Math.max(lat, sc * Math.sqrt(Math.max(0, 1 - kl * kl)));
      if (!pave) continue;
      let q = smooth((sc - 0.72) / 0.55) * (1 + 0.25 * clamp01(sc - 1.3)) * Math.min(1.3, w.load / 3000) / 2;
      if (name === '落ち葉') q *= 0.35;
      // 音でグリップの手ごたえを伝える（v0.65）: grip = 荷重で平均したグリップの使い具合（1 = いちばん曲がる所）、edge = 限界の手前から小さく鳴く分
      um += sc * w.load; ul += w.load;
      edge += 0.5 * smooth((sc - 0.62) / 0.33) * Math.min(1.3, w.load / 3000) / 2 * (1 - 0.7 * Math.max(0, -kl)) * (name === '落ち葉' ? 0.35 : 1);
      const f = 640 * (1 - 0.1 * Math.max(0, -kl) + 0.08 * Math.max(0, kl)) * (name === 'コンクリート舗装' ? 1.06 : 1); // 鳴きの強さで高くなる分は tire-worklet.js
      sq += q; b += q * Math.max(0, -kl); s += q * Math.max(0, kl); hz += q * f; wt += q;
    }
    return { sq: sq * spd, level: (sq + edge) * spd, grip: um / ul, brake: b / wt, spin: s / wt, hz: (sq > 1e-4 ? hz / wt : 640) * (TYPE_PITCH[car.spec.tireType] || 1), use, lon, lat };
  };
  const F = axle([W[0], W[1]]), R = axle([W[2], W[3]]);
  // ABS：滑り率が効き始めの値の近くにある間（1回ごとの入り切りは速すぎるので、つながっているとみなす）
  let cutF = 0, cutR = 0, loose = 0, hum = 0, humHz = 0, n = 0;
  for (const w of W) {
    if (!w.contact || !w.surface) continue;
    n++;
    if (car.spec.abs && brake > 0.25 && v > 2 && w.slipRatio < -0.095) { if (w.front) cutF += 0.7; else cutR += 0.7; }
    if (w.surface.rough >= 0.3) loose += clamp01((w.slideSpeed || 0) / 3) * Math.min(1, w.load / 3000);
    // 路面の細かい模様：石敷き = 石の目地、コンクリート = ほうき目、舗装 = ごく弱い
    const h = w.surface.name === '石敷き' ? [1, 0.45] : w.surface.name === 'コンクリート舗装' ? [0.45, 0.8] : w.surface.rough >= 0.3 ? [0.9, 0.7] : [0.12, 1];
    hum += h[0]; humHz += v / h[1];
  }
  // 後輪だけの ABS は、ハンドルには弱くしか伝わらない
  const hold = (x, k) => (prev ? Math.max(clamp01(x), prev[k] - dt / 0.15) : clamp01(x)), absF = hold(cutF, 'absF'), absR = hold(cutR, 'absR'), abs = Math.max(absF, 0.35 * absR);
  return {
    F, R, abs, absF, absR, loose: loose * spd,
    grind: spd * clamp01(brake * 1.2) * clamp01((F.lon - 0.06) / 0.45) * Math.min(1, 0.35 + v / 30),
    warn: brake > 0.1 ? spd * smooth((F.lon - 0.2) / 0.5) : 0,
    under: spd * smooth((F.lat - 0.9) / 0.6),
    spin: spd * Math.max(F.spin * Math.min(1, F.sq), R.spin * Math.min(1, R.sq)),
    hum: n ? hum / n * clamp01(v / 6) : 0, humHz: n ? humHz / n : 0,
  };
}
