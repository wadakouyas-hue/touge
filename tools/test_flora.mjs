// 花と植物（js/world/flora.js）の確認：どの種類もどこかのコースに咲くか、道・建物・横道に重ならないか、面の数と作る時間
// v0.111 から場所は走るたびに変わる（plan の seed）。季節ごとに SEEDS 回分を見る（面の数・作る時間・道との重なり・星の割合）
// 使い方: node tools/test_flora.mjs [コースのデータ名,…]
import * as THREE from '../vendor/three.module.js';
import { loadCourse } from './load_course.mjs';
import { Course } from '../js/world/course.js';
import { Wildlife } from '../js/world/wildlife.js';
import { Flora, PLANTS, specimen } from '../js/world/flora.js';
const names = (process.argv[2] || 'course,togakushi,zenkoji,gunsai_b,kinasa,nana,sanada,venus,usui,azusa,shibu,norikura,obasute,mwave_gymkhana').split(','), all = {}; let bad = 0, plan = 0; const SEEDS = 8, stars = [0, 0, 0], rare = [0, 0], spots = [0, 0]; const ng = (ok, t) => { if (!ok) { bad++; console.log('  NG', t); } };
for (const p of PLANTS) { const S = specimen(p); ng(S.n > 0 && S.p.every(Number.isFinite), `${p.name} の形`); }
for (const name of names) {
  const c = new Course(loadCourse(name)), scene = new THREE.Scene(), w = new Wildlife(c, scene), f = new Flora(c, scene, w); f.max = 45000; f.lite = false; let out = [], t0 = performance.now(); f.scan(); const scan = performance.now() - t0; f.season = '';
  for (const season of ['spring', 'summer', 'autumn', 'winter']) for (let k = 1; k <= SEEDS; k++) {
    const t1 = performance.now(); f.setSeason(season, { seed: k * 7919, miss: PLANTS.filter((p) => !all[p.id]).map((p) => p.id) }); plan = Math.max(plan, performance.now() - t1); for (const P of f.plots) if (P.p.r < 5) stars[P.p.r - 1]++; else rare[name === 'sanada' ? 1 : 0]++; spots[name === 'sanada' ? 1 : 0]++; let big = 0, ms = 0; const kinds = new Set(); for (const P of f.plots) { t0 = performance.now(); f.build(P); ms = Math.max(ms, performance.now() - t0); big = Math.max(big, P.g.p.length / 9); kinds.add(P.p.id); all[P.p.id] = (all[P.p.id] || 0) + 1;
      if (P.p.g.k !== 'tree' && !(P.p.r === 5 && P.p.g.h > 3)) for (let i = 0; i < P.g.p.length; i += 63) { const x = P.g.p[i] + P.x, z = P.g.p[i + 2] + P.z, r = c.nearestRoad(x, z, null, P.y); if (r && r.d < c.hw[r.i] - 0.05) { ng(false, `${name} ${season} ${P.p.name} が道の上（端から ${(c.hw[r.i] - r.d).toFixed(2)}m）`); break; } } ng(P.g.p.every(Number.isFinite), '数でない値'); }
    let most = 0; for (let i = 0; i < c.n; i += 60) { let n = 0; for (const P of f.plots) if (Math.hypot(P.x - c.px[i], P.z - c.pz[i]) < 190) n += P.g.p.length / 9; most = Math.max(most, n); } ng(most < 30000, `${name} 面が多い`);
    if (k === 1) out.push(`${season} ${f.plots.length}か所${kinds.size}種 最大${big | 0}面/か所・${most | 0}面/画面 ${ms.toFixed(1)}ms`);
  }
  console.log(`${name} 候補${f.spots.length}（${scan.toFixed(0)}ms）`, out.join(' ／ '));
}
if (!process.argv[2]) ng(PLANTS.every((p) => all[p.id] || p.r === 5), 'どこにも咲かない：' + PLANTS.filter((p) => !all[p.id] && p.r < 5).map((p) => p.name).join('・'));
{ const n = stars.reduce((a, b) => a + b); console.log('星の割合', stars.map((v) => (v / n * 100).toFixed(1) + '%').join(' / '), ` 場所を決める時間 最大${plan.toFixed(1)}ms`); ng(stars[2] / n < 0.04 && stars[2] / n > 0.008, '星3の割合'); }
console.log('超激レア（1走行に1か所以上の目安。1か所あたりは生きものの5分の1）', rare.map((v, i) => `${['ほか', '地蔵峠'][i]} ${v}/${spots[i]} = ${(v / (spots[i] || 1) * 100).toFixed(2)}%`).join('・')); console.log(PLANTS.length + '種類', PLANTS.map((p) => p.name + (all[p.id] || 0)).join(' ')); console.log(bad ? `NG ${bad}件` : '全部OK');
