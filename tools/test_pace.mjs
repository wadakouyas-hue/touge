// ペースノートの検算： node tools/test_pace.mjs [コースのデータ名,…] [list]。全コース・両向きで、①きついカーブ（半径 60m 未満）の抜け ②向き（道の形から計算）③順番 を調べる
import fs from 'fs'; import { loadCourse } from './load_course.mjs'; import { Course } from '../js/world/course.js'; import { paceNotes, nextNote } from '../js/game/pacenotes.js';
const [, , only, list] = process.argv, names = only ? only.split(',') : [...fs.readFileSync('js/main.js', 'utf8').matchAll(/(?:file|revFile): '(?:data\/)?([\w]+)(?:\.json)?'/g)].map((m) => m[1]); let bad = 0;
for (const nm of [...new Set(names)]) {
  const C = new Course(loadCourse(nm)); if (C.pads) continue; // エムウェーブはいつもマップ
  for (const rev of C.data.highway ? [false] : [false, true]) {
    C.setReverse(rev); const N = paceNotes(C), L = N.list.filter((q) => !q.fin), at = (p) => { p = ((p % N.n) + N.n) % N.n; return N.d > 0 ? p : N.n - 1 - p; }, num = [0, 0, 0, 0, 0, 0]; let miss = 0, side = 0, order = 0, hp = 0;
    const cov = new Uint8Array(N.n); L.forEach((q, i) => { for (let p = q.a; p <= q.b; p++) cov[p % N.n] = 1; num[q.n - 1]++; hp += q.hair; if (i && q.a <= L[i - 1].b && !C.loop) order++;
      const g = (p) => { const a = at(p), b = at(p + 1); return Math.atan2(C.px[b] - C.px[a], -(C.pz[b] - C.pz[a])); }; let t = 0; for (let p = q.a; p < Math.min(q.b, C.loop ? 1e9 : N.n - 3); p++) { let e = g(p + 1) - g(p); e = Math.atan2(Math.sin(e), Math.cos(e)); t += e; } if (Math.sign(t) !== q.dir && Math.abs(t) > 0.05) side++; });
    const end = C.loop ? N.n : N.list.at(-1).a; for (let p = 0, run = 0; p < end; p++) { run = Math.abs(C.curv[at(p)]) > 1 / 60 && !cov[p] ? run + 1 : 0; if (run === 6) miss++; }
    let jump = 0, was = -1; for (let p = N.d > 0 ? C.lineStart : N.n - 1 - C.lineStart; p < end; p++) { const m = nextNote(N, C, p % N.n); if (!m) { jump++; continue; } if (was >= 0 && m[0] !== was && m[0] !== (was + 1) % N.list.length) jump++; was = m[0]; }
    const ng = miss + side + order + jump; bad += ng; console.log(`${nm}${rev ? ' 逆' : ''}: ${(N.n * N.st / 1000).toFixed(1)}km カーブ${L.length} きつさ1〜6 = ${num.join('/')} 折り返し${hp} 長い${L.filter((q) => q.long).length} きつく${L.filter((q) => q.tight > 0).length} ゆるく${L.filter((q) => q.tight < 0).length} | 抜け${miss} 向き違い${side} 順番${order} とび${jump} ${ng ? 'NG' : 'OK'}`);
    if (list) for (const q of N.list) console.log('  ', Math.round(q.a * N.st), q.fin ? 'ゴール' : `${q.dir > 0 ? '右' : '左'}${q.n} R${q.r.toFixed(0)} ${(q.turn * 57.3).toFixed(0)}° ${Math.round((q.b - q.a) * N.st)}m${q.hair ? ' 折返' : ''}${q.long ? ' 長' : ''}${q.tight > 0 ? ' >' : q.tight < 0 ? ' <' : ''}`);
  }
}
console.log(bad ? 'NG ' + bad : 'すべて OK');
