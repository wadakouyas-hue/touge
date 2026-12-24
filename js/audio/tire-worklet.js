// タイヤの鳴き（スキール）の合成（AudioWorklet、v0.57）。録音素材は使わない。数値はすべて [推]
// ゴムが路面に「くっつく・急にすべる」を1秒に約千回くり返す音なので、のこぎり形の波を2つ、少しずらして重ねる。
//   v0.64（yas「ヒュ〜に聞こえるのでキーに」）: 前は丸い波で高さがゆっくり動き、口笛や風に似ていた → 高さを上げて動かさず、2〜5kHz の倍音を強めた
//   横滑り: 高く張った「キー」。ブレーキ: 少し低く濁った「ギャー」、こする音が多い。空転: 高く細かく震える
//   ABS: 1秒に約13回、力が抜けるたびに音が途切れて「キッキッ」となる
const blep = (p, d) => { if (p < d) { p /= d; return p + p - p * p - 1; } if (p > 1 - d) { p = (p - 1) / d; return p * p + p + p + 1; } return 0; };
const V = ['f', 'r'];
class TireProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    const p = (name, defaultValue = 0) => ({ name, defaultValue, automationRate: 'k-rate' });
    return [...V.flatMap((k) => [p(k + 'Amp'), p(k + 'Hz', 700), p(k + 'Brake'), p(k + 'Spin'), p(k + 'Abs')]), p('grind'), p('speed')];
  }
  constructor() {
    super();
    this.v = V.map((_, k) => ({ a: 0, p1: k * 0.3, p2: 0.5, slow: 0, fast: 0, lp: 0, bp: 0, lp2: 0, bp2: 0 }));
    this.seed = 7; this.pulse = 0; this.g1 = 0; this.g2 = 0; this.g3 = 0; this.ga = 0; this.hx = 0; this.hy = 0;
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 1073741823.5 - 1; }
  process(_, outputs, P) {
    const o0 = outputs[0][0], n = o0.length, sr = sampleRate, g = P.grind[0];
    o0.fill(0);
    const pulseUp = 13 / sr, amps = V.map((k) => P[k + 'Amp'][0]);
    const quiet = amps[0] < 1e-3 && amps[1] < 1e-3 && g < 1e-3 && this.v[0].a < 1e-3 && this.v[1].a < 1e-3 && this.ga < 1e-3;
    if (quiet) return true; // 鳴っていない間は計算しない
    const p0 = this.pulse;
    for (let k = 0; k < 2; k++) {
      const s = this.v[k], K = V[k], A = amps[k], hz = P[K + 'Hz'][0], br = P[K + 'Brake'][0], sp = P[K + 'Spin'][0], abs = P[K + 'Abs'][0];
      if (A < 1e-3 && s.a < 1e-3) { s.a = 0; continue; }
      const kUp = 1 - Math.exp(-1 / (sr * 0.012)), kSlow = 14 / sr, kFast = 260 / sr, rough = 0.25 + 0.75 * br + 0.5 * sp;
      const det = 1.018 + 0.03 * br + 0.02 * sp, ring = 2 * Math.sin(Math.PI * Math.min(0.16, (2300 + hz * 0.45) / sr)), ring2 = 2 * Math.sin(Math.PI * Math.min(0.16, (3500 + hz * 0.7) / sr));
      const body = 0.2 + 0.2 * br, sharp = 0.62 - 0.14 * br, hiss = 0.03 + 0.17 * br + 0.08 * sp; let pulse = p0;
      for (let i = 0; i < n; i++) {
        s.a += (A - s.a) * kUp;
        const w = this.rnd();
        s.slow += (w - s.slow) * kSlow; s.fast += (w - s.fast) * kFast; // ゆっくりのうねりと、細かいざらつき
        pulse += pulseUp; if (pulse >= 1) pulse -= 1;
        const gate = 1 - abs * 0.85 * (pulse < 0.42 ? 0 : pulse < 0.5 ? (pulse - 0.42) / 0.08 : pulse < 0.92 ? 1 : (1 - pulse) / 0.08);
        // 高さはほとんど動かさない（ゆっくり上下すると「ヒュー」という口笛や風の音に聞こえる）
        const f = hz * (1 + s.slow * 0.7 + s.fast * 0.35 * rough) * (1 - 0.06 * abs * pulse), d1 = f / sr, d2 = d1 * det;
        s.p1 += d1; if (s.p1 >= 1) s.p1 -= 1; s.p2 += d2; if (s.p2 >= 1) s.p2 -= 1;
        // くっついて、急にすべる = のこぎり形の波（角のにごりは blep で取る）。倍音が高い所まで並ぶ
        const y = 2 * s.p1 - 1 - blep(s.p1, d1) + 0.7 * (2 * s.p2 - 1 - blep(s.p2, d2)), x = y + w * hiss * 4;
        // ゴムとタイヤの骨組みが鳴る高さ（約2.8kHz と 4.3kHz）を強める = 「キー」の耳につく所
        s.lp += ring * s.bp; s.bp += ring * (x - s.lp - 0.32 * s.bp);
        s.lp2 += ring2 * s.bp2; s.bp2 += ring2 * (x - s.lp2 - 0.4 * s.bp2);
        const chat = Math.max(0, 1 + s.fast * (1.2 + 5 * rough) + s.slow * 2.5);
        o0[i] += (y * body + (s.bp * 0.3 + s.bp2 * 0.2) * sharp) * chat * s.a * gate;
      }
    }
    // 限界の手前：強く踏むほど大きくなる「ゴー」という低いこすれ
    const c1 = Math.min(0.2, (260 + P.speed[0] * 9) * 6.283 / sr), c2 = 110 * 6.283 / sr, kg = 1 - Math.exp(-1 / (sr * 0.04));
    let pulse = p0; const abs = P.fAbs[0];
    for (let i = 0; i < n; i++) {
      this.ga += (g - this.ga) * kg;
      pulse += pulseUp; if (pulse >= 1) pulse -= 1;
      const w = this.rnd(); this.g1 += (w - this.g1) * c1; this.g2 += (this.g1 - this.g2) * c1; this.g3 += (this.g2 - this.g3) * c2;
      o0[i] += (this.g2 - this.g3) * 2.4 * this.ga * (1 - abs * 0.5 * (pulse > 0.45 ? 1 : 0));
    }
    // ごく低い成分（耳に聞こえず、音割れの元になる）を取り除く
    const r = 1 - 120 * 6.283 / sr;
    for (let i = 0; i < n; i++) { const x = o0[i]; this.hy = r * (this.hy + x - this.hx); this.hx = x; o0[i] = this.hy; }
    this.pulse = pulse;
    return true;
  }
}
registerProcessor('tire-processor', TireProcessor);
