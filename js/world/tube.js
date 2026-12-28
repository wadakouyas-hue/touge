// トンネルの中では、出口・入口を通して見える物だけを描く（v0.145.1、iPhone だけ、yas 2026-12-28「長野自動車道の7000m付近から50fpsを下回って熱くなる」）
//   前は、壁の向こうで見えない山・反対側の車線・町も、毎コマ描いてから隠れていた。
//   隠すのは画面に描く時だけ（影は前のまま）。余裕：口は左右 3m・上下 2m 広く見る。カメラがトンネルの中に無い時は何も隠さない
import * as THREE from 'three';
const NEVER = ['地形', '遠くの山']; // トンネルの中には無い物
export class Tubes {
  constructor(course) {
    const c = this.c = course, L = this.list = []; this.on = -1;
    for (let i = 0, a = -1; i < c.n; i++) { if (c.kind[i] === 2 && a < 0) a = i; if (a >= 0 && (c.kind[i] !== 2 || i === c.n - 1)) { if (i - a > 20) L.push([a, i - 1]); a = -1; } }
    for (const B of c.bundles) for (const p of B.parts) {
      p.hide = false; if (p.tree || NEVER.includes(p.name)) { p.tube = null; continue; }
      const { min: m, max: M } = p.box; p.tube = L.map(([a, b]) => { for (let i = Math.max(0, a - 6); i <= Math.min(c.n - 1, b + 6); i += 2) if (c.px[i] > m.x - 9 && c.px[i] < M.x + 9 && c.pz[i] > m.z - 9 && c.pz[i] < M.z + 9 && c.py[i] > m.y - 11 && c.py[i] < M.y + 4) return true; return false; });
    }
  }
  // カメラが入っているトンネルの番号。無ければ -1
  inside(cam) {
    const c = this.c; for (let k = 0; k < this.list.length; k++) { const [a, b] = this.list[k]; for (let i = a; i <= b; i += 2) if (Math.hypot(c.px[i] - cam.x, c.pz[i] - cam.z) < c.hw[i] + 0.4 && cam.y > c.py[i] && cam.y < c.py[i] + 4.6) return k; } return -1;
  }
  // 口を通して見える範囲を、面で囲む（口の面の向こう側＋左右上下の4つの面）
  mouth(cam, i, out) {
    const c = this.c, y = c.yawAt(i) + (out > 0 ? 0 : Math.PI), f = new THREE.Vector3(-Math.sin(y), 0, -Math.cos(y)), r = new THREE.Vector3(Math.cos(y), 0, -Math.sin(y)), o = new THREE.Vector3(c.px[i], c.py[i], c.pz[i]), W = c.hw[i] + 5.5;
    const P = [new THREE.Plane().setFromNormalAndCoplanarPoint(f, o.clone().addScaledVector(f, -8))], q = [[-W, -3], [W, -3], [W, 11], [-W, 11]].map(([x, h]) => o.clone().addScaledVector(r, x).add(new THREE.Vector3(0, h, 0)));
    if (f.dot(o) - f.dot(cam) > 25) { const mid = q[0].clone().add(q[2]).multiplyScalar(0.5); for (let k = 0; k < 4; k++) { const p = new THREE.Plane().setFromCoplanarPoints(cam, q[k], q[(k + 1) % 4]); if (p.distanceToPoint(mid) < 0) p.negate(); P.push(p); } } // 口に近い時は、向こう側の全部
    return P;
  }
  update(cam) {
    const k = this.inside(cam); if (k < 0 && this.on < 0) return; this.on = k;
    const [a, b] = this.list[k] || [], M = k < 0 ? null : [this.mouth(cam, a, -1), this.mouth(cam, b, 1)];
    const hit = (P, B, j) => { for (const { normal: N, constant: d } of P) if (N.x * B[j] + N.y * B[j + 1] + N.z * B[j + 2] + d + Math.abs(N.x) * B[j + 3] + Math.abs(N.y) * B[j + 4] + Math.abs(N.z) * B[j + 5] < 0) return false; return true; };
    for (const B of this.c.bundles) B.parts.forEach((p, i) => { p.hide = !!M && !(p.tube && p.tube[k]) && !hit(M[0], B.B, i * 6) && !hit(M[1], B.B, i * 6); });
  }
}
