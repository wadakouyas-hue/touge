// 結果画面の「景色を見る」（v0.169、yas 2026-12-31「コース選択の画面みたいに、そのコースの景色を映し出す」）
// 走ったコースの中から見晴らしの良い所を選び、木より高い所から、ゆっくり動きながら順に映す。数値は [推]
const HOLD = 11, FADE = 0.9, FOV = 48; // 1か所を映す秒数、暗くする秒数、視野
export class Scenery {
  constructor(el, course, THREE) { this.el = el; this.course = course; this.focus = new THREE.Vector3(); this.on = false; this.veil = el.querySelector('i'); }
  // その場所で、木と近くの斜面より高い所にカメラを置き、道が遠くまで見える向きを選ぶ。点数 = 見える道の長さ＋見晴らし
  look(i) {
    const C = this.course, x = C.px[i], z = C.pz[i], y0 = C.py[i], tree = (a, b) => [0, 26, 15][C.vegAt(a, b)] || 6;
    let y = y0 + 22;
    for (let k = 0; k < 8; k++) for (const r of [12, 26]) { const a = x + Math.sin(k * Math.PI / 4) * r, b = z + Math.cos(k * Math.PI / 4) * r; y = Math.max(y, Math.min(y0 + 46, C.terrainRaw(a, b) + (C.data.pads ? 6 : tree(a, b)) + 3)); }
    for (const b of C.data.bld || []) for (let k = 2; k < b.length; k += 2) if (Math.hypot(b[k] - x, b[k + 1] - z) < 40) { y = Math.max(y, Math.min(y0 + 46, C.terrainRaw(b[k], b[k + 1]) + b[0] + 13)); break; } // 大きな屋根で前がふさがらないように
    let best = null;
    for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8, sx = Math.sin(a), sz = Math.cos(a), top = [];
      let open = 0, m = -9; // m = その向きで、手前の地面と木がどこまで視線をふさぐか
      for (const d of [40, 70, 110, 170, 260, 400, 600]) { const h = C.terrainRaw(x + sx * d, z + sz * d); m = Math.max(m, (h + (d < 200 ? 12 : 4) - y) / d); top.push([d, m]); if (m < -0.03) open++; }
      let road = 0;
      for (const w of [-1, 1]) for (let q = 15; q < 260; q += 6) {
        const j = i + w * q; if (j < 0 || j >= C.n || C.kind[j] === 2) continue;
        const dx = C.px[j] - x, dz = C.pz[j] - z, d = Math.hypot(dx, dz); if (d < 35 || d > 600 || (dx * sx + dz * sz) / d < 0.86) continue;
        const e = (C.py[j] - y) / d, near = top.filter((t) => t[0] < d * 0.8).pop(); if (!near || e > near[1] - 0.05) road++;
      }
      const s = open * 1.5 + Math.min(14, road); if (!best || s > best.s) best = { s, a };
    }
    return { i, x, y, z, a: best.a, s: best.s };
  }
  // 1つ目はゴールの近く、あとはコース全体から見晴らしの良い順。近すぎる所は選ばない
  plan(goal) {
    const C = this.course, N = C.lapN || C.n, L = [];
    for (let k = 0; k < 44; k++) { const i = Math.round((k + 0.5) / 44 * (N - 1)); if (C.kind[i] === 2 || C.shed?.[i]) continue; L.push(this.look(i)); }
    L.sort((p, q) => q.s - p.s);
    const near = (p, q, m) => Math.hypot(p.x - q.x, p.z - q.z) < m, g = { x: C.px[goal], z: C.pz[goal] }, out = [];
    const first = L.filter((p) => near(p, g, 700))[0]; if (first) out.push(first);
    for (const gap of [Math.min(700, N * 2 / 12), 60]) for (const p of L) if (out.length < 8 && !out.some((q) => near(p, q, gap))) out.push(p);
    return out;
  }
  open(goal) { this.spots ||= this.plan(goal); this.n = 0; this.t = 0; this.on = true; this.el.classList.add('open'); this.veil.style.opacity = 0; }
  close() { this.on = false; this.el.classList.remove('open'); }
  update(dt, camera) {
    this.t += dt; if (this.t > HOLD && this.spots.length > 1) { this.t = 0; this.n = (this.n + 1) % this.spots.length; }
    const p = this.spots[this.n], t = this.t, a = p.a + (t / HOLD - 0.5) * (this.n % 2 ? -0.3 : 0.3), sx = Math.sin(a), sz = Math.cos(a), P = camera.position;
    P.set(p.x - Math.sin(p.a) * (9 - t * 0.5), p.y, p.z - Math.cos(p.a) * (9 - t * 0.5));
    camera.up.set(0, 1, 0); camera.lookAt(P.x + sx, P.y - 0.11, P.z + sz); camera.fov = FOV; camera.clearViewOffset(); camera.updateProjectionMatrix();
    const f = Math.min(1, t / FADE, this.spots.length > 1 ? (HOLD - t) / FADE : 1); // 切り替わりは一度暗くする
    this.veil.style.opacity = (1 - Math.max(0, f)).toFixed(2);
    this.focus.set(p.x + sx * 40, this.course.py[p.i], p.z + sz * 40); // 影を作る中心
  }
}
