// タイヤの鳴き（スキール）の合成（AudioWorklet、v0.57）。録音素材は使わない。数値はすべて [推]
// ゴムが路面に「くっつく・すべる」を1秒に数百回くり返す音なので、波は左右で少しずれた2つの、角のある波。
//   横滑り: 高めで伸びる「キュー」。ブレーキ: 低く濁った「ギャー」、こする音が多い。空転: 高く細かく震える
//   ABS: 1秒に約13回、力が抜けるたびに音が途切れて「ギャッギャッ」となる
const V = ['f', 'r'];
class TireProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    const p = (name, defaultValue = 0) => ({ name, defaultValue, automationRate: 'k-rate' });
    return [...V.flatMap((k) => [p(k + 'Amp'), p(k + 'Hz', 700), p(k + 'Brake'), p(k + 'Spin'), p(k + 'Abs')]), p('grind'), p('speed')];
  }
  constructor() {
    super();
    this.v = V.map((_, k) => ({ a: 0, p1: k * 0.3, p2: 0.5, slow: 0, fast: 0, fl: 0, lp: 0, bp: 0 }));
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
      const kUp = 1 - Math.exp(-1 / (sr * 0.03)), kSlow = 14 / sr, kFast = 260 / sr, rough = 0.35 + 0.9 * br + 0.5 * sp, edge = 1.6 + 1.4 * br + 0.8 * Math.min(1, A);
      const f2 = 2 * Math.sin(Math.PI * Math.min(0.12, hz * 2.1 / sr)); let pulse = p0;
      for (let i = 0; i < n; i++) {
        s.a += (A - s.a) * kUp;
        const w = this.rnd();
        s.slow += (w - s.slow) * kSlow; s.fast += (w - s.fast) * kFast; // ゆっくりのうねりと、細かいざらつき
        pulse += pulseUp; if (pulse >= 1) pulse -= 1;
        const gate = 1 - abs * 0.85 * (pulse < 0.42 ? 0 : pulse < 0.5 ? (pulse - 0.42) / 0.08 : pulse < 0.92 ? 1 : (1 - pulse) / 0.08);
        const f = hz * (1 + s.slow * 3.2 + s.fast * 0.55 * rough) * (1 - 0.1 * abs * pulse);
        s.p1 += f / sr; if (s.p1 >= 1) s.p1 -= 1; if (s.p1 < 0) s.p1 += 1;
        s.p2 += f * 1.057 / sr; if (s.p2 >= 1) s.p2 -= 1; if (s.p2 < 0) s.p2 += 1;
        const a1 = Math.sin(6.283185 * s.p1), a2 = Math.sin(6.283185 * s.p2);
        // 頭を少し平らにした、上下で形の違う波（倍音が出てゴムらしくなる）
        let y = (a1 + 0.35 * a1 * a1) * edge, z = (a2 + 0.35 * a2 * a2) * edge * 0.75;
        y = y / (1 + Math.abs(y)) + z / (1 + Math.abs(z)) - 0.3;
        // 震え：大きさが細かくばらつく＋こすれる音
        const chat = Math.max(0, 1 + s.fast * (2.2 + 4.5 * rough) + s.slow * 5);
        s.lp += f2 * s.bp; const hp = w - s.lp - 0.9 * s.bp; s.bp += f2 * hp; // こすれる音は鳴きの高さの少し上に集める
        o0[i] += (y * chat * (0.55 - 0.12 * br) + s.bp * (0.16 + 0.42 * br + 0.2 * sp)) * s.a * gate;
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
