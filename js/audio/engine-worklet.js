// エンジン音の合成（AudioWorklet）。録音素材を使わず、シリンダーの点火の間隔から音を作る。
// 点火ごとに排気の「ポン」という圧力の波を出し、排気管の響き（共鳴）を通す。
// エンジン形式の違いは、点火の間隔・左右バンクの排気管の長さの差・点火ごとの強さのばらつきで表す。

const LAYOUTS = {
  // fire: 720° のうち点火する角度、delay: その気筒の排気が集合部に届くまでの遅れ(ms)、amp: 強さ
  i3: { fire: [0, 240, 480], delay: [0, 0.2, 0.1], amp: [1, 0.97, 1.02], pipeHz: 95, rasp: 820, body: 1.0 },
  i4: { fire: [0, 180, 360, 540], delay: [0, 0.15, 0.05, 0.2], amp: [1, 0.98, 1.01, 0.99], pipeHz: 130, rasp: 1100, body: 0.9 },
  // 直列5気筒: 144°ごとの等間隔。3気筒と6気筒の間の、少しうなる音 [推]
  i5: { fire: [0, 144, 288, 432, 576], delay: [0, 0.3, 0.1, 0.4, 0.2], amp: [1, 0.96, 1.03, 0.95, 1.02], pipeHz: 110, rasp: 950, body: 1.0 },
  // ロータリー2ローター（13B）: 出力軸1回転に2回の爆発。間隔は直4と同じだが、排気の出口が大きく開くので立ち上がりが鋭く、高い音が多い [推]
  r2: { fire: [0, 180, 360, 540], delay: [0, 0.5, 0.02, 0.52], amp: [1.04, 0.93, 1.02, 0.95], pipeHz: 165, rasp: 1900, body: 0.75 },
  // ロータリー3ローター（20B）: 出力軸1回転に3回の爆発。直6と同じ間隔で、2ローターより澄んで高い音 [推]
  r3: { fire: [0, 120, 240, 360, 480, 600], delay: [0, 0.35, 0.7, 0.02, 0.37, 0.72], amp: [1.03, 0.95, 1.0, 1.02, 0.96, 0.99], pipeHz: 180, rasp: 2050, body: 0.72 },
  // 直列6気筒（点火順 1-5-3-6-2-4、120°ごと）：前3気筒・後3気筒で排気が2系統に分かれ、なめらかで澄んだ音
  i6: { fire: [0, 120, 240, 360, 480, 600], bank: [0, 1, 0, 1, 0, 1], delay: [0, 0.35, 0.1, 0.4, 0.05, 0.3], amp: [1, 0.99, 1.01, 0.98, 1.0, 0.99], pipeHz: 120, rasp: 1500, body: 0.9 },
  // 60°V6：左右バンクが交互。バンクごとの排気管長の差で少しうなる
  v6: { fire: [0, 120, 240, 360, 480, 600], bank: [0, 1, 0, 1, 0, 1], delay: [0, 0.9, 0.05, 0.95, 0.1, 0.85], amp: [1, 0.95, 1.02, 0.96, 1.0, 0.94], pipeHz: 150, rasp: 1300, body: 0.85 },
  // 水平対向4（等長でない排気管）：点火は等間隔だが、届く時間が気筒でばらばら → 「ドロドロ」
  b4: { fire: [0, 180, 360, 540], bank: [0, 1, 0, 1], delay: [0, 4.2, 0.6, 5.0], amp: [1.12, 0.82, 1.04, 0.9], pipeHz: 110, rasp: 900, body: 1.15 },
  // 水平対向6：120°ごとの等間隔で左右のバンクが交互。左右の排気管の長さが少し違い、なめらかで低め [推]
  b6: { fire: [0, 120, 240, 360, 480, 600], bank: [0, 1, 0, 1, 0, 1], delay: [0, 1.3, 0.1, 1.45, 0.05, 1.2], amp: [1.03, 0.94, 1.0, 0.95, 1.02, 0.93], pipeHz: 105, rasp: 1150, body: 1.05 },
  // クロスプレーンV8：全体は90°等間隔、バンクで見ると不等間隔 → 低いうなり
  v8: { fire: [0, 90, 180, 270, 360, 450, 540, 630], bank: [0, 1, 1, 0, 1, 0, 0, 1], delay: [0, 1.4, 1.5, 0.1, 1.3, 0.05, 0.15, 1.45], amp: [1.1, 0.92, 0.96, 1.05, 0.9, 1.08, 1.02, 0.94], pipeHz: 85, rasp: 700, body: 1.3 },
  // V12（60度・等間隔、センチュリー）: 直6が2つ、左右のバンクが交互に火を付ける。静かでなめらか [推]
  v12: { fire: [0, 60, 120, 180, 240, 300, 360, 420, 480, 540, 600, 660], bank: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], delay: [0, 0.25, 0.05, 0.3, 0.1, 0.2, 0, 0.3, 0.05, 0.25, 0.1, 0.2], amp: [1.02, 0.98, 1, 1.01, 0.99, 1, 1.01, 0.98, 1, 1.02, 0.99, 1], pipeHz: 95, rasp: 1300, body: 0.75 },
};

// 排気系の初期値（エンジン形式ごと）。車ごとの値は specs.js の exhaust で上書きする。すべて [推]
//  spread: エキマニの各気筒の長さの差の倍率（等長 0.3〜不等長 1.0 以上）
//  merge: 集合のしかた '4-1' | '4-2-1' | '3-1' | 'dual'（左右バンク別々）
//  pipeLen: 排気管の長さ m（響きの高さ）、pipeDia: 太さ mm
//  center: 中間のタイコ 0（無し）〜1（大）、rear: リアのタイコ 'chamber'（純正の部屋式）| 'straight'（ストレート）| 'none'
//  tips: マフラー本数、side: 'center' | 'left' | 'right' | 'both'
export const EXHAUST_DEFAULTS = {
  i3: { spread: 1, merge: '3-1', pipeLen: 2.5, pipeDia: 48, center: 0.6, rear: 'chamber', tips: 1, side: 'right' },
  i4: { spread: 1, merge: '4-2-1', pipeLen: 1.85, pipeDia: 55, center: 0.6, rear: 'chamber', tips: 1, side: 'right' },
  i5: { spread: 0.8, merge: '5-1', pipeLen: 2.4, pipeDia: 58, center: 0.7, rear: 'chamber', tips: 1, side: 'right' },
  r2: { spread: 0.6, merge: '2-1', pipeLen: 2.2, pipeDia: 72, center: 0.55, rear: 'chamber', tips: 2, side: 'right' },
  r3: { spread: 0.4, merge: '3-1', pipeLen: 2.6, pipeDia: 72, center: 0.75, rear: 'chamber', tips: 4, side: 'both' },
  i6: { spread: 1, merge: '6-2-1', pipeLen: 2.0, pipeDia: 60, center: 0.6, rear: 'chamber', tips: 1, side: 'right' },
  v6: { spread: 1, merge: 'dual', pipeLen: 1.6, pipeDia: 55, center: 0.6, rear: 'chamber', tips: 2, side: 'both' },
  b4: { spread: 1, merge: '4-2-1', pipeLen: 2.2, pipeDia: 60, center: 0.6, rear: 'chamber', tips: 2, side: 'both' },
  b6: { spread: 1, merge: 'dual', pipeLen: 2.2, pipeDia: 55, center: 0.8, rear: 'chamber', tips: 2, side: 'both' },
  v8: { spread: 1, merge: 'dual', pipeLen: 2.8, pipeDia: 60, center: 0.6, rear: 'chamber', tips: 2, side: 'both' },
  v12: { spread: 0.3, merge: 'dual', pipeLen: 2.9, pipeDia: 54, center: 1.0, rear: 'chamber', tips: 2, side: 'both' },
};
//  diesel: ディーゼルのガラガラ音の強さ（0 = ガソリン、乗用車 0.6、トラック 1）[推]
//    軽油が一気に燃える時の衝撃でエンジンの鉄の塊が鳴る音。排気管は通らない。止まっている時と低い回転で目立ち、
//    燃料を切っている間（アクセルを戻した時）は、噴射と動弁の軽いカチカチだけが残る
const KNOCK = [[950, 9, 1.0], [1750, 11, 0.8], [2900, 12, 0.5]]; // 鳴る高さ Hz・響きの長さ・強さ [推]
// マフラーの種類（yas 2026-12-23）。車ごとの純正の排気系を元に、タイコの量（center・rear）と響きの高さ pitch を変える。数値は [推]
//  sport: リアを筒抜けのタイコに。低めで太い。straight（直管）: タイコ無し。高い音まで抜けて大きい
export const MUFFLERS = {
  stock: {},
  sport: { center: 0.7, rear: 'straight', dia: 1.1, pitch: 0.93, gain: 1.08 },
  straight: { center: 0, rear: 'none', dia: 1.2, pitch: 1.1, gain: 1.15 },
};
const REAR_MUFFLE = { chamber: 0.65, straight: 0.3, none: 0 };

class Biquad {
  constructor() { this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0; this.x1 = 0; this.x2 = 0; this.y1 = 0; this.y2 = 0; }
  bandpass(f, q, sr) { const w = 2 * Math.PI * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al; this.b0 = al / a0; this.b1 = 0; this.b2 = -al / a0; this.a1 = -2 * Math.cos(w) / a0; this.a2 = (1 - al) / a0; }
  lowpass(f, q, sr) { const w = 2 * Math.PI * Math.min(f, sr * 0.45) / sr, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al; this.b0 = (1 - c) / 2 / a0; this.b1 = (1 - c) / a0; this.b2 = this.b0; this.a1 = -2 * c / a0; this.a2 = (1 - al) / a0; }
  peak(f, q, db, sr) { const A = 10 ** (db / 40), w = 2 * Math.PI * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al / A; this.b0 = (1 + al * A) / a0; this.b1 = -2 * Math.cos(w) / a0; this.b2 = (1 - al * A) / a0; this.a1 = this.b1; this.a2 = (1 - al / A) / a0; }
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
    this.ex = null; this.tune = { muffle: 0, pitch: 1 };
    this.pops = []; this.popEnv = 0; this.hot = 0; this.popBP = new Biquad(); // バブリング
    this.port.onmessage = (e) => {
      if (e.data.die) { this.dead = true; return; } // 音を作り直した時、前の計算を終わらせる
      if (e.data.layout) this.setLayout(e.data.layout);
      if (e.data.exhaust !== undefined) this.ex = e.data.exhaust;
      if (e.data.tune) this.tune = e.data.tune;
      if (e.data.voice !== undefined) this.setVoice(e.data.voice); // 車ごとの声（v0.170）。null = 今までの音
      if (e.data.inside !== undefined) this.inside = e.data.inside;
      // 全開で上の段へ入れた時の「ボッ」（バブリングの鳴るマフラーだけ）
      if (e.data.burst && (this.tune.pop || 0) >= 0.3) for (let k = 0; k < e.data.burst; k++) this.pops.push({ wait: 1 + Math.round((0.03 + 0.05 * k + 0.02 * Math.random()) * sampleRate), a: 1.1 - 0.3 * k });
    };
    this.bpMid = new Biquad(); this.diffLP = new Biquad(); this.mufLP = new Biquad();
    this.knockBP = KNOCK.map(() => new Biquad()); this.knock = 0; this.pilot = [];
    this.angle = 0;
    this.pulses = [];
    this.bp1 = new Biquad(); this.bp2 = new Biquad(); this.lp = new Biquad(); this.hp = new Biquad(); this.ind = new Biquad(); this.roar = new Biquad(); this.lowBody = new Biquad();
    this.hp.highpass(28, 0.7, sampleRate);
    this.seed = 1;
    this.smRpm = 900; this.smLoad = 0;
    this.comb = new Float32Array(4096); this.ci = 0;
  }
  setLayout(name) {
    this.L = LAYOUTS[name] || LAYOUTS.i4;
    this.layoutName = name;
  }
  heal() {
    this.smRpm = 900; this.smLoad = 0; this.angle = 0; this.popEnv = 0; this.hot = 0; this.knock = 0; this.pulses = []; this.pops = []; this.pilot = []; this.comb.fill(0);
    for (const b of [this.bpMid, this.diffLP, this.mufLP, this.bp1, this.bp2, this.lp, this.hp, this.ind, this.roar, this.lowBody, this.popBP, ...this.knockBP, ...(this.VB || [])]) b.x1 = b.x2 = b.y1 = b.y2 = 0;
  }
  // 車ごとの声：排気管を4つの区間の管として計算する（v0.170）。寸法は voice.js
  setVoice(v) {
    this.V = v; this.pulses = []; if (!v) return;
    this.VO = v.open ? { ...v, ...v.open } : v; // マフラーを替えた時だけ使う声の値（v0.173）
    this.VB ||= Array.from({ length: 6 }, () => new Biquad()); // 吸気2・機械2・車内の膨らみ・上限
    this.F ||= [0, 1, 2, 3].map(() => new Float32Array(2048)); this.B ||= [0, 1, 2, 3].map(() => new Float32Array(2048)); // 出口へ進む波・戻る波
    this.vi = 0; this.z = new Float64Array(12); this.tick = 0;
    for (const a of [...this.F, ...this.B]) a.fill(0);
  }
  voiced(outputs, rpmT, loadT, vtec, cut) {
    const out = outputs[0], ch0 = out[0], ch1 = out[1] || out[0], bay = outputs[1] && outputs[1][0], sr = sampleRate, L = this.L, V = (this.tune.muffler || 'stock') === 'stock' ? this.V : this.VO, z = this.z, n = ch0.length;
    if (!Number.isFinite(this.smRpm + z[0] + z[1] + z[2] + z[3] + z[4] + z[5])) { this.heal(); this.setVoice(this.V); }
    const rpm = this.smRpm += (rpmT - this.smRpm) * 0.25, load = this.smLoad += (loadT - this.smLoad) * 0.2, pos = Math.max(0, load), rev = rpm / 8000;
    const kit = this.tune.muffler || 'stock', S = kit === 'stock', D0 = kit === 'straight';
    // 純正マフラーは静かに（v0.172、yas「もう少し静か、穏やかな音量感に」）。踏んだ時ほど多く下げ、機械・吸気の音も少し下げる [推]。flat = 道具が車ごとの大きさをそろえる時だけ、下げる前で測る
    const soft = S && !this.tune.flat, calm = soft ? (0.64 - 0.1 * pos) * (V.hush || 1) : 1, calmB = soft ? 0.78 : 1;
    // 管の寸法：マフラーを替えると、主管と尾管が太くなり、タイコの部屋が小さくなる（直管は部屋なし）
    const dia = V.dia * (S ? 1 : D0 ? 1.2 : 1.1), canD = D0 ? dia : S ? V.can[1] : Math.max(dia * 1.35, V.can[1] * 0.5), cat = V.cat * (S ? 1 : D0 ? 0.15 : 0.7);
    const area = [V.runner[1] * 1.25, dia, canD, dia * (S ? 0.9 : 1)].map((d) => d * d), hot = 1 + 0.1 * pos; // 排気が熱いほど音が速く伝わり、響きが少し高くなる
    const T = [V.runner[0] / 560, V.main / 500, V.can[0] / 440, V.tail / 420].map((t) => Math.max(2, Math.min(2000, Math.round(t / hot * sr))));
    const k0 = (area[0] - area[1]) / (area[0] + area[1]), k1 = (area[1] - area[2]) / (area[1] + area[2]), k2 = (area[2] - area[3]) / (area[2] + area[3]);
    const pole = (f) => 1 - Math.exp(-2 * Math.PI * Math.min(f, sr * 0.45) / sr);
    // 出口のはね返り：半径より波長が長い（低い）音ほど戻る。太い管ほど高い音がそのまま出る側へ回る
    const aEnd = pole(420 / (2 * Math.PI * dia / 2000) * 0.9);
    // 通り抜ける間の減り：細くて長い管・触媒・タイコの中の吸音材が高い音を吸う
    const aMain = pole(9000 / (1 + V.main * 0.6 * (55 / dia) + 5 * cat)), aCan = pole(D0 ? 12000 : S ? V.canHz : Math.max(4200, V.canHz * 1.3)), gMain = 0.97 - 0.12 * cat, gCan = D0 ? 0.98 : S ? 0.82 : 0.9;
    const aLeak = pole((V.leak || 85) * 55 / dia), engR = 0.78 - 0.2 * pos;
    // 排気の一吹き：開き始めの勢い。続く時間はクランクの角度で決まるので、回転が高いほど短く鋭い
    const sharp = V.sharp * (1 + 0.45 * vtec), tau = Math.max(0.00042, 15 / (6 * Math.max(500, rpm))) * (V.turbo ? 1.5 : 1) / sharp, e1 = Math.exp(-1 / (sr * tau)), e2 = Math.exp(-1 / (sr * tau * 0.16)), e3 = Math.exp(-1 / (sr * tau * 0.8)), life = tau * 9;
    const aTurb = V.turbo ? pole((V.turbHz || 1500) * (1 + pos)) : 1; // タービンが脈をならす
    const drive = 1 + 1.6 * pos * sharp, amp = Math.sqrt(V.cc / 500);
    const [in1, in2, me1, me2, boom, top] = this.VB, fin = 343 / (4 * V.inLen);
    in1.bandpass(fin * (1 + 0.25 * rev), 1.7, sr); in2.bandpass(fin * 3 * (1 + 0.15 * rev), 2.4, sr);
    me1.bandpass(V.tick, 2.2, sr); me2.bandpass(V.tick * 1.9, 3, sr);
    boom.peak(V.cab.boom, 1.6, V.cab.db, sr); top.lowpass(!this.inside ? (S ? V.topHz * (soft ? 0.85 : 1) : D0 ? 14000 : Math.max(9000, V.topHz * 1.25)) : V.at === 'mid' ? 3000 : (S ? Math.min(soft ? 1350 : 1500, V.topHz) : V.inHz || (D0 ? 3000 : 2100)), 0.7, sr); // 車内：前にエンジンがある車は、排気の音が床と後ろから低くこもって届く
    this.M = 0.86; const inK = V.intake * (this.tune.intake === 'sport' ? 1.7 : 1) * (V.turbo ? 0.5 : 1) * (0.05 + 1.6 * pos * Math.min(1, rpm / 7200) ** 1.5 * (1 + 0.5 * vtec)), mechK = V.mech * (0.1 + 0.5 * Math.min(1, rpm / 7000) ** 1.4);
    const pop = this.tune.pop || 0;
    if (load > 0.3 && rpm > 2800) this.hot += (1 - this.hot) * (1 - Math.exp(-n / sr / 0.35)); else this.hot *= Math.exp(-n / sr / (load < -0.05 ? 0.8 : 2.5));
    const popRate = pop && load < -0.05 && this.hot > 0.05 ? 11 * pop * this.hot * Math.max(0, Math.min(1, (rpm - 2400) / 3000)) / sr : 0;
    if (pop) this.popBP.bandpass(620 * 55 / dia, 0.7, sr);
    // ディーゼルの燃焼の衝撃（ガラガラ）：前の作りと同じ。排気管は通らない
    const D = V.diesel || 0, knockAmp = D * (load < 0 && rpm > 1100 ? 0.12 : (0.6 + 0.4 * pos) * (0.45 + 0.55 * Math.max(0, Math.min(1, (3600 - rpm) / 2800)))), knE = Math.exp(-1 / (sr * 0.0009));
    if (D) for (let k = 0; k < KNOCK.length; k++) this.knockBP[k].bandpass(KNOCK[k][0] * (1.12 - 0.12 * D), KNOCK[k][1], sr);
    this.diffLP.lowpass(600, 0.7, sr); const popDecay = Math.exp(-1 / (sr * 0.0055)), tickE = Math.exp(-1 / (sr * 0.0007)), dual = (this.ex || {}).merge === 'dual', spread = (this.ex || {}).spread ?? 1;
    const step = rpm / 60 * 360 / sr, gap = 720 / L.fire.length, [F0, F1, F2, F3] = this.F, [B0, B1, B2, B3] = this.B; let sum = 0, vi = this.vi;
    for (let i = 0; i < n; i++) {
      const prev = this.angle; let a = prev + step; if (a >= 720) a -= 720; this.angle = a;
      for (let k = 0; k < L.fire.length; k++) {
        const f = L.fire[k];
        if (prev <= a ? (prev < f && f <= a) : (prev < f || f <= a)) {
          const s = cut > 0.5 ? 0.12 : (0.2 + 0.8 * pos) * (load < 0 ? 0.5 : 1);
          this.pulses.push({ t: Math.round(-L.delay[k] * spread * sr / 1000), a: s * L.amp[k] * (V.pair && L.bank ? (L.bank[k] ? V.pair[0] : 1) * ((k >> 1) % 2 ? V.pair[1] : 1) : 1) * (1 + this.rnd() * V.uneven * (1.6 - pos)), bank: L.bank ? L.bank[k] : 0, e1: 1, e2: 1, e3: 1 });
          if (D) { const w = knockAmp * (0.55 + 0.45 * Math.abs(this.rnd()) + 0.35 * ((k * 7) % 4) / 3); this.pilot.push([1, w * 0.4], [Math.round(sr * 0.0022 * (1 + 0.25 * this.rnd())), w]); }
          this.tick += 0.7 + 0.3 * this.rnd();
        }
        const g = (f + gap * 0.47) % 720; if (prev <= a ? (prev < g && g <= a) : (prev < g || g <= a)) this.tick += 0.45 + 0.25 * this.rnd(); // 弁が閉じる音
      }
      if (popRate > 0 && Math.random() < popRate) for (let k = 1 + Math.floor(Math.random() * 4), at = 0; k > 0; k--, at += 0.014 + Math.random() * 0.04) this.pops.push({ wait: Math.round(at * sr), a: (0.35 + 0.65 * Math.random()) * (0.55 + 0.45 * Math.min(1, pop)) });
      let x = 0, xd = 0, ne = 0;
      for (let p = this.pulses.length - 1; p >= 0; p--) { const u = this.pulses[p]; if (++u.t < 0) continue; u.e1 *= e1; u.e2 *= e2; u.e3 *= e3; const y = u.a * (u.e1 - u.e2); x += y; xd += u.bank ? -y : y; ne += u.a * u.e3; if (u.t > life * sr) this.pulses.splice(p, 1); }
      const noise = this.rnd(); let crack = 0;
      if (this.pops.length || this.popEnv > 1e-4) {
        for (let p = this.pops.length - 1; p >= 0; p--) if (--this.pops[p].wait <= 0) { if (this.pops[p].a > 0.6) this.port.postMessage({ pop: 1 }); this.popEnv += this.pops[p].a; x += this.pops[p].a; this.pops.splice(p, 1); }
        this.popEnv *= popDecay; crack = this.popBP.run((0.35 + noise) * this.popEnv) * 1.5;
      }
      const raw = x; x = x * drive / (1 + 0.35 * drive * Math.abs(x)) * amp + noise * ne * (0.12 + 0.2 * pos); z[4] += (x - z[4]) * aTurb; x = z[4];
      // 管の中を進む波と戻る波。つなぎ目では、太さの差のぶんだけはね返る
      const r0 = F0[(vi - T[0]) & 2047], l0 = B0[(vi - T[0]) & 2047], r1q = F1[(vi - T[1]) & 2047], l1q = B1[(vi - T[1]) & 2047], r2q = F2[(vi - T[2]) & 2047], l2q = B2[(vi - T[2]) & 2047], r3 = F3[(vi - T[3]) & 2047], l3 = B3[(vi - T[3]) & 2047];
      const r1 = (z[0] += (r1q * gMain - z[0]) * aMain), l1 = (z[1] += (l1q * gMain - z[1]) * aMain), r2 = (z[2] += (r2q * gCan - z[2]) * aCan), l2 = (z[3] += (l2q * gCan - z[3]) * aCan);
      F0[vi] = x + engR * l0;
      B0[vi] = k0 * r0 + (1 - k0) * l1; F1[vi] = (1 + k0) * r0 - k0 * l1;
      B1[vi] = k1 * r1 + (1 - k1) * l2; F2[vi] = (1 + k1) * r1 - k1 * l2;
      B2[vi] = k2 * r2 + (1 - k2) * l3; F3[vi] = (1 + k2) * r2 - k2 * l3;
      const back = (z[5] += (r3 - z[5]) * aEnd); B3[vi] = -0.93 * back; vi = (vi + 1) & 2047;
      const flow = r3 + 0.93 * back; z[6] += (flow - z[6]) * aLeak; // 出口の空気の動きの変化が、離れた所の音になる
      let y = (flow - z[6]) * 0.55 * V.gain * (S ? 1 : D0 ? 1.7 : 1.15) + crack;
      y = top.run(y); if (this.inside) y = boom.run(y);
      y = Math.tanh(this.hp.run(y) * 1.05) * 0.74 * calm;
      if (D) {
        for (let p = this.pilot.length - 1; p >= 0; p--) if (--this.pilot[p][0] <= 0) { this.knock += this.pilot[p][1]; this.pilot.splice(p, 1); }
        this.knock *= knE; const hit = this.knock * (0.5 + noise); let kn = 0; for (let k = 0; k < KNOCK.length; k++) kn += this.knockBP[k].run(hit) * KNOCK[k][2];
        y += Math.tanh(kn * 11) * 0.4 * calmB;
      }
      const d = dual ? Math.tanh(this.diffLP.run(xd) * 1.5) * 0.12 * calm : 0;
      ch0[i] = y + d; if (ch1 !== ch0) ch1[i] = y - d; sum += y;
      if (bay) { this.tick *= tickE; const h = this.tick * noise; const b = Math.tanh((in1.run(raw + 0.25 * noise * ne) * 1.5 + in2.run(raw + 0.5 * noise * ne) * 0.9) * inK + (me1.run(h) + 0.6 * me2.run(h)) * mechK * 0.5) * 0.6 * calmB; bay[i] = b; sum += b; }
    }
    this.vi = vi;
    if (!Number.isFinite(sum)) { ch0.fill(0); ch1.fill(0); if (bay) bay.fill(0); this.heal(); this.setVoice(this.V); }
    return true;
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647 * 2 - 1; }
  process(inputs, outputs, params) {
    const out = outputs[0];
    const ch0 = out[0], ch1 = out[1] || out[0];
    const sr = sampleRate, L = this.L;
    const rpmT = params.rpm[0], loadT = params.load[0], vtec = params.vtec[0], cut = params.cut[0];
    // フィルターの設定（ブロックごと）
    if (this.dead) return false;
    // エンジンが止まっている間（ハイブリッドの EV 走行）は、余韻が消えたら計算しない（v0.124）。0 に限りなく近い数の計算は何倍も重く、音全体が途切れる元になる
    if (rpmT < 1) { if (this.off > sr) return true; if ((this.off = (this.off || 0) + ch0.length) > sr) { this.heal(); this.smRpm = 0; return true; } } else this.off = 0;
    if (!Number.isFinite(this.smRpm + this.smLoad + this.mufLP.y1 + this.hp.y1 + this.comb[(this.ci + 4095) % 4096])) this.heal(); // 数でない値が1つでも入ると、ずっと無音になるため
    if (this.V) return this.voiced(outputs, rpmT, loadT, vtec, cut);
    const rpm = this.smRpm += (rpmT - this.smRpm) * 0.25;
    const load = this.smLoad += (loadT - this.smLoad) * 0.2;
    const pos = Math.max(0, load);
    const fireHz = rpm / 60 / 2 * L.fire.length;
    // 排気系：管の長さ → 響きの高さ（高温の排気の中の音速 約480m/s、両端開きの管の基本の響き c/2L）
    const X = Object.assign({}, EXHAUST_DEFAULTS[this.layoutName] || EXHAUST_DEFAULTS.i4, this.ex || {});
    const kit = MUFFLERS[this.tune.muffler] || MUFFLERS.stock;
    if (kit.rear) { X.center *= kit.center; X.rear = kit.rear; X.pipeDia *= kit.dia; }
    const pipeHz = 480 / (2 * X.pipeLen) * (this.tune.pitch || 1) * (kit.pitch || 1);
    const dia = X.pipeDia / 55;
    // タイコの量：中間＋リア＋調整つまみ。多いほど高い音が消え、響きが弱まる
    const M = this.M = Math.max(0, Math.min(1.3, X.center * 0.35 + (REAR_MUFFLE[X.rear] ?? 0.65) + (this.tune.muffle || 0) * 0.35));
    this.spread = X.spread; this.split = X.merge === 'dual';
    this.midGain = (X.merge === '4-2-1' || X.merge === '6-2-1') ? 0.55 : (X.merge === '4-1' ? 0.15 : 0.3);
    // 純正相当（M≈0.86）で以前の音と同じになるように、差の分だけ変える
    const dM = 0.86 - M;
    this.raspGain = (X.merge === '4-1' ? 1.25 : 1) * Math.max(0.2, 1 + 1.6 * dM);
    this.combFb = Math.max(0.3, Math.min(0.8, 0.55 + 0.3 * dM));
    this.bodyGain = Math.sqrt(dia) * (1 + 0.3 * dM);
    this.bp1.bandpass(pipeHz * (0.9 + rpm / 9000 * 0.5), 1.4, sr);
    this.bpMid.bandpass(pipeHz * 2.7 * (0.9 + rpm / 9000 * 0.3), 3.0, sr);
    this.bp2.bandpass(L.rasp * (0.85 + rpm / 8000 * 0.4), 2.2, sr);
    this.lp.lowpass((700 + 2600 * pos + rpm * 0.35 + vtec * 1500) * Math.max(0.5, 1 + 0.8 * dM) * dia ** 0.3, 0.8, sr);
    this.diffLP.lowpass(600, 0.7, sr);
    // タイコの最後の効き：純正で約3.5kHz から上を削る。タイコが無いほど高い音が残り、少し大きくなる
    this.mufLP.lowpass(Math.min(sr * 0.45, 3500 * 2 ** (dM * 4)), 0.7, sr);
    this.outGain = Math.min(1.1, 0.9 + 0.3 * dM) / 0.9 * (kit.gain || 1);
    // 踏み込んだ時の吸気の「クォー」：吸気管の響き。回転とともに高く、終わり際に強くなる。ターボ・ディーゼルは小さい [推]
    this.roar.bandpass(260 + rpm * 0.055, 1.6, sr);
    const roarK = 2 * pos * Math.min(1, rpm / 7500) ** 1.7 * (this.tune.turbo ? 0.4 : 1) * (X.diesel ? 0.3 : 1) * (this.tune.intake === 'sport' ? 1.7 : 1);
    this.ind.bandpass(1700 + rpm * 0.15, 3.0, sr);
    const D = X.diesel || 0, indK = this.tune.intake === 'sport' ? 2 : 1; // スポーツ吸気は吸い込む音が大きい [推]
    // ガラガラの強さ：低い回転ほど目立つ。踏むと強く、戻している間は軽いカチカチだけ
    const low = Math.max(0, Math.min(1, (3600 - rpm) / 2800));
    const knockAmp = D * (load < 0 && rpm > 1100 ? 0.12 : (0.6 + 0.4 * pos) * (0.45 + 0.55 * low));
    if (D) for (let k = 0; k < KNOCK.length; k++) this.knockBP[k].bandpass(KNOCK[k][0] * (1.12 - 0.12 * D), KNOCK[k][1], sr);
    this.lowBody.lowpass(Math.max(60, fireHz * 1.5), 0.9, sr);
    const combLen = Math.max(16, Math.min(4000, Math.round(sr / (pipeHz * 2.1))));
    const degPerSample = rpm / 60 * 360 / sr;
    const n = ch0.length;
    // 踏んで回すと排気管に熱がたまり（hot）、戻すと1秒ほどで冷めてバブリングも止む。数値は [推]
    const pop = this.tune.pop || 0;
    if (load > 0.3 && rpm > 2800) this.hot += (1 - this.hot) * (1 - Math.exp(-n / sr / 0.35));
    else this.hot *= Math.exp(-n / sr / (load < -0.05 ? 0.8 : 2.5));
    const popRate = pop && load < -0.05 && this.hot > 0.05 ? 11 * pop * this.hot * Math.max(0, Math.min(1, (rpm - 2400) / 3000)) / sr : 0;
    if (pop) this.popBP.bandpass(620 + 260 * Math.max(0, 0.86 - M), 0.7, sr);
    const popDecay = Math.exp(-1 / (sr * 0.0055)), e1 = Math.exp(-1 / (sr * 0.0016)), e2 = Math.exp(-1 / (sr * 0.0003)), e3 = Math.exp(-1 / (sr * 0.0012));
    let sum = 0;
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
          if (D) {
            // 本番の燃焼の少し前に、小さい予備の燃焼がある。1回ごと・気筒ごとに強さがばらつくので「ガラガラ」と聞こえる
            const a = knockAmp * (0.55 + 0.45 * Math.abs(this.rnd()) + 0.35 * ((k * 7) % 4) / 3);
            this.pilot.push([1, a * 0.4], [Math.round(sr * 0.0022 * (1 + 0.25 * this.rnd())), a]);
          }
          const jitter = 1 + this.rnd() * (0.04 + 0.05 * (1 - pos));
          this.pulses.push({ t: -L.delay[k] * this.spread * sr / 1000, a: strength * L.amp[k] * jitter, bank: L.bank ? L.bank[k] : 0 });
        }
      }
      // バブリング：アクセルを戻した直後、燃え残りが熱い排気管で弾ける「パラパラ」。数発ずつまとまって鳴る
      if (popRate > 0 && Math.random() < popRate) {
        for (let k = 1 + Math.floor(Math.random() * 4), at = 0; k > 0; k--, at += 0.014 + Math.random() * 0.04) {
          this.pops.push({ wait: Math.round(at * sr), a: (0.35 + 0.65 * Math.random()) * (0.55 + 0.45 * Math.min(1, pop)) });
        }
      }
      // 圧力の波の和
      let x = 0, noiseEnv = 0, xd = 0;
      for (let p = this.pulses.length - 1; p >= 0; p--) {
        const pu = this.pulses[p];
        pu.t++;
        if (pu.t < 0) continue;
        const tm = pu.t / sr;
        if (pu.e1 === undefined) { pu.e1 = Math.exp(-tm / 0.0016); pu.e2 = Math.exp(-tm / 0.0003); pu.e3 = Math.exp(-tm / 0.0012); } // 減り方は掛け算で進める（毎回 exp を計算しないので軽い）
        else { pu.e1 *= e1; pu.e2 *= e2; pu.e3 *= e3; }
        const env = pu.e1 - pu.e2;
        x += pu.a * env; xd += (pu.bank ? -1 : 1) * pu.a * env;
        noiseEnv += pu.a * pu.e3;
        if (tm > 0.02) this.pulses.splice(p, 1);
      }
      const noise = this.rnd();
      let crack = 0;
      if (this.pops.length || this.popEnv > 1e-4) {
        for (let p = this.pops.length - 1; p >= 0; p--) if (--this.pops[p].wait <= 0) { if (this.pops[p].a > 0.6) this.port.postMessage({ pop: 1 }); this.popEnv += this.pops[p].a; x += this.pops[p].a * 0.8; this.pops.splice(p, 1); }
        this.popEnv *= popDecay;
        crack = this.popBP.run((0.35 + noise) * this.popEnv) * 1.5;
      }
      let ex = x * 3 + noise * noiseEnv * (0.35 + 0.4 * pos);
      // 排気管の響き（くし形フィルター）
      const ci = this.ci;
      const delayed = this.comb[(ci - combLen + 4096) % 4096];
      const y0 = ex + delayed * this.combFb;
      this.comb[ci] = y0; this.ci = (ci + 1) % 4096;
      let y = (this.bp1.run(y0) * (1.6 * L.body) + this.lowBody.run(ex) * 1.2 * L.body) * this.bodyGain
        + this.bp2.run(y0) * (0.35 + 0.5 * pos + 0.4 * vtec) * this.raspGain
        + this.bpMid.run(y0) * this.midGain * (0.4 + 0.6 * pos);
      let kn = 0;
      if (D) {
        for (let p = this.pilot.length - 1; p >= 0; p--) if (--this.pilot[p][0] <= 0) { this.knock += this.pilot[p][1]; this.pilot.splice(p, 1); }
        this.knock *= this.knockDecay || (this.knockDecay = Math.exp(-1 / (sr * 0.0009)));
        const hit = this.knock * (0.5 + noise);
        for (let k = 0; k < KNOCK.length; k++) kn += this.knockBP[k].run(hit) * KNOCK[k][2];
        kn = Math.tanh(kn * 11) * 0.4;
      }
      // 吸気音（アクセルを踏んでいる時の「シュー」とVTEC域の伸び）
      y += this.ind.run(noise * noiseEnv) * (0.1 + 0.6 * pos * (0.4 + vtec)) * indK;
      y += this.roar.run(ex * 0.5) * roarK;
      y = this.lp.run(y);
      y = this.hp.run(y) + crack;
      // やわらかく頭打ち
      y = Math.tanh(y * 1.8) * 0.6;
      y = this.mufLP.run(y) * this.outGain * (1 - 0.35 * D) + kn; // ターボと触媒で、排気の音そのものはガソリン車より静か
      // 左右バンクが別々のマフラー（dual）なら、バンクの違いを左右に少し振る
      const d = this.split ? Math.tanh(this.diffLP.run(xd) * 1.5) * 0.18 : 0;
      ch0[i] = y + d; if (ch1 !== ch0) ch1[i] = y - d; sum += ch0[i];
    }
    if (!Number.isFinite(sum)) { ch0.fill(0); ch1.fill(0); this.heal(); } // 数でない値を外へ出すと、後ろのフィルターが壊れてゲームの音が全部消える
    return true;
  }
}
registerProcessor('engine-processor', EngineProcessor);
