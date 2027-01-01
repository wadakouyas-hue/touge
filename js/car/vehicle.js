// 車の動きの計算（自作）。
// 車体 1 つの剛体 + 4 輪（それぞれ上下に動くバネ下・回転）+ タイヤの力 + エンジン・変速・LSD。
// 座標: Y 上、車の前方 = -Z、右 = +X（three.js と同じ）。単位は m, kg, s, N。
import { sizeTire } from './wheelsize.js';
import { applyDriveParts, fitTrack, brakeGrip } from './driveparts.js';
import * as THREE from 'three';
import { tuned, pct, cleanTune, pressTire } from './tuning.js';
import { makeTire, tempGrip, camberGripY, camberGripX } from './tires.js';
import { gearless, stepCvt, stepHybrid, resetHybrid } from './gearless.js';
import { SUSPENSIONS, tuneSuspension, weightCut } from './suspension.js';

const G = 9.81;
const V3 = THREE.Vector3;
const tmpA = new V3(), tmpB = new V3(), tmpC = new V3(), tmpD = new V3();
const tmpQ = new THREE.Quaternion();

function interp(table, x) {
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    if (x <= table[i][0]) {
      const [x0, y0] = table[i - 1], [x1, y1] = table[i];
      return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
    }
  }
  return table[table.length - 1][1];
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// タイヤの力の形（Pacejka 形）。s=1 で最大 1.0、それ以上で少し下がる
function tireCurve(s, C) {
  const B = Math.tan(Math.PI / (2 * C));
  return Math.sin(C * Math.atan(B * s));
}

// 駆動方式ごとの前輪荷重比 [推]（切り替え式。車の形はそのままで、エンジンの位置が変わったと考える）
//   FF 前エンジン前輪駆動、FR 前エンジン後輪駆動、MR 運転席の後ろにエンジン、RR 後輪より後ろにエンジン、AWD 4輪駆動
export const LAYOUTS = {
  FF: { frontWeight: null, label: 'FF（前輪駆動）' },   // null = 車の元の値
  FR: { frontWeight: 0.52, label: 'FR（後輪駆動）' },
  MR: { frontWeight: 0.43, label: 'MR（ミッドシップ）' },
  RR: { frontWeight: 0.39, label: 'RR（リアエンジン）' },
  AWD: { frontWeight: 0.59, label: 'AWD（4輪駆動）', split: 0.40, centerBias: 2.5, frontBias: 1.5 },
};

// クラッチペダル（0 = 離す、1 = 奥まで踏む）。値は [推]、yas「つながる位置を手前に」（v0.54 までは踏みしろの 7〜8割の所でもうつながっていた）
//   open より踏むと完全に切れる、full まで戻すと完全につながる、shift より踏んでいればギアが入る
export const CLUTCH = { open: 0.55, full: 0.1, shift: 0.65 };
export const clutchEngage = (c) => Math.max(0, Math.min(1, (CLUTCH.open - c) / (CLUTCH.open - CLUTCH.full))) ** 1.6;

export class Vehicle {
  constructor(spec, world) {
    this.spec = spec;
    this.world = world;
    const s = spec;
    this.baseDrive = s.drive; this.baseFrontWeight = s.frontWeight;
    this.baseTire = { ...s.tire };
    this.brakeTemp = [15, 15, 15, 15];     // ブレーキの円盤の温度 ℃
    this.ambient = 15; this.wet = false;   // 気温 ℃、濡れていると冷えやすい
    this.tune = {}; s.rideDrop = null; // 細かい調整（tuning.js）。空 = 標準
    this.setTire(s.tireType || 'sportRadial', s.tireWidth || 205);
    const a = s.wheelbase * (1 - s.frontWeight); // 重心→前軸
    const b = s.wheelbase * s.frontWeight;       // 重心→後軸
    this.a = a; this.b = b;
    this.sprungMass = s.mass - 4 * s.wheelMass; // ばね上の重さ（車輪の重さはタイヤが直接支える）

    this.pos = new V3();
    this.vel = new V3();
    this.quat = new THREE.Quaternion();
    this.angVel = new V3();
    this.invInertia = new V3(1 / s.inertia.pitch, 1 / s.inertia.yaw, 1 / s.inertia.roll);
    this.inertiaBody = new V3(s.inertia.pitch, s.inertia.yaw, s.inertia.roll);

    // 車輪 0:左前 1:右前 2:左後 3:右後
    this.wheels = [];
    for (let i = 0; i < 4; i++) {
      const front = i < 2, left = i % 2 === 0;
      const track = front ? s.trackF : s.trackR;
      const susp = front ? s.suspF : s.suspR;
      this.wheels.push({
        front, left, susp,
        hp: new V3((left ? -1 : 1) * track / 2, 0, front ? -a : b),  // 高さは setHardpoints で決める
        ext: susp.rest - 0.08,   // 取付点から車輪中心までの長さ
        extVel: 0,
        spin: 0,                 // 回転角速度 rad/s
        rot: 0,                  // 回転角（見た目用）
        steer: 0,
        defX: 0, defY: 0,        // タイヤのたわみ（緩和長モデル）
        contact: false, load: 0, slipRatio: 0, slipAngle: 0, fx: 0, fy: 0,
        surface: null, compression: 0, center: new V3(), contactPt: new V3(), normal: new V3(0, 1, 0),
        slideSpeed: 0, temp: 25, camber: 0,
      });
    }

    this.setHardpoints();
    this.setParts();

    // 駆動系
    this.gear = 1;           // 0=R, 1=N, 2..7 = 1..6 速（spec.gears の添字）
    this.rpm = s.idleRpm;
    this.engW = this.rpm * Math.PI / 30;
    this.clutchLocked = false;
    this.autoShift = true;
    this.sMode = true; // 自動変速の決まり：true = 高い回転を保つ（Sモード、v0.94 までの動き）、false = アクセルの量に合わせる普段の走り（main.js の settings.sMode）
    this.foot = 0; this.shiftWait = 0; this.upWait = 0; // 普段の走り用：ならしたアクセルの量、次の変速までの待ち時間、上の段へ上げるまでの待ち時間
    this.autoClutch = true; this.cvtR = s.cvt?.ratio[0]; this.range = null; resetHybrid(this); // 段の無い変速機（gearless.js）。range = メーターに段の代わりに出す字
    this.hand = null; // 自動変速で MT 車を走らせる時の、人の操作の途中（startHand）
    this.shiftTimer = 0;
    this.limiterCut = false;
    this.boost = 0; this.blowoff = 0; this.prevThr = 0;  // ターボの過給の割合 0〜1、ブローオフ（音用）

    // 入力（0..1、ハンドルは -1..1）
    this.input = { steer: 0, throttle: 0, brake: 0, clutch: 0, handbrake: 0 };
    this.steerAngle = 0;
    this.selfAlignTorque = 0;   // ハンドルの手ごたえ（-1..1 程度）
    this.surfaceRumble = 0;

    // 車体の地面接触用の点（横転したときなど）
    const hl = s.length / 2, hw = s.width / 2, lo = 0.32 - s.cgHeight, hi = s.height - 0.08 - s.cgHeight; // 地面から 0.32m の床と屋根
    this.hullPts = [
      new V3(-hw, lo, -hl + 0.1), new V3(hw, lo, -hl + 0.1), new V3(-hw, lo, hl - 0.1), new V3(hw, lo, hl - 0.1),
      new V3(-hw + 0.1, hi, -0.3), new V3(hw - 0.1, hi, -0.3),
      new V3(-hw + 0.1, hi, 0.8), new V3(hw - 0.1, hi, 0.8),
    ];

    this.speed = 0; this.odometer = 0;
    this.accNG = new V3(0, G, 0); // 重力以外による車体の加速度（バネ下の計算用）
  }

  // 位置と向き（yaw: 進む方向の角度。0 で -Z 方向）を決めて置く
  // keepTemps: 走っている途中で道に戻す時は、タイヤの温度をそのままにする
  place(x, z, yaw, keepTemps = false) {
    const g = this.world.ground(x, z);
    this.pos.set(x, g.h + this.spec.cgHeight + 0.01, z);
    this.quat.setFromAxisAngle(new V3(0, 1, 0), yaw);
    this.vel.set(0, 0, 0); this.angVel.set(0, 0, 0);
    for (const w of this.wheels) { w.spin = 0; w.defX = 0; w.defY = 0; w.extVel = 0; w.ext = w.susp.rest - (w.susp.sag ?? 0.08); }
    this.gear = 1; this.rpm = this.spec.idleRpm; this.engW = this.rpm * Math.PI / 30; this.hand = null; this.handCut = false; this.foot = this.shiftWait = this.upWait = 0;
    this.odometer = 0; this.cvtR = this.spec.cvt?.ratio[0]; { const soc = this.soc; resetHybrid(this); if (keepTemps && soc) this.soc = soc; }
    if (!keepTemps) { this.resetTireTemps(); this.brakeTemp = [this.ambient, this.ambient, this.ambient, this.ambient]; }
  }

  // ばねの取付点の高さ：停車した時に、車体の原点（重心）が地面から spec.cgHeight の高さに来るように決める
  // （タイヤのつぶれと、停車時のばねの縮み約8cm を引く。前後で別々に求めて車体を水平にする）
  // rideDrop = 調整で前・後ろの車高を下げた量 m（s.cgHeight には、重心の所での平均が入っている）
  setHardpoints() {
    const s = this.spec, D = s.rideDrop, mean = D ? D[0] * s.frontWeight + D[1] * (1 - s.frontWeight) : 0;
    for (const w of this.wheels) {
      const load = s.mass * G * (w.front ? s.frontWeight : 1 - s.frontWeight) / 2;
      w.hp.y = this.radius(w) - load / (w.front ? s.tire : s.tireR).vertStiff + w.susp.rest - (w.susp.sag ?? 0.08) - s.cgHeight;
      if (D) w.hp.y += (w.front ? D[0] : D[1]) - mean;
    }
  }

  // 駆動方式を切り替える（重さの配分も変わるので車輪の取付位置を計算し直す）
  setLayout(drive) {
    const s = this.spec, L = LAYOUTS[drive] || LAYOUTS.FF;
    s.drive = drive;
    s.frontWeight = drive === this.baseDrive ? this.baseFrontWeight : (L.frontWeight ?? 0.62);
    this.a = s.wheelbase * (1 - s.frontWeight); this.b = s.wheelbase * s.frontWeight;
    for (const w of this.wheels) w.hp.z = w.front ? -this.a : this.b;
    this.setHardpoints();
  }
  // 軽量化：type = stock / light / max。車体補強で重くなる分と、軽量ホイールで軽くなる分もここで足し引きする。車体（ばね上）だけが軽くなり、回りにくさ（慣性）も同じ割合で減る。重心の高さと前後の配分は変えない [推]
  setWeight(type) {
    const s = this.spec; s.stockMass ??= s.mass; s.weightType = type;
    s.mass = s.stockMass - weightCut(s.stockMass, type) + (s.frame?.kg || 0) - 4 * (s.stockDrive.wheelMass - s.wheelMass);
    this.sprungMass = s.mass - 4 * s.wheelMass;
    const k = this.sprungMass / (s.stockMass - 4 * s.stockDrive.wheelMass), I = s.inertia;
    this.inertiaBody.set(I.pitch, I.yaw, I.roll).multiplyScalar(k); this.invInertia.set(1 / this.inertiaBody.x, 1 / this.inertiaBody.y, 1 / this.inertiaBody.z);
    this.setSuspension(s.suspType || 'stock');
  }
  // 走りのパーツ（driveparts.js）。純正の空気の力もここで入る。タイヤの幅が変わるので、この後に setTire を呼ぶ
  setParts(p) { applyDriveParts(this, p); }
  // 細かい調整の値を入れる。この後に setParts → setTire → setSuspension を呼ぶと効く
  setTune(t) { this.tune = cleanTune(t); }
  awdSplit() { const v = this.spec.awd?.split ?? LAYOUTS.AWD.split, d = this.tune.split; return d ? clamp(v + d / 100, 0.1, 0.9) : v; } // 前輪へ送る割合
  // サスペンションの種類を変える（純正の値 spec.suspF / suspR は残す）。車高を下げた分だけ重心も下がる
  setSuspension(type) {
    const s = this.spec, T = { ...(SUSPENSIONS[type] || SUSPENSIONS.stock) }, t = { ...this.tune };
    // 外見の「車高」「キャンバー」を付けている間は、そちらで決まる。足と調整の、同じ所を変える値は効かせない（v0.188。ばね・減衰・スタビは効く）
    if (s.liftH) { T.lower = 0; t.rideF = t.rideR = 0; } if (s.camX) { T.camF = T.camR = 0; t.camF = t.camR = 0; }
    s.stockCgHeight ??= s.cgHeight;
    s.cgHeight = s.stockCgHeight - (T.lower || 0) + (s.liftH || 0); /* liftH = リフトアップ（dressup.js） */ s.suspType = type;
    const low = s.liftH < 0 && s.liftK || 0; // シャコタンは、縮む余地が減る分ばねを硬くする [推]
    const K = (f) => (low || s.frame || tuned(t, 'spring' + f, 'damp' + f, 'arb' + f) ? { k: pct(t, 'spring' + f) * (low || 1), damp: pct(t, 'damp' + f) * Math.sqrt(low || 1), arb: pct(t, 'arb' + f) * (s.frame?.arb || 1) } : null), kF = K('F'), kR = K('R');
    s.rideDrop = tuned(t, 'rideF', 'rideR') ? [-(t.rideF || 0) / 1000, -(t.rideR || 0) / 1000] : null;
    if (s.rideDrop) s.cgHeight -= s.rideDrop[0] * s.frontWeight + s.rideDrop[1] * (1 - s.frontWeight);
    for (const w of this.wheels) w.toe = (w.left ? 1 : -1) * ((w.front ? t.toeF : t.toeR) || 0) * Math.PI / 180;
    const light = this.sprungMass < (s.stockMass ?? s.mass) - 4 * s.stockDrive.wheelMass - 0.5; // 純正より軽い
    for (const w of this.wheels) w.susp = tuneSuspension(w.front ? s.suspF : s.suspR, type, this.sprungMass * (w.front ? this.baseFrontWeight : 1 - this.baseFrontWeight) / 2, light, w.front ? kF : kR);
    s.stockCamber ??= [s.camberF, s.camberR];
    s.camberF = s.stockCamber[0] + (T.camF || 0) + (t.camF || 0) + (s.camX || 0); s.camberR = s.stockCamber[1] + (T.camR || 0) + (t.camR || 0) + (s.camX || 0);
    fitTrack(this); this.setHardpoints();
  }
  // タイヤの種類と幅を変える。width は前輪の幅。後ろが太い車（spec.tireStagger = 後輪が何mm太いか）は、後輪だけ別の値 spec.tireR になる
  setTire(type, width) {
    const s = this.spec;
    s.tire = makeTire(this.baseTire, type, width, 205);
    s.tireR = s.tireStagger ? makeTire(this.baseTire, type, width + s.tireStagger, 205) : s.tire;
    const F = s.tire; s.tire = sizeTire(F, s, false); s.tireR = s.tireR === F && !s.tireRadiusR ? s.tire : sizeTire(s.tireR, s, true); // リムの径・幅（wheelsize.js）
    if (tuned(this.tune, 'presF', 'presR')) { s.tireR = pressTire(s.tireR, this.tune.presR); s.tire = pressTire(s.tire, this.tune.presF); }
    if (s.frame) { const f = (T) => ({ ...T, relaxY: T.relaxY * s.frame.relax }); s.tireR = f(s.tireR); s.tire = f(s.tire); }
    s.tireType = type; s.tireWidth = width; if (this.wheels) fitTrack(this);
  }
  // startTemp: 温めてから走り出すコース（群サイ）の温度 ℃。null なら気温＋10℃
  resetTireTemps() { for (const w of this.wheels || []) w.temp = this.startTemp ?? this.ambient + 10; }
  radius(w) { return w.front ? this.spec.tireRadius : (this.spec.tireRadiusR ?? this.spec.tireRadius); } // タイヤの半径（前後で違う車がある）
  driveWheels() { const d = this.spec.drive; return d === 'FF' ? [0, 1] : d === 'AWD' ? [0, 1, 2, 3] : [2, 3]; }

  // 後輪が横に流れている時に、前輪を向けると立て直せる角度 dir（rad、右が正）、回る速さ yaw（rad/s、左が正）、流れている度合い k（0〜1）。
  // 実車ではハンドルが自分からこの向き（前輪が進んでいる方向）へ回ろうとする。ハンドルの手ごたえと、コントローラーの切れ角で使う
  slideInfo() {
    const f = tmpA.copy(this.vel).applyQuaternion(tmpQ.copy(this.quat).invert());
    const vx = -f.z, wy = tmpB.copy(this.angVel).applyQuaternion(tmpQ).y;
    if (vx < 3) return { k: 0, dir: 0, yaw: 0 };
    const front = Math.atan2(f.x - wy * this.a, vx), rear = Math.abs(Math.atan2(f.x + wy * this.b, vx));
    return { k: clamp((rear - 0.12) / 0.10, 0, 1), dir: front, yaw: wy };  // 後輪の横滑り 約7°（限界）から効き始め、約13° で最大
  }

  // 横へ滑らせて走っている間（自動変速、v0.177、yas「ドリフトする時、速度遅いと1速に入っちゃってやりづらい」）：1速へは落とさず、1速なら2速へ上げる。
  // 後輪の横滑り 約7° 以上か、サイドブレーキを引いた時から始まり、収まって 1.5秒 で終わる。とても遅い時（2速で redline の18%を切る速さ、おおよそ時速15〜20km）だけは1速を使う [推]
  slideHold(dt, R) {
    if (this.input.handbrake > 0.3 && this.speed > 4 || this.slideInfo().k > 0) this.slideT = 1.5; else if (this.slideT > 0) this.slideT -= dt;
    const v = Math.hypot(this.vel.x, this.vel.z); this.no1 = this.slideT > 0 && v / R * this.spec.gears[3] * this.spec.finalDrive * 30 / Math.PI > this.spec.redline * 0.18;
    if (!this.no1 || this.gear !== 2 || this.shiftTimer > 0 || this.hand || this.spec.gears.length < 4) return;
    const dw = this.driveWheels(), w = dw.reduce((a, i) => a + this.wheels[i].spin, 0) / dw.length;
    if (w * this.spec.gears[2] * this.spec.finalDrive * 30 / Math.PI > this.spec.redline * 0.75) this.shiftUp();
  }

  get gearLabel() { return this.gear === 0 ? 'R' : this.gear === 1 ? 'N' : this.range || String(this.gear - 1); }

  // クラッチペダルで変速する時（v0.55、yas）。しっかり切らないとギアは入らない（抜くのはいつでもできる）。入れても回転は合わせない
  get pedalShift() { return !this.autoClutch && !this.autoShift; }
  // ギアを g に入れる。入らなければニュートラルのまま false
  selectGear(g) {
    if (!this.pedalShift) { this.gear = g; this.shiftTimer = g === 1 ? 0 : 0.12 * (this.spec.shiftK || 1); return true; }
    this.shiftTimer = 0;
    if (g !== 1 && this.input.clutch < CLUTCH.shift) { this.gear = 1; return false; }
    this.gear = g; return true;
  }
  // 自動変速で MT 車を走らせる時の変速（v0.75、yas）。人と同じ順番で操作する：
  //   out = アクセルを戻しながらクラッチを切る → lever = シフトを動かす（真ん中で段が変わる）→ join = アクセルを踏み足しながらつなぐ
  //   急いでいる時（全開・高い回転・強いブレーキ）は速く、ゆっくり走る時はていねい。大きいトラックは 1.35倍。時間はすべて [推]
  //   AT・CVT・DCT・AGS の車（spec.automatic）は機械が変速するので使わない。手動変速と AI の走り（autoShift = false）も前のまま
  get handShift() { return this.autoShift && !this.spec.automatic; }
  startHand(to) {
    const s = this.spec, inp = this.input, up = to > this.gear, c01 = (x) => clamp(x, 0, 1);
    const hurry = Math.max(c01(0.5 * inp.throttle + 0.5 * c01((this.rpm / s.redline - 0.4) / 0.5)), c01(inp.brake * 1.4));
    const mix = (slow, fast) => (slow + (fast - slow) * hurry) * ((s.stockMass ?? s.mass) > 3000 ? 1.35 : 1) * (s.shiftK || 1);
    if (s.turbo && !s.turbo.sc && up && inp.throttle > 0.5 && this.boost > 0.35) this.blowoff = this.boost; // アクセルを戻すので、残った過給が抜ける
    this.hand = { t: 0, from: this.gear, to, up, out: mix(0.1, 0.07), lever: mix(up ? 0.3 : 0.26, up ? 0.17 : 0.16), join: mix(up ? 0.3 : 0.24, up ? 0.17 : 0.13) };
  }
  // 1刻み進める。戻り値 [クラッチのつながり 0〜1, アクセルの倍率 0〜1]
  stepHand(dt) {
    const h = this.hand; h.t += dt;
    if (this.gear !== h.from && this.gear !== h.to) { this.hand = null; return [1, 1]; } // 途中でほかの操作（後退など）が入った
    if (h.t < h.out) { const k = 1 - h.t / h.out; return [k, k]; }
    if (h.t >= h.out + h.lever / 2) this.gear = h.to;
    const k = (h.t - h.out - h.lever) / h.join;
    if (k >= 1) { this.hand = null; return [1, 1]; }
    return k > 0 ? [k ** 1.6, k] : [0, 0];
  }
  shiftUp() {
    if (this.handShift && this.gear >= 2) { if (!this.hand && this.gear < this.spec.gears.length - 1) this.startHand(this.gear + 1); return true; }
    if (this.pedalShift) { if (this.input.clutch < CLUTCH.shift) return false; if (this.gear < this.spec.gears.length - 1) this.gear++; return true; }
    if (this.gear < this.spec.gears.length - 1) { this.gear++; this.shiftTimer = this.spec.shiftTime || (this.spec.automatic ? 0.06 : 0.12 * (this.spec.shiftK || 1)); }
    return true;
  }
  shiftDown() {
    if (this.handShift && this.gear > 2) { if (!this.hand) this.startHand(this.gear - 1); return true; }
    if (this.pedalShift) { if (this.input.clutch < CLUTCH.shift) return false; if (this.gear > 0) this.gear--; return true; }
    if (this.gear > 0) { this.gear--; this.shiftTimer = 0.12 * (this.spec.shiftK || 1); }
    return true;
  }

  // 踏み込んでいる時に、これより低い回転なら下の段へ落とす
  easyMin(q, upAt) { return q > 0.3 ? upAt(q) * 0.62 : 0; }
  // 普段の走りの自動変速（v0.95、yas「アクセルの量に応じて」）。数値はすべて [推]
  //   アクセルが少ない → 低い回転で早めに上げて巡航。踏むほど高い回転まで引っぱり、踏み込むと下の段へ（一度に何段でも）
  //   落とした後は少しの間（3秒）上げない。坂：上の段で今の力を楽に出せない時は上げない。下り坂でアクセルを離した時とカーブの途中も上げない
  easyShift(dt, fwdSpeed, R) {
    const s = this.spec, inp = this.input, W = this.wheels, top = s.gears.length - 1;
    // 踏む時はすぐ、戻す時はゆっくり追う（少し戻しただけで上げ下げしないように）
    this.foot += (inp.throttle - this.foot) * Math.min(1, dt / (inp.throttle > this.foot ? 0.12 : 1.1));
    if (this.shiftWait > 0) this.shiftWait -= dt;
    if (this.upWait > 0) this.upWait -= dt;
    if (this.gear === 1 && inp.throttle > 0.05 && fwdSpeed < 3 && this.shiftTimer <= 0) this.gear = 2;
    if (this.gear < 2 || this.shiftTimer > 0 || this.blipDown > 0 || this.hand) return;
    const p = this.foot, off = inp.throttle < 0.04, brake = inp.brake > 0.05;
    const toRpm = (g) => s.gears[g] * s.finalDrive * 30 / Math.PI;
    const dw = this.driveWheels(), spin = dw.reduce((a, i) => a + W[i].spin, 0) / dw.length;
    const road = Math.max(Math.abs(fwdSpeed), Math.hypot(this.vel.x, this.vel.z)) / R; // 車の速さから見た駆動輪の回る速さ
    const low = Math.max(1100, s.idleRpm * 1.5), full = s.redline - 200;
    const upAt = (q) => { const a = Math.max(low * 1.15, s.redline * 0.29); return a + (full - a) * clamp((q - 0.12) / 0.78, 0, 1) ** 1.35; };
    const up = upAt(p), wRpm = spin * toRpm(this.gear), rRpm = road * toRpm(this.gear);

    // 上の段へ
    if (this.gear < top && this.shiftWait <= 0 && this.rpm > (p > 0.88 ? full : up - 100) && wRpm > (p > 0.88 ? s.redline - 700 : up - 100) && rRpm > (up + 200) * 0.85) {
      const red = wRpm > full - 200, next = wRpm * s.gears[this.gear + 1] / s.gears[this.gear];
      const down = new V3(0, 0, -1).applyQuaternion(this.quat).y; // 進む向きの傾き（下りがマイナス）
      const bend = Math.abs(this.angVel.y * fwdSpeed) > 3.5; // 約0.36G 以上で曲がっている
      // 上の段で今の速さを保つのに要る踏み方 keep を、坂・空気・転がりの抵抗から出す。すぐ下の段に戻ることになるなら上げない
      const load = (s.mass * 9.81 * (down + 0.015) + 0.6 * s.cdA * fwdSpeed * fwdSpeed) * R / (s.gears[this.gear + 1] * s.finalDrive * 0.88);
      const T = s.turbo, air = T ? T.naFrac + (1 - T.naFrac) * 0.6 * clamp((next - T.spoolStart) / (T.spoolFull - T.spoolStart), 0, 1) : 1;
      const drag = s.engineBrake.base + s.engineBrake.perRpm * next, keep = (load + drag) / (interp(s.torqueCurve, next) * air + drag);
      const easy = keep < 0.8 && next > 1.12 * Math.max(low, this.easyMin(inp.throttle, upAt), this.easyMin(keep * 1.25, upAt));
      const wait = this.upWait > 0 || brake || (off && (p > 0.1 || down < -0.012)) || bend;
      if (red || (p > 0.88 && !off) || (easy && !wait)) { this.shiftUp(); this.shiftWait = p > 0.88 ? 0 : 0.7; return; }
    }

    // 下の段へ：どの段まで落とすかを先に決めて、一度に落とす
    const wheel = brake ? Math.max((W[0].spin + W[1].spin) / 2, fwdSpeed / R) : Math.max(0, Math.min(spin, road * 1.1));
    const want = inp.brake > 0.4 && off ? s.redline * 0.34 : off || brake ? low : Math.max(low, this.easyMin(Math.min(p, inp.throttle), upAt)); // これより低い回転なら落とす
    const cap = inp.brake > 0.4 && off ? s.redline * 0.52 : Math.max(low * 2.1, Math.min(up * 0.86, s.redline - 1200)); // 落とした後の回転の上限
    let g = this.gear;
    while (g > (this.no1 ? 3 : 2) && wheel * toRpm(g) < want && wheel * toRpm(g - 1) < (g === 3 ? Math.min(cap, Math.max(low * 1.5, s.redline * 0.45 * p)) : cap)) g--;
    if (g < this.gear && (this.shiftWait <= 0 || inp.throttle > 0.5 || brake)) {
      const hard = inp.brake > 0.4 && off;
      if (this.handShift) this.startHand(g);
      else { this.gear = g; this.shiftTimer = hard ? 0.2 : 0.12; if (hard) this.blipDown = 0.34; }
      // ブレーキや踏み込みで落とした後は、カーブの立ち上がりですぐ上げ直さない
      this.shiftWait = 0.5; this.upWait = hard || inp.throttle > 0.3 ? 3 : 1;
    }
  }

  totalRatio() { return (this.spec.cvt && this.gear > 1 ? this.cvtR : this.spec.gears[this.gear]) * this.spec.finalDrive * (this.gear === 0 ? -1 : 1); }

  engineTorque(rpm, thr) {
    const s = this.spec;
    if (rpm > s.limiter) this.limiterCut = true;
    else if (rpm < s.limiter - 250) this.limiterCut = false;
    if (this.limiterCut) thr = 0;
    // アイドル保持
    if (rpm < s.idleRpm + 150) thr = Math.max(thr, clamp((s.idleRpm + 150 - rpm) / 400, 0, 0.35));
    let full = interp(s.torqueCurve, rpm);
    // ターボ：torqueCurve は過給しきった時の値。過給が足りない分だけ減らす（naFrac = 過給 0 の時の割合）
    if (s.turbo) full *= s.turbo.naFrac + (1 - s.turbo.naFrac) * this.boost;
    const drag = s.engineBrake.base + s.engineBrake.perRpm * rpm;
    return thr * full - (1 - thr) * drag;
  }

  step(dt) {
    const s = this.spec, inp = this.input;
    const q = this.quat;
    const up = new V3(0, 1, 0).applyQuaternion(q);
    const fwdBody = new V3(0, 0, -1).applyQuaternion(q);
    const rightBody = new V3(1, 0, 0).applyQuaternion(q);
    const down = up.clone().negate();

    // 速度に応じてハンドルの効きを少し抑える（ゲームパッド時のみ main 側で調整）
    const steerTarget = inp.steer * s.maxSteer;
    this.steerAngle = steerTarget;
    // アッカーマン（内側を少し多く切る）
    const ack = 0.12;
    const st = this.steerAngle;
    this.wheels[0].steer = st * (st > 0 ? 1 - ack : 1 + ack) ;
    this.wheels[1].steer = st * (st > 0 ? 1 + ack : 1 - ack);
    // st>0 は右に切る。右旋回では右前（内側）を多く切る
    this.wheels[2].steer = 0; this.wheels[3].steer = 0;

    const M = this.sprungMass;
    const force = new V3(0, -M * G, 0);
    const torque = new V3();

    // スタビライザー用に左右の縮みを先に計算
    const comp = this.wheels.map(w => w.susp.rest - w.ext);
    let rumble = 0;
    let sat = 0, steerT = 0;
    this.selfAlignTorque = 0;

    for (let i = 0; i < 4; i++) {
      const w = this.wheels[i];
      const su = w.susp;
      const hpW = w.hp.clone().applyQuaternion(q).add(this.pos);
      const r = hpW.clone().sub(this.pos);
      const vHp = this.vel.clone().add(tmpB.copy(this.angVel).cross(r));
      // 車輪中心
      w.center.copy(hpW).addScaledVector(down, w.ext);
      w._y = w.center.y;
      const g = this.world.ground(w.center.x, w.center.z, w);
      w.surface = g.surf;
      const n = w.normal.set(g.nx, g.ny, g.nz);
      // 路面の細かい凹凸
      const bump = g.bump || 0;
      const groundY = g.h + bump;
      const dist = (w.center.y - groundY) * n.y; // 法線方向のおおよその距離
      const R = this.radius(w), pen = R - dist;

      // サスペンション力（体に上向き、車輪に下向き）
      const compression = su.rest - w.ext;
      w.compression = compression;
      const other = comp[i ^ 1];
      const arbF = su.arb * (compression - other);
      // ばね：プログレッシブ（縮むほど硬い）+ 取付時の初期荷重。古い形式（k だけ）にも対応
      let fs;
      if (su.kMin !== undefined) {
        const c = compression;
        fs = c > 0 ? (su.preload || 0) + su.kMin * c + (su.kMax - su.kMin) * c * c / (2 * su.travel)
                   : Math.max(0, (su.preload || 0) + su.kMin * c * 10); // 伸びきり付近は急に抜ける
        fs += arbF;
      } else fs = su.k * compression + arbF;
      const damp = w.extVel > 0 ? su.cReb : su.cBump;  // 伸び側/縮み側
      fs += -damp * w.extVel;
      // バンプストップ
      const minExt = su.rest - su.travel;
      if (w.ext < minExt + 0.02) fs += 300000 * (minExt + 0.02 - w.ext);

      // タイヤの縦の力
      let fz = 0;
      if (pen > 0) {
        // 接地点の速度
        const cp = w.contactPt.copy(w.center).addScaledVector(n, -(R - pen));
        const rc = cp.clone().sub(this.pos);
        const vc = this.vel.clone().add(tmpC.copy(this.angVel).cross(rc));
        // 車輪中心の速度（車体 + 伸び縮み）
        const vWheel = vHp.clone().addScaledVector(down, w.extVel);
        const penRate = -vWheel.dot(n);
        fz = (w.front ? s.tire : s.tireR).vertStiff * pen + s.tire.vertDamp * penRate;
        if (fz < 0) fz = 0;
        w.contact = true;
        w.load = fz;

        // タイヤの向き
        const sq = tmpQ.setFromAxisAngle(up, w.toe ? -w.steer - w.toe : -w.steer);
        const wf = fwdBody.clone().applyQuaternion(sq);
        wf.addScaledVector(n, -wf.dot(n)).normalize();
        const wr = wf.clone().cross(n).normalize();
        const vx = vc.dot(wf), vy = vc.dot(wr);
        const surf = g.surf;
        const T = w.front ? s.tire : s.tireR;
        const absVx = Math.abs(vx);

        // 緩和長モデル：たわみ量を積分
        const slipVelX = w.spin * R - vx;
        w.defX += (slipVelX - absVx * w.defX / T.relaxX) * dt;
        w.defY += (vy - absVx * w.defY / T.relaxY) * dt;
        w.defX = clamp(w.defX, -T.relaxX, T.relaxX);
        w.defY = clamp(w.defY, -T.relaxY * 2.5, T.relaxY * 2.5);
        const kappa = w.defX / T.relaxX;
        const tanA = w.defY / T.relaxY;
        w.slipRatio = kappa; w.slipAngle = Math.atan(tanA);

        // 摩擦係数（路面・荷重）
        const fz0 = (s.stockMass ?? s.mass) * G / 4; // タイヤの基準の荷重は純正の重さ（軽くすると、重さあたりのグリップが少し上がる）
        // キャンバー：取付の角度 + 車体の傾き（左右の縮みの差）- 縮んだ時に戻る量
        const comp_i = su.rest - w.ext, comp_o = comp[i ^ 1];
        const track = w.front ? s.trackF : s.trackR;
        w.camber = (w.front ? s.camberF : s.camberR) + 57.3 * (comp_i - comp_o) / track * (s.frame ? s.frame.roll : 1) + (w.front ? s.camberGainF : s.camberGainR) * (comp_i - 0.078);
        const mu = T.mu * (T.loose ? surf.mu * (1 + T.loose * Math.min(1, surf.rolling / 0.03)) : surf.mu) * (1 - T.loadSens * (fz / fz0 - 1)) * tempGrip(T, w.temp) * (s.camK ?? 1);
        const sx = kappa / T.peakSlipRatio, sy = tanA / Math.tan(T.peakSlipAngle);
        const sc = Math.hypot(sx, sy);
        let fxT = 0, fyT = 0;
        if (sc > 1e-6) {
          let cv = tireCurve(sc, T.shapeC);
          // 限界を越えた後の落ち込み：横滑りは縦滑り（空転・ロック）より落ちにくい [推]
          if (sc > 1) cv = 1 - (1 - cv) * (1 - 0.6 * (sy / sc) ** 2);
          const f = mu * fz * cv;
          fxT = f * sx / sc;
          fyT = -f * sy / sc;
          // 横の力が車の内側へ向く時は、タイヤの上が内側へ倒れている（マイナスのキャンバー）ほど良い
          const inward = w.left ? fyT > 0 : fyT < 0;
          fyT *= camberGripY(inward ? -w.camber : w.camber);
          fxT *= camberGripX(w.camber);
        }
        // 低速での揺れ止め
        // （前後の速さだけで決めると、真横に滑っている時にも効いて摩擦の何倍もの力が出て、車が転んでしまう）
        const low = clamp(1 - Math.hypot(vx, vy) / 2.5, 0, 1);
        fxT += low * 1200 * slipVelX * Math.min(1, fz / fz0);
        fyT += -low * 2500 * vy * Math.min(1, fz / fz0);
        // 転がり抵抗
        fxT -= Math.sign(vx) * Math.min(absVx * 5, 1) * (T.rolling + surf.rolling) * fz;

        w.fx = fxT; w.fy = fyT;
        w.slideSpeed = Math.hypot(slipVelX, vy);
        // タイヤの温度：滑りの仕事（約半分がタイヤへ）+ ゴムのたわみで温まり、風で冷える
        const heat = 0.5 * (Math.abs(fxT * slipVelX) + Math.abs(fyT * vy)) + 0.5 * T.rolling * fz * absVx;
        // 滑って熱くなりすぎた表面の熱は、数秒でタイヤの内側へ逃げる（逃がさないと、一度滑った後 30秒ほどグリップが戻らない）[推]
        const cool = (18 + 3.5 * absVx) * (this.wet ? 1.8 : 1) * (w.temp - this.ambient) + 900 * Math.max(0, w.temp - T.tempOpt - 10);
        w.temp += (heat - cool) / T.heatCap * dt;
        w.sc = sc;
        if (w.front) {
          // セルフアライニングトルク（限界を越えると軽くなる）
          const trail = T.trail * Math.max(0, 1 - sc * 0.8);
          this.selfAlignTorque += (-fyT * trail);
          // ハンドルに伝わる力：ニューマチックトレール（限界で抜ける）+ キャスタートレール（抜けない）
          // 低速では据え切りの抵抗（タイヤのねじれ）を足す
          steerT += -fyT * (trail + (s.casterTrail ?? 0.018));
          sat += 1;
        }
        rumble += surf.rough * Math.min(1, absVx / 10);

        // 接地点に働く力（法線方向はバネ下経由なので、ここでは路面に平行な成分）
        const ft = wf.clone().multiplyScalar(fxT).addScaledVector(wr, fyT);
        // サスペンション軸と平行な成分はバネ下へ、それ以外は車体へ
        const alongAxis = ft.dot(down);
        const ftBody = ft.clone().addScaledVector(down, -alongAxis);
        // 法線力の軸に直交する成分も車体へ
        const fn = n.clone().multiplyScalar(fz);
        const fnAxis = fn.dot(down);
        ftBody.addScaledVector(fn, 1).addScaledVector(down, -fnAxis);
        force.add(ftBody);
        torque.add(rc.clone().cross(ftBody));
        // バネ下の上下運動の力（軸方向、下向き正）
        w._axisF = fnAxis + alongAxis;
      } else {
        w.contact = false; w.load = 0; w.fx = 0; w.fy = 0; w.slideSpeed = 0; w.sc = 0;
        w.temp -= (18 + 3.5 * this.speed) * (w.temp - this.ambient) / (w.front ? s.tire : s.tireR).heatCap * dt;
        w.defX *= 0.9; w.defY *= 0.9;
        w._axisF = 0;
      }

      // 車体へのサスペンション力（上向き = -down）
      const fBody = up.clone().multiplyScalar(fs);
      force.add(fBody);
      // 後輪が2本ずつの車（spec.dualR = 2本の間隔 m）：傾いて荷重が増えると外側のタイヤが支えるので、支える点が外へ移る
      if (s.dualR && !w.front) {
        const f0 = s.mass * G * (1 - s.frontWeight) / 2 - s.wheelMass * G;
        r.addScaledVector(rightBody, (w.left ? -1 : 1) * s.dualR / 2 * clamp(fs / f0 - 1, -1, 1));
      }
      torque.add(r.clone().cross(fBody));

      // バネ下の運動（軸方向、伸びる向き正）。車体から見た相対運動として計算する
      const accExt = (fs + w._axisF) / s.wheelMass - this.accNG.dot(down);
      w.extVel += accExt * dt;
      w.ext += w.extVel * dt;
      const maxExt = su.rest + 0.02;
      if (w.ext > maxExt) { w.ext = maxExt; if (w.extVel > 0) w.extVel = 0; }
      if (w.ext < minExt) { w.ext = minExt; if (w.extVel < 0) w.extVel = 0; }
    }
    this.selfAlignTorque = sat ? this.selfAlignTorque / (s.mass * G * 0.5 * s.tire.trail) : 0;
    // ハンドルの手ごたえ用（右へ回す向きを正。おおよそ -1..1 = 前輪荷重×摩擦×トレールで最大）
    this.steerFeel = sat ? steerT / (s.mass * G * s.frontWeight * s.tire.mu * (s.tire.trail + (s.casterTrail ?? 0.018))) : 0;
    this.surfaceRumble = rumble / 4;

    // 車体と地面（ひっくり返ったとき用）
    const hh = this._hullHint || (this._hullHint = {});
    for (const hp of this.hullPts) {
      const pW = hp.clone().applyQuaternion(q).add(this.pos);
      hh._y = pW.y;
      // 橋の欄干：横から押し戻す
      if (this.world.barrier) {
        const b = this.world.barrier(pW.x, pW.z, hh, pW.y);
        if (b) {
          const r = pW.clone().sub(this.pos);
          const v = this.vel.clone().add(tmpD.copy(this.angVel).cross(r));
          const n = new V3(b.nx, 0, b.nz);
          const vn = v.dot(n);
          const fn = Math.max(0, 250000 * b.pen - 12000 * vn);
          const vt = v.clone().addScaledVector(n, -vn); vt.y = 0;
          const vtl = vt.length();
          const f = n.clone().multiplyScalar(fn);
          if (vtl > 1e-4) f.addScaledVector(vt, -Math.min(0.4 * fn, 4000 * vtl) / vtl);
          force.add(f); torque.add(r.cross(f));
          this.barrierHit = Math.max(this.barrierHit || 0, fn);
        }
      }
      const g = this.world.ground(pW.x, pW.z, hh);
      const pen = g.h - pW.y;
      if (pen > 0) {
        const r = pW.clone().sub(this.pos);
        const v = this.vel.clone().add(tmpD.copy(this.angVel).cross(r));
        const n = new V3(g.nx, g.ny, g.nz);
        const vn = v.dot(n);
        const fn = Math.max(0, 200000 * pen - 8000 * vn);
        const vt = v.clone().addScaledVector(n, -vn);
        const vtl = vt.length();
        const f = n.clone().multiplyScalar(fn);
        if (vtl > 1e-4) f.addScaledVector(vt, -Math.min(0.6 * fn, 3000 * vtl) / vtl);
        force.add(f); torque.add(r.cross(f));
      }
    }

    // 道の中の動かない柱（七曲りの一本松の切り株）：車体を上から見た長方形と円で当たりを見る
    for (const [ox, oz, or, oh] of this.world.posts || []) {
      const dx = ox - this.pos.x, dz = oz - this.pos.z; if (dx * dx + dz * dz > 100) continue;
      if (!this._box) { const X = this.hullPts.map((h) => h.x), Z = this.hullPts.map((h) => h.z); this._box = [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)]; }
      const gy = this.world.heightAt ? this.world.heightAt(ox, oz, null, this.pos.y).h : this.pos.y;
      const c = new V3(dx, gy + Math.min(oh, 0.5) - this.pos.y, dz).applyQuaternion(q.clone().invert()), [bx0, bx1, bz0, bz1] = this._box;
      if (c.y < -1.5 || c.y > 1.5) continue;
      const px = Math.max(bx0, Math.min(bx1, c.x)), pz = Math.max(bz0, Math.min(bz1, c.z));
      let nx = px - c.x, nz = pz - c.z, d = Math.hypot(nx, nz), pen;
      if (d > 1e-6) { pen = or - d; nx /= d; nz /= d; }
      else { // 円の中心が車体の中：一番近い面から押し出す
        const e = [c.x - bx0, bx1 - c.x, c.z - bz0, bz1 - c.z], k = e.indexOf(Math.min(...e)); pen = or + e[k]; nx = k === 0 ? 1 : k === 1 ? -1 : 0; nz = k === 2 ? 1 : k === 3 ? -1 : 0;
      }
      if (pen <= 0) continue;
      const n = new V3(nx, 0, nz).applyQuaternion(q); n.y = 0; n.normalize();
      const r = new V3(px, Math.min(0, c.y), pz).applyQuaternion(q), v = this.vel.clone().add(tmpD.copy(this.angVel).cross(r)), vn = v.dot(n);
      const fn = Math.max(0, 400000 * Math.min(pen, 0.5) - 20000 * vn), vt = v.clone().addScaledVector(n, -vn), vtl = vt.length();
      const f = n.clone().multiplyScalar(fn); if (vtl > 1e-4) f.addScaledVector(vt, -Math.min(0.4 * fn, 4000 * vtl) / vtl);
      force.add(f); torque.add(r.cross(f)); this.barrierHit = Math.max(this.barrierHit || 0, fn);
    }

    // 空気抵抗
    const sp = this.vel.length();
    force.addScaledVector(this.vel, -0.5 * 1.2 * s.cdA * sp);

    // 空気が上下に押す力（前輪側と後輪側。正 = 路面へ押しつける）。前へ進む速さで決める
    const va = this.vel.dot(fwdBody), qa = 0.6 * va * va * (va > 0 ? 1 : 0.3);
    for (let k = 0; k < 2; k++) {
      const f = down.clone().multiplyScalar(qa * s.clA[k]);
      force.add(f); torque.add(fwdBody.clone().multiplyScalar(k ? -this.b : this.a).cross(f));
    }

    // 車体の運動
    this.accNG.copy(force).divideScalar(M); this.accNG.y += G;
    this.vel.addScaledVector(force, dt / M);
    // 角運動（車体座標で計算）
    const qInv = q.clone().invert();
    const tB = torque.applyQuaternion(qInv);
    const wB = this.angVel.clone().applyQuaternion(qInv);
    const Iw = new V3(wB.x * this.inertiaBody.x, wB.y * this.inertiaBody.y, wB.z * this.inertiaBody.z);
    const gyro = wB.clone().cross(Iw);
    tB.sub(gyro);
    wB.x += tB.x * this.invInertia.x * dt;
    wB.y += tB.y * this.invInertia.y * dt;
    wB.z += tB.z * this.invInertia.z * dt;
    this.angVel.copy(wB.applyQuaternion(q));
    this.pos.addScaledVector(this.vel, dt);
    const wl = this.angVel.length();
    if (wl > 1e-9) {
      tmpQ.setFromAxisAngle(tmpA.copy(this.angVel).divideScalar(wl), wl * dt);
      this.quat.premultiply(tmpQ).normalize();
    }

    this.drivetrain(dt);

    this.speed = sp;
    this.odometer += sp * dt;
  }

  drivetrain(dt) {
    const s = this.spec, inp = this.input;
    const W = this.wheels, Iw = s.wheelInertia, R = this.radius(W[this.driveWheels()[0]]);
    const fwdSpeed = this.vel.dot(new V3(0, 0, -1).applyQuaternion(this.quat));

    // 自動変速
    if (this.shiftTimer > 0) this.shiftTimer -= dt;
    if (this.blipDown > 0) this.blipDown -= dt;
    if (this.hand && !this.handShift) this.hand = null;
    const free = gearless(s); // 段の無い車：前進は1つだけで、回転は gearless.js が決める
    if (this.autoShift && !free) this.slideHold(dt, R); else this.no1 = false;
    this.range = free && !(s.hybrid?.virtual && this.sMode) ? (this.sMode ? 'S' : 'D') : null;
    if (free) { if (this.gear === 1 && inp.throttle > 0.05 && fwdSpeed < 3) this.gear = 2; }
    else if (this.autoShift && !this.sMode) this.easyShift(dt, fwdSpeed, R);
    else if (this.autoShift && this.shiftTimer <= 0 && !(this.blipDown > 0) && !this.hand) {
      if (this.gear >= 2) {
        // 変速の直後はエンジンの回転がまだ下がりきっていないので、駆動輪の回転から見ても高い時だけ上げる（続けて何段も上がるのを防ぐ）
        const dw = this.driveWheels(), wheelRpm = dw.reduce((a, i) => a + W[i].spin, 0) / dw.length * s.gears[this.gear] * s.finalDrive * 30 / Math.PI;
        // 駆動輪が空転して回転だけ高い時は上げない：車の実際の速さから見た回転が、変速の目安の85%に届くまで待つ（v0.86、全車）[推]
        // 横に滑りながら進んでいる時のために、前後だけでなく横も合わせた速さで見る
        const early = Math.max(Math.abs(fwdSpeed), Math.hypot(this.vel.x, this.vel.z)) / R * s.gears[this.gear] * s.finalDrive * 30 / Math.PI < s.redline * 0.85;
        if (this.rpm > s.redline - 200 && wheelRpm > s.redline - 700 && this.gear < s.gears.length - 1 && !early) this.shiftUp();
        else if (this.gear > (this.no1 ? 3 : 2)) {
          const ratioDown = s.gears[this.gear - 1] * s.finalDrive;
          const wheelW = (W[0].spin + W[1].spin) / 2;
          const rpmDown = wheelW * ratioDown * 30 / Math.PI;
          if (rpmDown < s.redline - 1200 && this.rpm < 3800 && inp.throttle > 0.1) this.shiftDown();
          // しっかりブレーキを踏んでいる時は、回転を合わせながら早めに落とす（v0.58、オートブリッピング。1速へは低い回転だけ）[推]
          else if (inp.brake > 0.3 && inp.throttle < 0.1 && Math.max(wheelW * R, fwdSpeed) / R * ratioDown * 30 / Math.PI < s.redline * (this.gear === 3 ? 0.45 : 0.72)) { this.shiftDown(); if (!this.hand) { this.shiftTimer = 0.2; this.blipDown = 0.34; } }
          else if (rpmDown < Math.min(4500, s.redline * 0.8) && inp.brake > 0.2 && this.rpm < 3200) this.shiftDown();
        }
      }
      // ニュートラルでアクセルを踏んだら1速へ（後ろに転がっている時も）
      if (this.gear === 1 && inp.throttle > 0.05 && fwdSpeed < 3) this.gear = 2;
    }

    // トラクションコントロール（装備車のみ）：駆動輪が12%以上空転したらアクセルを弱める [推]
    let tcCut = 1;
    if (s.tcs && this.tcsOn !== false) {
      const dw = this.driveWheels(); let sp = 0; for (const i of dw) sp += W[i].spin; sp = sp / dw.length * R;
      const slip = (sp - fwdSpeed) / Math.max(4, Math.abs(fwdSpeed));
      this.tcs = (this.tcs ?? 1) + ((slip > 0.12 ? Math.max(0.15, 1 - (slip - 0.12) * 4) : 1) - (this.tcs ?? 1)) * Math.min(1, dt / 0.05);
      tcCut = this.tcs;
    }
    // エンジントルク
    const [handClutch, handThr] = this.hand ? this.stepHand(dt) : [1, 1];
    this.handCut = handThr < 0.5; // 変速でアクセルを戻している間（音で使う）
    const thr = this.shiftTimer > 0 && !s.hybrid ? 0 : inp.throttle * tcCut * handThr;
    const driveWheels = this.driveWheels();
    const wheelAvg = driveWheels.reduce((acc, i) => acc + W[i].spin, 0) / driveWheels.length;
    const cvtT = s.cvt ? stepCvt(this, dt, fwdSpeed, wheelAvg, R, new V3(0, 0, -1).applyQuaternion(this.quat).y) : 0;
    const ratio = this.totalRatio();

    // クラッチのつながり具合
    let engage;
    if (s.hybrid) engage = 0;
    else if (this.gear === 1 || this.shiftTimer > 0) engage = 0;
    else if (this.autoClutch) {
      // 発進時は回転数に応じて半クラッチ
      const transRpm = Math.abs(wheelAvg * ratio) * 30 / Math.PI;
      // ターボ車は、過給が立ち上がる回転まで上げてからつなぐ（v0.84）。低い回転でつなぐと過給がかからないまま発進し、A45 S の
      // 0-30km/h が2.3秒かかっていた。上げる量 up はアクセルの踏み方に比例。軽く踏んだ時と、過給が低い回転から効く車は前とほぼ同じ [推]
      const up = s.turbo && !s.turbo.sc && this.gear === 2 ? Math.max(0, s.turbo.spoolFull - 2100) * inp.throttle : 0;
      const rpm = this.rpm - up;
      // 普段の走りの2速以上は、低い回転で巡航しても滑らせない（AT のロックアップにあたる）
      const lock = (s.cvt ? fwdSpeed > 4 : this.autoShift && !this.sMode && this.gear > 2) ? s.idleRpm * 1.25 : 1800 + up;
      if (transRpm > lock) engage = 1;
      // AT 車はトルクコンバーターの代わりに、発進時の回転を高め（約2500rpm）に保つ [推]
      else if (s.automatic) engage = clamp((rpm - 1700) / 1600, 0, 1) * 0.9 + 0.1 * clamp(transRpm / 1800, 0, 1);
      else engage = clamp((rpm - 1100) / 1800, 0, 1) * 0.9 + 0.1 * clamp(transRpm / 1800, 0, 1);
      if (inp.throttle < 0.05 && transRpm < s.idleRpm + 100) engage = 0;
    } else engage = clutchEngage(inp.clutch);
    engage *= handClutch;
    // 発進で駆動輪が空転した時は、トラクションコントロールがクラッチも弱める。アクセルだけだと、はずみ車の勢いで空転が続き、
    // その後アクセルを絞りすぎて失速していた（v0.83、8C の 0-100km/h が 4.9→4.6秒）。割合は [推]
    if (tcCut < 1 && this.autoClutch && !this.clutchLocked) engage *= 0.3 + 0.7 * tcCut;

    if (s.turbo) {
      // 過給の目標：アクセルと回転数（spoolStart から spoolFull で立ち上がる）。上がる時は遅れ（ターボラグ）
      const T = s.turbo;
      // 変速中の一瞬のアクセル抜けでは過給は落ちない（運転者のアクセルで決める）
      const foot = inp.throttle * handThr, target = foot * clamp((this.rpm - T.spoolStart) / (T.spoolFull - T.spoolStart), 0, 1);
      // 人の操作の変速（0.4秒ほど）では、タービンは勢いで回り続けるので過給はゆっくりしか落ちない（v0.85）[推]
      const tau = target > this.boost ? T.lag : T.sc ? 0.06 : this.hand && inp.throttle > 0.5 ? 1.0 : 0.25;
      this.boost += (target - this.boost) * Math.min(1, dt / tau);
      // アクセルを急に戻した時、過給が残っていればブローオフ（音で使う）
      if (!T.sc && this.prevThr - inp.throttle > 0.4 && this.boost > 0.35) this.blowoff = this.boost;
      this.prevThr = inp.throttle;
    }
    const Te = s.hybrid ? 0 : this.engineTorque(this.rpm, thr) - cvtT;
    // 変速中：エンジン回転を次のギアの回転へ合わせていく（変速ショックで前輪が空転しないように）
    if (this.shiftTimer > 0 && this.gear !== 1) {
      const tW = wheelAvg * this.totalRatio();
      if (tW > s.idleRpm * Math.PI / 30) this.engW += (tW - this.engW) * Math.min(1, dt / (this.blipDown > 0 ? 0.06 : 0.04));
    }

    // 人の操作：次の段の回転に合わせてからつなぐ（上の段へはアクセルを戻して回転が落ちるのを待ち、下の段へは空ぶかしで上げる）。
    // 合わせずにつなぐと、はずみ車の勢いで駆動輪が空転する。合わせる速さは [推]
    if (this.hand && this.hand.t > this.hand.out / 2) {
      const tW = Math.min(wheelAvg * s.gears[this.hand.to] * s.finalDrive, s.redline * Math.PI / 30);
      if (tW > s.idleRpm * Math.PI / 30) this.engW += (tW - this.engW) * Math.min(1, dt / (this.hand.up ? 0.1 : 0.05));
    }

    // 車輪にかかるトルク（ブレーキ以外）
    const tq = W.map(w => -w.fx * this.radius(w));
    const eff = s.drivetrainEff;

    const transW = wheelAvg * ratio; // エンジン側に換算した角速度
    const slip = this.engW - transW;
    // クラッチが伝えられる力：最大トルクの1.3倍（450Nm より小さくはしない）。前は全車 450Nm で、500Nm の車は加速中ずっと滑っていた
    if (this.capFor !== s.torqueCurve) { this.capFor = s.torqueCurve; this.clutchMax = Math.max(450, 1.3 * Math.max(...s.torqueCurve.map((v) => v[1]))); }
    const clutchCap = this.clutchMax * engage;
    if (engage > 0.95 && Math.abs(slip) < 8) this.clutchLocked = true;
    if (engage < 0.9) this.clutchLocked = false;

    let driveTorqueAxle = 0;
    if (s.hybrid) {
      // 車輪はモーターが直接回す（H.J = モーターの回りにくさを車輪に直した値）
      const n = driveWheels.length, T = stepHybrid(this, dt, fwdSpeed, wheelAvg, thr, driveWheels.reduce((a, i) => a + (W[i].front ? s.brakeF : s.brakeR), 0));
      let sumT = 0; for (const i of driveWheels) sumT += tq[i];
      this.applyDiff(driveWheels, tq, (T + sumT) / (n * Iw + s.hybrid.J) * dt, T, dt);
      this.clutchLocked = !(this.shiftTimer > 0);
    } else if (this.clutchLocked) {
      // エンジンと駆動輪が一体で回る
      const n = driveWheels.length;
      const Ieff = n * Iw + s.engineInertia * ratio * ratio;
      let sumT = 0;
      for (const i of driveWheels) sumT += tq[i];
      const dAvg = (Te * ratio * eff + sumT) / Ieff * dt;
      // 差動（左右差）
      this.applyDiff(driveWheels, tq, dAvg, Te * ratio, dt);
      this.engW = (driveWheels.reduce((acc, i) => acc + W[i].spin, 0) / n) * ratio;
      if (Math.abs(this.engW) * 30 / Math.PI < 500 && Math.abs(ratio) > 0) {
        // エンスト防止：つながりを切る
        this.clutchLocked = false;
      }
    } else {
      // 滑っている：クラッチの摩擦トルクだけを伝える
      // 1 ステップで回転差をなくすのに必要なトルクを、クラッチの容量で頭打ちにする（安定のため）
      const nW = driveWheels.length;
      const Ir = ratio === 0 ? s.engineInertia : 1 / (1 / s.engineInertia + ratio * ratio / (nW * Iw));
      const n = driveWheels.length;
      let sumT = 0;
      for (const i of driveWheels) sumT += tq[i];
      // このステップの終わりに回転差が0になるトルク（エンジンの力と路面の力も考える）
      const want = ratio === 0 ? 0 : (slip / dt + Te / s.engineInertia - sumT * ratio / (n * Iw)) * Ir;
      const Tc = clamp(want, -clutchCap, clutchCap);
      this.engW += (Te - Tc) / s.engineInertia * dt;
      driveTorqueAxle = Tc * ratio * eff;
      const dAvg = (driveTorqueAxle + sumT) / (n * Iw) * dt;
      this.applyDiff(driveWheels, tq, dAvg, Tc * ratio, dt);
    }
    // 非駆動輪
    for (let i = 0; i < 4; i++) if (!driveWheels.includes(i)) W[i].spin += tq[i] / Iw * dt;

    // ブレーキ（回転を止める向きに、行き過ぎないように）
    const lockedInertiaExtra = s.hybrid ? s.hybrid.J / driveWheels.length : this.clutchLocked ? s.engineInertia * ratio * ratio / driveWheels.length : 0;
    // AT の時は止まっている間ブレーキを保持（坂道で下がらないように）
    const hold = this.autoShift && Math.abs(fwdSpeed) < 0.8 && inp.throttle < 0.05 ? 0.5 : 0;
    for (let i = 0; i < 4; i++) {
      const w = W[i];
      // 熱くなりすぎると効きが落ちる（長い下りで踏み続けた時など）
      const B = this.brakeKit, bt = this.brakeTemp;
      let Tb = (w.front ? s.brakeF : s.brakeR) * Math.max(inp.brake, hold) * brakeGrip(B, bt[i]);
      if (!w.front) Tb += 2500 * inp.handbrake;
      if (s.abs && inp.handbrake < 0.1 && w.contact && w.slipRatio < -0.12 && Math.abs(fwdSpeed) > 2) Tb *= 0.35;
      const I = Iw + (driveWheels.includes(i) ? lockedInertiaExtra : 0);
      const dw = Tb / I * dt;
      const cap = B.cap[w.front ? 0 : 1] * (s.stockMass ?? s.mass) / 1190, cool = (B.cool[0] + B.cool[1] * Math.abs(fwdSpeed)) * (s.stockMass ?? s.mass) / 1190;
      bt[i] += (Math.min(Tb, Math.abs(w.spin) * I / dt) * Math.abs(w.spin) * (s.hybrid && driveWheels.includes(i) ? 1 - this.regen : 1) - cool * (w.front ? 1 : 0.7) * (bt[i] - this.ambient)) / cap * dt;
      if (Math.abs(w.spin) <= dw) w.spin = 0; else w.spin -= Math.sign(w.spin) * dw;
      w.rot += w.spin * dt;
    }
    if (s.hybrid) { this.rpm = this.hevRpm; this.engW = this.rpm * Math.PI / 30; this.engineLoad = this.engLoad; return; }
    if (this.clutchLocked) this.engW = (driveWheels.reduce((acc, i) => acc + W[i].spin, 0) / driveWheels.length) * ratio;

    const idleW = s.idleRpm * Math.PI / 30 * 0.6;
    if (this.engW < idleW) this.engW = idleW;
    this.rpm = this.engW * 30 / Math.PI;
    this.engineLoad = clamp(Te / interp(s.torqueCurve, this.rpm), -1, 1);
  }

  applyDiff(idx, tq, dAvg, axleTorque, dt) {
    const s = this.spec, W = this.wheels, Iw = s.wheelInertia;
    const bias = s.lsd && s.lsd.type !== 'open' ? s.lsd.bias : 1;
    if (idx.length === 2) {
      const [l, r] = idx;
      this.applyPair(l, r, (W[l].spin + W[r].spin) / 2 + dAvg, tq, axleTorque, bias, dt);
      return;
    }
    // 4輪駆動：センターデフ（前 split : 後 1-split に配分、トルク感応で回転差を抑える）
    const L = Object.assign({}, LAYOUTS.AWD, this.spec.awd || {});
    if (this.tune.split) L.split = this.awdSplit();
    const avg = (W[0].spin + W[1].spin + W[2].spin + W[3].spin) / 4 + dAvg;
    let dFR = (W[0].spin + W[1].spin) / 2 - (W[2].spin + W[3].spin) / 2;
    // dAvg は4輪均等配分なので、配分の偏りと路面からのトルクの差を足す
    dFR += (axleTorque * s.drivetrainEff * (2 * L.split - 1) / 2) / Iw * dt;
    dFR += ((tq[0] + tq[1]) / 2 - (tq[2] + tq[3]) / 2) / Iw * dt;
    const maxLock = Math.abs(axleTorque) * (L.centerBias - 1) / (L.centerBias + 1) + 60;
    const want = dFR * Iw / dt;
    dFR -= clamp(want, -maxLock, maxLock) / Iw * dt;
    this.applyPair(0, 1, avg + dFR / 2, tq, axleTorque * L.split, L.frontBias, dt);
    this.applyPair(2, 3, avg - dFR / 2, tq, axleTorque * (1 - L.split), bias, dt);
  }

  // 左右の差動（開放デフ + ヘリカルLSD）。newAvg = この軸の左右平均の新しい回転
  applyPair(l, r, newAvg, tq, axleTorque, bias, dt) {
    const W = this.wheels, Iw = this.spec.wheelInertia;
    let diff = W[l].spin - W[r].spin;
    diff += (tq[l] - tq[r]) / Iw * dt;
    const ld = this.spec.lsd || {};
    if (bias > 1 || ld.preload || ld.visc) {
      // トルク感応（ヘリカル・トルセン）＋ 機械式の初期トルク（preload Nm）＋ ビスカスの回転差に比例する分（visc Nm/(rad/s)）
      const maxLock = Math.abs(axleTorque) * (bias - 1) / (bias + 1) + (ld.preload || 0) + (ld.visc || 0) * Math.abs(diff);
      const want = diff * Iw / dt / 2;
      const lock = clamp(want, -maxLock, maxLock);
      diff -= 2 * lock / Iw * dt;
    }
    W[l].spin = newAvg + diff / 2;
    W[r].spin = newAvg - diff / 2;
  }
}
