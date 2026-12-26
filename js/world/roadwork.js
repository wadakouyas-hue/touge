// 路肩の工事現場と、待避している除雪車（v0.104、yas 2026-12-26）。見た目だけで、道はふさがない（車の動き・タイムは変えない）
//   どこに何を置くかは走るたびの抽選（climate.js の show.work = { k: 'work' | 'plow', n: 場所の番号 }）で決まり、リプレイの空（rep.sky）に残る。割合・配置・寸法は Claude が決めた値 [推]
//   軽くするため：動かない物は1つの形、看板は1枚の絵、灯は点の集まり1つ、動くのは誘導員の人形の腕だけ。近く（FAR）に来た時だけ描く
import * as THREE from 'three';
import { retro } from './headbeam.js';
const LEN = 36, FAR = 320, SPOTS = 8; // 1か所の長さ m、描く距離 m、1コースの候補の数

// 置ける場所：道の横が平らで、ガードレール・擁壁・建物・横道の無い所。木を植える前に決め、そこには木を置かない（course.js の blocked）
export function planWork(c) {
  c.workSpots = []; if (c.circuit || c.pads || c.town) return;
  const D = c.data, near = new Set(), key = (x, z) => Math.floor(x / 4) * 100003 + Math.floor(z / 4), line = (a, from, st, dz) => { for (let i = from; i + st + dz < a.length; i += st) { const x0 = a[i], z0 = a[i + dz], x1 = a[i + st], z1 = a[i + st + dz], n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 3) || 1; for (let k = 0; k <= n; k++) near.add(key(x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n)); } };
  for (const b of D.bld || []) line([...b.slice(2), b[2], b[3]], 0, 2, 1); for (const b of D.side || []) line(b, 1, 2, 1);
  for (const b of [...(D.water || []), ...(D.field || [])]) line(b, 1, 2, 1); for (const b of D.river || []) line(b, 0, 3, 2);
  const busy = (x, z) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (near.has(key(x + a * 4, z + b * 4))) return true; return false; };
  const ok = (i, sd) => {
    for (let j = i; j <= i + LEN / 2; j++) {
      if (c.kind[j] || c.shed?.[j] || c.apron?.[sd][j] > 0 || c.rail[sd][j] || c.wallH[sd][j] > 0 || c.works?.[sd][j] || Math.abs(c.curv[j]) > 1 / 45) return false; if (j % 3) continue;
      const [rx, rz] = side(c, j, sd); for (const o of [1.4, 3, 5]) { const x = c.px[j] + rx * (c.hw[j] + o), z = c.pz[j] + rz * (c.hw[j] + o); if (Math.abs(c.terrainRaw(x, z) - c.py[j]) > 0.7 || busy(x, z)) return false; }
    }
    return true;
  };
  const a = c.startIdx + 90, b = Math.min(c.n, c.finishIdx) - 90, L = []; // スタート・ゴールの近くには置かない
  for (let i = a; i < b; i += 6) for (const sd of [0, 1]) if (ok(i, sd)) L.push([i, sd]);
  const step = (b - a) / SPOTS; for (let k = 0; k < SPOTS; k++) { const q = L.filter(([i]) => i >= a + k * step && i < a + (k + 0.75) * step); if (q.length) c.workSpots.push(q[(k * 7 + 3) % q.length]); }
}
const side = (c, i, sd) => { const y = c.yawAt(i), g = sd ? 1 : -1; return [Math.cos(y) * g, -Math.sin(y) * g]; };
// (x, z) が候補の場所の上か（木・電柱を置かないため）
export function inWorkSpot(c, x, z) {
  for (const [i, sd] of c.workSpots || []) { const m = i + LEN / 4; if (Math.hypot(x - c.px[m], z - c.pz[m]) > 45) continue; for (let j = i - 3; j <= i + LEN / 2 + 3; j++) { const [rx, rz] = side(c, j, sd), dx = x - c.px[j], dz = z - c.pz[j], o = dx * rx + dz * rz; if (o > 0 && o < c.hw[j] + 7.5 && Math.abs(dx * -rz + dz * rx) < 1.6) return true; } }
  return false;
}

// 看板の絵：1枚に6つ
function signSheet() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 768; const k = cv.getContext('2d'), F = (s, x, y, px, col) => { k.fillStyle = col; k.font = `bold ${px}px sans-serif`; k.fillText(s, x, y); };
  k.textAlign = 'center'; k.textBaseline = 'middle';
  const box = (x, y, w, h, bg, edge, e = 12) => { k.fillStyle = edge; k.fillRect(x, y, w, h); k.fillStyle = bg; k.fillRect(x + e, y + e, w - 2 * e, h - 2 * e); };
  const zebra = (x, y, w, h) => { k.save(); k.beginPath(); k.rect(x, y, w, h); k.clip(); k.fillStyle = '#f2c414'; k.fillRect(x, y, w, h); k.fillStyle = '#17181a'; for (let i = -h; i < w + h; i += 52) { k.beginPath(); k.moveTo(x + i, y + h); k.lineTo(x + i + 26, y + h); k.lineTo(x + i + 26 + h, y); k.lineTo(x + i + h, y); k.fill(); } k.restore(); };
  // 0 工事のお知らせ（縦長）
  box(0, 0, 256, 384, '#f7f7f2', '#1d55a5', 8); zebra(8, 8, 240, 34); F('ご迷惑を', 128, 82, 40, '#1d55a5'); F('おかけします', 128, 126, 36, '#1d55a5'); k.fillStyle = '#1d55a5'; k.fillRect(20, 156, 216, 92); F('路肩の舗装を', 128, 184, 32, '#fff'); F('直しています', 128, 222, 32, '#fff'); F('舗装修繕工事', 128, 288, 34, '#17181a'); F('ご協力をお願いします', 128, 340, 21, '#17181a');
  // 1 この先工事中（縦長）
  box(256, 0, 256, 384, '#f7f7f2', '#c8281e', 10); zebra(266, 10, 236, 40); F('この先', 384, 110, 62, '#17181a'); F('工事中', 384, 200, 72, '#c8281e'); F('100m', 384, 300, 66, '#17181a');
  // 2 徐行
  box(512, 0, 256, 384, '#f7f7f2', '#c8281e', 10); F('徐', 640, 116, 150, '#c8281e'); F('行', 640, 272, 150, '#c8281e');
  // 3 作業中の図（ひし形の警戒標識）
  k.fillStyle = '#3a3d40'; k.fillRect(768, 0, 256, 384); k.save(); k.translate(896, 150); k.rotate(Math.PI / 4); k.fillStyle = '#17181a'; k.fillRect(-88, -88, 176, 176); k.fillStyle = '#f2c414'; k.fillRect(-80, -80, 160, 160); k.restore();
  k.strokeStyle = k.fillStyle = '#17181a'; k.lineCap = 'round'; k.lineWidth = 15; k.beginPath(); k.arc(886, 92, 13, 0, 7); k.fill(); k.beginPath(); k.moveTo(880, 118); k.lineTo(868, 162); k.lineTo(886, 204); k.moveTo(868, 162); k.lineTo(846, 204); k.moveTo(880, 122); k.lineTo(912, 148); k.stroke(); k.lineWidth = 8; k.beginPath(); k.moveTo(888, 128); k.lineTo(936, 196); k.stroke(); k.beginPath(); k.moveTo(920, 206); k.lineTo(966, 206); k.lineTo(944, 176); k.fill(); F('工事中', 896, 320, 62, '#f7f7f2');
  // 4 矢印板（横長）、5 除雪
  zebra(0, 384, 512, 192); k.fillStyle = '#17181a'; k.fillRect(0, 384, 512, 192); k.fillStyle = '#f2c414'; for (const x of [40, 190, 340]) { k.beginPath(); k.moveTo(x, 404); k.lineTo(x + 60, 404); k.lineTo(x + 130, 480); k.lineTo(x + 60, 556); k.lineTo(x, 556); k.lineTo(x + 70, 480); k.fill(); }
  box(512, 384, 512, 192, '#f7f7f2', '#1d55a5', 10); F('除　雪', 768, 484, 120, '#1d55a5');
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const UV = [[0, 0, 256, 384], [256, 0, 256, 384], [512, 0, 256, 384], [768, 0, 256, 384], [0, 384, 512, 192], [512, 384, 512, 192]];

export class Roadwork {
  constructor(course, scene) {
    this.c = course; this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.key = ''; this.t = 0;
  }
  // 抽選の結果に合わせて置き直す（同じなら何もしない）
  set(w) {
    const S = this.c.workSpots || [], key = w && S.length ? `${w.k}${w.n % S.length}` : ''; if (key === this.key) return; this.key = key;
    for (const o of [...this.g.children]) { o.geometry.dispose(); this.g.remove(o); } this.arm = null; if (!key) { this.g.visible = false; return; }
    if (!this.solid) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const k = cv.getContext('2d'), gr = k.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(0.16, '#fff'); gr.addColorStop(0.3, 'rgba(255,255,255,.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = gr; k.fillRect(0, 0, 64, 64);
      this.solid = new THREE.MeshLambertMaterial({ vertexColors: true }); this.sign = retro(new THREE.MeshBasicMaterial({ map: signSheet() }), 0.7);
      this.lamp = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(cv), size: 0.7, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); this.shine = this.lamp.clone();
    }
    this.P = []; this.C = []; this.SP = []; this.SU = []; this.LP = []; this.LC = []; const [i, sd] = S[w.n % S.length]; this.i = i; this.sd = sd; this.at = i + LEN / 4; this.night = 0;
    (w.k === 'plow' ? this.plow : this.work).call(this);
    const G = (p, c, u) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (c) g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); if (u) g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); return g; };
    const m = new THREE.Mesh(G(this.P, this.C), this.solid), s = new THREE.Mesh(G(this.SP, null, this.SU), this.sign), l = this.dots = new THREE.Points(G(this.LP, this.LC), this.lamp); m.castShadow = m.receiveShadow = true; this.g.add(m, s, l); if (this.arm) this.g.add(this.arm);
    this.halo = null; if (this.night) { this.halo = new THREE.Points(G([this.bulb.x, this.bulb.y, this.bulb.z], [1, 0.9, 0.72]), this.shine); this.g.add(this.halo); }
    this.P = this.C = this.SP = this.SU = this.LP = this.LC = null;
  }
  // 道に沿って u m、道の端から外へ o m の所。back = 逆から来る車の方を向く
  spot(u, o, back = false, sd = this.sd) {
    const c = this.c, i = Math.max(1, Math.min(c.n - 2, this.i + Math.round(u / 2))), [rx, rz] = side(c, i, sd), y = c.yawAt(i), f = u - Math.round(u / 2) * 2, x = c.px[i] + rx * (c.hw[i] + o) - Math.sin(y) * f, z = c.pz[i] + rz * (c.hw[i] + o) - Math.cos(y) * f, h = c.heightAt(x, z, null, c.py[i]);
    return new THREE.Matrix4().makeRotationY(y + (back ? Math.PI : 0)).setPosition(x, h ? h.h : c.py[i], z); // 絵や顔の正面（+Z）が、来る車を向く
  }
  put(M, geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = (geo.index ? geo.toNonIndexed() : geo).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)).applyMatrix4(M), a = g.attributes.position.array, C = new THREE.Color(hex);
    for (let i = 0; i < a.length; i += 3) { this.P.push(a[i], a[i + 1], a[i + 2]); this.C.push(C.r, C.g, C.b); } g.dispose();
  }
  pad(u0, u1, o0, o1, hex, up) { // 地面にそわせた面（砕石敷き・掘った跡）
    const Q = (u, o) => new THREE.Vector3().setFromMatrixPosition(this.spot(u, o)), C = new THREE.Color(hex), n = Math.ceil((o1 - o0) / 1.2);
    for (let u = u0; u < u1; u += 2) for (let k = 0; k < n; k++) { const a = o0 + (o1 - o0) * k / n, b = o0 + (o1 - o0) * (k + 1) / n, v = Math.min(u1, u + 2), q = [Q(u, a), Q(v, a), Q(v, b), Q(u, b)], L = this.sd ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]; for (const j of L) { this.P.push(q[j].x, q[j].y + up, q[j].z); this.C.push(C.r, C.g, C.b); } }
  }
  box(M, w, h, d, hex, x, y, z, rx, ry, rz) { this.put(M, new THREE.BoxGeometry(w, h, d), hex, x, y, z, rx, ry, rz); }
  face(M, k, w, h, x, y, z, ry = 0, flip = false) { // 看板の絵
    const [u0, v0, uw, vh] = UV[k], g = new THREE.PlaneGeometry(w, h).toNonIndexed().rotateY(ry).translate(x, y, z).applyMatrix4(M), p = g.attributes.position.array, u = g.attributes.uv.array;
    this.SP.push(...p); for (let i = 0; i < u.length; i += 2) this.SU.push((u0 + (flip ? 1 - u[i] : u[i]) * uw) / 1024, 1 - (v0 + (1 - u[i + 1]) * vh) / 768); g.dispose();
  }
  light(M, x, y, z, r, g, b) { const p = new THREE.Vector3(x, y, z).applyMatrix4(M); this.LP.push(p.x, p.y, p.z); this.LC.push(r, g, b); }
  stand(M, k) { // 立て看板：枠と、後ろの支え
    for (const x of [-0.29, 0.29]) { this.box(M, 0.035, 1.5, 0.035, 0x9aa0a4, x, 0.75, -0.03); this.box(M, 0.03, 1.2, 0.03, 0x9aa0a4, x, 0.55, -0.27, 0.38); }
    this.box(M, 0.62, 0.92, 0.02, 0xd8dadb, 0, 0.98, -0.02); this.face(M, k, 0.62, 0.93, 0, 0.98, 0.002); this.box(M, 0.5, 0.1, 0.22, 0x4a4d50, 0, 0.06, -0.3); // 重し
  }
  cone(M, lamp) {
    this.box(M, 0.38, 0.04, 0.38, 0x2c2e30, 0, 0.02, 0); const r = (y) => 0.028 + 0.112 * (1 - y / 0.7), part = (a, b, hex) => this.put(M, new THREE.CylinderGeometry(r(b), r(a), b - a, 7, 1, true), hex, 0, (a + b) / 2, 0);
    part(0.04, 0.24, 0xe0411c); part(0.24, 0.36, 0xf4f4ef); part(0.36, 0.46, 0xe0411c); part(0.46, 0.55, 0xf4f4ef); part(0.55, 0.7, 0xe0411c); if (lamp) { this.box(M, 0.07, 0.11, 0.07, 0xb82018, 0, 0.75, 0); this.light(M, 0, 0.77, 0, 1, 0.12, 0.05); }
  }
  bar(a, b) { // カラーコーンをつなぐ黄と黒の棒
    const p = new THREE.Vector3().setFromMatrixPosition(a), q = new THREE.Vector3().setFromMatrixPosition(b), d = q.clone().sub(p), L = d.length(), n = 10, M = new THREE.Matrix4().lookAt(q, p, new THREE.Vector3(0, 1, 0));
    for (let k = 0; k < n; k++) { const c = p.clone().addScaledVector(d, (k + 0.5) / n); M.setPosition(c.x, c.y + 0.6, c.z); this.box(M, 0.035, 0.035, L / n, k % 2 ? 0x202224 : 0xf0c018, 0, 0, 0); }
  }
  barricade(M) { // A型バリケード：しま板2枚
    for (const s of [-0.55, 0.55]) for (const t of [-1, 1]) this.box(M, 0.03, 0.95, 0.03, 0xb9bec1, s, 0.44, t * 0.17, t * -0.34);
    for (const [y, z] of [[0.72, 0.12], [0.42, 0.22]]) for (let k = 0; k < 6; k++) this.box(M, 0.2, 0.16, 0.025, k % 2 ? 0x1c1e20 : 0xf0c018, -0.5 + k * 0.2, y, z, -0.34); this.light(M, 0, 0.98, 0, 1, 0.12, 0.05); this.box(M, 0.08, 0.1, 0.08, 0xb82018, 0, 0.94, 0);
  }
  guard(M) { // 誘導員の人形（腕を振る）
    const B = (...q) => this.box(M, ...q); B(0.7, 0.08, 0.5, 0x3a3d40, 0, 0.04, 0);
    for (const s of [-0.1, 0.1]) { B(0.15, 0.72, 0.17, 0x23407c, s, 0.44, 0); B(0.16, 0.05, 0.18, 0xeef0ea, s, 0.36, 0); B(0.16, 0.1, 0.27, 0x202224, s, 0.12, 0.05); }
    B(0.42, 0.56, 0.24, 0x2b4d92, 0, 1.08, 0); for (const s of [-0.13, 0.13]) B(0.09, 0.57, 0.26, 0xd6ee2c, s, 1.08, 0); B(0.43, 0.07, 0.262, 0xd6ee2c, 0, 0.92, 0); B(0.45, 0.06, 0.23, 0x23262a, 0, 0.8, 0);
    B(0.12, 0.08, 0.12, 0xd9a585, 0, 1.4, 0); B(0.2, 0.23, 0.2, 0xe0ad8c, 0, 1.54, 0); for (const s of [-0.05, 0.05]) B(0.03, 0.035, 0.01, 0x202224, s, 1.56, 0.102); // 顔
    this.put(M, new THREE.SphereGeometry(0.155, 9, 5, 0, 6.2832, 0, 1.5708), 0xf6f6f2, 0, 1.63, 0); B(0.24, 0.025, 0.12, 0xf6f6f2, 0, 1.635, 0.15); B(0.313, 0.03, 0.313, 0x2f8f4a, 0, 1.645, 0);
    B(0.11, 0.56, 0.13, 0x2b4d92, -0.27, 1.08, 0, 0, 0, -0.08); B(0.08, 0.1, 0.09, 0xf2f2ee, -0.3, 0.77, 0);
    const keep = [this.P, this.C]; this.P = []; this.C = []; const I = new THREE.Matrix4(); // 動く腕：肩を中心に作る
    this.box(I, 0.11, 0.56, 0.13, 0x2b4d92, 0, -0.26, 0); this.box(I, 0.08, 0.1, 0.09, 0xf2f2ee, 0, -0.57, 0); this.box(I, 0.045, 0.5, 0.045, 0xff3020, 0, -0.86, 0);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.computeVertexNormals(); [this.P, this.C] = keep;
    this.arm = new THREE.Mesh(g, this.solid); this.arm.castShadow = true; this.arm.matrixAutoUpdate = false; this.armM = M.clone().multiply(new THREE.Matrix4().makeTranslation(0.28, 1.33, 0));
  }
  digger(M) { // 小さなバックホウ（約3t）。前は +Z
    const Y = 0xe8a818, K = 0x2a2c2f, B = (...q) => this.box(M, ...q);
    for (const s of [-1, 1]) { B(0.3, 0.34, 1.7, K, s * 0.62, 0.25, 0); for (const e of [-1, 1]) this.put(M, new THREE.CylinderGeometry(0.22, 0.22, 0.31, 8), 0x3b3e42, s * 0.62, 0.25, e * 0.85, 0, 0, Math.PI / 2); }
    B(0.95, 0.2, 1.1, 0x4a4d50, 0, 0.42, 0); B(1.5, 0.34, 0.07, Y, 0, 0.26, -1.35); for (const s of [-0.4, 0.4]) B(0.1, 0.1, 0.5, K, s, 0.3, -1.1); // 排土板
    B(1.42, 0.42, 1.5, Y, 0, 0.76, -0.1); B(1.42, 0.5, 0.55, Y, 0, 1.18, -0.62); B(1.44, 0.14, 0.2, K, 0, 0.72, -0.84); B(0.36, 0.3, 0.8, K, -0.42, 1.05, 0.2); B(0.5, 0.5, 0.12, K, 0.2, 1.3, -0.28); // 座席
    for (const [x, z] of [[-0.62, -0.45], [0.62, -0.45], [-0.62, 0.55], [0.62, 0.55]]) B(0.06, 1.2, 0.06, K, x, 1.55, z); B(1.4, 0.07, 1.25, Y, 0, 2.17, 0.05);
    const seg = (y0, z0, y1, z1, w, h, hex) => { const L = Math.hypot(y1 - y0, z1 - z0); B(w, h, L, hex, 0, (y0 + y1) / 2, (z0 + z1) / 2, -Math.atan2(y1 - y0, z1 - z0)); };
    seg(0.85, 0.7, 2.15, 1.45, 0.2, 0.26, Y); seg(2.15, 1.4, 2.2, 2.3, 0.2, 0.24, Y); seg(2.3, 2.2, 0.95, 2.75, 0.17, 0.2, Y); seg(1.15, 0.9, 2.0, 1.75, 0.08, 0.08, 0xb9bec1); // ブーム・アーム・シリンダー
    B(0.46, 0.36, 0.34, K, 0, 0.72, 2.7, 0.5); B(0.46, 0.06, 0.3, 0x55585c, 0, 0.52, 2.5, 0.5); for (const s of [-0.16, 0, 0.16]) B(0.06, 0.05, 0.16, 0x8c9094, s, 0.5, 2.34, 0.5);
  }
  work() {
    const L = [], ahead = this.sd === 0; // 左側（データの向きに走る車の側）なら、手前は u < 0
    for (let k = 0; k <= 9; k++) { const u = k * LEN / 9, o = 0.5 + 1.9 * Math.max(0, 1 - Math.min(k, 9 - k) / 2), M = this.spot(u, o); this.cone(M, k % 2 === 0); L.push(M); }
    for (let k = 0; k + 1 < L.length; k++) if (k !== 4) this.bar(L[k], L[k + 1]);
    for (const [u, b] of [[-0.6, false], [LEN + 0.6, true]]) for (const o of [2.9, 4.2]) this.barricade(this.spot(u, o, b));
    const U = (d) => (ahead ? -d : LEN + d); // 人形は、すぐ横の車線を来る車へ向ける
    this.guard(this.spot(U(4), 1.0, !ahead)); this.stand(this.spot(U(9), 1.1, !ahead), 2); this.stand(this.spot(U(2), 3.4, !ahead), 0); this.stand(this.spot(ahead ? LEN + 2 : -2, 3.0, ahead), 3);
    { const M = this.spot(ahead ? 3 : LEN - 3, 2.6, !ahead); this.box(M, 1.25, 0.5, 0.03, 0x3a3d40, 0, 0.75, -0.02); this.face(M, 4, 1.2, 0.45, 0, 0.75, 0.002, 0, false); for (const s of [-0.5, 0.5]) this.box(M, 0.04, 0.9, 0.04, 0x9aa0a4, s, 0.4, -0.05); } // 矢印板：車の走る側を指す
    for (const [far, back, sd] of [[100, false, 0], [-LEN - 100, true, 1]]) for (let d = 0; d < 50; d += 5) { // 両方の向きの手前の左に予告の看板
      const u = -far + (back ? d : -d), i = this.i + Math.round(u / 2), c = this.c; if (i < 5 || i > c.n - 5) break; if (c.kind[i] || c.shed?.[i] || c.wallH[sd][i] > 0 || c.rail[sd][i]) continue; this.stand(this.spot(u, 0.9, back, sd), 1); break;
    }
    this.digger(this.spot(17, 2.9, true)); // 掘っている所：舗装をはいだ跡、砕石の山、ほった土
    this.pad(2, 34, 0.95, 5.3, 0x8b857a, 0.05); this.pad(20, 28, 1.7, 3.3, 0x1f1c1a, 0.075); this.pad(20, 28, 2.0, 3.0, 0x3a2f26, 0.09);
    this.put(this.spot(30, 3.6), new THREE.ConeGeometry(1.35, 0.95, 9, 2), 0x8d8f90, 0, 0.38, 0); this.put(this.spot(11, 4.3), new THREE.ConeGeometry(1.1, 0.7, 8, 1), 0x6a5540, 0, 0.28, 0);
    { const M = this.spot(8.5, 5.0); this.box(M, 0.9, 2.2, 0.9, 0xc9d3d6, 0, 1.15, 0); this.box(M, 0.66, 1.8, 0.03, 0x5b8fb0, 0, 1.05, 0.46); this.box(M, 1.0, 0.12, 1.0, 0x5b8fb0, 0, 2.3, 0); } // 仮設トイレ
    { const M = this.spot(24, 4.6); this.box(M, 0.6, 0.5, 0.8, 0xe8a818, 0, 0.3, 0); this.box(M, 0.05, 2.9, 0.05, 0x9aa0a4, 0, 1.7, 0); this.put(M, new THREE.SphereGeometry(0.42, 10, 7), 0xf8f7ee, 0, 3.4, 0); this.night = 1; this.bulb = new THREE.Vector3(0, 3.4, 0).applyMatrix4(M); } // 風船形の投光器
  }
  plow() { // 除雪の車輪式ローダー（約11t）。前は +Z、道の先を向いて待つ
    const M = this.spot(14, 2.9, this.sd === 0), Y = 0xf0b010, K = 0x26282b, B = (...q) => this.box(M, ...q), T = (x, z) => { this.put(M, new THREE.CylinderGeometry(0.7, 0.7, 0.5, 14), K, x, 0.7, z, 0, 0, Math.PI / 2); this.put(M, new THREE.CylinderGeometry(0.34, 0.34, 0.53, 10), Y, x, 0.7, z, 0, 0, Math.PI / 2); };
    for (const x of [-0.98, 0.98]) { T(x, -1.4); T(x, 1.4); B(0.56, 0.08, 1.5, Y, x, 1.5, -1.4); B(0.56, 0.08, 1.3, Y, x, 1.5, 1.4); }
    B(1.35, 0.5, 2.0, K, 0, 0.85, 1.2); B(1.35, 0.9, 2.6, Y, 0, 1.2, -1.7); B(1.5, 0.55, 1.7, Y, 0, 1.85, -2.0); B(1.55, 0.7, 0.3, K, 0, 1.0, -3.05); B(0.12, 0.7, 0.12, K, 0.45, 2.4, -2.2); for (let k = 0; k < 4; k++) B(1.3, 0.05, 0.02, K, 0, 1.4 + k * 0.17, -2.87);
    B(1.45, 0.5, 1.4, Y, 0, 1.7, -0.45); B(1.38, 1.15, 1.32, 0x39505c, 0, 2.5, -0.45); for (const x of [-0.7, 0.7]) for (const z of [-1.12, 0.22]) B(0.08, 1.2, 0.08, Y, x, 2.5, z); B(1.55, 0.12, 1.55, Y, 0, 3.12, -0.45);
    B(0.2, 0.16, 0.2, 0xf08a10, 0.35, 3.26, -0.45); for (let k = 0; k < 2; k++) this.light(M, 0.35, 3.3, -0.45, 1, 0.5, 0.04); for (const x of [-0.55, 0.55]) { B(0.2, 0.16, 0.12, 0xf5f3e4, x, 1.75, 0.35); B(0.18, 0.12, 0.05, 0xb02018, x, 1.5, -3.02); }
    for (const x of [-0.5, 0.5]) { B(0.16, 0.34, 2.1, Y, x, 1.25, 2.1, 0.32); B(0.09, 0.09, 1.1, 0xb9bec1, x * 0.4, 1.35, 1.7, 0.2); }
    for (let k = 0; k < 6; k++) { const a = -0.55 + k * 0.24; B(2.9, 0.24, 0.07, k === 0 ? 0x55585c : Y, 0, 0.2 + k * 0.19, 3.35 + 0.28 * a * a - 0.05, -0.75 + k * 0.26, 0, 0); } for (const x of [-1.3, 0, 1.3]) B(0.08, 0.95, 0.2, K, x, 0.7, 3.22); // 雪を押す曲がった板
    for (const s of [-1, 1]) this.face(M, 5, 1.1, 0.41, s * 0.735, 1.62, -0.45, s * Math.PI / 2);
    for (const [u, o, r, h] of [[2, 4.6, 1.7, 0.8], [5, 5.2, 2, 1.1], [26, 4.8, 2.1, 1.1], [30, 4.3, 1.6, 0.75], [33, 4.6, 1.3, 0.5]]) this.put(this.spot(u, o), new THREE.IcosahedronGeometry(r, 1).scale(1, h / r * 1.4, 1), 0xe9eef3, 0, -h * 0.2, 0); // かき集めた雪
    for (const [u, o] of [[6, 1.2], [23, 1.2]]) this.cone(this.spot(u, o), true);
  }
  // t = 秒、dark = 夜の暗さ 0〜1
  update(dt, cam, dark) {
    if (!this.key) return; const c = this.c, i = Math.min(c.n - 1, Math.round(this.at)); this.g.visible = Math.hypot(c.px[i] - cam.x, c.pz[i] - cam.z) < FAR; if (!this.g.visible) return;
    this.t += dt; const on = this.t % 1 < 0.5; this.dots.visible = on; this.lamp.opacity = 0.45 + 0.55 * dark; this.lamp.size = 0.45 + 0.75 * dark;
    this.solid.color.setScalar(1 + (this.night ? 11 * dark : 0)); // 夜は投光器で明るい
    if (this.halo) { this.halo.visible = dark > 0.1; this.shine.size = 4.5; this.shine.opacity = dark; }
    if (this.arm) { const a = 0.5 + 0.5 * Math.sin(this.t * 3.4); this.arm.matrix.copy(this.armM).multiply(R.makeRotationFromEuler(E.set(-0.25 - 0.95 * a, 0, 0.35))); this.arm.matrixWorldNeedsUpdate = true; }
  }
}
const R = new THREE.Matrix4(), E = new THREE.Euler();
// 抽選：冬は除雪車、ほかの季節は工事
export function rollWork(c, season) { const n = c.workSpots?.length; if (!n || Math.random() > (season === 'winter' ? 0.5 : 0.3)) return null; return { k: season === 'winter' ? 'plow' : 'work', n: Math.floor(Math.random() * n) }; }
