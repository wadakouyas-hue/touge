// 車の諸元を作る関数（表に無い値の推定式）。cars.js と cars12.js が使う
import { EP3 } from './specs.js';

const G = 9.807;
// タイヤサイズ "205/45R17" → 半径 m
const tireR = (w, ar, rim) => (rim * 25.4 / 2 + w * ar / 100) / 1000;

// トルク曲線を最大トルク・最高出力から作る [推]。turbo の時は「過給しきった時」の曲線
function torqueCurve({ ps, psRpm, nm, nmRpm, limiter, turbo, sc, vtec }) {
  const Tpp = ps * 0.7355 * 1000 / (psRpm * Math.PI / 30);   // 最高出力の回転でのトルク
  const end = limiter + 300, out = [];
  const plateauEnd = turbo ? nmRpm + 0.35 * (psRpm - nmRpm) : nmRpm;
  const T = (r) => {
    if (r <= nmRpm) { const u = Math.max(0, (r - 800) / (nmRpm - 800)); const lo = sc ? 0.72 : turbo ? 0.55 : 0.64; return nm * (lo + (1 - lo) * (1 - (1 - u) ** 2)); }
    if (r <= plateauEnd) return nm;
    if (r <= psRpm) return nm + (Tpp - nm) * (r - plateauEnd) / (psRpm - plateauEnd);
    return Tpp * (1 - 0.22 * ((r - psRpm) / (end - psRpm)) ** 1.4);
  };
  for (let r = 800; r <= end; r += 400) out.push([r, Math.round(T(r))]);
  // VTEC：切り替えの手前を少し細く（低回転カム）[推]
  if (vtec) for (const p of out) if (p[0] > 3000 && p[0] < vtec) p[1] = Math.round(p[1] * (0.93 + 0.07 * (p[0] - 3000) / (vtec - 3000)));
  return out;
}

// 足回り：ばね上の揺れの速さ（Hz）から ばね・減衰・スタビを推定 [推]。EP3 の値の傾向に合わせる
function suspension(mass, frontWeight, wheelMass, hzF, hzR, travel = 0.17, rest = 0.30, arbF = 1.0, arbR = 0.45) {
  const mk = (m, hz) => {
    const k = (2 * Math.PI * hz) ** 2 * m, kMin = 0.68 * k, kMax = 1.3 * k, c = 0.08;
    const preload = Math.max(0, m * G - (kMin * c + (kMax - kMin) * c * c / (2 * travel)));
    const cc = 2 * Math.sqrt(k * m);
    return { rest, travel, kMin: Math.round(kMin), kMax: Math.round(kMax), preload: Math.round(preload), cBump: Math.round(0.45 * cc), cReb: Math.round(0.8 * cc) };
  };
  const mF = mass * frontWeight / 2 - wheelMass, mR = mass * (1 - frontWeight) / 2 - wheelMass;
  const f = mk(mF, hzF), r = mk(mR, hzR);
  f.arb = Math.round(arbF * (f.kMin + f.kMax) / 2); r.arb = Math.round(arbR * (r.kMin + r.kMax) / 2);
  return { suspF: f, suspR: r };
}

// 寸法と重さから慣性モーメント（EP3 の値で係数を合わせた箱の式）[推]
const inertia = (m, L, W, H) => ({ pitch: Math.round(0.922 * m * (L * L + H * H) / 12), yaw: Math.round(0.985 * m * (L * L + W * W) / 12), roll: Math.round(0.861 * m * (W * W + H * H) / 12) });
// 最小回転半径から前輪の最大切れ角（EP3 と同じ換算）[推]
const steerFrom = (wb, R) => Math.asin(wb / R) * 1.24;

export function make(o) {
  const s = Object.assign({}, EP3, {
    tire: Object.assign({}, EP3.tire), camberF: 0, camberR: -1, camberGainF: -20, camberGainR: -45,
    drivetrainEff: o.drive === 'AWD' ? 0.85 : (o.drive === 'FR' ? 0.88 : 0.90), wheelInertia: 1.0,
    abs: true, turbo: null, awd: null, spoiler: null,
  }, o);
  s.tireRadius = tireR(...o.tireSize);
  s.tireWidth = o.tireSize[0];
  // 後ろのタイヤの大きさが前と違う車 tireSizeR = [幅, 扁平率, 径]
  if (o.tireSizeR) { s.tireRadiusR = tireR(...o.tireSizeR); s.tireStagger = o.tireSizeR[0] - o.tireSize[0]; s.rimFrontK = o.tireSize[2] / o.tireSizeR[2]; }
  Object.assign(s, suspension(s.mass, s.frontWeight, s.wheelMass, o.hz[0], o.hz[1], o.travel, o.rest, o.arb ? o.arb[0] : 1.0, o.arb ? o.arb[1] : 0.45));
  s.inertia = inertia(s.mass, s.length, s.width, s.height);
  s.maxSteer = steerFrom(s.wheelbase, o.turnR);
  s.steeringLockDeg = Math.round(s.maxSteer * 180 / Math.PI * s.steerRatio);
  const brakeTotal = 2450 * (s.mass / 1190) * (s.tireRadius / 0.308);
  const fs = Math.min(0.75, s.frontWeight + 0.1);
  s.brakeF = Math.round(brakeTotal * fs); s.brakeR = Math.round(brakeTotal * (1 - fs));
  if (o.brakeK) { s.brakeF = Math.round(s.brakeF * o.brakeK[0]); s.brakeR = Math.round(s.brakeR * o.brakeK[1]); } // 車ごとのブレーキの強さの倍率 [前, 後] [推]
  s.torqueCurve = o.torqueCurve || torqueCurve({ ...o.power, limiter: s.limiter, turbo: !!o.turbo, sc: !!o.turbo?.sc, vtec: o.vtecRpm });
  // 選択画面に出す値（power と tireSize は下で消すので写しておく）
  s.info = { ...o.power, tire: `${o.tireSizeR ? '前 ' : ''}${o.tireSize[0]}/${o.tireSize[1]}R${o.tireSize[2]}${o.tireSizeR ? `・後 ${o.tireSizeR[0]}/${o.tireSizeR[1]}R${o.tireSizeR[2]}` : ''}` };
  const k = o.cc / 2000;
  s.engineBrake = { base: 12 * k, perRpm: 0.0032 * k };
  delete s.tireSizeR; delete s.hz; delete s.power; delete s.turnR; delete s.tireSize;
  return s;
}

