// タイヤの鳴き（スキール）の合成（AudioWorklet、v0.57）。録音素材は使わない。数値はすべて [推]
// v0.64.1（yas「音の質は前の前の方が良かった」）: v0.56 までの音色（三角波を重ねて帯域フィルターで丸めた音）をそのまま再現し、v0.57 の知らせだけ残した
//   ブレーキ: わずかに低く、こする音が多い。空転: 高さが細かく震える。ABS: 1秒に約13回とぎれる
//   v0.57〜v0.63（丸い波、「ヒュ〜」）と v0.64.0（のこぎり波、「微妙」）の音色は git の履歴
const MUL = [1, 1.013, 0.987, 2.01], tri = (p) => 1 - 4 * Math.abs(p - 0.5);
const bandpass = (f, Q, sr) => { const w = 6.283185 * Math.min(f, sr * 0.4) / sr, al = Math.sin(w) / (2 * Q), a0 = 1 + al; return [al / a0, -2 * Math.cos(w) / a0, (1 - al) / a0]; };
class Biquad { constructor() { this.x1 = this.x2 = this.y1 = this.y2 = 0; } run(x, c) { const y = c[0] * (x - this.x2) - c[1] * this.y1 - c[2] * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; } }
// グリップの知らせ（v0.65、yas「この音でグリップの手ごたえを演出」。cue = 1 の時。数値は [推]）。grip = 使い具合、1 前後がいちばん曲がる所
//   手前 0.62〜: 小さく「キュッ、キュッ」と切れ切れ（近づくほど間がつまる）→ 限界 1〜1.4: つながって、いちばん高く澄む → 滑りすぎ 1.4〜: 低く、ざらつく
const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const pitchAt = (g) => 1 + 0.42 * ease((g - 0.55) / 0.6) - 0.3 * ease((g - 1.4) / 0.8);
const V = ['f', 'r'];
class TireProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    const p = (name, defaultValue = 0) => ({ name, defaultValue, automationRate: 'k-rate' });
    return [...V.flatMap((k) => [p(k + 'Amp'), p(k + 'Hz', 640), p(k + 'Brake'), p(k + 'Spin'), p(k + 'Abs'), p(k + 'Grip')]), p('grind'), p('speed'), p('cue')];
  }
  constructor() {
    super(); this.reset(); this.port.onmessage = (e) => { if (e.data.die) this.dead = true; };
  }
  reset() {
    this.mHz = this.mBrake = this.mSpin = this.mAbs = this.mGrip = 0; this.a = 0; this.ru = 0; this.fl = 0.875; this.flutter = 0.875; this.f = 700; this.warble = 0; this.tick = 0; this.s = [0, 0.3, 0.6, 0.1]; this.b1 = new Biquad(); this.b2 = new Biquad(); this.cp = 0; this.cr = 1; this.cg = 1; this.grip = 0;
    this.seed = 7; this.pulse = 0; this.g1 = 0; this.g2 = 0; this.g3 = 0; this.ga = 0; this.hx = 0; this.hy = 0;
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 1073741823.5 - 1; }
  process(_, outputs, P) {
    if (this.dead) return false;
    const o0 = outputs[0][0], n = o0.length, sr = sampleRate, g = P.grind[0];
    o0.fill(0);
    const pulseUp = 13 / sr, amps = V.map((k) => P[k + 'Amp'][0]);
    const quiet = amps[0] < 1e-3 && amps[1] < 1e-3 && g < 1e-3 && this.a < 1e-3 && this.ga < 1e-3;
    if (quiet) return true; // 鳴っていない間は計算しない
    const p0 = this.pulse, A = amps[0] + amps[1];
    if (A > 1e-3 || this.a > 1e-3) {
      // 前後の鳴きを1つの声にまとめる（2つ同時に鳴らすと高さのずれた和音になり、にごる）。割合は鳴きの大きさで平均
      const mix = (n) => A > 1e-3 ? (amps[0] * P['f' + n][0] + amps[1] * P['r' + n][0]) / A : this['m' + n] || 0;
      const base = this.mHz = mix('Hz') || 640, br = this.mBrake = mix('Brake'), sp = this.mSpin = mix('Spin'), abs = this.mAbs = mix('Abs');
      if ((this.tick += n) >= sr / 60) { this.tick = 0; this.warble = (this.warble + this.rnd() * 0.125) * 0.85; this.flutter = 0.875 + this.rnd() * 0.125; } // 高さと大きさの細かいゆれ
      this.grip += (mix('Grip') - this.grip) * (this.a < 1e-3 ? 1 : 1 - Math.exp(-n / (sr * 0.05)));
      const cue = P.cue[0], gr = this.grip, over = cue * ease((gr - 1.4) / 0.8), cut = cue * 0.85 * (1 - ease((gr - 0.82) / 0.2)) * (1 - br), rate = (5 + 14 * Math.max(0, gr - 0.62)) * this.cr / sr, on = 0.4 + 0.9 * Math.max(0, gr - 0.62);
      const f0 = base * (cue ? pitchAt(gr) : 1 + 0.25 * Math.min(1.5, 2 * A)) * (1 + this.warble * (0.06 + 0.08 * sp + 0.16 * over)), kf = 1 - Math.exp(-n / (sr * 0.02));
      this.f += (f0 - this.f) * (this.a < 1e-3 ? 1 : kf);
      const f = this.f, S = this.s, amp = Math.min(0.32, 0.22 * A) / 0.13 * (1 - 0.2 * over), rub = Math.min(0.12, 0.08 * A) / 0.13 * (1 + 0.8 * br + 1.6 * over), kc = 1 - Math.exp(-1 / (sr * 0.006));
      const c = bandpass(f * 1.6, 2.5, sr), d = bandpass(1600, 1.2, sr), kUp = 1 - Math.exp(-1 / (sr * 0.025)), I = f / sr; let pulse = p0;
      for (let i = 0; i < n; i++) {
        this.a += (amp - this.a) * kUp; this.ru += (rub - this.ru) * kUp; this.fl += (this.flutter - this.fl) * kUp;
        pulse += pulseUp; if (pulse >= 1) pulse -= 1;
        if (cut > 0.01) { this.cp += rate; if (this.cp >= 1) { this.cp -= 1; this.cr = 1 + 0.3 * this.rnd(); } this.cg += (1 - (this.cp < on ? 0 : cut) - this.cg) * kc; } else this.cg += (1 - this.cg) * kc;
        const gate = this.cg * (1 - abs * 0.85 * (pulse < 0.42 ? 0 : pulse < 0.5 ? (pulse - 0.42) / 0.08 : pulse < 0.92 ? 1 : (1 - pulse) / 0.08));
        for (let k = 0; k < 4; k++) { S[k] += I * MUL[k]; if (S[k] >= 1) S[k] -= 1; }
        // 少しずつ高さの違う三角波2つ＋のこぎり波を少し＋1オクターブ上
        const x = 0.5 * tri(S[0]) + 0.35 * tri(S[1]) + 0.12 * (2 * S[2] - 1) + 0.18 * Math.sin(6.283185 * S[3]);
        o0[i] += (this.b1.run(x, c) * this.fl * this.a + this.b2.run(this.rnd(), d) * this.ru) * gate;
      }
    } else this.a = 0;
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
    const r = 1 - 120 * 6.283 / sr; let sum = 0;
    for (let i = 0; i < n; i++) { const x = o0[i]; this.hy = r * (this.hy + x - this.hx); this.hx = x; o0[i] = this.hy; sum += this.hy; }
    this.pulse = pulse;
    if (!Number.isFinite(sum)) { o0.fill(0); this.reset(); } // 数でない値は外へ出さない（engine-worklet.js と同じ）
    return true;
  }
}
registerProcessor('tire-processor', TireProcessor);
