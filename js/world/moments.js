// 季節の一場面（v0.103、yas 2026-12-26「夏の夜の遠い花火やホタル、冬の流れ星、秋の朝の雲海」）。見た目だけ
//   走るたびの抽選（climate.js rollSky の show）で決まり、リプレイの空（rep.sky）にも残る。割合・場所・大きさは Claude が決めた値 [推]
//   軽くするため：花火・ホタルは点の集まり1つずつ、流れ星は三角1枚。動きは描く計算の中だけで行い、出ていない間は描く命令も計算も0。雲海は今ある霧の層（mist.js）を使う
import * as THREE from 'three';
const h = (n) => { const x = Math.sin(n * 91.7 + 3.1) * 43758.5453; return x - Math.floor(x); };
const BURST = 6, DOTS = 110;   // 同時に開いている花火の数、1つの点の数
const SHOW = 50, REST = 22;    // 花火：続けて上がる秒数と、休みの秒数
const HUES = [[1, 0.06, 0.03], [1, 0.42, 0.05], [0.08, 0.9, 0.14], [0.08, 0.25, 1], [1, 0.08, 0.5], [1, 0.7, 0.35]];
const FLY = 110;                // ホタルの数（1か所）
const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

export class Moments {
  constructor(course, scene, px = 1) {
    this.c = course; this.t = 0; this.k = -1; this.next = 0; this.booms = []; this.nextStar = 6;
    // 花火：1つの点 = 玉の番号と、開く向き
    const N = BURST * DOTS, pos = new Float32Array(N * 3), id = new Float32Array(N);
    for (let i = 0; i < N; i++) { const u = h(i) * 2 - 1, a = h(i + 0.5) * 6.2832, r = Math.sqrt(1 - u * u), k = i % 5 === 0 ? 0.45 : 0.92 + h(i + 0.3) * 0.12; pos.set([r * Math.cos(a) * k, u * k, r * Math.sin(a) * k], i * 3); id[i] = Math.floor(i / DOTS); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('id', new THREE.BufferAttribute(id, 1));
    this.at = Array.from({ length: BURST }, () => new THREE.Vector4(0, 0, 0, 99)); this.col = Array.from({ length: BURST }, () => new THREE.Vector4(1, 1, 1, 100));
    this.fire = new THREE.Points(g, new THREE.ShaderMaterial({ ...add, uniforms: { at: { value: this.at }, col: { value: this.col }, px: { value: px } }, // at = 場所と、開いてからの秒。col = 色と半径
      vertexShader: `attribute float id; uniform vec4 at[${BURST}]; uniform vec4 col[${BURST}]; uniform float px; varying vec4 vC;
void main(){ int k = int(id + 0.5); vec4 a = at[k], c = col[k]; float t = a.w, inner = 1.0 - step(0.6, length(position));
  vec3 p = a.xyz + position * c.w * (1.0 - exp(-2.6 * t)) - vec3(0.0, 6.0 * t * t, 0.0);
  float f = t < 0.0 ? 0.0 : (1.0 - smoothstep(1.3, 3.0, t)) * (t > 1.4 ? 0.6 + 0.4 * sin(t * 40.0 + position.x * 60.0) : 1.0);
  vC = vec4(mix(c.rgb, vec3(1.0, 0.95, 0.8), max(inner, 1.0 - smoothstep(0.0, 0.18, t))), f); gl_Position = f > 0.0 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 3.6 * px; }`,
      fragmentShader: `varying vec4 vC; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vC.rgb, vC.a * (1.0 - smoothstep(0.2, 0.5, d)));
  #include <colorspace_fragment>
}` }));
    // ホタル：1.5〜3秒ごとに、ゆっくり光る
    const fg = new THREE.BufferGeometry(); this.flyP = new THREE.BufferAttribute(new Float32Array(FLY * 3), 3); fg.setAttribute('position', this.flyP);
    fg.setAttribute('id', new THREE.BufferAttribute(Float32Array.from({ length: FLY }, (_, i) => h(i + 0.7)), 1));
    this.fly = new THREE.Points(fg, new THREE.ShaderMaterial({ ...add, uniforms: { t: { value: 0 }, px: { value: px }, amp: { value: 1 } },
      vertexShader: `attribute float id; uniform float t; uniform float px; uniform float amp; varying float vA;
void main(){ float q = t * (0.25 + id * 0.2) + id * 40.0; vec3 p = position + vec3(sin(q * 1.3) * 1.1, sin(q * 2.1) * 0.35, cos(q) * 1.1); vec4 mv = viewMatrix * vec4(p, 1.0);
  float b = max(0.0, sin(t * (2.1 + id * 0.6) + id * 50.0)); vA = b * b * amp * (1.0 - smoothstep(70.0, 110.0, -mv.z)); gl_Position = vA > 0.01 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = clamp(230.0 / max(-mv.z, 1.0), 3.5, 16.0) * px; }`,
      fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.72, 1.0, 0.22) * (exp(-d * d * 40.0) + 0.6 * (1.0 - smoothstep(0.05, 0.16, d))), vA * (1.0 - smoothstep(0.35, 0.5, d)));
  #include <colorspace_fragment>
}` }));
    // 流れ星：先が明るい細い三角
    const sg = new THREE.BufferGeometry(); this.starP = new THREE.BufferAttribute(new Float32Array(9), 3); sg.setAttribute('position', this.starP); sg.setAttribute('color', new THREE.BufferAttribute(new Float32Array([1, 1, 1, 1, 1, 1, 0, 0, 0]), 3));
    this.star = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ ...add, vertexColors: true, fog: false, side: THREE.DoubleSide }));
    for (const o of [this.fire, this.fly, this.star]) { o.frustumCulled = false; o.visible = false; scene.add(o); }
    this.look = new THREE.Vector3(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.u = new THREE.Vector3();
  }
  // ホタルのいる所：街の外の、田畑・川・林のそばで標高1300mより下。道に沿って数百 m ごと
  spots() {
    if (this._sp) return this._sp; const c = this.c, L = this._sp = []; if (c.pads) return L;
    for (let s = c.s[4] + 60; s < c.s[c.n - 5]; s += 90) { const i = c.idxAtS(s); if (c.kind[i] !== 0 || c.shed?.[i] || c.py[i] > 1300 || c.townAt(c.px[i], c.pz[i]) >= 12 || h(i) > 0.4) continue; for (const sg of [1, -1]) if (c.vegAt(...this.side(i, sg * 14)) !== 4 && !(c.works?.[sg > 0 ? 1 : 0][i])) { L.push([i, sg]); break; } }
    return L;
  }
  side(i, o) { const y = this.c.yawAt(i); return [this.c.px[i] + Math.cos(y) * o, this.c.pz[i] - Math.sin(y) * o]; }
  hide() { this.fire.visible = this.fly.visible = this.star.visible = false; }
  // show = { fire, fly, star }（0 = なし）、dark = 夜の暗さ 0〜1、boom(秒後, 大きさ) = 遠い音
  update(dt, show, dark, clear, hour, cam, roofed, boom) {
    if (!show || dark < 0.2 || roofed) { if (this.fire.visible || this.fly.visible || this.star.visible) this.hide(); return; }
    this.t += dt; const c = this.c; cam.getWorldDirection(this.look); const az = Math.atan2(this.look.x, this.look.z);
    this.fire.visible = !!show.fire && dark > 0.3 && hour > 17 && hour < 21.7; if (this.fire.visible) this.fireworks(dt, az, cam, boom);
    this.fly.visible = !!show.fly && dark > 0.4 && this.flies(cam, dark);
    this.starfall(!!show.star && clear && dark > 0.6, show.star || 1, az, cam);
  }
  fireworks(dt, az, cam, boom) {
    const T = this.t % (SHOW + REST), k = Math.floor(this.t / (SHOW + REST));
    if (k !== this.k) { // 会場：進む先の、街のある低い方。1.8〜2.6km 先
      this.k = k; let best = null; const p = cam.position;
      for (let q = 0; q < 9; q++) { const a = az + (q - 4) * 0.13, d = 1800 + 800 * h(k + q), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; let up = -9; for (let m = 0.1; m < 1; m += 0.1) up = Math.max(up, (this.ground(p.x + (x - p.x) * m, p.z + (z - p.z) * m, p.y) - p.y) / (d * m)); if (!best || up < best.up) best = { x, z, up, d }; } // 山にいちばん隠れにくい向き
      this.site = { ...best, y: p.y + best.d * Math.max(0.22, best.up + 0.16) };
    }
    for (const a of this.at) a.w += dt;
    if (T < SHOW && this.t > this.next) {
      const n = this.n = ((this.n ?? -1) + 1) % BURST, r = Math.random, fin = T > SHOW - 10, S = this.site, hue = HUES[Math.floor(r() * HUES.length)], R = 130 + r() * 120; this.next = this.t + (fin ? 0.55 : 1.1 + r() * 1.8);
      this.at[n].set(S.x + (r() - 0.5) * 420, S.y + (r() - 0.35) * 130, S.z + (r() - 0.5) * 420, 0); this.col[n].set(...hue, R); boom?.(S.d / 340, R / 250);
    }
  }
  ground(x, z, y) { const g = this.c.heightAt(x, z, null, y); return g ? g.h : -1e3; }
  flies(cam, dark) {
    const c = this.c, L = this.spots(); let b = null, bd = 130; for (const q of L) { const d = Math.hypot(c.px[q[0]] - cam.position.x, c.pz[q[0]] - cam.position.z); if (d < bd && Math.abs(c.py[q[0]] - cam.position.y) < 25) { bd = d; b = q; } }
    if (!b) return false;
    if (b !== this.spot) { this.spot = b; const A = this.flyP.array; for (let k = 0; k < FLY; k++) { const i = Math.max(1, Math.min(c.n - 2, b[0] + Math.round((h(k + b[0]) - 0.5) * 34))), [x, z] = this.side(i, b[1] * (c.hw[i] + 1.5 + h(k * 1.7 + b[0]) * 15)); A.set([x, c.heightAt(x, z, null, c.py[i]).h + 0.4 + h(k * 2.3) * 2.2, z], k * 3); } this.flyP.needsUpdate = true; }
    const u = this.fly.material.uniforms; u.t.value = this.t; u.amp.value = Math.min(1, dark * 1.3); return true;
  }
  starfall(on, rate, az, cam) {
    if (!on) { this.star.visible = false; return; }
    if (this.t > this.nextStar) { const r = Math.random; this.nextStar = this.t + 5 + r() * 16 / rate; this.star0 = this.t; const a = az + (r() - 0.5) * 1.1, e = 0.25 + r() * 0.4, d = (r() - 0.5) * 0.9; this.s0 = [a, e, d > 0 ? d + 0.2 : d - 0.2, -(0.1 + r() * 0.15)]; }
    const q = this.star0 === undefined ? 9 : (this.t - this.star0) / 0.75; this.star.visible = q < 1; if (q >= 1) return;
    const R = 24000, [a, e, da, de] = this.s0, P = (o, k) => o.set(Math.sin(a + da * k * 0.5) * Math.cos(e + de * k), Math.sin(e + de * k), Math.cos(a + da * k * 0.5) * Math.cos(e + de * k)).multiplyScalar(R);
    P(this.a, q); P(this.b, Math.max(0, q - 0.35)); this.u.subVectors(this.a, this.b).cross(this.a).normalize().multiplyScalar(26); const A = this.starP.array;
    A.set([this.a.x + this.u.x, this.a.y + this.u.y, this.a.z + this.u.z, this.a.x - this.u.x, this.a.y - this.u.y, this.a.z - this.u.z, this.b.x, this.b.y, this.b.z]); this.starP.needsUpdate = true; this.star.position.copy(cam.position); this.star.material.opacity = Math.sin(Math.PI * Math.min(1, q * 1.05)) ** 0.5;
  }
}

// 走るたびの抽選。time = 始まりの時刻、ss = 日の入り、hi = コースのいちばん高い所
export function rollShow(season, w, time, sr, ss, hi) {
  const late = time > ss - 0.95 || time < sr - 1.6, calm = w === 'clear' || w === 'cloudy', o = { fire: 0, fly: 0, star: 0 };
  if (season === 'summer' && calm && late) { if (time > ss - 1 && time < 20.8 && Math.random() < 0.6) o.fire = 1; if (Math.random() < 0.7) o.fly = 1; }
  if (w === 'clear' && late) o.star = season === 'winter' ? 2 : Math.random() < 0.5 ? 1 : 0;
  return o.fire || o.fly || o.star ? o : null;
}
// 雲海：高い所を走るコースの、秋の朝。道がずっと高い所にあるコースは道の下に、ふもとから登るコースは途中に雲の面を置く
export function seaOfClouds(lo, hi) { const r = hi - lo; return { d: 0.009, y0: lo + r * (lo > 900 ? 0.25 : 0.42), k: 1 / 17, w: 1, kind: 'morning', sea: 1 }; }
