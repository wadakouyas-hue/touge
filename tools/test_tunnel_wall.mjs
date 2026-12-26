// トンネルの壁の当たり：全トンネルの口と中で、左右の壁へ斜めに当てる。壁の外へ抜けないこと・転ばないこと
// 使い方: node tools/test_tunnel_wall.mjs [車のid]
import { loadCourse } from './load_course.mjs';
const { Course } = await import('../js/world/course.js');
const { tunnelRuns } = await import('../js/world/tunnels.js');
const { Vehicle } = await import('../js/car/vehicle.js');
const { CARS } = await import('../js/car/cars.js');
let bad = 0;
for (const f of ['course', 'kinasa', 'azusa', 'obasute', 'obasute_up']) {
  const c = new Course(loadCourse(f)), spec = CARS.find((s) => s.id === (process.argv[2] || 'ep3')) || CARS[0];
  for (const r of tunnelRuns(c)) for (const [where, i0, dir] of [['入口', r.a - 14, 1], ['出口', r.b + 14, -1], ['中', (r.a + r.b) >> 1, 1]]) for (const sg of [-1, 1]) {
    if (i0 > c.n - 3) continue; // 道のデータがトンネルの中で終わる所（梓川の奈川渡トンネル）は出口が無い
    const car = new Vehicle(spec, c), yaw = c.yawAt(i0) + (dir < 0 ? Math.PI : 0) - sg * 0.12; car.place(c.px[i0], c.pz[i0], yaw);
    for (let t = 0; t < 400; t++) (car.input.throttle = 0, car.input.brake = 1, car.input.steer = 0, car.step(0.002));
    car.vel.set(-Math.sin(yaw) * 20, 0, -Math.cos(yaw) * 20); for (const w of car.wheels) w.omega = 20 / 0.31;
    const h = { _ri: i0 }; let out = 0, up = 1;
    for (let t = 0; t < 2000; t++) { (car.input.throttle = 0.2, car.input.brake = 0, car.input.steer = 0, car.step(0.002)); if (t % 10) continue; const q = c.nearestRoad(car.pos.x, car.pos.z, h, car.pos.y); if (q && q.kind === 2) out = Math.max(out, q.d - q.hw); up = Math.min(up, 1 - 2 * (car.quat.x ** 2 + car.quat.z ** 2)); }
    const ok = out < 0.9 && up > 0.7; if (!ok) { bad++; console.log('NG', r.name, where, sg < 0 ? '左' : '右', '重心のはみ出し', out.toFixed(2), '傾き', up.toFixed(2)); }
  }
  console.log(f, '完了');
}
console.log(bad ? `NG ${bad}件` : 'OK'); process.exit(bad ? 1 : 0);
