// エンジンと駆動系の「できごと」を音にするための計算（v0.58、数値はすべて [推]）。車の動きには影響しない
//   ・クラッチがつながった瞬間：駆動系がねじれて戻る揺れで、回転（音の高さ）が数回ゆれる。回転が高いほど大きい
//   ・減速の変速（クラッチが自動の時）：回転を合わせる空ぶかし。踏んでいなくても、一瞬だけ踏んだ時の音にする
//   ・変速の「コッ」、全開で上の段へ入れた時の「ボッ」、ギアのうなり
// リプレイでは物理が止まっているので、段が変わったことだけから作る（live = false）
const clamp01 = (x) => Math.max(0, Math.min(1, x));

export class EngineFeel {
  constructor() { this.gear = null; this.t = 0; this.shake = 0; this.ph = 0; this.blip = 0; this.blipLen = 0.24; this.off = 0; this.pop = 0; this.hold = 0; this.since = 9; this.quiet = 0; this.bangs = []; this.open = 0; this.wait = 0; this.thr = 0; this.lope = 0; this.lopeT = 0; }
  // 戻り値 rpm = 音に使う回転、load = 音に使うアクセル（-0.5 = 戻している）、mod = 音の大きさの倍率、
  //   clack = 変速の音（0 = なし）、burst = 全開変速の破裂の数、bang = 大きな破裂音「パァン！」の強さ（0 = なし）、by = 鳴ったきっかけ（lift 戻した・up 上の段・down 下の段。火の出方に使う）、whine = ギアのうなり [ギアの高さ Hz, 強さ, 最終ギアの高さ Hz, 強さ]
  update(car, dt, live = true) {
    const s = car.spec, g = car.gear, thr = car.input.throttle, auto = car.autoShift && s.automatic, dct = s.id === 'a45_amg' || !!s.shiftTime;
    const out = { rpm: car.rpm, load: car.handCut ? -0.5 : car.limiterCut ? 0 : thr > 0.02 ? thr : -0.5, mod: 1, clack: 0, burst: 0, bang: 0, whine: [0, 0, 0, 0], motor: null }, hev = s.hybrid;
    if (hev) { out.load = live ? car.engLoad : !car.hevMode ? 0 : Math.max(0.3, thr); out.mod = clamp01((car.rpm - 250) / 600); } // ハイブリッド：エンジンはアクセルと別に動き、止まっている間は無音
    const hi = clamp01((car.rpm / s.redline - 0.4) / 0.45), soft = auto && !dct ? 0.4 : 1; // トルクコンバーターの AT はなめらか
    if (this.gear !== null && g !== this.gear) {
      const up = g > this.gear, moving = car.speed > 2;
      if (g !== 1) out.clack = (moving ? 0.55 + 0.45 * hi : 0.5) * (auto ? 0.45 : 1);
      if (moving && g > 1 && this.gear > 1) {
        // 空ぶかし：クラッチが自動で、アクセルを踏んでいない減速の変速
        if (!up && car.autoClutch && (thr < 0.4 || car.handCut) && car.rpm > 1500) this.blip = this.blipLen;
        // 上の段へ：アクセルを一瞬戻すので、音も一瞬途切れる（クラッチペダルの時は、運転者が自分で戻す）
        if (up && car.autoClutch && !car.handCut) this.off = (s.shiftTime || (auto ? 0.05 : 0.12)) - 0.02;
        if (up && thr > 0.8 && car.rpm > s.redline * 0.7 && !s.exhaust?.diesel) out.burst = dct || s.turbo ? 2 : 1;
      }
      if (!live && moving && g > 1) this.wait = car.handCut ? 0.24 : 0.13; // 人の操作の時は、つながるのが少し遅い
    }
    // 大きな破裂音「パァン！」：高い回転で踏み続けた後、アクセルを戻した時と変速の時に「時々」鳴る（v0.59、yas）
    //   実車では、燃え残った燃料と空気が熱い排気管の中でまとめて燃える音。鳴りやすさは pop（マフラー・ターボ・ECU。純正は 0）
    this.quiet -= dt; this.since += dt;
    if (thr > 0.6 && car.rpm > s.redline * 0.55) { this.hold = Math.min(2, this.hold + dt); this.since = 0; }
    const roll = (p, wait, by) => { if (this.pop > 0 && this.quiet <= 0 && Math.random() < p * Math.min(1.4, this.pop)) { this.bangs.push({ t: wait, a: 0.7 + 0.3 * Math.random(), by }); this.quiet = 2.5; if (Math.random() < 0.25) this.bangs.push({ t: wait + 0.09 + 0.08 * Math.random(), a: 0.45, by }); } };
    if (this.hold > 0.5 && thr < 0.1 && this.since < 0.3) { roll(0.5, 0.06 + 0.25 * Math.random(), 'lift'); this.hold = 0; } else if (this.since > 1.2) this.hold = 0;
    if (this.gear !== null && g !== this.gear && g > 1 && this.gear > 1 && car.speed > 2 && car.autoClutch) {
      if (g > this.gear && this.hold > 0.5 && car.rpm > s.redline * 0.75) roll(0.3, 0.04, 'up');
      if (g < this.gear && car.rpm > s.redline * 0.5) roll(0.2, 0.12, 'down');
    }
    for (let k = this.bangs.length - 1; k >= 0; k--) if ((this.bangs[k].t -= dt) <= 0) { out.bang = Math.max(out.bang, this.bangs[k].a); out.by = this.bangs[k].by; this.bangs.splice(k, 1); }
    this.gear = g;
    // つながった瞬間
    let hit = false;
    if (live) {
      if (!car.clutchLocked) { this.open += dt; } else { hit = this.open > 0.03 && g !== 1; this.open = 0; }
    } else if (this.wait > 0 && (this.wait -= dt) <= 0) hit = true;
    if (hit && car.speed > 1.5) { this.shake = hi * (0.4 + 0.6 * Math.max(thr, 0.25)) * soft; this.ph = 0; this.hz = 6.5 + 1.1 * Math.max(0, g - 2); }
    if (this.shake > 0.01) {
      this.ph += this.hz * dt; const w = Math.sin(6.283185 * this.ph);
      out.rpm *= 1 - 0.035 * this.shake * w; out.mod *= 1 - 0.28 * this.shake * w;
      this.shake *= Math.exp(-dt / 0.16);
    }
    if (this.blip > 0) {
      const k = Math.sin(Math.PI * clamp01(this.blip / this.blipLen)); this.blip -= dt;
      out.load = Math.max(out.load, 0.35 + 0.5 * k); out.rpm *= 1 + 0.05 * k * (0.5 + 0.5 * hi); // 合わせる回転を少し行き過ぎて戻る
    }
    if (this.off > 0) { this.off -= dt; out.load = Math.min(out.load, auto && !dct ? 0.35 : 0); }
    // 止まっている時の、わずかな回転のふらつき
    if (!hev && car.rpm < s.idleRpm * 1.25 && thr < 0.05) { if ((this.lopeT -= dt) <= 0) { this.lopeT = 0.12; this.lopeTo = (Math.random() - 0.5) * 0.045; } this.lope += ((this.lopeTo || 0) - this.lope) * Math.min(1, dt / 0.1); } else this.lope *= 0.9;
    out.rpm *= 1 + this.lope;
    // ギアのうなり：かみ合う歯の数 × 軸の回転。力がかかるほど大きい（後退は歯がまっすぐなので大きい）
    const v = car.speed, pull = thr > 0.05 ? thr : 0.45 * clamp01(car.rpm / s.redline), old = auto ? 0.5 : 1;
    if (g !== 1 && v > 1) {
      const shaft = v / s.tireRadius / 6.283185 * s.finalDrive;
      out.whine = [shaft * Math.abs(s.gears[g] || 3) * (g === 0 ? 13 : 17 + 2 * g), (g === 0 ? 0.05 : 0.011 * old) * (0.25 + 0.75 * pull) * clamp01(v / 12), shaft * 13, 0.008 * old * (0.3 + 0.7 * pull) * clamp01(v / 25)];
      if (s.cvt && g > 1) out.whine[0] = car.rpm / 60 * 21; // CVT の金属ベルト・チェーンのうなり（エンジンの回転で高さが決まる）
      if (hev) out.whine[1] = 0;
    }
    // ハイブリッドのモーター（v0.122、yas「動作音欲しい」）：速さで高さが、力で大きさが決まる。踏んだ時・アクセルを離した時・ブレーキの発電で鳴り方が変わる
    //   エンジンが止まっている間は、これが主役の音になる。hz = 1回転に8回の高さ、amp = 大きさ、bright = 高い成分の多さ
    if (hev) {
      const turn = v / s.tireRadius / 6.283185 * hev.ratio * (s.stockDrive ? s.finalDrive / s.stockDrive.finalDrive : 1), brk = car.input.brake || 0;
      const load = thr > 0.05 ? thr : clamp01((v - 1) / 4) * (g > 1 ? (car.sMode ? 0.5 : 0.3) + 0.6 * clamp01(brk * 1.6) : 0.2), k = 1 - Math.exp(-dt / 0.07);
      this.mLoad = (this.mLoad || 0) + (load - (this.mLoad || 0)) * k;
      this.mGen = (this.mGen || 0) + ((thr > 0.05 ? 0 : 1) - (this.mGen || 0)) * (1 - Math.exp(-dt / 0.12)); // 発電（回生）している度合い。細い高めの音になり、速度と一緒に下がっていく（v0.126）
      out.motor = { hz: turn * 8, amp: g === 1 ? 0 : clamp01((v - 0.3) / 2) * (0.3 + 0.7 * this.mLoad), bright: this.mLoad, gen: this.mGen };
    }
    return out;
  }
}
