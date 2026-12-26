// 志賀草津道路 渋峠（国道292号、tools/course/shibu/town.py）：国道最高地点の碑・スカイレーター・雪の時の矢印の柱・駐車の区切り線
// 見た目だけで、当たり判定はなし。寸法と色は [推]（標高 2172m は公表値）
import * as THREE from 'three';
import { Bag, tint } from './usui.js';
import { seasonal } from './season.js';
import { buildSights } from './shibusights.js';

const H = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, e = (t) => t * t * (3 - 2 * t), a = H(i, j), b = H(i + 1, j), p = H(i, j + 1), q = H(i + 1, j + 1); return (a + (b - a) * e(u)) * (1 - e(v)) + (p + (q - p) * e(u)) * e(v); };
const inside = (P, x, z) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) k = !k; return k; };

// 殺生河原：火山のガスで草木の育たない、白い岩と砂の斜面。色のむらと岩の場所は [推]
function buildGas(c, g) {
  const D = c.data, S = 4, road = (x, z, m) => { const r = c.nearestRoad(x, z, null); return !!r && r.d < r.hw + m + (c.apronAt ? c.apronAt(r.i, r.t, r.lat) : 0); };
  const white = new THREE.Color(0xebe8dc), grey = new THREE.Color(0xa9a59b), sulf = new THREE.Color(0xcbbf86), dark = new THREE.Color(0x6c6a64), k = new THREE.Color();
  for (const w of D.gas) {
    const P = []; for (let i = 0; i < w.length; i += 2) P.push([w[i], w[i + 1]]);
    const X = P.map((p) => p[0]), Z = P.map((p) => p[1]), x0 = Math.min(...X), z0 = Math.min(...Z), nx = Math.ceil((Math.max(...X) - x0) / S), nz = Math.ceil((Math.max(...Z) - z0) / S), id = new Map(), pos = [], col = [], tri = [], rock = new Bag();
    const at = (i, j) => { // 格子の点。ふちは形をくずして、草地との境をまっすぐにしない
      const key = i * 10000 + j; if (id.has(key)) return id.get(key);
      const x = x0 + (i + (H(i, j) - 0.5) * 0.7) * S, z = z0 + (j + (H(j, i) - 0.5) * 0.7) * S, m = noise(x / 13, z / 13) * 0.6 + noise(x / 5, z / 5) * 0.4;
      k.copy(grey).lerp(white, Math.min(1, Math.max(0, (m - 0.3) * 4.5))); if (noise(x / 9 + 40, z / 9) > 0.66) k.lerp(sulf, 0.55); if (m < 0.27) k.lerp(dark, 0.5);
      pos.push(x, c.terrainRaw(x, z) + 0.22, z); col.push(k.r, k.g, k.b); id.set(key, pos.length / 3 - 1); return pos.length / 3 - 1;
    };
    const ok = (i, j) => { const x = x0 + (i + 0.5) * S, z = z0 + (j + 0.5) * S; return inside(P, x + (noise(x / 7, z / 7) - 0.5) * 8, z + (noise(x / 7 + 9, z / 7) - 0.5) * 8) && !road(x, z, 1.9); };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      if (!ok(i, j)) continue; const a = at(i, j), b = at(i + 1, j), e = at(i + 1, j + 1), f = at(i, j + 1); tri.push(a, f, b, b, f, e);
      // 岩：八面体をゆがめた形
      const x = x0 + (i + H(i, j + 5)) * S, z = z0 + (j + H(i + 5, j)) * S, big = noise(x / 16 + 3, z / 16); if (H(i + 1, j + 9) > (big > 0.5 ? 0.62 : 0.2) || road(x, z, 3.4)) continue;
      const r = 0.25 + H(i + 3, j) ** 3 * (big > 0.55 ? 1.7 : 0.8), y = c.terrainRaw(x, z) + 0.2, t = tint(H(j, i + 7) < 0.5 ? 0xa7a398 : H(j, i + 7) < 0.8 ? 0x7f7c74 : 0xc9c5b8, 1), yw = H(i, j + 2) * 6, V = [0, 1, 2, 3].map((q) => [x + Math.cos(yw + q * 1.57) * r * (0.7 + H(i + q, j) * 0.6), y + r * 0.1 * q, z + Math.sin(yw + q * 1.57) * r * (0.7 + H(i, j + q) * 0.6)]), T = [x + (H(i, j) - 0.5) * r * 0.6, y + r * (0.7 + H(i + 4, j) * 0.5), z];
      const M = r > 0.7 ? V.map((v, q) => [x + (v[0] - x) * (0.5 + H(i, q) * 0.35), y + r * (0.55 + H(q, j) * 0.25), z + (v[2] - z) * (0.5 + H(q + 3, i) * 0.35)]) : null; // 大きい岩は肩のある形
      for (let q = 0; q < 4; q++) { const u = V[(q + 1) % 4], v = V[q]; if (M) { const o = M[(q + 1) % 4]; rock.quad(M[q], o, u, v, t); rock.tri(T, o, M[q], t); } else rock.tri(T, u, v, t); rock.tri(v, u, [u[0], y - 0.6, u[2]], t); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(tri); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, seasonal(new THREE.MeshLambertMaterial({ vertexColors: true }), 'ground')); m.receiveShadow = true; g.add(m);
    if (rock.p.length) g.add(rock.mesh(seasonal(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), 'ground')));
  }
  // 注意の看板：黄色の板に、有毒ガス・駐停車禁止
  if (!D.gasSign?.length) return;
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 320; const q = cv.getContext('2d'), F = (s, y, z, f) => { q.fillStyle = f; q.font = `bold ${z}px sans-serif`; q.fillText(s, 128, y); }; q.textAlign = 'center'; q.textBaseline = 'middle';
  q.fillStyle = '#f2c81a'; q.fillRect(0, 0, 256, 320); q.fillStyle = '#17181a'; q.fillRect(0, 0, 256, 72); F('危険', 40, 54, '#f2c81a'); F('有毒ガス', 116, 54, '#c8281e'); F('発生地帯', 176, 46, '#17181a'); q.fillStyle = '#c8281e'; q.fillRect(10, 214, 236, 92); F('駐停車禁止', 260, 44, '#ffffff');
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const mat = new THREE.MeshLambertMaterial({ map: tx }), sign = new Bag(), post = new Bag();
  for (const [x, z, yaw] of D.gasSign) {
    const y = c.terrainRaw(x, z), cs = Math.cos(yaw), sn = Math.sin(yaw), V = (a, b, e) => [x + cs * a + sn * e, y + b, z - sn * a + cs * e], w = [1, 1, 1], p = tint(0x8d9498, 1);
    sign.quad(V(-0.65, 1.3, 0.06), V(0.65, 1.3, 0.06), V(0.65, 2.9, 0.06), V(-0.65, 2.9, 0.06), w, [0, 0], [1, 0], [1, 1], [0, 1]); sign.quad(V(0.65, 1.3, -0.06), V(-0.65, 1.3, -0.06), V(-0.65, 2.9, -0.06), V(0.65, 2.9, -0.06), w, [0, 0], [1, 0], [1, 1], [0, 1]);
    for (const a of [-0.5, 0.5]) for (const [e, f] of [[[-0.04, -0.04], [0.04, -0.04]], [[0.04, -0.04], [0.04, 0.04]], [[0.04, 0.04], [-0.04, 0.04]], [[-0.04, 0.04], [-0.04, -0.04]]]) post.quad(V(a + e[0], -0.5, e[1]), V(a + f[0], -0.5, f[1]), V(a + f[0], 2.9, f[1]), V(a + e[0], 2.9, e[1]), p);
  }
  g.add(sign.mesh(mat), post.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
}

// 噴気：白い湯気。点の集まり1つで、動きは描く計算の中だけ。700m より遠い時と、噴気の無いコースでは描かない
const PUFF = 9;
export class Steam {
  constructor(course, scene, px = 1) {
    const L = course.data.vent || []; this.L = L; this.t = 0; if (!L.length) return;
    const pos = [], id = []; L.forEach(([x, z], v) => { const y = course.terrainRaw(x, z); for (let k = 0; k < PUFF; k++) { pos.push(x + (H(v, k) - 0.5) * 3, y, z + (H(k, v) - 0.5) * 3); id.push(k / PUFF + H(v, 3) * 0.1, 0.7 + H(v, 8) * 0.7); } });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('id', new THREE.Float32BufferAttribute(id, 2));
    this.o = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, px: { value: px }, h: { value: 700 }, light: { value: 1 }, amp: { value: 1 } },
      vertexShader: `attribute vec2 id; uniform float t; uniform float px; uniform float h; uniform float amp; varying float vA;
void main(){ float a = fract(t * 0.11 + id.x), k = id.y; vec3 p = position + vec3(a * a * 9.0 + sin(t * 0.7 + id.x * 30.0) * a, 0.4 + a * 8.0 * k, a * 3.0); vec4 mv = viewMatrix * vec4(p, 1.0); float d = max(-mv.z, 0.5);
  vA = smoothstep(0.0, 0.15, a) * (1.0 - a) * 0.42 * amp * smoothstep(2.0, 9.0, d) * (1.0 - smoothstep(450.0, 700.0, d)); gl_Position = vA > 0.004 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = min((1.4 + a * 4.2) * k * projectionMatrix[1][1] * h / d, 260.0 * px); }`,
      fragmentShader: `uniform float light; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q); gl_FragColor = vec4(vec3(0.93, 0.94, 0.93) * light, vA * (1.0 - smoothstep(0.08, 0.5, d)));
  #include <colorspace_fragment>
}` }));
    this.o.frustumCulled = false; this.o.visible = false; scene.add(this.o);
  }
  update(dt, cam, dark, high, thin) {
    if (!this.o) return; let near = false; for (const [x, z] of this.L) if ((x - cam.x) ** 2 + (z - cam.z) ** 2 < 490000) { near = true; break; }
    this.o.visible = near; if (!near) return; const u = this.o.material.uniforms; this.t += dt; u.t.value = this.t; u.h.value = high; u.light.value = 1 - 0.9 * dark; u.amp.value = thin ? 0.4 : 1;
  }
}

export function buildShibu(c, g) {
  if (c.data.gas) buildGas(c, g);
  buildSights(c, g); // 写真に合わせた景色（v0.118）
  const D = c.data; if (!D.apron) return;
  const DS = { side: THREE.DoubleSide }, bag = new Bag(), S0 = c.s[c.startIdx], Y = (x, z) => Math.max(c.terrainRaw(x, z), c.heightAt(x, z, null).h);
  // 箱：中心・向き yaw・幅 w（右）・高さ h・奥行き d
  const box = (B, x, y, z, yaw, w, h, d, col) => {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), V = (a, b, e) => [x + cs * a * w / 2 + sn * e * d / 2, y + b * h / 2, z - sn * a * w / 2 + cs * e * d / 2], k = tint(col, 1);
    for (const [a, b, e, f] of [[[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]]) B.quad(V(...a), V(...b), V(...e), V(...f), k);
  };
  // 駐車の区切り線
  const paint = new Bag(), grass = new Bag(), white = [1, 1, 1];
  for (const [, w, x0, z0, x1, z1] of D.lines || []) {
    const L = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / L * w / 2, nz = (x1 - x0) / L * w / 2, p = (x, z) => [x, Y(x, z) + 0.035, z];
    paint.quad(p(x0 + nx, z0 + nz), p(x1 + nx, z1 + nz), p(x1 - nx, z1 - nz), p(x0 - nx, z0 - nz), white);
  }
  // 駐車場と道の間の草の帯
  for (const [w, ...q] of D.island || []) {
    const n = q.length / 2, P = []; for (let k = 0; k < n; k++) P.push([q[k * 2], q[k * 2 + 1]]);
    const E = P.map((p, k) => { const a = P[Math.max(0, k - 1)], b = P[Math.min(n - 1, k + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L * w / 2, nz = (b[0] - a[0]) / L * w / 2; return [-1, 1].map((e) => [p[0] + nx * e, Y(p[0] + nx * e, p[1] + nz * e), p[1] + nz * e]); }), up = ([x, y, z], h) => [x, y + h, z], gc = tint(0x6d8a45, 1), kc = tint(0xa8a69e, 1);
    for (let k = 0; k + 1 < n; k++) { const [a, b] = E[k], [e, f] = E[k + 1]; grass.quad(up(a, 0.16), up(b, 0.16), up(f, 0.16), up(e, 0.16), gc); bag.quad(a, up(a, 0.16), up(e, 0.16), e, kc); bag.quad(b, f, up(f, 0.16), up(b, 0.16), kc); }
  }
  if (grass.p.length) { const m = grass.mesh(seasonal(new THREE.MeshLambertMaterial({ vertexColors: true, ...DS }), 'ground')); m.castShadow = false; g.add(m); }
  if (paint.p.length) { const m = paint.mesh(new THREE.MeshLambertMaterial({ color: 0xe9e9e4, vertexColors: true, ...DS })); m.castShadow = false; g.add(m); }
  // 国道最高地点の碑：石の台の上に、横長の石の碑。文字は道の側
  for (const [x, z, yaw] of D.summit || []) {
    const y = Y(x, z), f = [Math.sin(yaw), Math.cos(yaw)];
    box(bag, x, y + 0.05, z, yaw, 4.4, 0.9, 1.9, 0x8d8880); box(bag, x, y + 1.35, z, yaw, 3.3, 1.8, 0.45, 0xa39d94); box(bag, x, y + 2.3, z, yaw, 2.6, 0.24, 0.42, 0x968f86);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const k = cv.getContext('2d');
    k.fillStyle = '#4a4844'; k.fillRect(0, 0, 512, 256); k.fillStyle = '#f2efe6'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.font = 'bold 62px "Hiragino Mincho ProN", serif'; k.fillText('日本国道最高地点', 256, 88); k.font = 'bold 66px "Hiragino Mincho ProN", serif'; k.fillText('標高 2172m', 256, 178);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.35), new THREE.MeshLambertMaterial({ map: tx })); m.position.set(x + f[0] * 0.24, y + 1.38, z + f[1] * 0.24); m.rotation.y = yaw; g.add(m);
  }
  // スカイレーター：斜面をまっすぐ上る、青い屋根のついた細長い通路
  for (const [x0, z0, x1, z1] of D.skylator || []) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 8), nx = -(z1 - z0) / L, nz = (x1 - x0) / L, R = [];
    for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; R.push([x, Y(x, z), z]); }
    const blue = tint(0x3f7fb0, 1), glass = tint(0xa9bcc4, 1), base = tint(0x8d8a84, 1), sec = [[-1.3, -0.8], [-1.3, 0.9], [-1.3, 2.3], [0, 3.0], [1.3, 2.3], [1.3, 0.9], [1.3, -0.8]], col = [base, glass, blue, blue, glass, base];
    const at = (k, [o, y]) => [R[k][0] + nx * o, R[k][1] + y, R[k][2] + nz * o];
    for (let k = 0; k < n; k++) for (let j = 0; j < 6; j++) bag.quad(at(k, sec[j]), at(k, sec[j + 1]), at(k + 1, sec[j + 1]), at(k + 1, sec[j]), col[j]);
    const yaw = Math.atan2(x1 - x0, z1 - z0); box(bag, x0, R[0][1] + 1.7, z0, yaw, 7, 4.2, 6, 0xd9d5ca); box(bag, x0, R[0][1] + 3.95, z0, yaw, 7.8, 0.4, 6.8, 0x3f6f94);
    box(bag, x1, R[n][1] + 1.6, z1, yaw, 6, 4, 6, 0xd9d5ca); box(bag, x1, R[n][1] + 3.8, z1, yaw, 6.8, 0.4, 6.8, 0x3f6f94);
  }
  // 切妻屋根（建物の四角に合わせてのせる。渋峠のホテルは県の境で色が変わる）
  for (const [x, z, yaw, L, B, h, rise, col] of D.gable || []) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), V = (a, b, y) => [x + cs * a + sn * b, y, z - sn * a + cs * b], top = Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const p = V(a * L / 2, b * B / 2, 0); return c.terrainRaw(p[0], p[2]); })) + h, a = L / 2, b = B / 2 + 0.7, k = tint(col, 1), w = tint(0xe6e0d2, 1);
    bag.quad(V(-a, -b, top - 0.2), V(-a, 0, top + rise), V(a, 0, top + rise), V(a, -b, top - 0.2), k); bag.quad(V(a, b, top - 0.2), V(a, 0, top + rise), V(-a, 0, top + rise), V(-a, b, top - 0.2), k);
    for (const e of [-a, a]) bag.tri(V(e, -b, top - 0.2), V(e, 0, top + rise), V(e, b, top - 0.2), w);
  }
  // 雪の時に道の端を示す柱：赤白の細い柱の上から、道の端を指す矢印
  const pole = new Bag();
  for (const [a, b, step] of D.snowPole || []) for (let s = a; s <= b; s += step) for (const sd of [-1, 1]) {
    const i = c.idxAtS(S0 + s); if (c.kind[i] !== 0 || c.shed[i] || c.apron[sd > 0 ? 1 : 0][i] > 0) continue;
    const ya = c.yawAt(i), o = sd * (c.hw[i] + 1.05), x = c.px[i] + Math.cos(ya) * o, z = c.pz[i] - Math.sin(ya) * o, y = c.py[i];
    for (let k = 0; k < 6; k++) box(pole, x, y + 0.25 + k * 0.5, z, ya, 0.08, 0.5, 0.08, k % 2 ? 0xc8322a : 0xf0efea);
    const X = (u) => [Math.cos(ya) * u, -Math.sin(ya) * u], T = (u, v, e) => { const [p, q] = X(u); return [x + p + Math.sin(ya) * e, y + v, z + q + Math.cos(ya) * e]; };
    for (const e of [0.06, -0.06]) { pole.quad(T(-0.09, 2.6, e), T(0.09, 2.6, e), T(0.09, 3.2, e), T(-0.09, 3.2, e), tint(0xc8322a, 1)); pole.tri(T(-0.24, 2.6, e), T(0, 2.25, e), T(0.24, 2.6, e), tint(0xc8322a, 1)); }
  }
  if (pole.p.length) g.add(pole.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, ...DS })));
  if (bag.p.length) g.add(bag.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, ...DS })));
}
