// 車から出る火花・火・煙（v0.130、yas 2026-12-27「裏を擦った時に火花、マフラーから火や煙。火の出方は何種類か」）。見た目だけで、車の動き・タイムには影響しない。数値はすべて [推]
//   ・火花 … 車体の底（床の高さは js/car/underfx.js）が、沈み込みや段差で舗装に触れた所から
//   ・火   … 破裂音「パァン！」とバブリングの音に合わせて（音が鳴らない車・設定では火も出ない）。出方は FIRE の6種類
//   ・煙   … 白い湯気（冬・冷える時間のかけ始め）、黒い煙（キャンターを深く踏んだ時）、火の後の薄い煙
//   軽さ: 粒は最大 MAX 個の点を1つにまとめ、描く命令は1回。何も出ていない間は0回
import * as THREE from '../../vendor/three.module.js';
import { UNDER } from '../car/underfx.js';

const MAX = 110, DOT = 0, STREAK = 1, FLAME = 2, JET = 3; // 粒の形: やわらかい玉・線（火花）・ちぎれた炎・出口から伸びる炎
const PAVED = { asphalt: 1, concrete: 1, stone: 1, leaves: 1 };
const R = Math.random, clamp01 = (x) => Math.max(0, Math.min(1, x)), AIR = 9.8;
const ORANGE = [1, 0.46, 0.10], YELLOW = [1, 0.80, 0.36], BLUE = [0.30, 0.52, 1], WHITE = [0.85, 0.92, 1], RED = [0.95, 0.24, 0.05];

// 火の出方。F = CarFx、T = 出口の番号、a = 強さ 0.4〜1.3
export const FIRE = {
  lick(F, T, a) { F.jetFire(T, 0, 0.24 * a, 0.085, 0.085, ORANGE, 0.9); }, // ちろっと小さく（バブリング）
  tongue(F, T, a) { F.jetFire(T, 0, 0.85 * a, 0.20, 0.17, ORANGE, 0.9); F.jetFire(T, 0, 0.5 * a, 0.13, 0.15, YELLOW, 0.8); F.jetFire(T, 0, 0.2, 0.11, 0.17, BLUE, 0.7); F.flame(T, 0.07, 0.15 * a, 7, 0.12, RED, 0.8); F.glow(T, a, ORANGE); }, // 長く伸びる
  blue(F, T, a) { F.jetFire(T, 0, 0.44 * a, 0.13, 0.10, BLUE, 1); F.jetFire(T, 0, 0.24 * a, 0.08, 0.09, WHITE, 0.8); F.glow(T, a * 0.7, BLUE); }, // 短く青い（全開の変速）
  ball(F, T, a) { F.jetFire(T, 0, 0.4 * a, 0.2, 0.1, YELLOW, 0.8); for (let k = 0; k < 5; k++) F.flame(T, 0.012 * k, (0.22 + 0.08 * k) * a, 5.5 + 0.8 * k, 0.17, k < 2 ? YELLOW : ORANGE, 0.75, 0.9); F.glow(T, a * 1.3, ORANGE); for (let k = 0; k < 3; k++) F.puff(T, 0.10 + 0.05 * k, 0.26 * a, 0.42, 0.30, 0.8, 3); }, // 丸くふくらみ、後に煙が残る
  spit(F, T, a) { F.jetFire(T, 0, 0.42 * a, 0.14, 0.11, ORANGE, 0.95); F.jetFire(T, 0, 0.22 * a, 0.09, 0.1, YELLOW, 0.8); F.glow(T, a * 0.8, ORANGE); for (let k = 0; k < 10; k++) F.ember(T, a); }, // 火の粉が散る
  twin(F, T, a) { FIRE.blue(F, T, a * 0.9); F.later(0.11 + 0.05 * R(), () => FIRE.tongue(F, T, a * 0.8)); }, // 青→橙と2回
};
// いつ、どの出方になりやすいか（重み）。lift = アクセルを戻した時、up・down = 上・下の段への変速
const PICK = { lift: { tongue: 4, ball: 3, spit: 2, twin: 1 }, up: { blue: 6, tongue: 2, spit: 1, twin: 2 }, down: { spit: 3, tongue: 3, twin: 2, blue: 2 } };
export function pickFire(by, r = R()) { const P = PICK[by] || PICK.lift, S = Object.values(P).reduce((a, b) => a + b); r *= S; for (const k in P) if ((r -= P[k]) < 0) return k; return 'tongue'; }

// 出口の位置 [右, 高さ, 後ろ（ホイールベースの中央から）]。表に無い車は諸元の exhaust の側から
export function tipsOf(s) {
  const t = UNDER[s.id]?.tips; if (t?.length) return t;
  const z = s.length - s.frontOverhang - s.wheelbase / 2 - 0.02, x = s.width / 2 * 0.55, side = s.exhaust?.side || 'right';
  return side === 'both' ? [[x, 0.27, z], [-x, 0.27, z]] : [[side === 'center' ? 0 : side === 'left' ? -x : x, 0.27, z]];
}
// 底の当たる所 [右, 高さ, 後ろ]: 前の下のふち・床の真ん中・後ろの下。背の低い車は 15cm（一般的な最低地上高のあたり [推]）
export function bellyOf(s) {
  const g0 = UNDER[s.id]?.gc ?? 0.15, gc = s.height > 1.5 ? g0 : Math.min(g0, 0.15), w = s.width * 0.3, F = -(s.wheelbase / 2 + s.frontOverhang * 0.7), B = s.wheelbase / 2 + (s.length - s.frontOverhang - s.wheelbase) * 0.55;
  return [[-w, gc, F], [w, gc, F], [-w * 0.6, gc, 0], [w * 0.6, gc, 0], [-w, gc + 0.03, B], [w, gc + 0.03, B]];
}

export class CarFx {
  constructor(scene, course, car, px = 1) {
    this.course = course; this.car = car; this.tips = tipsOf(car.spec); this.belly = bellyOf(car.spec); this.hints = this.belly.map(() => ({}));
    this.n = 0; this.p = Array.from({ length: MAX }, () => ({})); this.wait = []; this.run = 0; this.puffT = 0; this.thr = 0; this.dig = 0; this.nSpark = 0; this.fires = {}; this.lastLick = 0;
    const g = this.geo = new THREE.BufferGeometry(), A = (k, n) => { const a = new THREE.BufferAttribute(new Float32Array(MAX * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
    this.aP = A('position', 3); this.aV = A('vel', 3); this.aC = A('tint', 4); this.aS = A('shape', 3);
    // 1回で描くため、光る物（足し算）と煙（重ね塗り）を同じ混ぜ方にする: 色は先に濃さを掛けておき、tint.a = 後ろを隠す量（光る物はほぼ0）
    this.o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { h: { value: 700 }, cap: { value: 260 * px } },
      vertexShader: `attribute vec3 vel; attribute vec4 tint; attribute vec3 shape; uniform float h; uniform float cap; varying vec4 vT; varying vec3 vD; varying float vK; varying float vS;
void main(){ vS = 0.0; vec4 mv = viewMatrix * vec4(position, 1.0); float d = max(-mv.z, 0.3), f = projectionMatrix[1][1] * h / d; gl_Position = projectionMatrix * mv; vT = tint; vK = shape.y; vD = vec3(1.0, 0.0, shape.z);
  float s = shape.x * f; if (shape.y > 0.5 && shape.y < 1.5) { vec3 v = (viewMatrix * vec4(vel, 0.0)).xyz; vec2 q = (v.xy - mv.xy / mv.z * v.z) * 0.022; float L = length(q); vD = vec3(L > 1e-5 ? q / L : vec2(1.0, 0.0), max(1.8 / max(L * f, 3.0), 0.06)); s = max(L * f, 3.0); }
  else if (shape.y > 2.5) { vec3 v = (viewMatrix * vec4(vel, 0.0)).xyz; vec2 q = v.xy - mv.xy / mv.z * v.z; float L = length(q), M = max(L, shape.x); vD = vec3(L > 1e-5 ? q / L : vec2(1.0, 0.0), shape.x / M); vS = shape.z; s = M * f; }
  if (-mv.z < 0.25) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = clamp(s, 1.5, cap); }`,
      fragmentShader: `varying vec4 vT; varying vec3 vD; varying float vK; varying float vS;
float n2(vec2 p){ return sin(p.x * 8.0 + vD.z * 40.0) * sin(p.y * 9.0 + vD.z * 23.0); }
void main(){ vec2 q = gl_PointCoord - 0.5; q.y = -q.y; float a, hot = 0.0;
  if (vK < 0.5) a = 1.0 - smoothstep(0.05, 0.5, length(q));
  else if (vK < 1.5) { float u = dot(q, vD.xy), w = abs(dot(q, vec2(-vD.y, vD.x))); a = (1.0 - smoothstep(vD.z * 0.5, vD.z * 1.6, w)) * smoothstep(-0.5, 0.4, u) * step(abs(u), 0.5); }
  else if (vK > 2.5) { // 出口から伸びる炎: 根元が細く、手前寄りがふくらみ、先がとがる。真後ろから見ると丸い
    float u = dot(q, vD.xy) + 0.5, w = dot(q, vec2(-vD.y, vD.x)), r = vD.z, T = mix(sqrt(max(u, 0.0)) * (1.0 - u) * 2.4, sqrt(max(0.0, 1.0 - (2.0 * u - 1.0) * (2.0 * u - 1.0))), r * r);
    w += r * 0.16 * u * sin(u * 14.0 + vS * 40.0); float e = abs(w) / max(1e-3, 0.5 * r * T * (0.85 + 0.15 * sin(u * 23.0 + vS * 60.0)));
    a = 1.0 - smoothstep(0.25, 1.0, e); hot = (1.0 - smoothstep(0.0, 0.6, e)) * (1.0 - u); }
  else a = 1.0 - smoothstep(0.10, 0.48, length(q) * (1.16 + 0.16 * n2(q)));
  if (a < 0.004) discard; gl_FragColor = vT * a; gl_FragColor.rgb += hot * a * 0.55 * max(vT.r, vT.b); }` }));
    this.o.frustumCulled = false; this.o.visible = false; this.o.renderOrder = 6; scene.add(this.o);
    this.v = new THREE.Vector3(); this.back = new THREE.Vector3(); this.inv = new THREE.Vector3();
  }
  clear() { this.n = 0; this.wait.length = 0; this.o.visible = false; }
  // 車体の点（ホイールベースの中央・地面が基準）→ 世界の位置
  at(P, out) { const s = this.car.spec; return out.set(P[0], P[1] - (s.stockCgHeight ?? s.cgHeight), P[2] - this.car.a + s.wheelbase / 2).applyQuaternion(this.car.quat).add(this.car.pos); }
  add(o) { if (this.n >= MAX) return null; return Object.assign(this.p[this.n++], { age: 0, drag: 0, grav: 0, grow: 0, kind: DOT, floor: -1e9, cover: 0, wait: 0, tip: null, stay: false, seed: R() }, o); }
  later(t, f) { this.wait.push({ t, f }); }
  // 出口から後ろへ出る速さ（車と一緒に動く分を足す）
  jet(sp, spread) { const v = this.car.vel, b = this.back; return { vx: v.x + b.x * sp + (R() - 0.5) * spread, vy: v.y + b.y * sp + (R() - 0.5) * spread, vz: v.z + b.z * sp + (R() - 0.5) * spread }; }
  flame(T, wait, size, sp, life, c, a, grow = 0.4) { this.add({ ...this.jet(sp, 0.7), tip: T, wait, size, grow: size * grow / life, life: life * (0.85 + 0.3 * R()), c, a, kind: FLAME, cover: 0.22 }); }
  // 出口に付いたまま伸びて縮む炎。len = 長さ、size = 太さ（m）
  jetFire(T, wait, len, size, life, c, a) { this.add({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, tip: T, stay: true, wait, len: len * (0.85 + 0.3 * R()), size, life: life * (0.85 + 0.3 * R()), c, a, kind: JET, cover: 0.2 }); }
  glow(T, a, c) { this.add({ ...this.jet(1.5, 0), tip: T, size: 1.5 * a, life: 0.12, c, a: 0.16 }); }
  ember(T, a) { this.add({ ...this.jet(4 + 6 * R(), 3.2), tip: T, wait: 0.03 * R(), size: 0.02, life: 0.22 + 0.3 * R(), c: R() < 0.5 ? YELLOW : ORANGE, a: 0.9 * a, kind: STREAK, grav: AIR * 0.6, drag: 2.2 }); }
  puff(T, wait, size, shade, a, life, sp) { this.add({ ...this.jet(sp, 0.5), tip: T, wait, size, grow: 0.9 + size, life: life * (0.8 + 0.4 * R()), c: [shade, shade, shade], a, cover: 1, drag: 4.5, grav: -0.5 }); }
  // 火を出す。kind = FIRE の名前、a = 強さ
  fire(kind, a = 1) {
    const N = this.tips.length, r = R() * N | 0; this.fires[kind] = (this.fires[kind] || 0) + 1;
    FIRE[kind](this, r, a); if (N > 1 && kind !== 'lick' && kind !== 'spit' && R() < 0.6) FIRE[kind](this, (r + 1) % N, a * 0.85);
  }
  spark(P, floor, k) {
    const v = this.car.vel, sp = this.car.speed, c = R();
    this.add({ x: P.x + (R() - 0.5) * 0.25, y: floor + 0.02, z: P.z + (R() - 0.5) * 0.25, vx: v.x * (0.12 + 0.4 * R()) + (R() - 0.5) * 3, vy: 0.4 + R() * (0.8 + sp * 0.05), vz: v.z * (0.12 + 0.4 * R()) + (R() - 0.5) * 3, size: 0.02, life: 0.2 + 0.4 * R(), c: c < 0.5 ? YELLOW : c < 0.9 ? ORANGE : WHITE, a: 0.6 + 0.4 * k, kind: STREAK, grav: AIR, drag: 0.8, floor });
  }

  // dt = 進める秒数（リプレイは再生の速さを掛けた物、止めている間は0）、E = その瞬間の音のできごと { bang, by, burst, pops }、env = { cold 0〜1 = 湯気の濃さ, light 0〜1 = まわりの明るさ, H = 画面の高さの半分 }
  update(dt, E, env) {
    const car = this.car, s = car.spec, sp = car.speed; this.back.set(0, 0, 1).applyQuaternion(car.quat); this.o.material.uniforms.h.value = env.H;
    if (dt > 0) {
      for (let i = this.wait.length - 1; i >= 0; i--) if ((this.wait[i].t -= dt) <= 0) { const w = this.wait[i]; this.wait.splice(i, 1); w.f(); }
      // --- 火 ---
      this.lastLick += dt;
      if (E?.bang) this.fire(pickFire(E.by), 0.65 + 0.55 * E.bang);
      else if (E?.burst && R() < 0.35) this.fire('blue', 0.7);
      else if (E?.pops && this.lastLick > 0.09 && R() < 0.45) { this.lastLick = 0; this.fire('lick', 0.7 + 0.6 * R()); }
      // --- 煙 --- 走り始めてからの秒数 run で、冷えている時だけの湯気がだんだん消える
      const on = car.rpm > 300; this.run += on ? dt : 0; this.dig = Math.max(0, this.dig - dt);
      const thr = car.input.throttle, soot = s.exhaust?.diesel >= 0.9;
      if (soot && thr > 0.65 && this.thr <= 0.65) this.dig = 0.9; this.thr = thr;
      const steam = on && !soot ? env.cold * (1 - this.run / 240) * clamp01(1.25 - sp / 9) : 0, black = soot && on ? (this.dig > 0 ? 0.55 : thr > 0.8 && car.rpm < s.redline * 0.55 ? 0.22 : 0) : 0;
      if ((this.puffT -= dt) <= 0 && (steam > 0.05 || black)) {
        this.puffT = black ? 0.05 : 0.12; const T = R() * this.tips.length | 0;
        if (black) this.puff(T, 0, 0.16, 0.10, black * (0.7 + 0.3 * R()), 0.75, 2.5); else this.puff(T, 0, 0.10, 0.92, 0.34 * steam, 1.1, 1.2 + 2 * thr);
      }
      // --- 火花 --- 底の6か所の高さを、その下の路面と比べる（低い速さでは調べない）
      if (sp > 5) for (let i = 0; i < 6; i++) {
        const P = this.at(this.belly[i], this.v), H = this.hints[i], g = this.course.heightAt(P.x, P.z, H, P.y), pen = g.h - P.y;
        if (pen > 0 && pen < 0.25 && PAVED[g.surfKey]) { const k = clamp01(pen / 0.02), n = dt * Math.min(1, sp / 20) * (24 + 60 * k); for (let q = Math.floor(n + R()); q > 0 && this.n < MAX - 30; q--) { this.spark(P, g.h, k); this.nSpark++; } }
      }
      // --- 動かす ---
      for (let i = this.n - 1; i >= 0; i--) {
        const p = this.p[i]; let d = dt; if (p.wait > 0) { p.wait -= dt; if (p.wait > 0) continue; d = -p.wait; p.wait = 0; }
        if (p.tip !== null) { const P = this.at(this.tips[p.tip], this.v); p.x = P.x; p.y = P.y; p.z = P.z; if (!p.stay) p.tip = null; }
        p.age += d; if (p.age >= p.life) { const e = this.p[--this.n]; this.p[this.n] = p; this.p[i] = e; continue; }
        const k = p.drag ? Math.exp(-p.drag * d) : 1; p.vx *= k; p.vy = p.vy * k - p.grav * d; p.vz *= k; p.x += p.vx * d; p.y += p.vy * d; p.z += p.vz * d; p.size += p.grow * d;
        if (p.y < p.floor + 0.01) { p.y = p.floor + 0.01; p.vy = Math.abs(p.vy) * 0.4; }
      }
    }
    // --- 描く点を詰める ---
    const a = this.aP.array, b = this.aV.array, c = this.aC.array, e = this.aS.array, v = car.vel; let m = 0;
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i]; if (p.wait > 0 || (p.tip !== null && !p.stay)) continue; const u = p.age / p.life, smoke = p.cover === 1, f = p.a * (smoke ? Math.min(1, u * 8) * (1 - u) : p.kind === DOT ? 1 - u : 1 - u * u), L = smoke ? 0.25 + 0.75 * env.light : 1;
      a[m * 3] = p.x; a[m * 3 + 1] = p.y; a[m * 3 + 2] = p.z; b[m * 3] = p.vx - v.x * 0.5; b[m * 3 + 1] = p.vy; b[m * 3 + 2] = p.vz - v.z * 0.5;
      let w = p.size, seed = p.seed;
      if (p.kind === JET) { const E = u < 0.25 ? 0.35 + 2.6 * u : Math.sqrt(1.0001 - (u - 0.25) / 0.75), l = p.len * E, k = this.back; seed = R(); w *= 0.6 + 0.4 * E; a[m * 3] += k.x * l / 2; a[m * 3 + 1] += k.y * l / 2 + l * 0.04; a[m * 3 + 2] += k.z * l / 2; b[m * 3] = k.x * l; b[m * 3 + 1] = k.y * l + l * 0.08; b[m * 3 + 2] = k.z * l; }
      for (let q = 0; q < 3; q++) c[m * 4 + q] = p.c[q] * f * L; c[m * 4 + 3] = f * p.cover; e[m * 3] = w; e[m * 3 + 1] = p.kind; e[m * 3 + 2] = seed; m++;
    }
    this.o.visible = m > 0; this.shown = m; if (!m) return;
    this.geo.setDrawRange(0, m); for (const [A, n] of [[this.aP, 3], [this.aV, 3], [this.aC, 4], [this.aS, 3]]) { A.clearUpdateRanges(); A.addUpdateRange(0, m * n); A.needsUpdate = true; }
  }
}
