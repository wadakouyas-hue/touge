// 動物（js/world/wildlife.js）の確認：出る場所と割合の決まり、逃げる動物に車が触れないこと、飛び出しがブレーキで止まれること
// 使い方: node tools/test_wildlife.mjs [コースのデータ名,…] [km]   （無指定は全コース、1コースの昼夜それぞれ 40km）
import * as THREE from '../vendor/three.module.js';
import { loadCourse } from './load_course.mjs';
import { Course } from '../js/world/course.js';
import { Wildlife, HIGH, TOWN } from '../js/world/wildlife.js';
import { ZOO, byId } from '../js/world/zoo.js';
import { shapeOf } from '../js/world/critters.js';
const names = process.argv[2] === 'where' ? [] : (process.argv[2] || 'course,togakushi,zenkoji,gunsai_b,kinasa,nana,sanada,venus,usui,azusa,shibu,norikura,obasute,mwave_gymkhana').split(','), KM = +(process.argv[3] || 40);
const SEASONS = ['spring', 'summer', 'autumn', 'winter'], all = {}; let bad = 0; const ng = (ok, t) => { if (!ok) { bad++; console.log('  NG', t); } };
for (const name of names) {
  const c = new Course(loadCourse(name)), scene = new THREE.Scene();
  for (const night of [false, true]) {
    const w = new Wildlife(c, scene), cnt = {}, seen = new Set(); let dash = 0, hits = 0, fled = 0, gap = 9, worst = 0, km = 0, ms = 0;
    const car = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), quat: new THREE.Quaternion(), speed: 0, hullPts: [{ x: -0.87, z: -2.1 }, { x: 0.87, z: 2.1 }] };
    const wl = c.length - 20; let s = 30, sp = 10, brake = false; const dt = 1 / 30, hint = {};
    while (km < KM) {
      // 速さは 30〜120km/h を順に変える。飛び出しを見たら 0.7秒後に 6m/s² で減速する（守る運転）を半分の回で行う
      const V = [8.3, 14, 20, 27, 33][Math.floor(km / 1.5) % 5], careful = Math.floor(km / 3) % 2 === 0;
      const d0 = w.list.find((e) => e.m === 1 && e.t1 !== null && (car.pos.x - e.x) ** 2 + (car.pos.z - e.z) ** 2 < 130 ** 2 && w.t - e.t1 > 0.7 && w.t - e.t1 < 6);
      sp = careful && d0 ? Math.max(0.5, sp - 6 * dt) : Math.min(V, sp + 3 * dt); if (sp > V) sp = V;
      s += sp * dt; km += sp * dt / 1000; if (s > wl) { s = 30; w.reset(); } const season = SEASONS[Math.floor(km / 5) % 4], rain = Math.floor(km) % 5 === 4 && season !== 'winter';
      const i = Math.min(c.n - 3, c.idxAtS(s)), t = (s - c.s[i]) / Math.max(1e-3, c.s[i + 1] - c.s[i]), yaw = c.yawAt(i), lat = Math.sin(s / 90) * (c.hw[i] - 1);
      const [ax, az] = w.at(i, lat), [bx, bz] = w.at(i + 1, lat); car.pos.set(ax + (bx - ax) * t, c.py[i] + 0.5, az + (bz - az) * t); car.quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw); car.speed = sp; car.vel.set(-Math.sin(yaw) * sp, 0, -Math.cos(yaw) * sp);
      const q = performance.now(), hit = w.update(dt, car, c.nearestRoad(car.pos.x, car.pos.z, hint, car.pos.y), w.t, night, { season, rain, calm: !rain }); w.draw(w.list, w.t, car.pos); ms += performance.now() - q;
      if (hit) { hits++; ng(!careful || !w.list.some((e) => e.m === 1 && e.th === w.t), `${name} 守る運転でも飛び出しに当たった（${(sp * 3.6).toFixed(0)}km/h）`); }
      for (const e of w.list) {
        if (!seen.has(e)) { // 出る決まり
          seen.add(e); const k = e.sp, r = c.nearestRoad(e.x, e.z, null, e.y), y = r ? c.py[r.i] : e.y, town = r ? Math.max(...[-6, -3, 0, 3, 6].map((d) => { const j = Math.max(0, Math.min(c.n - 1, r.i + d)); return c.townAt(c.px[j], c.pz[j]); })) : 0; cnt[k] = (cnt[k] || 0) + 1; all[k] = (all[k] || 0) + 1; if (e.m === 1) dash++;
          if (byId[k].at.startsWith('夜')) ng(night, `${name} ${k} が昼に出た`); if (/^(晴れや曇りの)?昼・|^(春|夏|秋|冬)[^・]*の昼/.test(byId[k].at)) ng(!night, `${name} ${k} が夜に出た`);
          if (['stag', 'doe', 'rabbit', 'fawn'].includes(k)) ng(y > HIGH - 15, `${name} ${k} 標高 ${y.toFixed(0)}`);
          if (/^cat|calico/.test(k)) ng(town >= TOWN * 0.4, `${name} 猫 建物 ${town}`);
          if (['swan', 'redstart'].includes(k)) ng(season === 'winter', `${name} ${k} が ${season} に出た`); if ((['bear', 'badger', 'snake', 'frog', 'bat', 'cow', 'sheep', 'goat', 'lizard', 'newt', 'crab', 'snail', 'toad'].includes(k) || shapeOf(byId[k].k, 0).bug)) ng(season !== 'winter', `${name} ${k} が冬に出た`);
          if (e.m === 0 && byId[k].m === 'wander' || e.m === 7) for (let i = 0; i < e.n; i++) { const g = w.ground(e, i, 0), q = c.nearestRoad(g.x, g.z, null, e.y); ng(!q || q.d > c.hw[q.i] - 0.1, `${name} ${k} が道の上にいる`); }
          if (e.m < 3 && r) ng(c.kind[r.i] === 0, `${name} ${k} 橋・トンネルに出た`);
        }
        if (['flee', 'wander'].includes(byId[e.sp].m)) { // 車体との間
          const g = w.ground(e, 0, w.t - e.t0), dx = g.x - car.pos.x, dz = g.z - car.pos.z, cx = dx * Math.cos(yaw) - dz * Math.sin(yaw), cz = dx * Math.sin(yaw) + dz * Math.cos(yaw), D = Math.hypot(Math.max(0, Math.abs(cx) - 0.87), Math.max(0, Math.abs(cz) - 2.1));
          if (D < gap) { gap = D; worst = sp; } if (e.t1 !== null) fled++;
        }
      }
      ng(w.nv < 6000, '点が多すぎる');
    }
    const tot = Object.values(cnt).reduce((a, b) => a + b, 0); if (gap < 9) ng(gap > 0.15, `${name} 逃げる動物との間 ${gap.toFixed(2)}m（${(worst * 3.6).toFixed(0)}km/h）`);
    console.log(`${name} ${night ? '夜' : '昼'} ${tot ? (KM / tot).toFixed(2) + 'kmに1回' : '出ない'} ${Object.keys(cnt).length}種類 飛び出し ${dash}・接触 ${hits} 逃げる動物との最小の間 ${gap < 9 ? gap.toFixed(2) + 'm' : '-'} 計算 ${(ms / (KM * 1000) * 20 / 30).toFixed(3)}ms/コマ`);
  }
}
// 出られる場所が1つも無い種類が無いか（まれな種類は 40km では出ないことがあるので、決まりの方を調べる）
if (!process.argv[2] || process.argv[2] === 'where') { const can = {}; for (const name of ['course', 'togakushi', 'zenkoji', 'gunsai_b', 'kinasa', 'nana', 'sanada', 'venus', 'usui', 'azusa', 'shibu', 'norikura', 'obasute']) { const c = new Course(loadCourse(name)), w = new Wildlife(c, new THREE.Scene()); for (let i = 5; i < c.n - 5; i += 60) for (const season of SEASONS) for (const night of [false, true]) for (const rain of [false, true]) { const E = w.env(i, night, { season, rain, calm: !rain }); for (const q of ZOO) if (+q.w(E) > 0) (can[q.id] ||= new Set()).add(name); } }
  for (const q of ZOO) ng(can[q.id], `${q.name} は出られる場所が無い`); console.log('コースが少ない種類', ZOO.filter((q) => can[q.id]?.size < 3).map((q) => `${q.name}(${[...can[q.id]]})`).join(' ')); if (process.argv[2]) process.exit(); }
console.log('出た回数', ZOO.map((q) => `${q.name}${all[q.id] || 0}`).join(' '));
// 飛び出しだけを何度も起こす：0.7秒後に 6m/s² で踏めば止まれるか、踏まなければ当たることがあるか。最後に、リプレイの記録から同じ姿になるか
{
  const c = new Course(loadCourse('togakushi')), R = { careful: [0, 0], none: [0, 0] }; let made = 0;
  for (const mode of ['careful', 'none']) for (const kmh of [30, 50, 70, 90, 110]) for (let k = 0; k < 40; k++) {
    const w = new Wildlife(c, new THREE.Scene()), car = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), quat: new THREE.Quaternion(), speed: 0, hullPts: [{ x: -0.87, z: -2.1 }, { x: 0.87, z: 2.1 }] }, hint = {};
    let s = 200 + k * 260, sp = kmh / 3.6; const at = () => { const i = c.idxAtS(s), t = (s - c.s[i]) / (c.s[i + 1] - c.s[i]), yaw = c.yawAt(i), [ax, az] = w.at(i, -1.4), [bx, bz] = w.at(i + 1, -1.4); car.pos.set(ax + (bx - ax) * t, c.py[i] + 0.5, az + (bz - az) * t); car.quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw); car.speed = sp; car.vel.set(-Math.sin(yaw) * sp, 0, -Math.cos(yaw) * sp); return c.nearestRoad(car.pos.x, car.pos.z, hint, car.pos.y); };
    w.left = 1e9; if (!w.make(k % 2 ? (k % 4 > 1 ? 'stag' : 'doe') : 'tanuki', at(), true, { dash: true, m: 135 }) || w.list[0].m !== 1) continue;
    const e = w.list[0]; made++; let hit = false; for (let n = 0; n < 900 && !hit && e.te === null; n++) { if (mode === 'careful' && e.t1 !== null && w.t - e.t1 > 0.7) sp = w.t - e.t1 > 7 ? 5 : Math.max(0, sp - 0.2); s += sp / 30; hit = !!w.update(1 / 30, car, at(), w.t, true, {}); }
    R[mode][0]++; if (hit) R[mode][1]++;
    if (k === 0) { const a = JSON.parse(JSON.stringify(w.log())); for (const T of [0.5, 2, 4]) { const p = w.ground(e, 0, T), q = w.ground(a[0], 0, T); ng(Math.hypot(p.x - q.x, p.z - q.z) < 0.02, 'リプレイの記録で場所が変わる'); } }
  }
  console.log(`飛び出し ${made}回：0.7秒後にブレーキ → 接触 ${R.careful[1]}/${R.careful[0]}、踏まない → 接触 ${R.none[1]}/${R.none[0]}`); ng(R.careful[1] === 0, 'ブレーキを踏んでも止まれない'); ng(R.none[1] > 0, '踏まなくても一度も当たらない');
}
console.log(bad ? `NG ${bad}件` : '全部OK');
