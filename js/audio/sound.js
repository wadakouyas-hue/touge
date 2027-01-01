// 音のまとめ役：エンジン（AudioWorklet）、タイヤのスキール音、路面の音（ロードノイズ・継ぎ目のゴトン）、風の音
import { Echo } from './surround.js';
import { EngineFeel } from './enginefeel.js';
import { Ambience } from './ambience.js';

// 道ばたで聞く車の音：距離 d（m）と、車の後ろがこちらを向く度合い back（-1〜1）から、大きさ・残る高い音・届くまでの遅れ
//   8m で車について行く視点と同じ大きさ、25m で約4割、100m で約1割。実際の「距離に反比例」より少しだけ遠くまで聞こえる [推]
export function hearAt(d, back = 0) {
  return { gain: Math.min(1.25, (8 / Math.max(4, d)) ** 0.85 * (0.88 + 0.12 * back)), hz: 18000 / (1 + d / 25) * (1 + 0.25 * back), delay: d / 340 };
}

// 大きな破裂音「パァン！」の波形（v0.59、数値は [推]）：鋭い圧力の山 → 広い音のはじけ → 排気管の響きと低い余韻。前もって作るので、鳴らす時の計算はごくわずか
export function makeBang(sr, rnd = Math.random) {
  const n = Math.round(sr * 0.3), d = new Float32Array(n), f1 = 170 + 60 * rnd(), f2 = 620 + 260 * rnd(); let lp = 0, top = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, w = rnd() * 2 - 1; lp += (w - lp) * 0.09;
    d[i] = Math.min(1, t / 0.0003) * ((t < 0.0025 ? 1.3 * (1 - t / 0.00125) : 0) + 0.95 * w * Math.exp(-t / 0.009) + 0.75 * Math.sin(6.2832 * f1 * t) * Math.exp(-t / 0.035) + 0.45 * Math.sin(6.2832 * f2 * t) * Math.exp(-t / 0.016) + 1.6 * lp * Math.exp(-t / 0.07)) * Math.min(1, (n - i) / (sr * 0.02));
    d[i] = Math.tanh(d[i] * 1.3); top = Math.max(top, Math.abs(d[i]));
  }
  for (let i = 0; i < n; i++) d[i] /= top;
  return d;
}

// 鳴っていない音のもとを、つなぎから外しておく（v0.96、iPhone だけ）。外している間は計算されない。鳴る時は、その場でつなぎ直す
class Voice {
  constructor(src, to, light) { this.src = src; this.to = to; this.light = light; this.on = true; this.rest = 0; src.connect(to); }
  // v = これからの大きさ。音量を変える必要がある時だけ true を返す
  use(v) {
    if (!this.light) return true;
    if (v > 1e-4) { this.rest = 0; if (!this.on) { this.on = true; this.src.connect(this.to); } } else if (this.on && ++this.rest > 90) { this.on = false; this.src.disconnect(this.to); }
    return this.on;
  }
}

export class Sound {
  // light = iPhone：聞こえ方を変えずに、音の計算を減らす
  constructor(light = false) { this.light = light; this.ready = false; this.echoOn = true; this.volume = Number(localStorage.getItem('touge.volume') || 0.8); }

  // 開始画面で先に用意し始めていることがあるので、2回目からは同じ準備を待つ
  start(layout) { if (this.ctx) this.ctx.resume(); return this.opening ||= this.open(layout); }
  async open(layout) {
    const ctx = this.ctx = new AudioContext();
    await Promise.all(['./engine-worklet.js', './tire-worklet.js'].map((f) => ctx.audioWorklet.addModule(new URL(f, import.meta.url))));
    this.build(layout);
  }

  // 音の部品を全部作ってつなぐ。音が消えたまま戻らない時は、もう一度ここを通して作り直す（watch）
  build(layout) {
    const ctx = this.ctx; this.parts = []; this.motor = null; this.trial = null;
    const play = (n) => { n.start(); this.parts.push(n); };
    // 音色のフィルター。高さをいつも少しずつ動かしているので、Safari は1秒に4万8千回計算し直す。iPhone では1秒に375回にする（耳では分からない）
    const slow = (f) => { if (this.light) try { for (const p of [f.frequency, f.Q, f.gain, f.detune]) p.automationRate = 'k-rate'; } catch { /* 古いブラウザはそのまま */ } return f; };
    const biquad = () => slow(ctx.createBiquadFilter());
    this.master = ctx.createGain(); this.master.gain.value = this.veil ? 0 : this.volume;
    this.master.connect(ctx.destination);
    if (this.course) { this.amb ||= new Ambience(ctx, this.course); this.amb.vol = this.ambVol ?? 1; this.amb.connect(this.master); } // 環境音。作った音は覚えておき、作り直しの時はつなぎ直すだけ

    // 車内/車外の違い：車内はこもった音
    this.cabin = biquad(); this.cabin.type = 'lowpass'; this.cabin.frequency.value = 20000;
    // 聞く場所：車の音は全部ここを通る。リプレイの「道ばた」のカメラでは、距離で小さく・こもり・遅れて届く（listen）。ほかの視点では素通し
    //   遅れが縮む・伸びることで、近づく時は高く、離れる時は低く聞こえる。カメラが替わる時は、もう1本へ短く切り替える
    this.airF = biquad(); this.airF.type = 'lowpass'; this.airF.frequency.value = 20000; this.airF.connect(this.master);
    this.ears = ctx.createAnalyser(); this.ears.fftSize = 2048; this.airF.connect(this.ears); this.heard = new Float32Array(2048); this.mute = 0; // 音が本当に出ているかを見張る
    this.taps = [1, 0].map((v) => { const d = ctx.createDelay(0.6), g = ctx.createGain(); d.delayTime.value = 0; g.gain.value = v; this.cabin.connect(d).connect(g).connect(this.airF); return { d, g, T: 0, v: 0 }; });
    this.tap = 0; this.earKey = null; this.ear = null;
    // 車の外で鳴る音（エンジン・タイヤ・ブローオフ）はここに集め、まわりの物からの反響にも送る
    this.outside = ctx.createGain(); this.outside.connect(this.cabin);
    this.echo = new Echo(ctx, this.outside, this.cabin, this.light ? slow : null); this.echo.enable(this.echoOn);

    this.engine = new AudioWorkletNode(ctx, 'engine-processor', { numberOfOutputs: 2, outputChannelCount: [2, 1] });
    this.setLayout(layout);
    this.engGain = ctx.createGain(); this.engGain.gain.value = 0.35;
    // マフラーの位置：3人称では出口の側から少し聞こえる
    this.engPan = ctx.createStereoPanner(); this.engPan.pan.value = 0;
    this.engine.port.onmessage = (e) => { if (e.data.pop) this.popN = (this.popN || 0) + 1; }; // バブリングの粒が鳴った知らせ（マフラーの小さな火に使う）
    this.engine.connect(this.engGain).connect(this.engPan).connect(this.outside);
    // エンジンルームの音（吸気と機械の音、v0.170 試作）。車ごとの声の時だけつなぐ
    this.bayG = ctx.createGain(); this.bayG.gain.value = 0; this.bayG.connect(this.outside); this.setVoice(this.voice || null);

    // 雑音のもと
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const V = this.voices = {}, noise = (name, to) => { const s = ctx.createBufferSource(); s.buffer = nb; s.loop = true; play(s); V[name] = new Voice(s, to, this.light); return to; };

    // タイヤの鳴き（スキール）とブレーキのこすれ：tire-worklet.js。滑りの様子は js/car/tirefeel.js
    this.tire = new AudioWorkletNode(ctx, 'tire-processor', { numberOfInputs: 0, outputChannelCount: [1] });
    this.squealG = ctx.createGain(); this.squealG.gain.value = 0.13;
    this.tire.connect(this.squealG).connect(this.outside);
    // 砂利・草の上で滑る音（ザーッ）
    this.gravelF = biquad(); this.gravelF.type = 'lowpass'; this.gravelF.frequency.value = 1400;
    this.gravelG = ctx.createGain(); this.gravelG.gain.value = 0;
    noise('gravel', this.gravelF).connect(this.gravelG).connect(this.cabin);
    // ロードノイズ：①タイヤが路面を転がる低い「ゴー」（舗装のざらつき・速度で高さが上がる）
    //               ②トレッドの溝が空気を押し出す「シャー」（タイヤの種類で変わる）
    //               ③ぬれた路面の水はね（雨・雪）
    this.roadF = biquad(); this.roadF.type = 'lowpass'; this.roadF.frequency.value = 300; this.roadF.Q.value = 0.9;
    this.roadG = ctx.createGain(); this.roadG.gain.value = 0;
    noise('road', this.roadF).connect(this.roadG).connect(this.cabin);
    this.roadBoom = biquad(); this.roadBoom.type = 'bandpass'; this.roadBoom.frequency.value = 90; this.roadBoom.Q.value = 2.0;
    this.roadBoomG = ctx.createGain(); this.roadBoomG.gain.value = 0;
    noise('roadBoom', this.roadBoom).connect(this.roadBoomG).connect(this.cabin);
    this.treadF = biquad(); this.treadF.type = 'bandpass'; this.treadF.frequency.value = 900; this.treadF.Q.value = 1.4;
    this.treadG = ctx.createGain(); this.treadG.gain.value = 0;
    noise('tread', this.treadF).connect(this.treadG).connect(this.cabin);
    this.splashF = biquad(); this.splashF.type = 'highpass'; this.splashF.frequency.value = 1800;
    this.splashG = ctx.createGain(); this.splashG.gain.value = 0;
    noise('splash', this.splashF).connect(this.splashG).connect(this.cabin);
    // 駆動系：変速の「コッ」と、ギアのうなり（変速機・最終ギア）
    this.efeel = new EngineFeel();
    this.clackF = biquad(); this.clackF.type = 'bandpass'; this.clackF.frequency.value = 480; this.clackF.Q.value = 2.2;
    this.clackG = ctx.createGain(); this.clackG.gain.value = 0;
    noise('clack', this.clackF).connect(this.clackG).connect(this.cabin);
    this.whine = [0, 1].map(() => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = 200; g.gain.value = 0; o.connect(g).connect(this.cabin); play(o); return { o, g }; });
    this.efeel.pop = this.pop || 0;
    this.bangBuf = [0, 1, 2].map(() => { const b = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.3), ctx.sampleRate); b.getChannelData(0).set(makeBang(ctx.sampleRate)); return b; });
    // 継ぎ目・マンホールの「ゴトン」：足が急に縮んだ時に短く鳴らす
    this.thumpF = biquad(); this.thumpF.type = 'lowpass'; this.thumpF.frequency.value = 160; this.thumpF.Q.value = 1.5;
    this.thumpG = ctx.createGain(); this.thumpG.gain.value = 0;
    noise('thump', this.thumpF).connect(this.thumpG).connect(this.cabin);
    this.prevComp = null; this.thumpWait = 0;
    // 風：速度の2乗で大きくなる。①広い帯域の「ゴーッ」②車内ではピラーやミラーの「ヒュー」という風切り音
    this.windF = biquad(); this.windF.type = 'bandpass'; this.windF.frequency.value = 500; this.windF.Q.value = 0.6;
    this.windG = ctx.createGain(); this.windG.gain.value = 0;
    noise('wind', this.windF).connect(this.windG).connect(this.cabin);
    this.whistleF = biquad(); this.whistleF.type = 'bandpass'; this.whistleF.frequency.value = 1800; this.whistleF.Q.value = 9;
    this.whistleG = ctx.createGain(); this.whistleG.gain.value = 0;
    noise('whistle', this.whistleF).connect(this.whistleG).connect(this.master);
    this.gust = 0;
    // ターボ：タービンの「ヒューン」（回転とともに高くなる）＋吸気の「シュー」、アクセルを戻した時のブローオフ「プシュッ」
    this.turboOsc = ctx.createOscillator(); this.turboOsc.type = 'sine'; this.turboOsc.frequency.value = 2000;
    this.turboG = ctx.createGain(); this.turboG.gain.value = 0;
    V.turbo = new Voice(this.turboOsc, this.turboG, this.light); this.turboG.connect(this.cabin); play(this.turboOsc);
    this.turboHissF = biquad(); this.turboHissF.type = 'bandpass'; this.turboHissF.frequency.value = 4000; this.turboHissF.Q.value = 1.5;
    this.turboHissG = ctx.createGain(); this.turboHissG.gain.value = 0;
    noise('turboHiss', this.turboHissF).connect(this.turboHissG).connect(this.cabin);
    this.bovF = biquad(); this.bovF.type = 'bandpass'; this.bovF.frequency.value = 2200; this.bovF.Q.value = 0.8;
    this.bovG = ctx.createGain(); this.bovG.gain.value = 0;
    noise('bov', this.bovF).connect(this.bovG).connect(this.outside);
    // 雨音
    this.rainF = biquad(); this.rainF.type = 'highpass'; this.rainF.frequency.value = 2500;
    this.rainG = ctx.createGain(); this.rainG.gain.value = 0;
    noise('rain', this.rainF).connect(this.rainG).connect(this.master);
    this.ready = true;
  }

  // ハイブリッドのモーターの「ヒューン」（v0.122、[推]）。ハイブリッドの車に乗った時だけ作る。発振器2本だけなので軽い
  //   低い方 = 回転8・16倍の高さを持つ音、高い方 = 力をかけた時に目立つ24倍の細い音
  motorSound(M, inside, t) {
    if (!this.motor) {
      const ctx = this.ctx, w = ctx.createPeriodicWave(new Float32Array(7), new Float32Array([0, 0.55, 1, 0.22, 0.3, 0.08, 0.12])), out = ctx.createGain(); out.connect(this.outside);
      this.motor = [0, 1].map((k) => { const o = ctx.createOscillator(), g = ctx.createGain(); if (k) o.type = 'sine'; else o.setPeriodicWave(w); g.gain.value = 0; o.connect(g).connect(out); o.start(); this.parts.push(o); return { o, g }; });
    }
    const a = M ? (this.engVol ?? 0.7) * M.amp * (inside ? 0.029 : 0.02) : 0, gen = M?.gen || 0; // v0.126（yas「うるさすぎる」）: 約16dB 下げ、ふだんはロードノイズに埋もれるくらいに [推]
    this.motor.forEach((m, k) => { if (M) m.o.frequency.setTargetAtTime(Math.min(9000, M.hz * (k ? 24 : 1)), t, 0.02); m.g.gain.setTargetAtTime(a * (k ? 0.45 * (M?.bright || 0) * (1 - gen) + 0.75 * gen : 1 - 0.45 * gen), t, 0.04); });
  }

  // 音の見張り（v0.124、yas「プレリュードでゲームの音が全て消える」）。走っている間はロードノイズなどで必ず音があるので、
  //   約2秒つづけて完全な無音・数でない値・音の時計が止まる、のどれかなら、音の部品を作り直す。原因は設定「音」に出す
  watch(car, dt) {
    if (this.hold || this.ctx.startRendering) return; // レクチャーで止めて読む間と、試験の書き出しは見張らない
    if ((this.watchT = (this.watchT || 0) + dt) < 0.5) return;
    this.watchT = 0; const ctx = this.ctx, t = ctx.currentTime, stopped = t === this.clock; this.clock = t;
    let why = '';
    if (ctx.state !== 'running' || stopped) why = `停止（${ctx.state}）`;
    else {
      const a = this.heard; this.ears.getFloatTimeDomainData(a); let top = 0, bad = false; for (const x of a) if (Number.isFinite(x)) top = Math.max(top, Math.abs(x)); else bad = true;
      if (bad) why = '計算の誤り'; else if (top < 1e-7 && car.speed > 4 && !this.ear) why = '無音';
    }
    if (!why) { this.mute = 0; return; }
    if (++this.mute < (why === '計算の誤り' ? 1 : 4)) return;
    this.mute = 0; this.fixes = (this.fixes || 0) + 1; this.fault = { why, id: car.spec.id, n: this.fixes }; console.warn('音を戻します', this.fault); this.onFault?.(this.fault);
    if (why.startsWith('停止')) { this.revive(); return; }
    this.rebuild();
  }
  rebuild() {
    this.ready = false; this.master.disconnect(); this.ears.disconnect();
    for (const n of this.parts) { try { n.stop(); n.disconnect(); } catch { /* もう止まっている */ } }
    for (const w of [this.engine, this.tire]) { w.port.postMessage({ die: true }); w.disconnect(); }
    this.build(this.layout); this.setLayout(this.layout, this.exhaust || null); if (this.tune) this.setTune(this.tune);
  }
  // iPhone は、電話・別のアプリ・消音などで音の再生そのものを止めることがある。すぐ再開を頼み、だめなら次に画面やボタンに触れた時にもう一度頼む
  revive() {
    const go = () => this.ctx.resume().catch(() => {}); go(); if (this.waiting) return;
    this.waiting = true; const on = () => { if (!this.resting) go(); if (this.ctx.state === 'running') { this.waiting = false; for (const k of KEYS) removeEventListener(k, on, true); } };
    const KEYS = ['touchend', 'pointerdown', 'keydown']; for (const k of KEYS) addEventListener(k, on, true);
  }

  rest(z) { if (!this.ready || z === !!this.resting) return; this.resting = z; if (z) this.ctx.suspend(); else this.ctx.resume(); }
  // exhaust: 車の排気系の設定（null ならエンジン形式ごとの初期値）
  setLayout(layout, exhaust = null) { this.layout = layout; this.exhaust = exhaust; if (this.engine) this.engine.port.postMessage({ layout, exhaust }); }
  bang(v) { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.bangBuf[Math.random() * 3 | 0]; s.playbackRate.value = 0.9 + 0.25 * Math.random(); g.gain.value = v; s.connect(g).connect(this.engPan); s.start(); this.bangN = (this.bangN || 0) + 1; }
  setEcho(on) { this.echoOn = on; if (this.echo) this.echo.enable(on); }
  // 車ごとの声（voice.js）。null = 今までの音
  setVoice(v) {
    this.voice = v; if (!this.engine) return; this.engine.port.postMessage({ voice: v, inside: this.insideNow = false });
    if (!!v !== !!this.bayOn || this.bayTo !== this.bayG) { if (this.bayOn && this.bayTo === this.bayG) this.engine.disconnect(this.bayG, 1); if (v) this.engine.connect(this.bayG, 1); this.bayOn = !!v; this.bayTo = this.bayG; }
  }
  // エンジンルームの音の大きさ：車内と、エンジンが真ん中にある車の後ろでは、近くに聞こえる [推]
  bayK(inside) { const v = this.voice; return !v ? 0 : inside ? 0.9 : v.at === 'mid' ? 0.6 : 0.3; }
  setTune(tune) { this.tune = tune; this.pop = tune.pop || 0; if (this.efeel) this.efeel.pop = this.pop; if (this.engine) this.engine.port.postMessage({ tune }); }
  // パイロンに当たった音：短い「ポコン」
  knock(v) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.12);
    g.gain.setValueAtTime(Math.min(0.5, 0.15 + v * 0.02), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.2);
  }
  // 遠い花火の「ドーン」：wait 秒後（音の届く遅れ）、k = 玉の大きさ 0〜1（v0.103）
  boom(wait, k) {
    if (!this.ready || this.resting) return;
    const ctx = this.ctx, t = ctx.currentTime + wait, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.bangBuf[Math.random() * 3 | 0]; s.playbackRate.value = 0.16 + 0.05 * Math.random(); f.type = 'lowpass'; f.frequency.value = 170 + 60 * k;
    g.gain.setValueAtTime(0.32 * (0.5 + k * 0.6), t); g.gain.exponentialRampToValueAtTime(0.002, t + 1.5);
    s.connect(f).connect(g).connect(this.master); s.start(t); s.stop(t + 1.6);
  }
  // りんごチケットをもらった時の、小さな2つの音
  // 星3以上に出会った時の音：1 = 星3（3つの音）、2 = 極まれ、3 = 超激レア（少し不思議な響き）
  rare(lv) {
    if (!this.ready) return; const ctx = this.ctx, N = [[784, 988, 1319], [784, 1047, 1319, 1568], [554, 740, 932, 1109, 1480, 1865]][lv - 1], gap = lv === 3 ? 0.13 : 0.10;
    N.forEach((f, k) => { const t = ctx.currentTime + k * gap, o = ctx.createOscillator(), g = ctx.createGain(), L = lv === 3 ? 1.5 : 0.8; o.type = lv === 3 ? 'triangle' : 'sine'; o.frequency.value = f; if (lv === 3) o.detune.linearRampToValueAtTime(k % 2 ? 22 : -22, t + L); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.065, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0005, t + L); o.connect(g).connect(this.master); o.start(t); o.stop(t + L + 0.05); });
  }
  chime() {
    if (!this.ready) return;
    const ctx = this.ctx;
    [1046.5, 1568].forEach((f, k) => {
      const t = ctx.currentTime + k * 0.11, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.55);
      o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.6);
    });
  }
  // スキール音の高さ（設定「音」、1 = 標準）。動かした時に、止まっていても短く試し聞きできる
  // エンジン・排気・変速の音の大きさ。x = 設定のつまみ（1 = 標準）。v0.66 で標準を前の 0.7倍（-3dB）に下げた（yas「少し大きすぎる」）
  setEngVol(x) { this.engVol = 0.7 * x; }
  setSqueal(p, listen) {
    this.squealPitch = p;
    if (!listen || !this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    if (this.trial) { this.trial.disconnect(); clearTimeout(this.trialT); }
    const n = this.trial = new AudioWorkletNode(ctx, 'tire-processor', { numberOfInputs: 0, outputChannelCount: [1] }), g = ctx.createGain();
    g.gain.value = 0.13; n.connect(g).connect(this.master);
    n.parameters.get('fHz').value = 640 * p; n.parameters.get('fAmp').setValueAtTime(0.7, t); n.parameters.get('fAmp').setTargetAtTime(0, t + 0.7, 0.05);
    this.trialT = setTimeout(() => { n.disconnect(); g.disconnect(); if (this.trial === n) this.trial = null; }, 1300);
  }
  setVolume(v) { this.volume = v; localStorage.setItem('touge.volume', String(v)); if (this.master && !this.veil) { this.master.gain.cancelScheduledValues(0); this.master.gain.value = v; } }
  // 入口の画面（veil = true の間は音を出さない）から開く時、sec 秒かけて大きくする
  fadeIn(sec) { this.veil = false; if (!this.master) return; const g = this.master.gain, t = this.ctx.currentTime; g.cancelScheduledValues(0); g.setValueAtTime(0, t); g.linearRampToValueAtTime(this.volume, t + sec); }

  // リプレイの「道ばた」のカメラの位置で聞く（v0.60、yas「遠くても一定の音」。数値は [推]）。ear = null なら車について行く
  //   ear.key = カメラの番号、ear.d = 車までの距離 m、ear.back = 車の後ろ（マフラー側）がカメラを向く度合い -1〜1、ear.speed = 再生の速さ
  listen(ear, dt) {
    if (!this.ready) return;
    const t = this.ctx.currentTime; this.ear = ear;
    const a = ear ? hearAt(ear.d, ear.back) : { gain: 1, hz: 20000, delay: 0 }, z = Math.max(0, 1 - (this.slow ?? 1)), want = ear ? Math.min(0.55, a.delay / Math.max(1, ear.speed || 1)) : 0; // 早送りでは音の高さが変わりすぎないようにする
    if (z > 0) { a.gain *= 1 - 0.75 * z; a.hz = Math.min(a.hz, 900 * (20 ** (1 - z))); } // ゴール後のスローモーション：車の音を遠く、こもらせる（v0.169、[推]）
    const key = ear ? ear.key : null; let p = this.taps[this.tap];
    if (key !== this.earKey || Math.abs(want - p.v) > 0.3 * Math.max(dt, 0.004)) {
      // カメラが替わった・早送りや巻き戻しでとんだ時
      this.earKey = key; p.g.gain.setTargetAtTime(0, t, 0.008); this.tap = 1 - this.tap; p = this.taps[this.tap];
      p.d.delayTime.cancelScheduledValues(t); p.d.delayTime.setValueAtTime(want, t); p.T = t; p.v = want;
      this.airF.frequency.setTargetAtTime(a.hz, t, 0.01); p.g.gain.setTargetAtTime(a.gain, t, 0.008); return;
    }
    p.g.gain.setTargetAtTime(a.gain, t, 0.03); this.airF.frequency.setTargetAtTime(a.hz, t, 0.05);
    if (!ear) return;
    // 遅れは、画面1コマの時間ぶんずつ、なめらかにつないで動かす（時計の細かいずれで音がふるえないように）
    let T = p.T + dt; if (T < t + 0.01 || T > t + 0.12) T = t + 0.05;
    if (T > p.T) { p.d.delayTime.linearRampToValueAtTime(want, T); p.T = T; p.v = want; }
  }

  // 環境音の大きさ（設定「音」、1 = 標準、0 = なし）
  setAmb(x) { this.ambVol = x; if (this.amb) this.amb.vol = x; }
  // メニュー（開始・選択・設定の画面）の音（v0.157、yas）：車の音は止まっている時のアイドリングだけ。d = カメラから車までの m。15m から小さくし、26m より遠いと鳴らさない（エンジンの計算も止まる）[推]
  //   ハイブリッドは、止まっている間は実車と同じくエンジンが止まっているので無音
  idle(car, d, weather, around, dt, quiet = 1) { // quiet = 走行中に止めた時は小さく
    if (!this.ready) return;
    const t = this.ctx.currentTime, P = this.engine.parameters, near = Math.max(0, Math.min(1, (26 - d) / 11)), s = car.spec, on = near > 0 && !s.hybrid;
    if ((this.lopeT = (this.lopeT || 0) - dt) <= 0) { this.lopeT = 0.12; this.lope = (Math.random() - 0.5) * 0.045; }
    P.get('rpm').setTargetAtTime(on ? (s.idleRpm + 100) * (1 + this.lope) : 0, t, on ? 0.15 : 0.02);
    P.get('load').setTargetAtTime(-0.5, t, 0.1); P.get('vtec').setTargetAtTime(0, t, 0.05); P.get('cut').setTargetAtTime(0, t, 0.02);
    this.cabin.frequency.setTargetAtTime(16000, t, 0.1); if (this.voice) this.voiceAt(false); this.engPan.pan.setTargetAtTime(0, t, 0.1);
    this.engGain.gain.setTargetAtTime(on ? 0.42 * 1.1 * near * hearAt(d).gain * (this.engVol ?? 0.7) * quiet : 0, t, 0.15);
    this.bayG.gain.setTargetAtTime(on ? 0.42 * 1.1 * near * hearAt(d).gain * (this.engVol ?? 0.7) * quiet * this.bayK(false) : 0, t, 0.15);
    for (const k in this.voices) if (k !== 'rain') { this.voices[k].use(0); this[k + 'G'].gain.setTargetAtTime(0, t, 0.1); }
    const rain = weather === 'rain' ? 0.0057 * quiet : 0; if (this.voices.rain.use(rain)) this.rainG.gain.setTargetAtTime(rain, t, 0.5);
    for (const w of this.whine) w.g.gain.setTargetAtTime(0, t, 0.05); if (this.motor) this.motorSound(null, false, t);
    const Q = this.tire.parameters; for (const k of ['fAmp', 'rAmp', 'grind', 'fAbs', 'rAbs', 'speed']) Q.get(k).setTargetAtTime(0, t, 0.05);
    if (around) this.echo.set(around, 1); this.amb?.prep();
  }

  voiceAt(inside) { if (inside !== this.insideNow) this.engine.port.postMessage({ inside: this.insideNow = inside }); }
  // around: 車のまわりの様子（surround.js）
  update(car, view, weather, around, dt = 1 / 60, live = true) {
    if (!this.ready) return;
    if (dt > 0) { this.watch(car, dt); if (!this.ready) return; }
    const t = this.ctx.currentTime, P = this.engine.parameters, V = this.voices;
    const amp = (k, x, c) => { if (V[k].use(x)) this[k + 'G'].gain.setTargetAtTime(x, t, c); }; // 続けて鳴る音の大きさ
    const thr = car.input.throttle;
    const EF = this.efeel.update(car, dt, live);
    this.fx = { bang: EF.bang, by: EF.by, burst: EF.burst && this.pop >= 0.3 ? EF.burst : 0, pops: this.popN || 0 }; this.popN = 0; // 見た目の火（js/game/carfx.js）
    P.get('rpm').setTargetAtTime(EF.rpm, t, 0.01);
    P.get('load').setTargetAtTime(EF.load, t, 0.02);
    if (EF.burst) this.engine.port.postMessage({ burst: EF.burst });
    P.get('vtec').setTargetAtTime(car.spec.vtecRpm && car.rpm > car.spec.vtecRpm && thr > 0.5 ? 1 : 0, t, 0.05);
    P.get('cut').setTargetAtTime(car.limiterCut ? 1 : 0, t, 0.005);
    const inside = view !== 'chase', E = this.engVol ?? 0.7;
    const vo = this.voice, open = (this.tune?.muffler || 'stock') !== 'stock' && vo?.open?.cabHz;
    this.cabin.frequency.setTargetAtTime(inside ? open || vo?.cab.hz || 2600 : 16000, t, 0.05); if (this.voice) this.voiceAt(inside);
    this.engGain.gain.setTargetAtTime((inside ? 0.55 : 0.42) * EF.mod * E, t, EF.mod === 1 ? 0.05 : 0.012);
    this.bayG.gain.setTargetAtTime((inside ? 0.55 : 0.42) * EF.mod * E * this.bayK(inside), t, 0.03);
    if (EF.bang) this.bang(E * EF.bang * (inside ? 0.72 : 0.6) * (0.75 + 0.25 * Math.min(1, this.pop)));
    V.clack.use(EF.clack);
    if (EF.clack) { this.clackG.gain.cancelScheduledValues(t); this.clackG.gain.setValueAtTime(E * EF.clack * (inside ? 0.5 : 0.2), t); this.clackG.gain.setTargetAtTime(0, t + 0.008, 0.016); }
    this.whine.forEach((w, k) => { w.o.frequency.setTargetAtTime(Math.min(6000, EF.whine[k * 2]), t, 0.02); w.g.gain.setTargetAtTime(E * EF.whine[k * 2 + 1] * (inside ? 1 : 0.35), t, 0.04); });
    if (EF.motor || this.motor) this.motorSound(EF.motor, inside, t);
    if (around) this.echo.set(around, this.ear ? Math.min(2.2, hearAt(this.ear.d, 0).gain ** -0.4) : inside ? 0.8 : 1); // 遠くで聞くほど、響きの割合が増える
    // タイヤの鳴き・こすれ
    const v = car.speed, FE = car.feel;
    if (FE) {
      const Q = this.tire.parameters, set = (k, x, c = 0.02) => Q.get(k).setTargetAtTime(x, t, c), wet = weather === 'rain' ? 0.75 : 1; // ぬれた路面では鳴きが小さい
      const cue = this.gripCue !== false; set('cue', cue ? 1 : 0); // 後輪は少し高く鳴らし、どちらが滑ったか聞き分けられるようにする
      for (const [k, a] of [['f', FE.F], ['r', FE.R]]) { const A = cue ? a.level : a.sq; set(k + 'Amp', Math.min(1.5, A) * wet); if (A > 0.01) { set(k + 'Hz', a.hz * this.squealPitch * (cue && k === 'r' ? 1.18 : 1), 0.04); set(k + 'Grip', a.grip); set(k + 'Brake', a.brake); set(k + 'Spin', a.spin); } }
      set('grind', FE.grind); set('fAbs', FE.absF); set('rAbs', FE.absR); set('speed', v);
      amp('gravel', Math.min(0.35, FE.loose * 0.12), 0.05);
    }
    // マフラーの位置（3人称だけ）
    const side = this.exhaust ? this.exhaust.side : 'center';
    this.engPan.pan.setTargetAtTime(inside || this.ear ? 0 : (side === 'right' ? 0.25 : side === 'left' ? -0.25 : 0), t, 0.1);
    // ロードノイズ
    const tireLoud = { mud: 1.9, comfort: 0.75, sportRadial: 1.0, sport: 1.3, flagship: 1.45 }[car.spec.tireType] || 1;
    const wetRoad = weather === 'rain';
    const onPave = car.wheels.some((w) => w.contact && w.surface && w.surface.rough < 0.3);
    const rr = car.surfaceRumble || 0;
    const kv = Math.min(1.4, v / 30);
    const cab = inside ? 1.0 : 0.6;   // 車内は床から響く分、ゴー音が大きい
    amp('road', Math.min(0.55, kv * (0.16 + rr * 0.8) * cab), 0.05);
    this.roadF.frequency.setTargetAtTime(180 + v * 4 + rr * 900, t, 0.1);
    this.roadBoom.frequency.setTargetAtTime(70 + v * 0.8, t, 0.2);
    amp('roadBoom', onPave ? Math.min(0.25, kv * 0.12 * cab) : 0, 0.1);
    this.treadF.frequency.setTargetAtTime((500 + v * 14) * (car.spec.tireType === 'mud' ? 0.55 : 1), t, 0.1);
    amp('tread', onPave ? Math.min(0.12, (v / 40) ** 1.5 * 0.05 * tireLoud * (inside ? 0.6 : 1)) : 0, 0.1);
    amp('splash', wetRoad && v > 1 ? Math.min(0.032, (v / 30) * 0.014 * (inside ? 0.7 : 1)) : 0, 0.1);
    // ゴトン：どれかの車輪の縮みが一瞬で 6mm 以上変わったら
    const comp = car.wheels.map((w) => w.compression || 0); V.thump.use(0); V.bov.use(0);
    if (this.prevComp && v > 2) {
      let jump = 0; for (let k = 0; k < 4; k++) jump = Math.max(jump, Math.abs(comp[k] - this.prevComp[k]));
      this.thumpWait -= 1;
      if (jump > 0.006 && this.thumpWait <= 0) {
        const a = Math.min(0.6, jump * 25) * (inside ? 1 : 0.6); V.thump.use(a);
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
    amp('wind', Math.min(0.45, wv * (inside ? 0.18 : this.ear ? 0.12 : 0.27)), 0.1);
    this.whistleF.frequency.setTargetAtTime(1200 + v * 16, t, 0.3);
    amp('whistle', inside ? Math.min(0.05, Math.max(0, v - 22) / 30 * 0.03 * (1 + this.gust * 2)) : 0, 0.2);
    // ターボ
    if (car.spec.turbo?.sc) {
      // スーパーチャージャー：中の羽根が回る「ミャー」。エンジンの回転にそのまま比例し、踏んだ時だけ聞こえる。プシュッは鳴らない [推]
      const b = car.boost || 0, r = car.rpm / car.spec.redline;
      this.turboOsc.frequency.setTargetAtTime(car.rpm * 0.253, t, 0.02);
      amp('turbo', b * (0.15 + 0.85 * r * r) * (inside ? 0.022 : 0.016), 0.05);
      amp('turboHiss', b * r * (inside ? 0.02 : 0.014), 0.05); car.blowoff = 0;
    } else if (car.spec.turbo) {
      const b = car.boost || 0;
      this.turboOsc.frequency.setTargetAtTime(1500 + b * 4500 + car.rpm * 0.25, t, 0.08);
      amp('turbo', b * b * (inside ? 0.035 : 0.025), 0.05);
      amp('turboHiss', b * (inside ? 0.05 : 0.035), 0.05);
      if (car.blowoff > 0) {
        const a = Math.min(0.35, car.blowoff * 0.35); V.bov.use(a);
        this.bovG.gain.cancelScheduledValues(t);
        this.bovG.gain.setValueAtTime(a, t); this.bovG.gain.setTargetAtTime(0, t + 0.03, 0.12);
        this.bovF.frequency.setValueAtTime(2600, t); this.bovF.frequency.setTargetAtTime(1200, t, 0.2);
        car.blowoff = 0;
      }
    } else { amp('turbo', 0, 0.1); amp('turboHiss', 0, 0.1); }
    amp('rain', weather === 'rain' ? (inside ? 0.008 : 0.0057) : 0, 0.5);
  }
}
