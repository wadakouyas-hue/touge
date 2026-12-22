// 周回の計測の確認：コースに沿って s を進め、周回の区切りとゴールが正しく出るか
import fs from 'fs';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { Course } = await import('../js/world/course.js');
const { TimeAttack } = await import('../js/game/timeattack.js');
const d = JSON.parse(fs.readFileSync('data/zenkoji.json')); d.terrain.h = Float32Array.from(d.terrain.h);
const c = new Course(d); const REV = !!process.env.REV; c.setReverse(REV); // REV=1 で逆走
const ta = new TimeAttack(c, 'test', 3);
const car = { pos: { x: 0, y: 0, z: 0 }, quat: { x: 0, y: 0, z: 0, w: 1 }, spec: { cgHeight: 0.5 } };
const hint = { _ri: c.spawnIdx }; let i = c.spawnIdx, t = 0; const msgs = [];
for (let step = 0; step < 20000 && ta.state !== 'finished'; step++) {
  i += REV ? -1 : 1; if (i >= c.lapN) i = 0; if (i < 0) i = c.lapN - 1;
  const r = c.nearestRoad(c.px[i] + 0.2, c.pz[i] + 0.1, hint, c.py[i]);
  ta.update(0.1, car, r); t += 0.1;
  if (ta.messageT > 0 && msgs[msgs.length - 1] !== ta.message) msgs.push(ta.message);
}
console.log('lapLen', c.lapLen.toFixed(1), 'state', ta.state, 'time', ta.time.toFixed(1), 'splits', ta.splits.map((v) => v.toFixed(1)));
console.log(msgs.join(' | '));
