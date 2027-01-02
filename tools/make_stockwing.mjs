// 純正の羽の場所の表 js/car/stockwing.js を作る：node tools/make_stockwing.mjs [見るだけなら check]
//   「ウイング無し」や、ほかの羽に替えた時に、3Dモデルから純正の羽を外すために使う。**車を足した時・後ろの形を直した時は作り直し**、
//   node tools/shot_dress.mjs x.png <車,…> '[{"wing":"none"}]' で、羽だけが消えているかを見る
//   羽は車体と別の立体なので、つながった面のかたまりごとに大きさと場所を調べて見つける
import fs from 'fs';
import { CARS } from '../js/car/cars.js';
const root = new URL('..', import.meta.url).pathname;
function parts(id) {
  const b = fs.readFileSync(`${root}models/${id}.glb`), jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl)), B = b.subarray(28 + jl), out = [];
  for (const nd of j.nodes) {
    const pr = j.meshes[nd.mesh].primitives[0], v = j.bufferViews[j.accessors[pr.attributes.POSITION].bufferView], F = new Float32Array(B.buffer.slice(B.byteOffset + v.byteOffset, B.byteOffset + v.byteOffset + v.byteLength));
    const up = [], at = new Map(), ix = [], f = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (let i = 0; i < F.length; i += 3) { const k = [F[i], F[i + 1], F[i + 2]].map((x) => Math.round(x * 1e4)).join(); let q = at.get(k); if (q === undefined) { q = up.length; up.push(q); at.set(k, q); } ix.push(q); }
    for (let i = 0; i < ix.length; i += 3) { up[f(ix[i])] = f(ix[i + 1]); up[f(ix[i + 1])] = f(ix[i + 2]); }
    const C = new Map(); ix.forEach((q, i) => { const r = f(q); let c = C.get(r); if (!c) C.set(r, c = { m: j.materials[pr.material].name, n: 0, lo: [9, 9, 9], hi: [-9, -9, -9] }); c.n++; for (let k = 0; k < 3; k++) { c.lo[k] = Math.min(c.lo[k], F[i * 3 + k]); c.hi[k] = Math.max(c.hi[k], F[i * 3 + k]); } });
    for (const c of C.values()) { c.n /= 3; c.x = [c.lo[0] * c.hi[0] < 0 ? 0 : Math.min(Math.abs(c.lo[0]), Math.abs(c.hi[0])), Math.max(-c.lo[0], c.hi[0])]; out.push(c); }
  }
  return out;
}
// 羽が車体の色でない車の、羽の材質と面の数。LEG = 自動では見つからない脚など
const DARK = { ae86_trueno: ['dark', 96], supra_db02: ['dark', 160], brera_939: ['dark', 48], comfort_gtz: ['dark', 64], crz_zf2: ['dark', 32], beetle_rline: ['dark', 48], mini_jcw_f56: ['dark', 32, 'taupe', 64], porsche_968: ['trim', 80], z3m_coupe: ['dark', 32], none_rs_jg3: ['dark', 48] };
const LEG = { ferrari_f40: ['body', 20], evo6_tme: ['body', 24], evo7_ct9a: ['body', 96], rx7_fd3s: ['body', 24], impreza_22b: ['body', 96], svx_cxw: ['dark', 24], porsche_993t: ['body', 160], porsche_968: ['trim', 120], beetle_rline: ['body', 24], pajero_v55w: ['body', 12] };
const NONE = ['beat_pp1']; // 羽に似た別の部品しかない車
const T = {};
for (const s of CARS) {
  if (NONE.includes(s.id) || !fs.existsSync(`${root}models/${s.id}.glb`)) continue;
  const C = parts(s.id), rear = s.length - s.wheelbase / 2 - (s.frontOverhang ?? 0.86), is = (c, L = []) => L.some((m, i) => m === c.m && L[i + 1] >= c.n && L[i + 1] - 3 < c.n);
  const back = (c) => c.lo[1] > 0.65 && c.hi[2] > rear - 1 && c.lo[2] > rear - 1.35;
  const S = C.filter((c) => back(c) && ((is(c, DARK[s.id]) || (['body', 'red'].includes(c.m) && s.id !== 'ae86_trueno' && c.n < 165 && c.lo[1] > 0.75)) && c.n >= 12 && c.x[0] < 0.03 && c.x[1] > 0.34 && c.hi[2] - c.lo[2] > 0.09 && c.hi[1] - c.lo[1] < 0.32 || (is(c, LEG[s.id]) && c.hi[1] > 0.9))); if (!S.length) continue;
  const lim = [0, 1, 2].map((i) => [Math.min(...S.map((c) => c.lo[i])), Math.max(...S.map((c) => c.hi[i]))]), G = new Set(S);
  for (let k = 0; k < 2; k++) for (const c of C) { // 羽に触れている脚と、高い所の制動灯
    if (G.has(c) || !(c.m === 'red' ? c.x[0] === 0 && c.n > 20 && c.n < 30 : c.m === 'body' && c.n >= 12 && c.n < 32 && c.hi[1] - c.lo[1] > 0.045 && c.hi[1] > lim[1][0])) continue;
    if (c.lo[2] < lim[2][0] - 0.05 || c.hi[2] > lim[2][1] + 0.05 || c.lo[1] < lim[1][0] - 0.3 || c.hi[1] > lim[1][1] + 0.06 || c.x[1] > lim[0][1] + 0.03) continue;
    if ([...G].some((t) => [0, 1, 2].every((i) => c.lo[i] < t.hi[i] + 0.006 && c.hi[i] > t.lo[i] - 0.006))) G.add(c);
  }
  T[s.id] = [...new Set([...G].map((c) => JSON.stringify([...c.x, c.lo[1], c.hi[1], c.lo[2], c.hi[2]].map((v, i) => Math.round(v * 1000) + (i % 2 ? 1 : -1)))))].map((q) => JSON.parse(q));
}
const txt = `// tools/make_stockwing.mjs が書く表（手で直さない）。純正の羽の部品が入る箱：[中心からの横の内, 外, 下, 上, 前, 後ろ] mm（glb の座標）\nexport const STOCK_WING = {\n${Object.entries(T).map(([k, v]) => `  ${k}: ${JSON.stringify(v)},\n`).join('')}};\n`, file = root + 'js/car/stockwing.js';
if (process.argv[2] === 'check') console.log(fs.readFileSync(file, 'utf8') === txt ? 'OK 表は今のモデルと同じ' : 'NG 作り直しが要る'); else { fs.writeFileSync(file, txt); console.log(Object.keys(T).length, '台', txt.length, 'バイト'); }
