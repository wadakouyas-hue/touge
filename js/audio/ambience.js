// 環境音（v0.157、yas 2026-12-30「タウンノイズ（街だけ）、山では空気の音・森のざわめき・動物の鳴き声・羽ばたき。メニュー全体でも」）
//   録音素材は使わず、全部その場で計算して作る。大きさ・割合・鳴く時期・音色はすべて Claude が決めた値 [推]
//   ・続く音 BEDS（空気・森・街・川・虫など）：約6秒の輪を1回だけ作り、くり返し流す。聞こえない物は再生を止める＝計算 0
//   ・時々の音 CALLS（鳥・けもの・鐘・通る車など）：初めて鳴る時に作って覚えておく
//   場所の様子 scene() は1秒に2回だけ調べる
const SR = 24000, LOOP = 6, TAU = 2 * Math.PI, clamp01 = (x) => Math.max(0, Math.min(1, x)), smooth = (x, a, b) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const R = Math.random, rr = (a, b) => a + (b - a) * R();

// ---- 計算の道具 ----
// 帯域フィルター（音のもと x を書きかえずに返す）
function band(x, hz, q, type = 'bp') {
  const w = TAU * Math.min(hz, SR * 0.45) / SR, a = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + a, y = new Float32Array(x.length); let b0, b1, b2, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  if (type === 'lp') { b0 = b2 = (1 - c) / 2; b1 = 1 - c; } else if (type === 'hp') { b0 = b2 = (1 + c) / 2; b1 = -1 - c; } else { b0 = a; b1 = 0; b2 = -a; }
  for (let i = 0; i < x.length; i++) { const v = (b0 * x[i] + b1 * x1 + b2 * x2 + 2 * c * y1 - (1 - a) * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
  return y;
}
const noise = (sec) => { const x = new Float32Array(Math.round(sec * SR)); for (let i = 0; i < x.length; i++) x[i] = R() * 2 - 1; return x; };
const norm = (x, rms) => { let e = 0; for (const v of x) e += v * v; const k = rms / Math.sqrt(e / x.length + 1e-12); for (let i = 0; i < x.length; i++) x[i] *= k; return x; };
const peak = (x, p = 0.8) => { let m = 1e-9; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= p / m; return x; };
// 輪の継ぎ目が分からないよう、余分に作った終わりを始まりへ重ねる
const loop = (x) => { const n = LOOP * SR, k = x.length - n, y = x.slice(0, n); for (let i = 0; i < k; i++) { const t = i / k; y[i] = x[i] * Math.sqrt(t) + x[n + i] * Math.sqrt(1 - t); } return y; };
const LEN = LOOP + 0.5;
// ゆっくりした強弱（0〜1、gap 秒ごとに新しい高さ）
const swell = (n, gap, lo) => { const y = new Float32Array(n), g = gap * SR; let a = R(), b = R(), t = 0; for (let i = 0; i < n; i++) { if (++t > g) { t = 0; a = b; b = R(); } const u = t / g, k = u * u * (3 - 2 * u); y[i] = lo + (1 - lo) * (a + (b - a) * k); } return y; };
const mul = (x, y) => { for (let i = 0; i < x.length; i++) x[i] *= y[i]; return x; }, add = (x, y, k = 1) => { for (let i = 0; i < x.length; i++) x[i] += y[i] * k; return x; };

// 声の1音：t から d 秒、高さは f の表 [[時の割合, Hz], …] をつなぐ。h = 倍音の強さ、am = [1秒のふるえ, 深さ]、br = 息の音
function note(out, t, d, f, a = 1, { h = [1], am = null, vib = null, br = 0, at = 0.012, rl = 0.03 } = {}) {
  const i0 = Math.round(t * SR), n = Math.round(d * SR); let ph = R() * TAU, k = 0;
  for (let i = 0; i < n; i++) {
    const s = i / SR, u = i / n; while (k < f.length - 2 && u > f[k + 1][0]) k++;
    const [ua, fa] = f[k], [ub, fb] = f[Math.min(k + 1, f.length - 1)], hz = (ub > ua ? fa + (fb - fa) * clamp01((u - ua) / (ub - ua)) : fa) * (vib ? 1 + vib[1] * Math.sin(TAU * vib[0] * s) : 1); ph += TAU * hz / SR;
    let v = 0; for (let j = 0; j < h.length; j++) if (hz * (j + 1) < SR * 0.45) v += h[j] * Math.sin(ph * (j + 1)); if (br) v += br * (R() * 2 - 1);
    const e = Math.min(1, s / at, (d - s) / rl); if (i0 + i < out.length && e > 0) out[i0 + i] += v * a * e * (am ? 1 - am[1] * (0.5 + 0.5 * Math.cos(TAU * am[0] * s)) : 1);
  }
}
const make = (sec, fn) => { const x = new Float32Array(Math.round(sec * SR)); fn(x); return x; };
// のどの響き（低い声の動物用）：倍音の多い音を、2つの山で通す
const throat = (x, f1, f2, k = 0.6) => add(band(x, f1, 3), band(x, f2, 4), k);
const RICH = [1, 0.8, 0.65, 0.5, 0.42, 0.35, 0.3, 0.25, 0.2, 0.16, 0.12, 0.1];

// ---- 続く音 ----
const BEDS = {
  // 空気：低くやわらかい風。高い所ほど大きい
  air: () => loop(norm(add(mul(band(noise(LEN), 260, 0.6, 'lp'), swell(LEN * SR, 1.3, 0.55)), mul(band(noise(LEN), 620, 0.9), swell(LEN * SR, 0.9, 0.2)), 0.35), 0.1)),
  // 森のざわめき：葉がこすれる細かい音の集まり
  leaves: () => { const n = Math.round(LEN * SR), g = new Float32Array(n); for (let k = 0; k < 1500; k++) { const i = Math.floor(R() * n), a = R() ** 3; for (let j = 0, m = 200 + R() * 900; j < m && i + j < n; j++) g[i + j] += a * (1 - j / m); } const w = swell(n, 0.7, 0.35), x = band(band(noise(LEN), 1100, 0.7, 'hp'), 5200, 0.6, 'lp'); for (let i = 0; i < n; i++) x[i] *= (0.35 + Math.min(1.6, g[i])) * w[i]; return loop(norm(x, 0.1)); },
  // 街のざわめき：遠くの道の車の音と、かすかなうなり
  town: () => loop(norm(add(add(mul(band(noise(LEN), 170, 0.7, 'lp'), swell(LEN * SR, 1.6, 0.5)), mul(band(noise(LEN), 480, 0.8), swell(LEN * SR, 1.1, 0.3)), 0.5), band(noise(LEN), 1300, 0.7), 0.1), 0.1)),
  // 川の流れ：水の音と、小さな泡のはじける音
  stream: () => { const n = Math.round(LEN * SR), x = mul(band(noise(LEN), 1500, 0.5), swell(n, 0.25, 0.7)); norm(x, 0.1); for (let k = 0; k < 420; k++) note(x, R() * (LEN - 0.1), rr(0.02, 0.06), [[0, rr(420, 1500)], [1, rr(700, 2300)]], 0.13 * R(), { at: 0.004, rl: 0.02 }); return loop(norm(x, 0.1)); },
  // 夏の昼のセミ（アブラゼミの「ジリジリ」、数匹）
  cicada: () => { const n = Math.round(LEN * SR), x = new Float32Array(n); for (let k = 0; k < 3; k++) { const y = band(noise(LEN), 5200 + k * 420, 5), w = swell(n, 1.7, 0.25), hz = 88 + k * 9; for (let i = 0; i < n; i++) x[i] += y[i] * w[i] * (0.35 + 0.65 * Math.abs(Math.sin(Math.PI * hz * i / SR))); } return loop(norm(x, 0.1)); },
  // 秋の夜の虫（コオロギの「コロコロ」とスズムシの「リーン」）
  crickets: () => make(LOOP, (x) => { const W = (t, ...a) => note(x, t % (LOOP - 0.8), ...a); for (let k = 0; k < 3; k++) for (let t = R(); t < LOOP - 0.8; t += rr(0.55, 0.8)) for (let j = 0; j < 4; j++) W(t + j * 0.058, 0.045, [[0, 3700 + k * 330], [1, 3560 + k * 330]], 0.4 / (k + 1), { at: 0.008, rl: 0.02 }); for (let t = 0.4; t < LOOP - 0.8; t += 1.25) W(t, 0.75, [[0, 4250], [1, 4250]], 0.35, { am: [24, 0.75], at: 0.12, rl: 0.3 }); norm(x, 0.07); }),
  // 春〜夏の夜・雨の田のカエル
  frogs: () => make(LOOP, (x) => { for (let k = 0; k < 6; k++) { const f = rr(1500, 2600), gap = rr(0.28, 0.42), a = rr(0.25, 1); for (let t = R(); t < LOOP - 0.3; t += gap * rr(0.92, 1.08)) if (Math.sin(t * 1.1 + k) > -0.6) note(x, t, 0.13, [[0, f * 0.9], [1, f]], a, { h: [1, 0.5, 0.3], am: [62, 0.95], at: 0.015, rl: 0.04 }); } norm(x, 0.07); }),
};
// 続く音の大きさ（その場所の様子から。1 = 輪のままの大きさ。輪は RMS 0.07〜0.1）
const LEVEL = {
  air: (E) => 0.12 + 0.24 * E.high + 0.06 * E.wood - 0.06 * E.town, leaves: (E) => (E.season === 'winter' ? 0.35 : 1) * 0.20 * E.wood, town: (E) => 0.34 * E.town * (E.night ? 0.6 : 1), stream: (E) => 0.26 * E.water,
  cicada: (E) => (E.season === 'summer' && !E.night && !E.wet ? 0.13 * E.wood * (1 - smooth(E.y, 900, 1400)) : 0),
  crickets: (E) => (E.season === 'autumn' && E.night && !E.wet ? 0.20 * (1 - 0.6 * E.town) * (1 - smooth(E.y, 1300, 1900)) : 0),
  frogs: (E) => ((E.season === 'spring' || E.season === 'summer') && (E.night || E.wet) ? 0.17 * Math.max(E.field, 0.7 * E.water) * (1 - smooth(E.y, 900, 1300)) : 0),
};

// ---- 時々の音 ---- [作り方, 出やすさ(E), 大きさ, 遠さ 0 近い〜1 遠い]
const warm = (E) => E.season === 'spring' || E.season === 'summer', wild = (E) => (1 - E.town) * (E.pads ? 0 : 1);
export const CALLS = {
  sparrow: [() => make(1.1, (x) => { for (let k = 0, t = 0; k < 4; k++, t += rr(0.17, 0.32)) note(x, t, 0.075, [[0, 3300], [0.4, 5300], [1, 3500]], rr(0.6, 1), { h: [1, 0.25], at: 0.008 }); }), (E) => (E.night ? 0 : 3 * Math.max(E.town, 0.6 * E.field)), 0.10, 0.2],
  hiyodori: [() => make(1.3, (x) => { note(x, 0, 0.42, [[0, 3000], [0.25, 4000], [1, 2700]], 1, { h: [1, 0.35, 0.15] }); note(x, 0.62, 0.38, [[0, 3100], [0.3, 3800], [1, 2600]], 0.8, { h: [1, 0.35, 0.15] }); }), (E) => (E.night || E.y > 1500 ? 0 : 1.6), 0.09, 0.4],
  crow: [() => make(2.4, (x) => { for (let k = 0; k < 3; k++) note(x, k * 0.72, 0.42, [[0, 430], [0.25, 560], [1, 440]], 1 - k * 0.12, { h: RICH, br: 0.7, am: [70, 0.35], at: 0.03, rl: 0.12 }); x.set(throat(x, 1250, 1900)); }), (E) => (E.night ? 0 : 1.6), 0.14, 0.6],
  tit: [() => make(2.0, (x) => { for (let k = 0; k < 4; k++) { const t = k * 0.46; note(x, t, 0.07, [[0, 6400], [1, 6100]]); note(x, t + 0.1, 0.07, [[0, 6400], [1, 6100]]); note(x, t + 0.2, 0.17, [[0, 4300], [1, 4050]], 0.9); } }), (E) => (E.night || E.season === 'winter' ? 0 : 2.2 * E.wood), 0.07, 0.3],
  warbler: [() => make(2.0, (x) => { note(x, 0, 1.05, [[0, 1750], [1, 1780]], 0.8, { at: 0.5, rl: 0.04 }); note(x, 1.12, 0.09, [[0, 2300], [1, 3700]]); note(x, 1.25, 0.12, [[0, 4400], [1, 2700]]); note(x, 1.42, 0.26, [[0, 3300], [0.4, 2500], [1, 1900]], 0.9); }), (E) => (E.night || !warm(E) ? 0 : 2.4 * wild(E) * (1 - 0.5 * E.high) * (1 - smooth(E.y, 2300, 2500))), 0.10, 0.4],
  cuckoo: [() => make(4.6, (x) => { for (let k = 0; k < 4; k++) { note(x, k * 1.15, 0.15, [[0, 700], [1, 680]], 1, { h: [1, 0.12], at: 0.03, rl: 0.06 }); note(x, k * 1.15 + 0.3, 0.26, [[0, 560], [1, 545]], 0.9, { h: [1, 0.12], at: 0.04, rl: 0.1 }); } }), (E) => (E.night || !warm(E) ? 0 : 1.6 * wild(E) * smooth(E.y, 500, 900) * (1 - smooth(E.y, 2000, 2400))), 0.11, 0.8],
  lcuckoo: [() => make(3.0, (x) => { for (let q = 0; q < 2; q++) [[0, 1900], [0.17, 2350], [0.33, 2600], [0.46, 2250], [0.60, 1900], [0.74, 1700]].forEach(([t, f], k) => note(x, q * 1.5 + t, k === 5 ? 0.2 : 0.1, [[0, f * 0.95], [0.4, f * 1.06], [1, f * 0.93]], 1, { h: [1, 0.2] })); }), (E) => (warm(E) ? 0.7 * wild(E) * E.wood : 0), 0.09, 0.7],
  kite: [() => make(3.2, (x) => { note(x, 0, 1.0, [[0, 2500], [0.3, 3300], [1, 2700]], 1, { h: [1, 0.15], at: 0.12, rl: 0.05 }); note(x, 1.05, 1.5, [[0, 2900], [1, 2100]], 0.85, { h: [1, 0.15], vib: [9, 0.09], at: 0.04, rl: 0.6 }); }), (E) => (E.night || E.wet ? 0 : 1.2 * wild(E) * (1 - smooth(E.y, 1700, 2200))), 0.08, 0.7],
  turtledove: [() => make(4.8, (x) => { for (let k = 0; k < 3; k++) [[0, 0.16, 430], [0.24, 0.16, 430], [0.52, 0.3, 520], [0.95, 0.34, 470]].forEach(([t, d, f]) => note(x, k * 1.55 + t, d, [[0, f * 0.95], [0.5, f], [1, f * 0.93]], 1, { h: [1, 0.15], br: 0.05, at: 0.05, rl: 0.08 })); }), (E) => (E.night || E.season === 'winter' || E.y > 1200 ? 0 : 1.2), 0.13, 0.6],
  skylark: [() => make(4.0, (x) => { for (let t = 0; t < 3.8; t += rr(0.06, 0.12)) { const f = rr(2800, 5600); note(x, t, 0.06, [[0, f], [1, f * rr(0.75, 1.3)]], rr(0.5, 1)); } }), (E) => (E.night || !warm(E) || E.wet ? 0 : 2 * E.field), 0.055, 0.6],
  ptarmigan: [() => make(1.7, (x) => { for (let k = 0; k < 2; k++) note(x, k * 0.8, 0.6, [[0, 520], [1, 400]], 1, { h: RICH, br: 0.4, am: [19, 0.95], at: 0.04, rl: 0.12 }); x.set(throat(x, 1000, 1700)); }), (E) => (E.night ? 0 : 1.8 * smooth(E.y, 2250, 2400)), 0.10, 0.4],
  minmin: [() => make(4.6, (x) => { const f = 4100, o = (k) => ({ h: [1, 0.3], am: [115 + k, 0.8], at: 0.06, rl: 0.05 }); note(x, 0, 0.7, [[0, f * 0.94], [1, f]], 0.7, o(0)); for (let k = 0; k < 6; k++) note(x, 0.75 + k * 0.42, 0.38, [[0, f * 0.95], [0.4, f * 1.03], [1, f * 0.97]], 1, o(k)); note(x, 3.3, 1.2, [[0, f], [1, f * 0.82]], 0.8, { ...o(0), rl: 0.8 }); }), (E) => (E.season === 'summer' && !E.night && !E.wet && !E.dusk ? 2 * (1 - smooth(E.y, 800, 1100)) : 0), 0.05, 0.5],
  higurashi: [() => make(4.4, (x) => { for (let t = 0, k = 0; t < 4.1; k++) { note(x, t, 0.10, [[0, 4500], [0.3, 4650], [1, 4350 - k * 8]], Math.min(1, k / 5, (4.3 - t) / 1.8), { h: [1, 0.12], am: [48, 0.35], rl: 0.05 }); t += 0.17 - 0.0022 * k; } }), (E) => (E.season === 'summer' && E.dusk && !E.wet ? 6 * E.wood * (1 - smooth(E.y, 1200, 1600)) : 0), 0.055, 0.7],
  owl: [() => make(3.2, (x) => { [[0, 0.32], [0.5, 0.3], [1.55, 0.16], [1.78, 0.16], [2.02, 0.75]].forEach(([t, d]) => note(x, t, d, [[0, 330], [0.3, 385], [1, 340]], 1, { h: [1, 0.18, 0.06], br: 0.04, at: 0.05, rl: 0.1 })); }), (E) => (E.night && !E.wet ? 2.6 * E.wood * wild(E) : 0), 0.13, 0.7],
  nightjar: [() => make(2.4, (x) => { for (let k = 0; k < 13; k++) note(x, k * 0.175, 0.085, [[0, 1900], [0.4, 2300], [1, 1500]], 1 - Math.abs(k - 6) * 0.05, { h: [1, 0.35, 0.1] }); }), (E) => (E.night && warm(E) && !E.wet ? 1.3 * E.wood : 0), 0.07, 0.7],
  stag: [() => make(3.2, (x) => { note(x, 0, 1.1, [[0, 700], [0.35, 1550], [1, 1450]], 0.9, { h: [1, 0.6, 0.35, 0.15], at: 0.15, rl: 0.1 }); note(x, 1.12, 1.7, [[0, 1450], [0.4, 1900], [1, 850]], 1, { h: [1, 0.5, 0.3, 0.12], at: 0.05, rl: 0.6 }); }), (E) => (E.night && E.season === 'autumn' ? 1.8 * wild(E) * smooth(E.y, 700, 850) * (1 - smooth(E.y, 1900, 2300)) : 0), 0.10, 0.9],
  cow: [() => make(2.2, (x) => { note(x, 0, 1.9, [[0, 125], [0.3, 175], [1, 130]], 1, { h: RICH, br: 0.12, at: 0.25, rl: 0.5 }); x.set(throat(x, 380, 820)); }), (E) => (E.night || E.season === 'winter' || E.y > 2200 ? 0 : 1.4 * E.meadow), 0.13, 0.6],
  dog: [() => make(1.9, (x) => { for (let k = 0, t = 0; k < 4; k++, t += rr(0.32, 0.55)) note(x, t, 0.17, [[0, 420], [0.25, 620], [1, 330]], rr(0.7, 1), { h: RICH, br: 0.5, at: 0.015, rl: 0.09 }); x.set(throat(x, 900, 1700)); }), (E) => 0.9 * E.town, 0.09, 0.9],
  carpass: [() => { const x = noise(5), y = band(x, 420, 0.6), z = band(x, 1500, 0.7); for (let i = 0; i < x.length; i++) { const t = i / SR - 2.3, e = 1 / (1 + (t / 0.55) ** 2) * Math.min(1, i / SR / 0.8, (x.length - i) / SR / 0.8); y[i] = (y[i] + 0.35 * z[i]) * e; } return y; }, (E) => (E.night ? 2 : 4) * smooth(E.town, 0.25, 0.8), 0.13, 0.75],
  bell: [() => make(9, (x) => { for (const [f, a, d] of [[118, 1, 5], [119.1, 0.7, 5], [236, 0.55, 3.5], [311, 0.6, 2.4], [418, 0.3, 1.5], [640, 0.2, 0.7], [905, 0.12, 0.35]]) for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] += a * Math.sin(TAU * f * t) * Math.exp(-t / d * 1.8) * Math.min(1, t / 0.006, 9 - t); } }), (E) => (E.temple && !E.night ? 1.3 : 0), 0.17, 0.5],
};
// 近くに出てきた動物の声（種類の id → 上の音）
const VOICE = { sparrow: 'sparrow', hiyodori: 'hiyodori', crow: 'crow', tit: 'tit', warbler: 'warbler', cuckoo: 'cuckoo', lcuckoo: 'lcuckoo', kite: 'kite', turtledove: 'turtledove', pigeon: 'turtledove', skylark: 'skylark', ptarmigan: 'ptarmigan', raicho: 'ptarmigan', owl: 'owl', nightjar: 'nightjar', stag: 'stag', cow: 'cow', minmin: 'minmin', higurashi: 'higurashi' };

// 羽ばたき：1回の羽ばたき = 短い「バサッ」。hz = 1秒の回数、n = 羽数、big = 大きな鳥（低く重い）
export function flapWave(hz, n, big, sec = 1.6) {
  const x = new Float32Array(Math.round(sec * SR)), src = noise(sec); for (let b = 0; b < n; b++) { const f = hz * rr(0.9, 1.1), a = 1 / Math.sqrt(n); for (let t = R() * 0.25; t < sec - 0.12; t += 1 / f * rr(0.94, 1.06)) { const i0 = Math.round(t * SR), L = Math.round(Math.min(0.09, 0.62 / f) * SR), e = a * Math.exp(-t / (sec * 0.45)); for (let i = 0; i < L; i++) x[i0 + i] += src[i0 + i] * e * Math.sin(Math.PI * i / L) ** 2; } }
  return peak(add(band(x, big ? 420 : 1000, 0.7), band(x, big ? 1300 : 2900, 0.8), 0.5));
}

export class Ambience {
  constructor(ctx, course) { this.ctx = ctx; this.course = course; this.vol = 1; this.beds = {}; this.bufs = {}; this.E = null; this.wait = 1.5; this.gust = 0; this.gustT = 0; this.t = 0; this.look = 9; this.seen = new WeakMap(); this.log = [];
    this.out = ctx.createGain(); this.out.gain.value = 0; this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 12000; this.lp.connect(this.out);
    // 川と池の場所：形の角の点（80m おき）
    const D = course.data, W = this.water = [], got = new Set(), put = (x, z) => { const k = `${Math.round(x / 80)},${Math.round(z / 80)}`; if (!got.has(k)) { got.add(k); W.push(x, z); } };
    for (const p of D.river || []) put(p[0], p[2]); this.still = W.length; // ここまでは流れる水
    this.temple = (D.bld || []).filter((b) => b[1] >= 9001 && b[1] <= 9003).slice(0, 8).map((b) => [b[2], b[3]]);
  }
  connect(to) { this.out.disconnect(); this.out.connect(to); }
  buffer(key, fn) { if (this.bufs[key]) return this.bufs[key]; const x = fn(), b = this.ctx.createBuffer(1, x.length, SR); b.getChannelData(0).set(x); return this.bufs[key] = b; }
  // その場所の様子。sky = { season, night, dusk, wet, snow }
  scene(P, sky) {
    const c = this.course, D = c.data, x = P.x, z = P.z, y = P.y, pads = !!c.pads, town = pads ? 0.35 : clamp01((c.townAt(x, z) - 5) / 18); let wood = 0, field = 0, open = 0;
    for (const [a, b] of [[0, 0], [35, 0], [-35, 0], [0, 35], [0, -35]]) { const v = c.vegAt(x + a, z + b); if (v === 1 || v === 2) wood += 0.2; else if (v === 0) wood += 0.12; else if (v === 3) field += 0.2; else open += 0.2; }
    if (pads) wood = field = open = 0; const line = D.cover ? 1 - smooth(y, 2350, 2500) : D.alpine ? 1 - 0.7 * smooth(y, 1900, 2150) : 1; wood *= line * (1 - 0.7 * town); field *= 1 - town;
    let w = 1e9; for (let i = 0; i < this.still * 1; i += 2) w = Math.min(w, (this.water[i] - x) ** 2 + (this.water[i + 1] - z) ** 2); w = Math.sqrt(w);
    let tp = 1e9; for (const [a, b] of this.temple) tp = Math.min(tp, Math.hypot(a - x, b - z));
    return { ...sky, y, town, wood, field, meadow: D.meadow ? open : 0, pads, high: smooth(y, 1100, 2500), water: 1 - smooth(w, 40, 260), temple: tp < 700 };
  }
  // o = { pos 聞く場所, sky, roofed トンネル・洞門の中, speed 車の速さ m/s（メニューでは 0）, inside 車の中, menu }
  update(dt, o) {
    const ctx = this.ctx, t = ctx.currentTime; this.t += dt; if ((this.look += dt) > 0.5) { this.look = 0; this.E = this.scene(o.pos, o.sky); } const E = this.E;
    // 走っている間は、風とタイヤの音にまぎれるので小さくする。車の中ではこもる
    const near = 1 / (1 + (o.speed / 13) ** 2), g = this.vol * (o.roofed ? 0.05 : 1) * (o.inside ? 0.55 : 1) * (0.25 + 0.75 * near); this.out.gain.setTargetAtTime(g, t, 0.4);
    this.lp.frequency.setTargetAtTime(o.inside ? 2600 : 11500, t, 0.2);
    // 時々、風が渡って森がざわめく
    if ((this.gustT -= dt) < 0) { this.gustT = this.gustTo ? rr(6, 16) : rr(3, 7); this.gustTo = this.gustTo ? 0 : rr(0.5, 1); } this.gust += (this.gustTo - this.gust) * (1 - Math.exp(-dt / 1.8));
    for (const k in BEDS) this.bed(k, Math.max(0, LEVEL[k](E)) * (k === 'leaves' ? 0.45 + 2.2 * this.gust : k === 'air' ? 0.8 + 0.7 * this.gust : 1), t);
    if ((this.wait -= dt) < 0) { this.wait = rr(2.5, 9) * (E.night ? 1.5 : 1) * (E.wet || E.season === 'winter' ? 1.7 : 1); if (!o.roofed && near > 0.12) this.pick(E); }
  }
  // メニューの間に、これから使う音を1つずつ作っておく（走り出してから作ると、その1コマが少し遅れる）
  prep() {
    if (this.todo?.length === 0 || (this.prepT = (this.prepT || 0) + 1) % 6) return;
    this.todo ||= [...Object.keys(BEDS).map((k) => [k, BEDS[k]]), ...Object.keys(CALLS).filter((k) => k !== 'bell' || this.temple.length).map((k) => ['c_' + k, () => peak(CALLS[k][0]())]), ...[0, 1].flatMap((g) => [0, 1].map((m) => [`f${g}${m}`, () => flapWave(g ? 5.5 : 13, m ? 4 : 1, g)]))];
    while (this.todo.length) { const [k, fn] = this.todo.shift(); if (!this.bufs[k]) { this.buffer(k, fn); return; } }
  }
  bed(k, v, t) {
    let b = this.beds[k]; if (v < 0.004) { if (b) { b.g.gain.setTargetAtTime(0, t, 0.5); if ((b.off ??= t) + 3 < t) { b.s.forEach((s) => { s.stop(); s.disconnect(); }); b.g.disconnect(); delete this.beds[k]; } } return; }
    if (!b) { // 左右で、輪の違う所から流して広がりを出す
      const ctx = this.ctx, buf = this.buffer(k, BEDS[k]), g = ctx.createGain(), m = ctx.createChannelMerger(2); g.gain.value = 0; m.connect(g).connect(this.lp);
      b = this.beds[k] = { g, s: [0, 1].map((c) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(m, 0, c); s.start(0, c * LOOP * 0.47); return s; }) };
    }
    b.off = undefined; b.g.gain.setTargetAtTime(v, t, 0.8);
  }
  pick(E) { const L = Object.entries(CALLS).map(([k, c]) => [k, Math.max(0, c[1](E))]).filter((q) => q[1] > 0 && q[0] !== this.last); let s = L.reduce((a, q) => a + q[1], 0) * R(); if (s <= 0) return; for (const [k, w] of L) if ((s -= w) <= 0) { this.last = k; this.call(k, rr(0.55, 1), rr(-0.8, 0.8)); return; } }
  play(buf, v, pan, hz, rate = 1) { const ctx = this.ctx, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = buf; s.playbackRate.value = rate; f.type = 'lowpass'; f.frequency.value = hz; g.gain.value = v; p.pan.value = Math.max(-1, Math.min(1, pan)); s.connect(f).connect(g).connect(p).connect(this.lp); s.start(); s.onended = () => p.disconnect(); }
  call(k, v, pan) { const c = CALLS[k]; this.log.push(k); if (this.log.length > 60) this.log.shift(); this.play(this.buffer('c_' + k, () => peak(c[0]())), c[2] * v, pan, 9500 - 6500 * c[3] + (k === 'minmin' || k === 'higurashi' ? 3000 : 0), rr(0.95, 1.05)); }
  // 出ている動物：L = 記録、t = その時計。飛び立った時・頭の上を横切る時に羽ばたき、近くで1回だけ声
  animals(L, t, cam, right, info) {
    for (const e of L) {
      const S = info(e); if (!S || t < e.t0 || e.te !== null && t > e.te) continue; let m = this.seen.get(e); if (!m || t < m.t) this.seen.set(e, m = { t }); const from = m.t; m.t = t; if (t - from > 1) continue; // 巻き戻し・早送りでとんだ所では鳴らさない
      const T = t - e.t0, px = e.x + (S.pass ? e.dx * e.V * T : 0), pz = e.z + (S.pass ? e.dz * e.V * T : 0), dx = px - cam.x, dz = pz - cam.z, d = Math.hypot(dx, dz, e.y - cam.y), pan = (dx * right.x + dz * right.z) / Math.max(6, d), v = 1 / (1 + (d / 16) ** 1.5);
      if (S.bird && !m.flap && d < 60 && (S.pass ? d < 26 : e.t1 !== null && from < e.t1 + 0.1 && t >= e.t1)) { m.flap = 1; const n = Math.min(5, e.n), big = S.big; this.log.push('flap'); this.play(this.buffer(`f${big ? 1 : 0}${n > 1 ? 1 : 0}`, () => flapWave(big ? 5.5 : 13, n > 1 ? 4 : 1, big)), 0.55 * v * (S.silent ? 0 : 1), pan, 9000, rr(0.92, 1.08)); }
      if (!m.cry && VOICE[S.id] && d < 75) { m.cry = 1; if (R() < 0.7) this.call(VOICE[S.id], 1.6 * Math.max(0.35, v), pan); }
    }
  }
}
