// 音のまとめ役：エンジン（AudioWorklet）、タイヤのスキール音、路面の音、風の音
export class Sound {
  constructor() { this.ready = false; this.volume = Number(localStorage.getItem('touge.volume') || 0.8); }

  async start(layout) {
    if (this.ctx) { this.ctx.resume(); return; }
    const ctx = this.ctx = new AudioContext();
    await ctx.audioWorklet.addModule(new URL('./engine-worklet.js', import.meta.url));
    this.master = ctx.createGain(); this.master.gain.value = this.volume;
    this.master.connect(ctx.destination);

    // 車内/車外の違い：車内はこもった音
    this.cabin = ctx.createBiquadFilter(); this.cabin.type = 'lowpass'; this.cabin.frequency.value = 20000;
    this.cabin.connect(this.master);

    this.engine = new AudioWorkletNode(ctx, 'engine-processor', { outputChannelCount: [2] });
    this.setLayout(layout);
    this.engGain = ctx.createGain(); this.engGain.gain.value = 0.5;
    this.engine.connect(this.engGain).connect(this.cabin);

    // 雑音のもと
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = () => { const s = ctx.createBufferSource(); s.buffer = nb; s.loop = true; s.start(); return s; };

    // タイヤのスキール音：ゴムが路面で細かく引っかかって鳴る「キュー」という音。
    // 少しずつ高さの違う3つの音（三角波）＋倍音を、帯域フィルターで丸め、高さと大きさを細かく揺らす。
    this.squealG = ctx.createGain(); this.squealG.gain.value = 0;
    this.squealBP = ctx.createBiquadFilter(); this.squealBP.type = 'bandpass'; this.squealBP.frequency.value = 1100; this.squealBP.Q.value = 2.5;
    this.squealBP.connect(this.squealG).connect(this.cabin);
    this.squealOsc = [];
    for (const [mul, type, amp] of [[1, 'triangle', 0.5], [1.013, 'triangle', 0.35], [0.987, 'sawtooth', 0.12], [2.01, 'sine', 0.18]]) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = 700 * mul;
      const g = ctx.createGain(); g.gain.value = amp;
      o.connect(g).connect(this.squealBP); o.start();
      this.squealOsc.push({ o, mul });
    }
    // こすれる音（雑音）を少し混ぜる
    this.scrubF = ctx.createBiquadFilter(); this.scrubF.type = 'bandpass'; this.scrubF.frequency.value = 1600; this.scrubF.Q.value = 1.2;
    this.scrubG = ctx.createGain(); this.scrubG.gain.value = 0;
    noise().connect(this.scrubF).connect(this.scrubG).connect(this.cabin);
    // 砂利・草の上で滑る音（ザーッ）
    this.gravelF = ctx.createBiquadFilter(); this.gravelF.type = 'lowpass'; this.gravelF.frequency.value = 1400;
    this.gravelG = ctx.createGain(); this.gravelG.gain.value = 0;
    noise().connect(this.gravelF).connect(this.gravelG).connect(this.cabin);
    this.squealWarble = 0;
    // 路面のゴー音
    this.roadF = ctx.createBiquadFilter(); this.roadF.type = 'lowpass'; this.roadF.frequency.value = 300;
    this.roadG = ctx.createGain(); this.roadG.gain.value = 0;
    noise().connect(this.roadF).connect(this.roadG).connect(this.cabin);
    // 風
    this.windF = ctx.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.frequency.value = 500; this.windF.Q.value = 0.6;
    this.windG = ctx.createGain(); this.windG.gain.value = 0;
    noise().connect(this.windF).connect(this.windG).connect(this.cabin);
    // 雨音
    this.rainF = ctx.createBiquadFilter(); this.rainF.type = 'highpass'; this.rainF.frequency.value = 2500;
    this.rainG = ctx.createGain(); this.rainG.gain.value = 0;
    noise().connect(this.rainF).connect(this.rainG).connect(this.master);
    this.ready = true;
  }

  setLayout(layout) { if (this.engine) this.engine.port.postMessage({ layout }); }
  setVolume(v) { this.volume = v; localStorage.setItem('touge.volume', String(v)); if (this.master) this.master.gain.value = v; }

  update(car, view, weather) {
    if (!this.ready) return;
    const t = this.ctx.currentTime, P = this.engine.parameters;
    P.get('rpm').setTargetAtTime(car.rpm, t, 0.01);
    const thr = car.input.throttle;
    P.get('load').setTargetAtTime(car.limiterCut ? 0 : (thr > 0.02 ? thr : -0.5), t, 0.02);
    P.get('vtec').setTargetAtTime(car.spec.id === 'ep3' && car.rpm > 5800 && thr > 0.5 ? 1 : 0, t, 0.05);
    P.get('cut').setTargetAtTime(car.limiterCut ? 1 : 0, t, 0.005);
    const inside = view !== 'chase';
    this.cabin.frequency.setTargetAtTime(inside ? 2600 : 16000, t, 0.05);
    this.engGain.gain.setTargetAtTime(inside ? 0.55 : 0.42, t, 0.05);
    // スキール：タイヤがグリップの限界近く（合成すべり sc が 0.7 を越える）で鳴り始め、越えるほど大きく・高くなる
    const v = car.speed;
    let sq = 0, gravel = 0;
    for (const w of car.wheels) {
      if (!w.contact || !w.surface) continue;
      const amount = Math.min(1.6, Math.max(0, ((w.sc || 0) - 0.7) / 0.5)) * Math.min(1.3, w.load / 3000);
      if (w.surface.rough < 0.3) sq += amount; else gravel += Math.min(1, w.slideSpeed / 3) * Math.min(1, w.load / 3000);
    }
    const spd = Math.min(1, v / 5);
    sq *= spd;
    // 高さ・大きさの細かい揺れ（ゴムが引っかかっては離れる）
    this.squealWarble += (Math.random() - 0.5) * 0.25; this.squealWarble *= 0.85;
    const f0 = (640 + Math.min(1.5, sq) * 160) * (1 + this.squealWarble * 0.06);
    for (const { o, mul } of this.squealOsc) o.frequency.setTargetAtTime(f0 * mul, t, 0.02);
    this.squealBP.frequency.setTargetAtTime(f0 * 1.6, t, 0.05);
    const flutter = 0.75 + Math.random() * 0.25;
    this.squealG.gain.setTargetAtTime(Math.min(0.32, sq * 0.11) * flutter, t, 0.025);
    this.scrubG.gain.setTargetAtTime(Math.min(0.12, sq * 0.04), t, 0.03);
    this.gravelG.gain.setTargetAtTime(Math.min(0.35, gravel * 0.12 * spd), t, 0.05);
    this.roadG.gain.setTargetAtTime(Math.min(0.5, v / 40 * (0.15 + car.surfaceRumble * 0.8)), t, 0.05);
    this.roadF.frequency.setTargetAtTime(200 + car.surfaceRumble * 900, t, 0.1);
    this.windG.gain.setTargetAtTime(Math.min(0.4, (v / 50) ** 2 * (inside ? 0.25 : 0.4)), t, 0.1);
    this.rainG.gain.setTargetAtTime(weather === 'rain' ? (inside ? 0.12 : 0.08) : 0, t, 0.5);
  }
}
