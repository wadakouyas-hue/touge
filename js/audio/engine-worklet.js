// エンジン音の合成（AudioWorklet）。録音素材を使わず、シリンダーの点火の間隔から音を作る。
// 点火ごとに排気の「ポン」という圧力の波を出し、排気管の響き（共鳴）を通す。
// エンジン形式の違いは、点火の間隔・左右バンクの排気管の長さの差・点火ごとの強さのばらつきで表す。

const LAYOUTS = {
  // fire: 720° のうち点火する角度、delay: その気筒の排気が集合部に届くまでの遅れ(ms)、amp: 強さ
  i3: { fire: [0, 240, 480], delay: [0, 0.2, 0.1], amp: [1, 0.97, 1.02], pipeHz: 95, rasp: 820, body: 1.0 },
  i4: { fire: [0, 180, 360, 540], delay: [0, 0.15, 0.05, 0.2], amp: [1, 0.98, 1.01, 0.99], pipeHz: 130, rasp: 1100, body: 0.9 },
  // 60°V6：左右バンクが交互。バンクごとの排気管長の差で少しうなる
  v6: { fire: [0, 120, 240, 360, 480, 600], delay: [0, 0.9, 0.05, 0.95, 0.1, 0.85], amp: [1, 0.95, 1.02, 0.96, 1.0, 0.94], pipeHz: 150, rasp: 1300, body: 0.85 },
  // 水平対向4（等長でない排気管）：点火は等間隔だが、届く時間が気筒でばらばら → 「ドロドロ」
  b4: { fire: [0, 180, 360, 540], delay: [0, 4.2, 0.6, 5.0], amp: [1.12, 0.82, 1.04, 0.9], pipeHz: 110, rasp: 900, body: 1.15 },
  // クロスプレーンV8：全体は90°等間隔、バンクで見ると不等間隔 → 低いうなり
  v8: { fire: [0, 90, 180, 270, 360, 450, 540, 630], bank: [0, 1, 1, 0, 1, 0, 0, 1], delay: [0, 1.4, 1.5, 0.1, 1.3, 0.05, 0.15, 1.45], amp: [1.1, 0.92, 0.96, 1.05, 0.9, 1.08, 1.02, 0.94], pipeHz: 85, rasp: 700, body: 1.3 },
};

class Biquad {
  constructor() { this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0; this.x1 = 0; this.x2 = 0; this.y1 = 0; this.y2 = 0; }
  bandpass(f, q, sr) { const w = 2 * Math.PI * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al; this.b0 = al / a0; this.b1 = 0; this.b2 = -al / a0; this.a1 = -2 * Math.cos(w) / a0; this.a2 = (1 - al) / a0; }
  lowpass(f, q, sr) { const w = 2 * Math.PI * Math.min(f, sr * 0.45) / sr, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al; this.b0 = (1 - c) / 2 / a0; this.b1 = (1 - c) / a0; this.b2 = this.b0; this.a1 = -2 * c / a0; this.a2 = (1 - al) / a0; }
  highpass(f, q, sr) { const w = 2 * Math.PI * f / sr, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al; this.b0 = (1 + c) / 2 / a0; this.b1 = -(1 + c) / a0; this.b2 = this.b0; this.a1 = -2 * c / a0; this.a2 = (1 - al) / a0; }
  run(x) { const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
}

class EngineProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'rpm', defaultValue: 900, minValue: 0, maxValue: 12000, automationRate: 'k-rate' },
      { name: 'load', defaultValue: 0, minValue: -1, maxValue: 1, automationRate: 'k-rate' },
      { name: 'vtec', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'cut', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }
  constructor() {
    super();
    this.setLayout('i4');
    this.port.onmessage = (e) => { if (e.data.layout) this.setLayout(e.data.layout); };
    this.angle = 0;
    this.pulses = [];
    this.bp1 = new Biquad(); this.bp2 = new Biquad(); this.lp = new Biquad(); this.hp = new Biquad(); this.ind = new Biquad(); this.lowBody = new Biquad();
    this.hp.highpass(28, 0.7, sampleRate);
    this.seed = 1;
    this.smRpm = 900; this.smLoad = 0;
    this.comb = new Float32Array(4096); this.ci = 0;
  }
  setLayout(name) {
    this.L = LAYOUTS[name] || LAYOUTS.i4;
    this.layoutName = name;
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647 * 2 - 1; }
  process(inputs, outputs, params) {
    const out = outputs[0];
    const ch0 = out[0], ch1 = out[1] || out[0];
    const sr = sampleRate, L = this.L;
    const rpmT = params.rpm[0], loadT = params.load[0], vtec = params.vtec[0], cut = params.cut[0];
    // フィルターの設定（ブロックごと）
    const rpm = this.smRpm += (rpmT - this.smRpm) * 0.25;
    const load = this.smLoad += (loadT - this.smLoad) * 0.2;
    const pos = Math.max(0, load);
    const fireHz = rpm / 60 / 2 * L.fire.length;
    this.bp1.bandpass(L.pipeHz * (0.9 + rpm / 9000 * 0.5), 1.4, sr);
    this.bp2.bandpass(L.rasp * (0.85 + rpm / 8000 * 0.4), 2.2, sr);
    this.lp.lowpass(700 + 2600 * pos + rpm * 0.35 + vtec * 1500, 0.8, sr);
    this.ind.bandpass(1700 + rpm * 0.15, 3.0, sr);
    this.lowBody.lowpass(Math.max(60, fireHz * 1.5), 0.9, sr);
    const combLen = Math.max(16, Math.min(4000, Math.round(sr / (L.pipeHz * 2.1))));
    const degPerSample = rpm / 60 * 360 / sr;
    const n = ch0.length;
    for (let i = 0; i < n; i++) {
      const prev = this.angle;
      this.angle += degPerSample;
      if (this.angle >= 720) this.angle -= 720;
      for (let k = 0; k < L.fire.length; k++) {
        const f = L.fire[k];
        const crossed = prev <= this.angle ? (prev < f && f <= this.angle) : (prev < f || f <= this.angle);
        if (crossed) {
          // 燃料カット中は弱い「ポッ」だけ。アクセルを抜くと小さく、踏むと大きく
          const strength = cut > 0.5 ? 0.12 : (0.22 + 0.78 * pos) * (load < 0 ? 0.55 : 1);
          const jitter = 1 + this.rnd() * (0.04 + 0.05 * (1 - pos));
          this.pulses.push({ t: -L.delay[k] * sr / 1000, a: strength * L.amp[k] * jitter, bank: L.bank ? L.bank[k] : 0 });
        }
      }
      // 圧力の波の和
      let x = 0, noiseEnv = 0;
      for (let p = this.pulses.length - 1; p >= 0; p--) {
        const pu = this.pulses[p];
        pu.t++;
        if (pu.t < 0) continue;
        const tm = pu.t / sr;
        const env = Math.exp(-tm / 0.0016) - Math.exp(-tm / 0.0003);
        x += pu.a * env;
        noiseEnv += pu.a * Math.exp(-tm / 0.0012);
        if (tm > 0.02) this.pulses.splice(p, 1);
      }
      const noise = this.rnd();
      let ex = x * 3 + noise * noiseEnv * (0.35 + 0.4 * pos);
      // 排気管の響き（くし形フィルター）
      const ci = this.ci;
      const delayed = this.comb[(ci - combLen + 4096) % 4096];
      const y0 = ex + delayed * 0.55;
      this.comb[ci] = y0; this.ci = (ci + 1) % 4096;
      let y = this.bp1.run(y0) * (1.6 * L.body) + this.bp2.run(y0) * (0.35 + 0.5 * pos + 0.4 * vtec) + this.lowBody.run(ex) * 1.2 * L.body;
      // 吸気音（アクセルを踏んでいる時の「シュー」とVTEC域の伸び）
      y += this.ind.run(noise * noiseEnv) * (0.1 + 0.6 * pos * (0.4 + vtec));
      y = this.lp.run(y);
      y = this.hp.run(y);
      // やわらかく頭打ち
      y = Math.tanh(y * 1.8) * 0.6;
      ch0[i] = y; if (ch1 !== ch0) ch1[i] = y;
    }
    return true;
  }
}
registerProcessor('engine-processor', EngineProcessor);
