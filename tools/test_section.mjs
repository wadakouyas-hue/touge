// 区間アタックの確認：全コース・両向き・いくつかの区間で、助走 → スタート → ゴールの計測と、線の測点・記録のキーが正しいか
import fs from 'fs';
globalThis.localStorage = { m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = v; }, removeItem(k) { delete this.m[k]; } };
const { Course } = await import('../js/world/course.js'); const { TimeAttack } = await import('../js/game/timeattack.js');
let ng = 0;
for (const f of ['course', 'togakushi', 'kinasa', 'nana', 'sanada', 'zenkoji', 'gunsai_a', 'gunsai_b']) {
  const d = JSON.parse(fs.readFileSync(`data/${f}.json`)); d.terrain.h = Float32Array.from(d.terrain.h); const c = new Course(d), flip = f === 'gunsai_b';
  for (const user of [false, true]) {
    const M = Math.floor(f === 'zenkoji' ? 1800 : 1e9), base = () => { c.section = null; c.setReverse(user !== flip); c.setStations(flip); };
    base(); const mx = Math.min(M, Math.floor(c.ptMax / 50) * 50), full = [c.lineStart, c.lineFinish];
    for (const [a, b] of [[0, 200], [0, 600], [400, 1000], [Math.round(mx / 100) * 50, Math.round(mx / 100) * 50 + 300], [mx - 700, mx], [0, mx], [500, 600]]) {
      base(); c.setSection(a, b); const bad = [];
      if (b - a < 200) { if (c.section || c.lineStart !== full[0]) bad.push('短い区間が無視されない'); }
      else {
        const p = [c.ptOf(c.s[c.lineStart]), c.ptOf(c.s[c.lineFinish])].map(Math.round), want = user ? [b, a] : [a, b];
        p.forEach((v, k) => { if (Math.abs(v - want[k]) > (want[k] < 10 || want[k] > mx - 60 ? 60 : 3)) bad.push(`測点 ${v}（指定 ${want[k]}）`); });
        const ta = new TimeAttack(c, 'x'), D = c.reverse ? -1 : 1, car = { pos: { x: 0, y: 0, z: 0 }, quat: { x: 0, y: 0, z: 0, w: 1 }, spec: { cgHeight: 0.5 } }, hint = { _ri: c.spawnIdx };
        let i = c.spawnIdx, t0 = null, n = 0; const N = c.loop ? c.lapN : c.n;
        for (; n < 12000 && ta.state !== 'finished'; n++) {
          car.pos = { x: c.px[i], y: c.py[i] + 0.5, z: c.pz[i] }; ta.update(0.05, car, c.nearestRoad(car.pos.x, car.pos.z, hint, car.pos.y));
          if (t0 === null && ta.state === 'running') t0 = n; i += D; if (c.loop) i = (i + N) % N; else if (i < 0 || i >= N) break;
        }
        const len = (n - t0) * 2, exp = Math.abs(c.s[c.lineFinish] - c.s[c.lineStart]);
        if (ta.state !== 'finished') bad.push('ゴールしない ' + ta.state); else if (Math.abs(len - exp) > 12 + exp * 0.02) bad.push(`長さ ${len} / ${exp.toFixed(0)}`);
        if (t0 * 2 > 130 || (t0 < 5)) bad.push('助走 ' + t0 * 2); if (!ta.key.includes(`.sec${c.section.join('-')}`)) bad.push(ta.key);
        if (ta.splits.length !== 3) bad.push('途中 ' + ta.splits.length);
      }
      if (bad.length) { ng++; console.log('NG', f, user ? '逆' : '順', a, b, bad.join(' / ')); }
    }
  }
}
console.log(ng ? `NG ${ng}件` : '全部 OK');
