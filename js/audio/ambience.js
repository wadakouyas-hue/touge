// 環境音（v0.157、yas 2026-12-30「タウンノイズ（街だけ）、山では空気の音・森のざわめき・動物の鳴き声・羽ばたき。メニュー全体でも」）
//   録音素材は使わず、全部その場で計算して作る。大きさ・割合・鳴く時期・音色はすべて Claude が決めた値 [推]
//   ・続く音 BEDS（空気・森・街・川・虫など）：約6秒の輪を1回だけ作り、くり返し流す。聞こえない物は再生を止める＝計算 0
//   ・時々の音 CALLS（鳥・けもの・鐘・通る車など）：初めて鳴る時に作って覚えておく
//   場所の様子 scene() は1秒に2回だけ調べる
import { SR, LOOP, TAU, clamp01, smooth, R, rr, band, noise, norm, peak, loop, LEN, swell, mul, add, note, make, throat, RICH } from './synth.js';
import { BEDS2, LEVEL2, CALLS2, VOICE2 } from './ambmore.js';

// ---- 続く音 ----
export const BEDS = {
  // 空気：低くやわらかい風。高い所ほど大きい
  air: () => loop(norm(add(mul(band(noise(LEN), 260, 0.6, 'lp'), swell(LEN * SR, 1.3, 0.85)), mul(band(noise(LEN), 620, 0.9), swell(LEN * SR, 0.9, 0.75)), 0.35), 0.1)),
  // 森のざわめき：やわらかい「サワサワ」。v0.157 は葉の音の粒がいきなり大きく始まり、走行中は割れた音のように聞こえた（yas 2026-12-31）
  //   → 粒は必ずなめらかに大きく・小さくし（山なりの形）、強弱は控えめ、高い音を減らす
  leaves: () => { const n = Math.round(LEN * SR), g = new Float32Array(n); for (let k = 0; k < 260; k++) { const m = Math.round(rr(0.09, 0.30) * SR), i = Math.floor(R() * (n - m)), a = rr(0.3, 1); for (let j = 0; j < m; j++) g[i + j] += a * Math.sin(Math.PI * j / m) ** 2; } let av = 0; for (const v of g) av += v / n; const w = swell(n, 1.4, 0.88), x = add(band(band(noise(LEN), 700, 0.6, 'hp'), 3000, 0.6, 'lp'), band(noise(LEN), 420, 0.7), 0.5); for (let i = 0; i < n; i++) x[i] *= (0.65 + 0.35 * Math.min(1.8, g[i] / av)) * w[i]; return loop(norm(x, 0.1)); },
  // 街のざわめき：遠くの道の車の音と、かすかなうなり
  town: () => loop(norm(add(add(mul(band(noise(LEN), 170, 0.7, 'lp'), swell(LEN * SR, 1.6, 0.5)), mul(band(noise(LEN), 480, 0.8), swell(LEN * SR, 1.1, 0.3)), 0.5), band(noise(LEN), 1300, 0.7), 0.1), 0.1)),
  // 川の流れ：水の音と、小さな泡のはじける音
  stream: () => { const n = Math.round(LEN * SR), x = mul(band(noise(LEN), 1500, 0.5), swell(n, 0.25, 0.7)); norm(x, 0.1); for (let k = 0; k < 420; k++) note(x, R() * (LEN - 0.1), rr(0.02, 0.06), [[0, rr(420, 1500)], [1, rr(700, 2300)]], 0.13 * R(), { at: 0.004, rl: 0.02 }); return loop(norm(x, 0.1)); },
  // 夏の昼のセミ（アブラゼミの「ジリジリ」、数匹）
  cicada: () => { const n = Math.round(LEN * SR), x = new Float32Array(n); for (let k = 0; k < 3; k++) { const y = band(noise(LEN), 5200 + k * 420, 5), w = swell(n, 1.7, 0.25), hz = 88 + k * 9; for (let i = 0; i < n; i++) x[i] += y[i] * w[i] * (0.35 + 0.65 * Math.abs(Math.sin(Math.PI * hz * i / SR))); } return loop(norm(x, 0.1)); },
  // 秋の夜の虫（コオロギの「コロコロ」とスズムシの「リーン」）
  crickets: () => make(LOOP, (x) => { const W = (t, ...a) => note(x, t % (LOOP - 0.8), ...a); for (let k = 0; k < 3; k++) for (let t = R(); t < LOOP - 0.8; t += rr(0.55, 0.8)) for (let j = 0; j < 4; j++) W(t + j * 0.058, 0.045, [[0, 3700 + k * 330], [1, 3560 + k * 330]], 0.4 / (k + 1), { at: 0.008, rl: 0.02 }); for (let t = 0.4; t < LOOP - 0.8; t += 1.25) W(t, 0.75, [[0, 4250], [1, 4250]], 0.35, { am: [24, 0.75], at: 0.12, rl: 0.3 }); norm(x, 0.07); }),
  // 春〜夏の夜・雨の田のカエル
  ...BEDS2,
  frogs: () => make(LOOP, (x) => { for (let k = 0; k < 6; k++) { const f = rr(1500, 2600), gap = rr(0.28, 0.42), a = rr(0.25, 1); for (let t = R(); t < LOOP - 0.3; t += gap * rr(0.92, 1.08)) if (Math.sin(t * 1.1 + k) > -0.6) note(x, t, 0.13, [[0, f * 0.9], [1, f]], a, { h: [1, 0.5, 0.3], am: [62, 0.95], at: 0.015, rl: 0.04 }); } norm(x, 0.07); }),
};
// 続く音の大きさ（その場所の様子から。1 = 輪のままの大きさ。輪は RMS 0.07〜0.1）
export const LEVEL = {
  ...LEVEL2,
  air: (E) => 0.12 + 0.24 * E.high + 0.06 * E.wood - 0.06 * E.town, leaves: (E) => (E.season === 'winter' ? 0.3 : E.season === 'autumn' ? 0.8 : 1) * 0.17 * E.wood * (1 - 0.7 * E.pine), town: (E) => 0.34 * E.town * (E.night ? 0.6 : 1), stream: (E) => 0.26 * E.water,
  cicada: (E) => (E.season === 'summer' && !E.night && !E.wet ? 0.13 * E.wood * (1 - smooth(E.y, 900, 1400)) : 0),
  crickets: (E) => (E.season === 'autumn' && E.night && !E.wet ? 0.20 * (1 - 0.6 * E.town) * (1 - smooth(E.y, 1300, 1900)) : 0),
  frogs: (E) => ((E.season === 'spring' || E.season === 'summer') && (E.night || E.wet) ? 0.17 * Math.max(E.field, 0.7 * E.water) * (1 - smooth(E.y, 900, 1300)) : 0),
};

// ---- 時々の音 ---- [作り方, 出やすさ(E), 大きさ, 遠さ 0 近い〜1 遠い, こもらせない Hz]。v0.162 で足した物は ambmore.js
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
  ...CALLS2,
  bell: [() => make(9, (x) => { for (const [f, a, d] of [[118, 1, 5], [119.1, 0.7, 5], [236, 0.55, 3.5], [311, 0.6, 2.4], [418, 0.3, 1.5], [640, 0.2, 0.7], [905, 0.12, 0.35]]) for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] += a * Math.sin(TAU * f * t) * Math.exp(-t / d * 1.8) * Math.min(1, t / 0.006, 9 - t); } }), (E) => (E.temple && !E.night ? 1.3 : 0), 0.17, 0.5],
};
// 近くに出てきた動物の声（種類の id → 上の音）
const VOICE = { ...VOICE2, sparrow: 'sparrow', hiyodori: 'hiyodori', crow: 'crow', tit: 'tit', warbler: 'warbler', cuckoo: 'cuckoo', lcuckoo: 'lcuckoo', kite: 'kite', turtledove: 'turtledove', pigeon: 'turtledove', skylark: 'skylark', ptarmigan: 'ptarmigan', raicho: 'ptarmigan', owl: 'owl', nightjar: 'nightjar', stag: 'stag', cow: 'cow', minmin: 'minmin', higurashi: 'higurashi' };

// 羽ばたき：1回の羽ばたき = 短い「バサッ」。hz = 1秒の回数、n = 羽数、big = 大きな鳥（低く重い）
export function flapWave(hz, n, big, sec = 1.6) {
  const x = new Float32Array(Math.round(sec * SR)), src = noise(sec); for (let b = 0; b < n; b++) { const f = hz * rr(0.9, 1.1), a = 1 / Math.sqrt(n); for (let t = R() * 0.25; t < sec - 0.12; t += 1 / f * rr(0.94, 1.06)) { const i0 = Math.round(t * SR), L = Math.round(Math.min(0.09, 0.62 / f) * SR), e = a * Math.exp(-t / (sec * 0.45)); for (let i = 0; i < L; i++) x[i0 + i] += src[i0 + i] * e * Math.sin(Math.PI * i / L) ** 2; } }
  return peak(add(band(x, big ? 420 : 1000, 0.7), band(x, big ? 1300 : 2900, 0.8), 0.5));
}

// 風で鳴る音（v0.168、yas 2026-12-31「その日の風の強さとざわめきが合うように」）。[風が無い時の大きさ, 風が強い時に足す分, 効き方の曲がり] [推]
//   今この瞬間の風 u 1つだけから、全部の大きさを決める。輪の中には強弱を入れない（入れると、風の無い日も吹いているように聞こえる）
const WINDY = { leaves: [0.006, 0.95, 1.6], air: [0.09, 0.85, 1.3], pines: [0.03, 0.85, 1.45], grass: [0.03, 0.85, 1.45], ridge: [0.03, 0.85, 1.45] };
const blow = (k, u) => { const [a, b, c] = WINDY[k]; return a + b * u ** c; };
const GUSTY = { gust: 1, creak: 1, dryleaves: 1, whistlewind: 1, windbell: 1 }; // 風のある日ほど出やすい、時々の音
// 全体の大きさ（yas 2026-12-31「今の70%を標準に」。設定のつまみ 1 = これ）
//   走り始めた後は、v0.166 までの 1.2倍（yas 同日「今より20%ぐらい大きく」）。止まっている時の 0.7 から、時速35km あたりまでになめらかに移る
const BASE = 0.7, RUN = 1.2;
// その日の風 w（0 = ほぼ無風〜1 = 強い。climate.js の rollWind）[推]
const oft = (k, E) => Math.max(0, CALLS[k][1](E)) * (GUSTY[k] ? 0.03 + 1.85 * (E.wind ?? 0.4) : 1);
export class Ambience {
  constructor(ctx, course) { this.ctx = ctx; this.course = course; this.vol = 1; this.beds = {}; this.bufs = {}; this.E = null; this.wait = 1.5; this.gust = 0; this.gustT = 0; this.t = 0; this.look = 9; this.last = []; this.seen = new WeakMap(); this.log = [];
    this.out = ctx.createGain(); this.out.gain.value = 0; this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 12000; this.lp.connect(this.out);
    // 川と池の場所：形の角の点（80m おき）
    const D = course.data, W = this.water = [], got = new Set(), put = (x, z) => { const k = `${Math.round(x / 80)},${Math.round(z / 80)}`; if (!got.has(k)) { got.add(k); W.push(x, z); } };
    for (const p of D.river || []) put(p[0], p[2]); this.still = W.length; // ここまでは流れる水
    this.temple = (D.bld || []).filter((b) => b[1] >= 9001 && b[1] <= 9003).slice(0, 8).map((b) => [b[2], b[3]]);
  }
  // 空模様が変わった時（v0.167、yas）：場所の様子をすぐ調べ直し、前の空の鳴き声は消して、新しい空の音をすぐ鳴らす
  change() { const t = this.ctx.currentTime, g = this.voice; if (g) { g.gain.setTargetAtTime(0, t, 0.15); setTimeout(() => g.disconnect(), 1200); } this.voice = null; this.look = 9; this.fast = 2.5; this.last = []; this.wait = 0.9; this.gust = this.gustTo = 0; this.gustT = rr(1.5, 4); }
  connect(to) { this.out.disconnect(); this.out.connect(to); }
  buffer(key, fn) { if (this.bufs[key]) return this.bufs[key]; const x = fn(), b = this.ctx.createBuffer(1, x.length, SR); b.getChannelData(0).set(x); return this.bufs[key] = b; }
  // その場所の様子。sky = { season, night, dusk, wet, snow }
  scene(P, sky) {
    const c = this.course, D = c.data, x = P.x, z = P.z, y = P.y, pads = !!c.pads, town = pads ? 0.35 : clamp01((c.townAt(x, z) - 5) / 18); let pine = 0, wood = 0, field = 0, open = 0;
    for (const [a, b] of [[0, 0], [35, 0], [-35, 0], [0, 35], [0, -35]]) { const v = c.vegAt(x + a, z + b); if (v === 2) pine += 0.2; if (v === 1 || v === 2) wood += 0.2; else if (v === 0) wood += 0.12; else if (v === 3) field += 0.2; else open += 0.2; }
    if (pads) wood = field = open = 0; const line = D.cover ? 1 - smooth(y, 2350, 2500) : D.alpine ? 1 - 0.7 * smooth(y, 1900, 2150) : 1; wood *= line * (1 - 0.7 * town); field *= 1 - town;
    let w = 1e9; for (let i = 0; i < this.still * 1; i += 2) w = Math.min(w, (this.water[i] - x) ** 2 + (this.water[i + 1] - z) ** 2); w = Math.sqrt(w);
    let tp = 1e9; for (const [a, b] of this.temple) tp = Math.min(tp, Math.hypot(a - x, b - z));
    return { ...sky, y, town, pine: smooth(y, 1500, 2000) * 0.5 + pine * 0.5, wood, field, meadow: D.meadow ? open : 0, pads, high: smooth(y, 1100, 2500), water: 1 - smooth(w, 40, 260), temple: tp < 700 };
  }
  // o = { pos 聞く場所, sky, roofed トンネル・洞門の中, speed 車の速さ m/s（メニューでは 0）, inside 車の中, menu }
  update(dt, o) {
    const ctx = this.ctx, t = ctx.currentTime; this.t += dt; if ((this.look += dt) > 0.5) { this.look = 0; this.E = this.scene(o.pos, o.sky); } const E = this.E;
    // 走っている間は小さくする（yas 2026-12-31。止まっている時の、時速35km で約6割・80km で約3分の1）。車の中ではこもる
    const near = 1 / (1 + (o.speed / 9.5) ** 2), g = (BASE + (RUN - BASE) * Math.min(1, 1.6 * (1 - near))) * this.vol * (o.roofed ? 0.05 : 1) * (o.inside ? 0.55 : 1) * (0.2 + 0.8 * near) * (o.quiet ?? 1); this.out.gain.setTargetAtTime(g, t, 0.4);
    this.lp.frequency.setTargetAtTime(o.inside ? 2600 : 11500, t, 0.2);
    // 時々、風が渡って森がざわめく
    //   u = 今の風。その日の強さ W ×（ゆっくりした強弱 ＋ 時々渡る風 gust）。穏やかな日は、弱く、たまにしか吹かない
    const W = E.wind ?? 0.4; if (this.fast > 0) this.fast -= dt;
    if ((this.gustT -= dt) < 0) { this.gustT = this.gustTo ? rr(6, 16) + (1 - W) * rr(6, 22) : rr(3, 7); this.gustTo = this.gustTo ? 0 : rr(0.45, 1); } this.gust += (this.gustTo - this.gust) * (1 - Math.exp(-dt / 1.8));
    const u = this.u = (0.04 + 0.96 * W) * (0.62 + 0.13 * Math.sin(this.t / 1.9) + 0.13 * Math.sin(this.t / 3.1 + 1) + 0.95 * this.gust * (0.4 + 0.6 * near));
    for (const k in BEDS) this.bed(k, Math.max(0, LEVEL[k](E)) * (WINDY[k] ? blow(k, u) * (k === 'leaves' ? 0.7 + 0.3 * near : 1) : 1), t);
    if ((this.wait -= dt) < 0) { this.wait = rr(2.2, 7.5) * (E.night ? 1.5 : 1) * (E.wet || E.season === 'winter' ? 1.7 : 1); if (!o.roofed && near > 0.10) this.pick(E); }
  }
  // メニューの間に、これから使う音を1つずつ作っておく（走り出してから作ると、その1コマが少し遅れる）
  //   作るのは、このコースで今の季節・時刻に出る物だけ。使わない物は捨てる（種類が増えても、覚えておく量を増やさないため）
  prep() {
    const sky = this.E && `${this.E.season}${this.E.night}${this.E.dusk}${this.E.wet}`; if (!sky) return;
    if (sky !== this.prepSky) {
      this.prepSky = sky; const c = this.course, n = c.px.length, S = []; for (let j = 0; j < 14; j++) { const i = Math.floor((j + 0.5) / 14 * n); S.push(this.scene({ x: c.px[i], y: c.py[i], z: c.pz[i] }, { season: this.E.season, night: this.E.night, dusk: this.E.dusk, wet: this.E.wet, wind: this.E.wind })); }
      const want = {}; for (const k in BEDS) if (S.some((E) => LEVEL[k](E) >= 0.004)) want[k] = BEDS[k]; for (const k in CALLS) if (S.some((E) => oft(k, E) > 0.05)) want['c_' + k] = () => peak(CALLS[k][0]());
      for (const g of [0, 1]) for (const m of [0, 1]) want[`f${g}${m}`] = () => flapWave(g ? 5.5 : 13, m ? 4 : 1, g);
      for (const k in this.bufs) if (!want[k] && !this.beds[k]) delete this.bufs[k]; this.todo = Object.entries(want);
    }
    if (!this.todo.length || (this.prepT = (this.prepT || 0) + 1) % 6) return;
    while (this.todo.length) { const [k, fn] = this.todo.shift(); if (!this.bufs[k]) { this.buffer(k, fn); return; } }
  }
  bed(k, v, t) {
    let b = this.beds[k]; if (v < 0.004) { if (b) { b.g.gain.setTargetAtTime(0, t, this.fast > 0 ? 0.25 : 0.5); if ((b.off ??= t) + 3 < t) { b.s.forEach((s) => { s.stop(); s.disconnect(); }); b.g.disconnect(); delete this.beds[k]; } } return; }
    if (!b) { // 左右で、輪の違う所から流して広がりを出す
      const ctx = this.ctx, buf = this.buffer(k, BEDS[k]), g = ctx.createGain(), m = ctx.createChannelMerger(2); g.gain.value = 0; m.connect(g).connect(this.lp);
      b = this.beds[k] = { g, s: [0, 1].map((c) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(m, 0, c); s.start(0, c * LOOP * 0.47); return s; }) };
    }
    b.off = undefined; b.g.gain.setTargetAtTime(v, t, this.fast > 0 ? 0.35 : 0.8);
    // 弱い風は低くゆっくり、強い風は細かく速くざわめく（流す速さを変えるだけ＝計算は増えない）
    if (WINDY[k]) { const r = 0.84 + 0.22 * Math.min(1.3, this.u); if (Math.abs(r - (b.r || 0)) > 0.02) { for (const s of b.s) s.playbackRate.setTargetAtTime(r, t, b.r ? 0.8 : 0.01); b.r = r; } }
  }
  pick(E) { const L = Object.keys(CALLS).map((k) => [k, oft(k, E)]).filter((q) => q[1] > 0 && !this.last.includes(q[0])); let s = L.reduce((a, q) => a + q[1], 0) * R(); if (s <= 0) return; for (const [k, w] of L) if ((s -= w) <= 0) { this.last = [k, ...this.last].slice(0, Math.min(3, L.length >> 1)); this.call(k, rr(0.55, 1), rr(-0.8, 0.8)); return; } }
  play(buf, v, pan, hz, rate = 1) { const ctx = this.ctx, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = buf; s.playbackRate.value = rate; f.type = 'lowpass'; f.frequency.value = hz; g.gain.value = v; p.pan.value = Math.max(-1, Math.min(1, pan)); s.connect(f).connect(g).connect(p).connect(this.voice ||= this.newVoice()); s.start(); s.onended = () => p.disconnect(); }
  newVoice() { const g = this.ctx.createGain(); g.connect(this.lp); return g; }
  call(k, v, pan) { const c = CALLS[k]; this.log.push(k); if (this.log.length > 60) this.log.shift(); this.play(this.buffer('c_' + k, () => peak(c[0]())), c[2] * v, pan, 9500 - 6500 * c[3] + (c[4] || (k === 'minmin' || k === 'higurashi' ? 3000 : 0)), rr(0.95, 1.05)); }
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
