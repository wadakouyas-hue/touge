// 生きものの星ごとの出現率と、図鑑の集まり方を計算する。使い方: node tools/rare_sim.mjs [星1,星2,星3 の割合。無ければ今の決まり（zoo.js starPick）] [図鑑に無い種類の倍率]
import * as THREE from '../vendor/three.module.js';
import { loadCourse } from './load_course.mjs';
import { Course } from '../js/world/course.js';
import { Wildlife } from '../js/world/wildlife.js';
import { Flora, PLANTS } from '../js/world/flora.js';
import { ZOO, starPick } from '../js/world/zoo.js';
const share = process.argv[2]?.split(',').map(Number), SE = ['spring', 'summer', 'autumn', 'winter'], names = 'course,togakushi,zenkoji,gunsai_b,kinasa,nana,sanada,venus,usui,azusa,shibu,norikura,obasute,obasute_up'.split(',');
const C = names.map((n) => { const c = new Course(loadCourse(n)), w = new Wildlife(c, new THREE.Scene()), f = new Flora(c, new THREE.Scene(), w); return { n, c, w, f, plots: SE.map((s) => { f.setSeason(s); return f.plots.map((p) => p.p); }), L: new Map(), km: (c.loop ? c.lapLen * 2 : c.length) / 1000 }; });
const pick = (L) => { let r = Math.random() * L.reduce((a, b) => a + b[1], 0); for (const [v, w] of L) if ((r -= w) < 0) return v; return L[0][0]; };
const star = (s) => Math.min(3, s.r);
const NEW = +(process.argv[3] || 1); // まだ図鑑に無い種類の選ばれやすさ
const draw = (got, o, night, season, calm, rain) => {
  const i = 20 + Math.floor(Math.random() * ((o.c.loop ? o.c.lapN : o.c.n) - 40)), E = o.w.env(i, night, { season, calm, rain }), L = ZOO.map((s) => [s, +s.w(E) || 0]).filter((q) => q[1] > 0); if (!L.length) return null;
  if (!share) return starPick(L, (id) => got.has(id));
  const G = [1, 2, 3].map((r) => L.filter((q) => star(q[0]) === r)), g = pick(G.map((q, k) => [q, q.length ? share[k] : 0])); return pick(g.map(([s, w]) => [s, w * (got.has(s.id) ? 1 : NEW)]));
};
const RUNS = 40, KM = [50, 100, 200, 400, 800], out = KM.map(() => [0, 0, 0]), cnt = [0, 0, 0], pc = [0, 0, 0]; const fl = []; let met = 0, dist = 0;
for (let r = 0; r < RUNS; r++) { const got = new Set(); let km = 0, k = 0;
  while (k < KM.length) { const o = C[Math.floor(Math.random() * C.length)], se = Math.floor(Math.random() * 4), night = Math.random() < 0.2, q = Math.random(), rain = q < 0.06, calm = q < 0.88 && !rain;
    for (let d = 0.27; d < o.km; d += 0.39) { const s = draw(got, o, night, SE[se], calm, rain); if (s) { got.add(s.id); cnt[star(s) - 1]++; met++; } }
    if (!share) { o.f.setSeason(SE[se], { seed: 1 + Math.floor(Math.random() * 1e6), miss: PLANTS.filter((p) => !got.has(p.id)).map((p) => p.id) }); }
    for (const p of share ? o.plots[se] : o.f.plots.map((q) => q.p)) { got.add(p.id); pc[p.r - 1]++; } km += o.km; dist += o.km;
    while (k < KM.length && km >= KM[k]) { for (const s of ZOO) if (got.has(s.id)) out[k][star(s) - 1]++; if (r === 0) fl.push(PLANTS.filter((p) => got.has(p.id)).length); k++; } } }
const n = [1, 2, 3].map((r) => ZOO.filter((s) => star(s) === r).length), pct = (a) => { const t = a.reduce((x, y) => x + y); return a.map((v) => (v / t * 100).toFixed(1) + '%').join(' / '); };
console.log(share ? '割合 ' + share.join('/') : '今の決まり', '動物・虫の出現（星1/2/3）', pct(cnt), ' 植物の場所', pct(pc), ` 動物 ${(dist / met).toFixed(2)}km に1回`);
KM.forEach((k, i) => console.log(String(k).padStart(4), 'km走った時に載る動物・虫', out[i].map((v, j) => `★${j + 1} ${(v / RUNS).toFixed(0)}/${n[j]}`).join('  '), ' 計', (out[i].reduce((a, b) => a + b) / RUNS).toFixed(0)));
console.log('植物（1回分の計算）', KM.map((k, i) => `${k}km ${fl[i]}/${PLANTS.length}`).join('  '));
