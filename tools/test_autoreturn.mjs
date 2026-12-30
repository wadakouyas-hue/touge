// 自動復帰の確認：全コース・両向きで ①道の上と路肩では戻らない ②端から外れたら約1秒で、最後にいた所へ戻る ③離れた区間へ飛び移っても元の所へ戻る
import { loadCourse } from './load_course.mjs';
const { Course } = await import('../js/world/course.js');
const { AutoReturn } = await import('../js/game/autoreturn.js');
let bad = 0;
for (const f of ['course', 'togakushi', 'kinasa', 'nana', 'sanada', 'venus', 'usui', 'azusa', 'shibu', 'norikura', 'obasute', 'obasute_up', 'zenkoji', 'gunsai_b']) {
  if (process.argv[2] && !process.argv[2].split(',').includes(f)) continue;
  const d = loadCourse(f);
  const c = new Course(d);
  for (const rev of d.highway ? [false] : [false, true]) { // 高速道路は車線ごとに別のデータ
    c.setReverse(rev);
    const D = rev ? -1 : 1, N = c.loop ? c.lapN : c.n, at = (i) => (c.loop ? ((i % N) + N) % N : i);
    const q = { x: 0, y: 0, z: 0, w: 1 }, a = new AutoReturn(c), h = { _ri: c.spawnIdx }; let falseHit = 0, off = 0, offBad = 0, maxT = 0;
    const put = (i, lat) => { const j = at(i), k = Math.min(c.n - 1, j + 1), dx = c.px[k] - c.px[j], dz = c.pz[k] - c.pz[j], L = Math.hypot(dx, dz) || 1; return { x: c.px[j] - dz / L * lat, y: c.py[j] + 0.4, z: c.pz[j] + dx / L * lat }; };
    const go = (pos, dt) => a.update(dt, { pos, quat: q, speed: 20 }, c.nearestRoad(pos.x, pos.z, h, pos.y));
    const steps = c.loop ? N * 2 : (rev ? c.spawnIdx : N - c.spawnIdx) - 30; // 道のデータの端まで（助走の長さはコースごとに違う）
    let i = c.spawnIdx;
    for (let s = 0; s < steps; s++) { // ① 路肩の外 3m までふらつきながら1区間ずつ
      i = at(i + D); if (go(put(i, Math.sin(s / 9) * (c.hw[i] + 3)), 0.05) !== null) falseHit++;
    }
    for (let t = 60; t < N - 60; t += 97) for (const sg of [-1, 1]) { // ② 横へ 20m/s で出ていく
      a.reset(null); h._ri = t; go(put(t, 0), 0.02); let back = null, T = 0, outT = null;
      for (let lat = 0; back === null && T < 6; T += 0.02) { lat += 0.4; const p = put(t, sg * lat); p.y -= Math.max(0, lat - c.hw[t]) * 0.3; if (lat > c.hw[t] + 10 && outT === null) outT = T; back = go(p, 0.02); }
      off++; if (back === null || a.gap(back, t) > 45) { offBad++; console.log('  失敗', f, '測点', Math.round((t - c.startIdx) * 2), sg < 0 ? '左' : '右', '道幅の半分', c.hw[t].toFixed(1), '戻り先', back, '元', t); } else maxT = Math.max(maxT, T - (outT ?? T));
    }
    // ③ 200m 以上先の区間へ 1フレームで 40m ずつ近づいて飛び移る代わりに、道の情報だけ別の区間にする
    a.reset(null); const p = put(300, 0), r = c.nearestRoad(p.x, p.z, { _ri: 300 }, p.y); a.update(0.02, { pos: p, quat: q, speed: 20 }, r);
    let sk = null; for (let k = 0; k < 80 && sk === null; k++) sk = a.update(0.02, { pos: p, quat: q, speed: 20 }, { ...r, i: 500 });
    // ④ 裏返し
    a.reset(null); let ro = null, k = 0; for (; k < 200 && ro === null; k++) ro = a.update(0.02, { pos: p, quat: { x: 0, y: 0, z: 1, w: 0 }, speed: 0 }, r);
    const ok = !falseHit && !offBad && sk === r.i && ro === r.i; if (!ok) bad++;
    console.log(ok ? 'OK' : 'NG', f, rev ? '逆' : '順', '誤作動', falseHit, '外れ', off, '失敗', offBad, '最長', maxT.toFixed(2) + 's', '飛び移り', sk, '裏返し', (k * 0.02).toFixed(1) + 's');
  }
}
process.exit(bad ? 1 : 0);
