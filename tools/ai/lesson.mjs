// 走り方のレクチャー（v0.61）の教材を作る：学習済みの黒い CR-X の走り（群サイB 順走）を同じ物理でもう一度走らせ、
// リプレイと同じ並び（1秒30回、ペダル・ハンドル・車輪4本の荷重とグリップ入り）で data/lesson/ に書き出す
//   node tools/ai/lesson.mjs /mnt/project-files/レースゲーム/AIの走り_CR-X_v0.52/gunsai_b-r.json
//   学習中の車に残るわずかな状態の差で、0.1秒までは学習の記録とずれる
//   物理・コース・CR-X の諸元を変えて AI の走りを作り直したら、これも作り直す（js/game/lesson.js の場面の時刻も node tools/test_lesson.mjs で確かめる）
import fs from 'fs';
import { makeCourse, makeCar, makeTrack, raceLine, speedPlan, run, P0 } from './driver.mjs';
import { Recorder } from '../../js/game/replay.js';
const L = JSON.parse(fs.readFileSync(process.argv[2])), c = makeCourse('gunsai_b', true), car = makeCar(c, L.fit), P = { ...P0, ...L.P };
const T = raceLine(makeTrack(c, 1, P.mar, P.gap)), m = new Float64Array(T.n), mb = new Float64Array(T.n);
// 区間の分け方は保存されていないので、learn.mjs と同じ式で作り直す（予定の速さが山になる所で切る）
if (!L.cut) {
  const T0 = raceLine(makeTrack(c, 1, P0.mar, P0.gap)), n = T0.n, f = new Float64Array(n).fill(0.8), v0 = speedPlan(T0, car, f, f, P0.acc), cut = [0];
  for (let k = 3; k < n - 3; k++) if (v0[k] >= v0[k - 1] && v0[k] > v0[k + 1] && k - cut.at(-1) >= 15) { let lo = 1e9; for (let j = cut.at(-1); j < k; j++) lo = Math.min(lo, v0[j]); if (lo < v0[k] - 0.7) cut.push(k); }
  cut.push(n - 1); L.cut = cut; if (cut.length !== L.use.length + 1) { console.log('区間の数が違う', cut.length - 1, L.use.length); process.exit(1); }
}
L.use.forEach((u, i) => { for (let k = L.cut[i]; k <= L.cut[i + 1]; k++) { m[k] = u[0]; mb[k] = u[1]; } });
const rec = new Recorder(); let ta = null, base = null; rec.start();
// 計測の始まりを 0 秒にする（助走はマイナス）。先に一度走って、始まる時刻を調べる
const R0 = run(T, car, speedPlan(T, car, m, mb, P.acc), { P, corr: L.corrUse });
const t0 = R0.t - R0.total; rec.nextT = -99;
const car2 = makeCar(c, L.fit), R = run(T, car2, speedPlan(T, car2, m, mb, P.acc), { P, corr: L.corrUse, trace: (q) => rec.capture(q.t - t0, car2, car2.input.steer * car2.spec.steeringLockDeg) });
console.log('走り直し', R.total.toFixed(3), '秒 / 学習の記録', L.total.toFixed(3), '秒', R.ok ? '完走' : R.why, '記録', rec.n);
if (!R.ok || Math.abs(R.total - L.total) > 0.1) process.exit(1);
fs.mkdirSync('data/lesson', { recursive: true });
const rep = rec.take({}), b = Buffer.from(rep.data.buffer, rep.data.byteOffset, rep.data.byteLength);
fs.writeFileSync('data/lesson/gunsai_b.bin', b);
// 走った線（道の中での左右）はレクチャーの線の表示に使う
fs.writeFileSync('data/lesson/gunsai_b.json', JSON.stringify({ course: 'gunsai_b', car: 'crx_ef8', time: +R.total.toFixed(3), h: car2.spec.cgHeight, fit: L.fit, stride: rep.stride, n: rep.n }));
console.log('書き出し', b.length / 1024 | 0, 'KB');
