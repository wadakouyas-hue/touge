// 路面の荒れの強さ：自動運転で走った時の上下の揺れ（G）、車輪が浮いた時間の割合、フェンスの長さ
import fs from 'fs';
import { Vehicle } from '../js/car/vehicle.js';
import { carById } from '../js/car/cars.js';
import { Course } from '../js/world/course.js';
const f = process.argv[2] || 'gunsai_b', rev = process.argv[3] === 'rev', car0 = process.argv[4] || 'ep3';
const d = JSON.parse(fs.readFileSync(`data/${f}.json`)); d.terrain.h = Float32Array.from(d.terrain.h);
const c = new Course(d); c.setReverse(rev); const D = rev ? -1 : 1;
const v = new Vehicle(carById(car0), c); v.place(c.px[c.spawnIdx], c.pz[c.spawnIdx], c.runYawAt(c.spawnIdx));
const cl = (i) => Math.max(0, Math.min(c.n - 1, i)), rh = {}; let t = 0, n = 0, sq = 0, air = 0, all4 = 0, resets = 0, vmax = 0, bott = 0; const gs = [];
let vy = 0;
for (let k = 0; k < 500 * 300; k++) {
  if (k % 10 === 0) {
    const r = c.nearestRoad(v.pos.x, v.pos.z, rh, v.pos.y); if (!r) { console.log('道を見失った', t); break; }
    if (rev ? r.i <= c.lineFinish : r.i >= c.lineFinish) break;
    const L = cl(r.i + D * (4 + Math.round(v.speed * 0.3))), yaw = Math.atan2(-(c.px[L] - v.pos.x), -(c.pz[L] - v.pos.z)), q = v.quat;
    let dy = yaw - Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x ** 2 + q.y ** 2)); while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
    v.input.steer = Math.max(-1, Math.min(1, -dy * 2.2 - D * r.lat * 0.05));
    let tg = 30; for (let m = 0; m < 45; m++) { const R = 1 / Math.max(1e-3, Math.abs(c.curv[cl(r.i + D * m)])); tg = Math.min(tg, Math.sqrt(0.6 * 9.81 * R + 2 * 4 * m * 2)); }
    v.input.throttle = v.speed < tg ? 0.9 : 0; v.input.brake = v.speed > tg + 2 ? 0.5 : 0;
    if (r.d > r.hw + 3) { resets++; console.log('  外れた i', r.i, (v.speed * 3.6).toFixed(0) + 'km/h', 'R', (1 / Math.abs(c.curv[r.i])).toFixed(0)); const j = Math.max(2, Math.min(c.n - 3, r.i - 2 * D)); v.place(c.px[j], c.pz[j], c.runYawAt(j)); rh._ri = j; }
    if (t > 3) { const g = (v.vel.y - vy) / 0.02 / 9.81; sq += g * g; n++; gs.push(Math.abs(g)); const up = v.wheels.filter((w) => !w.contact).length; if (up) air++; if (up === 4) all4++; vmax = Math.max(vmax, v.speed); }
    vy = v.vel.y;
  }
  v.step(1 / 500); t += 1 / 500;
}
gs.sort((a, b) => a - b);
let hz = 0; for (let i = 1; i < c.n; i++) hz = Math.max(hz, Math.abs((c.py[i] - c.py[i - 1]) / (c.s[i] - c.s[i - 1])));
console.log(f, rev ? '逆' : '順', car0, 'タイム', t.toFixed(0), '最高', (vmax * 3.6).toFixed(0), '上下G 平均', Math.sqrt(sq / n).toFixed(2), '99%', gs[Math.floor(gs.length * 0.99)].toFixed(2), 'どれか浮く', (air / n * 100).toFixed(1) + '%', '全部浮く', (all4 / n * 100).toFixed(2) + '%', '外れ', resets, '最大勾配', (hz * 100).toFixed(1) + '%', 'フェンス%', c.fence ? c.fence.map((a) => (a.reduce((x, y) => x + y, 0) / c.n * 100).toFixed(0)).join('/') : '-', 'レール%', c.rail.map((a) => (a.reduce((x, y) => x + y, 0) / c.n * 100).toFixed(0)).join('/'));
