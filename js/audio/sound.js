// 音のまとめ役：エンジン（AudioWorklet）、タイヤのスキール音、路面の音（ロードノイズ・継ぎ目のゴトン）、風の音
import { Echo } from './surround.js';

export class Sound {
  constructor() { this.ready = false; this.echoOn = true; this.volume = Number(localStorage.getItem('touge.volume') || 0.8); }

  async start(layout) {
    if (this.ctx) { this.ctx.resume(); return; }
    const ctx = this.ctx = new AudioContext();
    await ctx.audioWorklet.addModule(new URL('./engine-worklet.js', import.meta.url));
    this.master = ctx.createGain(); this.master.gain.value = this.volume;
    this.master.connect(ctx.destination);

    // 車内/車外の違い：車内はこもった音
    this.cabin = ctx.createBiquadFilter(); this.cabin.type = 'lowpass'; this.cabin.frequency.value = 20000;
    this.cabin.connect(this.master);
    // 車の外で鳴る音（エンジン・タイヤ・ブローオフ）はここに集め、まわりの物からの反響にも送る
    this.outside = ctx.createGain(); this.outside.connect(this.cabin);
    this.echo = new Echo(ctx, this.outside, this.cabin); this.echo.enable(this.echoOn);

    this.engine = new AudioWorkletNode(ctx, 'engine-processor', { outputChannelCount: [2] });
    this.setLayout(layout);
    this.engGain = ctx.createGain(); this.engGain.gain.value = 0.5;
    // マフラーの位置：3人称では出口の側から少し聞こえる
    this.engPan = ctx.createStereoPanner(); this.engPan.pan.value = 0;
    this.engine.connect(this.engGain).connect(this.engPan).connect(this.outside);

    // 雑音のもと
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = () => { const s = ctx.createBufferSource(); s.buffer = nb; s.loop = true; s.start(); return s; };

    // タイヤのスキール音：ゴムが路面で細かく引っかかって鳴る「キュー」という音。
    // 少しずつ高さの違う3つの音（三角波）＋倍音を、帯域フィルターで丸め、高さと大きさを細かく揺らす。
    this.squealG = ctx.createGain(); this.squealG.gain.value = 0;
    this.squealBP = ctx.createBiquadFilter(); this.squealBP.type = 'bandpass'; this.squealBP.frequency.value = 1100; this.squealBP.Q.value = 2.5;
    this.squealBP.connect(this.squealG).connect(this.outside);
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
    noise().connect(this.scrubF).connect(this.scrubG).connect(this.outside);
    // 砂利・草の上で滑る音（ザーッ）
    this.gravelF = ctx.createBiquadFilter(); this.gravelF.type = 'lowpass'; this.gravelF.frequency.value = 1400;
    this.gravelG = ctx.createGain(); this.gravelG.gain.value = 0;
    noise().connect(this.gravelF).connect(this.gravelG).connect(this.cabin);
    this.squealWarble = 0;
    // ロードノイズ：①タイヤが路面を転がる低い「ゴー」（舗装のざらつき・速度で高さが上がる）
    //               ②トレッドの溝が空気を押し出す「シャー」（タイヤの種類で変わる）
    //               ③ぬれた路面の水はね（雨・雪）
    this.roadF = ctx.createBiquadFilter(); this.roadF.type = 'lowpass'; this.roadF.frequency.value = 300; this.roadF.Q.value = 0.9;
    this.roadG = ctx.createGain(); this.roadG.gain.value = 0;
    noise().connect(this.roadF).connect(this.roadG).connect(this.cabin);
    this.roadBoom = ctx.createBiquadFilter(); this.roadBoom.type = 'bandpass'; this.roadBoom.frequency.value = 90; this.roadBoom.Q.value = 2.0;
    this.roadBoomG = ctx.createGain(); this.roadBoomG.gain.value = 0;
    noise().connect(this.roadBoom).connect(this.roadBoomG).connect(this.cabin);
    this.treadF = ctx.createBiquadFilter(); this.treadF.type = 'bandpass'; this.treadF.frequency.value = 900; this.treadF.Q.value = 1.4;
    this.treadG = ctx.createGain(); this.treadG.gain.value = 0;
    noise().connect(this.treadF).connect(this.treadG).connect(this.cabin);
    this.splashF = ctx.createBiquadFilter(); this.splashF.type = 'highpass'; this.splashF.frequency.value = 1800;
    this.splashG = ctx.createGain(); this.splashG.gain.value = 0;
    noise().connect(this.splashF).connect(this.splashG).connect(this.cabin);
    // 継ぎ目・マンホールの「ゴトン」：足が急に縮んだ時に短く鳴らす
    this.thumpF = ctx.createBiquadFilter(); this.thumpF.type = 'lowpass'; this.thumpF.frequency.value = 160; this.thumpF.Q.value = 1.5;
    this.thumpG = ctx.createGain(); this.thumpG.gain.value = 0;
    noise().connect(this.thumpF).connect(this.thumpG).connect(this.cabin);
    this.prevComp = null; this.thumpWait = 0;
    // 風：速度の2乗で大きくなる。①広い帯域の「ゴーッ」②車内ではピラーやミラーの「ヒュー」という風切り音
    this.windF = ctx.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.frequency.value = 500; this.windF.Q.value = 0.6;
    this.windG = ctx.createGain(); this.windG.gain.value = 0;
    noise().connect(this.windF).connect(this.windG).connect(this.cabin);
    this.whistleF = ctx.createBiquadFilter(); this.whistleF.type = 'bandpass'; this.whistleF.frequency.value = 1800; this.whistleF.Q.value = 9;
    this.whistleG = ctx.createGain(); this.whistleG.gain.value = 0;
    noise().connect(this.whistleF).connect(this.whistleG).connect(this.master);
    this.gust = 0;
    // ターボ：タービンの「ヒューン」（回転とともに高くなる）＋吸気の「シュー」、アクセルを戻した時のブローオフ「プシュッ」
    this.turboOsc = ctx.createOscillator(); this.turboOsc.type = 'sine'; this.turboOsc.frequency.value = 2000;
    this.turboG = ctx.createGain(); this.turboG.gain.value = 0;
    this.turboOsc.connect(this.turboG).connect(this.cabin); this.turboOsc.start();
    this.turboHissF = ctx.createBiquadFilter(); this.turboHissF.type = 'bandpass'; this.turboHissF.frequency.value = 4000; this.turboHissF.Q.value = 1.5;
    this.turboHissG = ctx.createGain(); this.turboHissG.gain.value = 0;
    noise().connect(this.turboHissF).connect(this.turboHissG).connect(this.cabin);
    this.bovF = ctx.createBiquadFilter(); this.bovF.type = 'bandpass'; this.bovF.frequency.value = 2200; this.bovF.Q.value = 0.8;
    this.bovG = ctx.createGain(); this.bovG.gain.value = 0;
    noise().connect(this.bovF).connect(this.bovG).connect(this.outside);
    // 雨音
    this.rainF = ctx.createBiquadFilter(); this.rainF.type = 'highpass'; this.rainF.frequency.value = 2500;
    this.rainG = ctx.createGain(); this.rainG.gain.value = 0;
    noise().connect(this.rainF).connect(this.rainG).connect(this.master);
    this.ready = true;
  }

  // exhaust: 車の排気系の設定（null ならエンジン形式ごとの初期値）
  setLayout(layout, exhaust = null) { this.exhaust = exhaust; if (this.engine) this.engine.port.postMessage({ layout, exhaust }); }
  setEcho(on) { this.echoOn = on; if (this.echo) this.echo.enable(on); }
  setTune(tune) { if (this.engine) this.engine.port.postMessage({ tune }); }
  // パイロンに当たった音：短い「ポコン」
  knock(v) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.12);
    g.gain.setValueAtTime(Math.min(0.5, 0.15 + v * 0.02), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.2);
  }
  // りんごチケットをもらった時の、小さな2つの音
  chime() {
    if (!this.ready) return;
    const ctx = this.ctx;
    [1046.5, 1568].forEach((f, k) => {
      const t = ctx.currentTime + k * 0.11, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.55);
      o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.6);
    });
  }
  setVolume(v) { this.volume = v; localStorage.setItem('touge.volume', String(v)); if (this.master) this.master.gain.value = v; }

  // around: 車のまわりの様子（surround.js）
  update(car, view, weather, around) {
    if (!this.ready) return;
    const t = this.ctx.currentTime, P = this.engine.parameters;
    P.get('rpm').setTargetAtTime(car.rpm, t, 0.01);
    const thr = car.input.throttle;
    P.get('load').setTargetAtTime(car.limiterCut ? 0 : (thr > 0.02 ? thr : -0.5), t, 0.02);
    P.get('vtec').setTargetAtTime(car.spec.vtecRpm && car.rpm > car.spec.vtecRpm && thr > 0.5 ? 1 : 0, t, 0.05);
    P.get('cut').setTargetAtTime(car.limiterCut ? 1 : 0, t, 0.005);
    const inside = view !== 'chase';
    this.cabin.frequency.setTargetAtTime(inside ? 2600 : 16000, t, 0.05);
    this.engGain.gain.setTargetAtTime(inside ? 0.55 : 0.42, t, 0.05);
    if (around) this.echo.set(around, inside ? 0.8 : 1);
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
    // マフラーの位置（3人称だけ）
    const side = this.exhaust ? this.exhaust.side : 'center';
    this.engPan.pan.setTargetAtTime(inside ? 0 : (side === 'right' ? 0.25 : side === 'left' ? -0.25 : 0), t, 0.1);
    // ロードノイズ
    const tireLoud = { comfort: 0.75, sportRadial: 1.0, sport: 1.3, flagship: 1.45 }[car.spec.tireType] || 1;
    const wetRoad = weather === 'rain';
    const onPave = car.wheels.some((w) => w.contact && w.surface && w.surface.rough < 0.3);
    const rr = car.surfaceRumble || 0;
    const kv = Math.min(1.4, v / 30);
    const cab = inside ? 1.0 : 0.6;   // 車内は床から響く分、ゴー音が大きい
    this.roadG.gain.setTargetAtTime(Math.min(0.55, kv * (0.16 + rr * 0.8) * cab), t, 0.05);
    this.roadF.frequency.setTargetAtTime(180 + v * 4 + rr * 900, t, 0.1);
    this.roadBoom.frequency.setTargetAtTime(70 + v * 0.8, t, 0.2);
    this.roadBoomG.gain.setTargetAtTime(onPave ? Math.min(0.25, kv * 0.12 * cab) : 0, t, 0.1);
    this.treadF.frequency.setTargetAtTime(500 + v * 14, t, 0.1);
    this.treadG.gain.setTargetAtTime(onPave ? Math.min(0.12, (v / 40) ** 1.5 * 0.05 * tireLoud * (inside ? 0.6 : 1)) : 0, t, 0.1);
    this.splashG.gain.setTargetAtTime(wetRoad && v > 1 ? Math.min(0.09, (v / 30) * 0.04 * (inside ? 0.7 : 1)) : 0, t, 0.1);
    // ゴトン：どれかの車輪の縮みが一瞬で 6mm 以上変わったら
    const comp = car.wheels.map((w) => w.compression || 0);
    if (this.prevComp && v > 2) {
      let jump = 0; for (let k = 0; k < 4; k++) jump = Math.max(jump, Math.abs(comp[k] - this.prevComp[k]));
      this.thumpWait -= 1;
      if (jump > 0.006 && this.thumpWait <= 0) {
        const a = Math.min(0.6, jump * 25) * (inside ? 1 : 0.6);
        this.thumpG.gain.cancelScheduledValues(t);
        this.thumpG.gain.setValueAtTime(a, t); this.thumpG.gain.setTargetAtTime(0, t + 0.01, 0.04);
        this.thumpWait = 6;
      }
    }
    this.prevComp = comp;
    // 風：速度の2乗。ゆっくり強弱（突風）をつける
    this.gust += ((Math.random() - 0.5) * 0.08 - this.gust * 0.02);
    const wv = (v / 50) ** 2 * (1 + this.gust);
    this.windF.frequency.setTargetAtTime(300 + v * 9, t, 0.2);
    this.windG.gain.setTargetAtTime(Math.min(0.45, wv * (inside ? 0.18 : 0.42)), t, 0.1);
    this.whistleF.frequency.setTargetAtTime(1200 + v * 16, t, 0.3);
    this.whistleG.gain.setTargetAtTime(inside ? Math.min(0.05, Math.max(0, v - 22) / 30 * 0.03 * (1 + this.gust * 2)) : 0, t, 0.2);
    // ターボ
    if (car.spec.turbo) {
      const b = car.boost || 0;
      this.turboOsc.frequency.setTargetAtTime(1500 + b * 4500 + car.rpm * 0.25, t, 0.08);
      this.turboG.gain.setTargetAtTime(b * b * (inside ? 0.035 : 0.025), t, 0.05);
      this.turboHissG.gain.setTargetAtTime(b * (inside ? 0.05 : 0.035), t, 0.05);
      if (car.blowoff > 0) {
        const a = Math.min(0.35, car.blowoff * 0.35);
        this.bovG.gain.cancelScheduledValues(t);
        this.bovG.gain.setValueAtTime(a, t); this.bovG.gain.setTargetAtTime(0, t + 0.03, 0.12);
        this.bovF.frequency.setValueAtTime(2600, t); this.bovF.frequency.setTargetAtTime(1200, t, 0.2);
        car.blowoff = 0;
      }
    } else { this.turboG.gain.setTargetAtTime(0, t, 0.1); this.turboHissG.gain.setTargetAtTime(0, t, 0.1); }
    this.rainG.gain.setTargetAtTime(weather === 'rain' ? (inside ? 0.035 : 0.025) : 0, t, 0.5);
  }
}
