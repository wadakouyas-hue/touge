// リプレイの道ばたのカメラ（v0.54、yas「構造物や木が邪魔で見えないことが多い」）
// 道の近くにある物（地形・建物・木・ガードレールなど）の面を集めておき、カメラから車までの間に何も無い場所だけに置く。
// 1つのカメラで車が見え続ける間はそのまま、隠れる手前で次のカメラに替える。どこからも見えない所は、車の後ろからの視点にする
import * as THREE from '../../vendor/three.module.js';

const CELL = 6, REACH = 34, STEP = 6; // 面を分けるマス(m)、道からこの距離までの物を見る(m)、見えるか確かめる間隔(m)
const key = (a, b) => (a + 5000) * 20000 + b + 5000;

// 道の近くの面を集めて、マスごとに分ける
class Sight {
  constructor(course) {
    const near = new Set(), r = Math.ceil(REACH / CELL);
    for (let i = 0; i < course.n; i += 2) {
      const cx = Math.floor(course.px[i] / CELL), cz = Math.floor(course.pz[i] / CELL);
      if (near.has(-key(cx, cz))) continue; near.add(-key(cx, cz)); // 同じマスは2度やらない
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) near.add(key(cx + a, cz + b));
    }
    this.v = new Float32Array(9 * 200000); this.n = 0; this.cells = new Map(); this.near = near;
    const skip = new Set(), trees = [];
    for (const { lo, hi } of course.treeCells || []) { skip.add(lo); if (hi) { skip.add(hi[0]); skip.add(hi[1]); trees.push(...hi); } }
    for (const t of course.treeSupers || []) skip.add(t.m);
    course.group.updateMatrixWorld(true); for (const c of course.lightCells || []) c.m.visible = true; for (const c of course.plainCells || []) c.visible = true; // iPhone で遠い・山の陰で隠していた物も数える（次のコマで戻る）
    course.detailAt = null;
    course.group.traverseVisible((o) => { if (o.isMesh && !skip.has(o) && !o.farTrees) this.addMesh(o); });
    for (const o of trees) this.addMesh(o); // 木は近くで見た時の形（幹と葉）で調べる
    this.area = near; this.near = null;
  }
  addMesh(o) {
    const mats = [].concat(o.material); if (mats.every((m) => m.visible === false)) return; // 金網や波板の屋根のような、すけて見える物も邪魔になるので数える
    const g = o.geometry, p = g.attributes.position; if (!p) return;
    const idx = g.index, cnt = idx ? idx.count : p.count, m = new THREE.Matrix4(), t = new Float64Array(p.count * 3), N = o.isInstancedMesh ? o.count : 1;
    for (let k = 0; k < N; k++) {
      if (o.isInstancedMesh) {
        o.getMatrixAt(k, m); m.premultiply(o.matrixWorld);
        if (!this.near.has(key(Math.floor(m.elements[12] / CELL), Math.floor(m.elements[14] / CELL)))) continue;
      } else m.copy(o.matrixWorld);
      const e = m.elements;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        t[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; t[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; t[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      }
      for (let i = 0; i < cnt; i += 3) this.addTri(t, (idx ? idx.getX(i) : i) * 3, (idx ? idx.getX(i + 1) : i + 1) * 3, (idx ? idx.getX(i + 2) : i + 2) * 3);
    }
  }
  addTri(t, a, b, c) {
    const x0 = Math.floor(Math.min(t[a], t[b], t[c]) / CELL), x1 = Math.floor(Math.max(t[a], t[b], t[c]) / CELL);
    const z0 = Math.floor(Math.min(t[a + 2], t[b + 2], t[c + 2]) / CELL), z1 = Math.floor(Math.max(t[a + 2], t[b + 2], t[c + 2]) / CELL);
    if ((x1 - x0) * (z1 - z0) > 900) return; // 遠くの山などの大きな面
    let id = -1;
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const k = key(x, z); if (!this.near.has(k)) continue;
      if (id < 0) {
        id = this.n++;
        if (this.n * 9 > this.v.length) { const v = new Float32Array(this.v.length * 2); v.set(this.v); this.v = v; }
        this.v.set([t[a], t[a + 1], t[a + 2], t[b], t[b + 1], t[b + 2], t[c], t[c + 1], t[c + 2]], id * 9);
      }
      const L = this.cells.get(k); if (L) L.push(id); else this.cells.set(k, [id]);
    }
  }
  covers(x, z) { return this.area.has(key(Math.floor(x / CELL), Math.floor(z / CELL))); } // 面を集めた範囲（道の近く）か
  // a から b まで、間に何も無ければ true
  clear(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    let cx = Math.floor(ax / CELL), cz = Math.floor(az / CELL); const ex = Math.floor(bx / CELL), ez = Math.floor(bz / CELL);
    const sx = Math.sign(dx), sz = Math.sign(dz), tx = dx ? CELL / Math.abs(dx) : Infinity, tz = dz ? CELL / Math.abs(dz) : Infinity;
    let mx = dx ? ((sx > 0 ? cx + 1 : cx) * CELL - ax) / dx : Infinity, mz = dz ? ((sz > 0 ? cz + 1 : cz) * CELL - az) / dz : Infinity;
    for (let n = 0; n < 400; n++) {
      const L = this.cells.get(key(cx, cz));
      if (L) for (let q = 0; q < L.length; q++) if (this.hit(L[q] * 9, ax, ay, az, dx, dy, dz)) return false;
      if (cx === ex && cz === ez) break;
      if (mx < mz) { if (mx > 1) break; cx += sx; mx += tx; } else { if (mz > 1) break; cz += sz; mz += tz; }
    }
    return true;
  }
  hit(o, ax, ay, az, dx, dy, dz) {
    const v = this.v, x0 = v[o], y0 = v[o + 1], z0 = v[o + 2];
    const e1x = v[o + 3] - x0, e1y = v[o + 4] - y0, e1z = v[o + 5] - z0, e2x = v[o + 6] - x0, e2y = v[o + 7] - y0, e2z = v[o + 8] - z0;
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
    if (det > -1e-9 && det < 1e-9) return false;
    const inv = 1 / det, sx = ax - x0, sy = ay - y0, sz = az - z0, u = (sx * px + sy * py + sz * pz) * inv; if (u < 0 || u > 1) return false;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, w = (dx * qx + dy * qy + dz * qz) * inv; if (w < 0 || u + w > 1) return false;
    const t = (e2x * qx + e2y * qy + e2z * qz) * inv; return t > 0.005 && t < 0.99;
  }
}

const hash = (i) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };
// カメラの候補：道の端からの距離と高さ（m）。1つ目はトンネルなど、道の中にしか置けない所のため
const SPOTS = [[0.1, 2.4], [2.5, 1.7], [2.5, 3.2], [5, 2.4], [5, 5], [8, 3.5], [8, 7], [13, 6], [13, 11]];
const AHEAD = [14, 32, 52, 74], MAXD = 105, MINRUN = 24;

export class TrackCams {
  constructor(course) {
    this.course = course; this.L = course.loop ? course.lapLen : course.length;
    this.sight = new Sight(course); this.cams = []; this.end = 0; this.cur = null;
  }
  // 走る向きの距離 u の所の、道の点
  at(u) {
    const c = this.course, i = Math.max(0, Math.min(c.n - 2, c.idxAtS(c.runS(Math.max(0, Math.min(this.L - 0.01, u)))))), d = Math.hypot(c.px[i + 1] - c.px[i], c.pz[i + 1] - c.pz[i]) || 1;
    return { i, x: c.px[i], y: c.py[i], z: c.pz[i], rx: -(c.pz[i + 1] - c.pz[i]) / d, rz: (c.px[i + 1] - c.px[i]) / d, hw: c.hw[i] };
  }
  // カメラ (x,y,z) から、u の所を走る車が見えるか。車の幅と、道のどこを走るかの違いを、場所ごとに少しずつずらして見る
  sees(x, y, z, u) {
    const p = this.at(u), k = Math.round(u / STEP) % 3 - 1, o = k * p.hw * 0.5, px = p.x + p.rx * o, pz = p.z + p.rz * o;
    if (Math.hypot(px - x, pz - z) > MAXD) return false;
    return this.sight.clear(x, y, z, px, p.y + 0.75, pz) && this.sight.clear(x, y + 0.35, z, px, p.y + 1.25, pz);
  }
  // 次のカメラを1つ決める
  plan() {
    const from = this.end, n = this.cams.length; let best = null;
    for (const a of AHEAD) for (const [off, h] of SPOTS) for (const side of [-1, 1]) {
      const p = this.at(from + a), x = p.x + p.rx * side * (p.hw + off), z = p.z + p.rz * side * (p.hw + off);
      const y = Math.max(this.course.heightAt(x, z, null, p.y).h, p.y) + h;
      let u = from; while (u < from + 170 && this.sees(x, y, z, u)) u += STEP;
      const run = u - from; if (run < MINRUN) continue;
      // 長く見える所を選ぶ。低い位置・道の近く・前と反対側を少し優先し、同じような絵が続かないようにばらつかせる
      const score = Math.min(run, 130) - h * 2.2 - off * 0.8 + (n && this.cams[n - 1].side !== side ? 10 : 0) + hash(n * 31 + a * 7 + off * 3 + h) * 22 - (off < 1 ? 25 : 0);
      if (!best || score > best.score) best = { score, x, y, z, side, from, to: from + Math.min(run - STEP * 0.5, 150) };
    }
    if (!best) best = { chase: true, side: 0, from, to: from + 18 };
    const last = this.cams[n - 1];
    if (best.chase && last?.chase) last.to = best.to; else this.cams.push(best);
    this.end = best.to;
  }
  // 車の位置 s（道のデータの距離）に合うカメラ
  pick(s) {
    if (this.course.loop && s >= this.L) s -= this.L;
    const u = Math.max(0, Math.min(this.L - 0.1, this.course.runS(s)));
    while (this.end <= u) this.plan();
    const c = this.cur; if (c && c.from <= u && u < c.to) return c;
    return this.cur = this.cams.find((q) => u < q.to);
  }
  // 手が空いた時に、この先の分を少しずつ決めておく
  ahead(s) { if (this.end < this.L && this.end < this.course.runS(s) + 600) this.plan(); }
}
