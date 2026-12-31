// 練習施設のパイロン。車が当たると、はね飛ばされて倒れる。動きは「当たってからの時間」だけで決まる式なので、リプレイで前後に動かしても同じになる
// data.cones = [x, z, 持ち主の種目]、data.event = 今の種目。今の種目は赤、ほかの種目は黄色（黄色は当たっても加算なし）
import * as THREE from 'three';
import { arrowTexture } from '../world/town.js';
const H = 0.7, R = 0.17, DEC = 6; // 高さ・根元の半径 m、すべる時の減速 m/s² [推]

export class Cones {
  constructor(course, scene) {
    // 街なかの案内：[x, z, なし, 種類 0 パイロン／1〜3 矢印看板, 向き]
    this.c = course; this.L = course.data.cones || course.guides(); this.own = this.L.map((q) => q[2] === course.data.event);
    const SEG = course.lowDetail ? 6 : 10, pos = [], col = [], geo = new THREE.BufferGeometry(), C = new THREE.Color();
    const add = (q, hex) => { const n = q.toNonIndexed(); C.setHex(hex); for (let i = 0; i < n.attributes.position.count; i++) { pos.push(...[0, 1, 2].map((k) => n.attributes.position.array[i * 3 + k])); col.push(C.r, C.g, C.b); } };
    const part = (y0, y1, hex) => { const r = (y) => 0.03 + (R - 0.03) * (1 - y / H); add(new THREE.CylinderGeometry(r(y1), r(y0), y1 - y0, SEG).translate(0, (y0 + y1) / 2, 0), hex); };
    // 色はインスタンスの色と掛け合わせる：白（帯）はそのまま見えるよう、本体を暗めの1色にせず別の形にする
    part(0.05, 0.3, 0xffffff); part(0.42, H, 0xffffff); add(new THREE.BoxGeometry(0.42, 0.05, 0.42).translate(0, 0.025, 0), 0xcccccc);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    const r = (y) => 0.03 + (R - 0.03) * (1 - y / H), band = new THREE.CylinderGeometry(r(0.42) + 0.002, r(0.3) + 0.002, 0.12, SEG).translate(0, 0.36, 0);
    this.body = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), this.L.length);
    this.band = new THREE.InstancedMesh(band, new THREE.MeshLambertMaterial({ color: 0xf6f6f2 }), this.L.length);
    this.band.instanceMatrix = this.body.instanceMatrix; this.body.setColorAt(0, C);
    this.tint = this.own.map((o) => new THREE.Color(o ? 0xf0401c : 0xe8b420)); this.mats = new Float32Array(this.L.length * 16); this.packAt = null;
    for (const m of [this.body, this.band]) { m.castShadow = true; m.frustumCulled = false; scene.add(m); }
    // 矢印看板（板・裏・足）。パイロンと同じ動きで倒れる。種類のちがう番号は大きさ 0 で隠す
    this.boards = [];
    if (this.L.some((q) => q[3])) {
      const leg = new THREE.MeshLambertMaterial({ color: 0x3a3c3e }), F = (g, m) => { const o = new THREE.InstancedMesh(g, m, this.L.length); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; scene.add(o); return o; };
      for (const k of [1, 2, 3]) this.boards.push([k, F(new THREE.PlaneGeometry(1.2, 0.8).translate(0, 0.85, 0.03), new THREE.MeshLambertMaterial({ map: arrowTexture(k), emissive: 0x2a2208 }))]);
      const lg = [new THREE.BoxGeometry(1.2, 0.8, 0.04).translate(0, 0.85, 0), new THREE.BoxGeometry(0.05, 0.5, 0.05).translate(-0.45, 0.25, 0), new THREE.BoxGeometry(0.05, 0.5, 0.05).translate(0.45, 0.25, 0), new THREE.BoxGeometry(0.08, 0.05, 0.7).translate(-0.45, 0.025, 0), new THREE.BoxGeometry(0.08, 0.05, 0.7).translate(0.45, 0.025, 0)];
      const P = lg.flatMap((g) => [...g.toNonIndexed().attributes.position.array]), G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.computeVertexNormals(); this.boards.push([9, F(G, leg)]);
    }
    this.qy = new THREE.Quaternion();
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.one = new THREE.Vector3(1, 1, 1); this.ax = new THREE.Vector3();
    this.reset();
  }
  reset() { this.hit = new Array(this.L.length).fill(null); this.t = 0; this.t0 = null; this.L.forEach((_, i) => this.pose(i, null, 0)); }
  // 描く物だけを前に詰めて並べる（v0.76）。iPhone は 250m より遠い物を描かない（高さ 0.7m は約0.8画素）。動いた時か、カメラが 15m 進んだ時だけ作り直す
  pack(cam) {
    const far = this.c.lowDetail ? 250 : Infinity; if (this.packAt && (far === Infinity || Math.hypot(cam.x - this.packAt.x, cam.z - this.packAt.z) < 15)) return;
    this.packAt = cam.clone(); const put = (m, ok) => { let n = 0; this.L.forEach((q, i) => { if (!ok(q[3] || 0) || Math.hypot(q[0] - cam.x, q[1] - cam.z) > far) return; m.instanceMatrix.array.set(this.mats.subarray(i * 16, i * 16 + 16), n * 16); if (m.instanceColor) m.setColorAt(n, this.tint[i]); n++; }); m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; return n; };
    this.band.count = put(this.body, (k) => !k); this.band.visible = this.band.count > 0; for (const [k, b] of this.boards) put(b, (q) => q && (k === q || k === 9));
  }
  // e = [当たった時刻, 向きx, 向きz, 速さ, 回る速さ]。tau 秒後の姿にする
  pose(i, e, tau) {
    const [x, z] = this.L[i];
    if (!e || tau < 0) { this.v.set(x, this.c.heightAt(x, z).h, z); this.q.identity(); }
    else {
      const te = Math.min(tau, e[3] / DEC), d = e[3] * te - DEC * te * te / 2, X = x + e[1] * d, Z = z + e[2] * d, k = Math.min(1, tau / 0.22);
      const hop = tau < 0.45 ? 0.12 * Math.min(1, e[3] / 6) * Math.sin(Math.PI * tau / 0.45) : 0;
      this.v.set(X, this.c.heightAt(X, Z).h + R * 0.9 * k + hop, Z);
      this.q.setFromAxisAngle(this.ax.set(e[2], 0, -e[1]), k * Math.PI / 2 * 1.08); // 進む向きへ倒れる
      this.q.premultiply(this.q2.setFromAxisAngle(this.ax.set(0, 1, 0), e[4] * te));
    }
    const kd = this.L[i][3] || 0; if (kd) this.q.multiply(this.qy.setFromAxisAngle(this.ax.set(0, 1, 0), this.L[i][4]));
    this.m.compose(this.v, this.q, this.one); this.m.toArray(this.mats, i * 16); this.packAt = null;
  }
  // taTime = 計測中の時刻（計測していない時は null）。戻り値 = 新しく当たった本数（all 全部、own 今の種目）
  update(dt, car, taTime) {
    this.t += dt; if (taTime !== null) this.t0 = this.t - taTime; // リプレイの時刻に合わせるための差
    if (!this.box) { const X = car.hullPts.map((h) => h.x), Z = car.hullPts.map((h) => h.z); this.box = [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)]; }
    const [x0, x1, z0, z1] = this.box, iq = this.q2.copy(car.quat).invert(), out = { all: 0, own: 0 }; 
    for (let i = 0; i < this.L.length; i++) {
      const e = this.hit[i];
      if (e) { const tau = this.t - e[0]; if (tau < e[3] / DEC + 0.6) { this.pose(i, e, tau); iq.copy(car.quat).invert(); } continue; }
      const dx = this.L[i][0] - car.pos.x, dz = this.L[i][1] - car.pos.z; if (dx * dx + dz * dz > 25) continue;
      const p = this.v.set(dx, 0, dz).applyQuaternion(iq), cx = Math.max(x0, Math.min(x1, p.x)), cz = Math.max(z0, Math.min(z1, p.z));
      if (Math.hypot(p.x - cx, p.z - cz) > (this.L[i][3] ? 0.45 : R)) continue;
      // 当たった所の車体の速さと、車の中心から離れる向きを合わせた方へ飛ぶ
      const wx = car.vel.x + car.angVel.y * dz, wz = car.vel.z - car.angVel.y * dx, s = Math.hypot(wx, wz), L = Math.hypot(dx, dz) || 1;
      let ux = wx + dx / L * (0.3 * s + 0.5), uz = wz + dz / L * (0.3 * s + 0.5); const U = Math.hypot(ux, uz) || 1; ux /= U; uz /= U;
      this.hit[i] = [this.t, ux, uz, Math.min(11, 0.6 + s * 0.75), ((i % 5) - 2) * 2.2]; out.all++; if (this.own[i]) out.own++;
    }
    return out;
  }
  live() { this.L.forEach((_, i) => { const e = this.hit[i]; this.pose(i, e, e ? this.t - e[0] : 0); }); } // リプレイから走行に戻る時に、今の姿へ戻す（v0.177）
  // リプレイに入れる記録：[番号, 計測の時刻, 向きx, 向きz, 速さ, 回る速さ]
  hits() { const o = []; this.hit.forEach((e, i) => { if (e) o.push([i, e[0] - (this.t0 || 0), ...e.slice(1)]); }); return o; }
  replay(hits, t) {
    const by = new Map((hits || []).map((h) => [h[0], h.slice(1)]));
    this.L.forEach((_, i) => { const e = by.get(i); this.pose(i, e || null, e ? t - e[0] : 0); });
  }
}

// ドリフト角（車の向きと進む向きの差、度）
export class DriftMeter {
  constructor() { this.reset(); }
  reset() { this.now = 0; this.max = 0; this.time = 0; }
  update(dt, car, state) {
    const v = car.vel.clone().applyQuaternion(car.quat.clone().invert());
    this.now = car.speed > 4 && v.z < 0 ? Math.atan2(v.x, -v.z) * 180 / Math.PI : 0;
    if (state !== 'running') return;
    const a = Math.abs(this.now); if (a < 90) this.max = Math.max(this.max, a); if (a >= 10) this.time += dt;
  }
}
