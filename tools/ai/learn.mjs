// 場所ごとの速さを詰める学習。1回走るたびに、道を「1つのカーブ＝1区間」に分けて区間ごとの時間を比べ、速くなった区間の設定だけを残す
//   node tools/ai/learn.mjs <data の名前> <f|r> <秒数> <保存先> [部品の JSON]
//   保存先の <名前>-<f|r>.json に、いちばん速かった走り（10分の1秒ごとの位置と向き）と設定を書く。続きから始められる
import fs from 'fs';
import { makeCourse, makeCar, makeTrack, raceLine, speedPlan, run, P0 } from './driver.mjs';
const [file, dir, secs, out, fitS] = process.argv.slice(2), rev = dir === 'r';
export const FIT = { tire: 'flagship', width: 'up', susp: 'sport', muffler: 'straight', ecu: 'sport', intake: 'sport', ...(fitS ? JSON.parse(fitS) : {}) };
const c = makeCourse(file, rev), laps = c.loop ? +(process.env.LAPS || 2) : 1, line = (P) => raceLine(makeTrack(c, laps, P.mar, P.gap)), car = makeCar(c, FIT);
let P = { ...P0 }, T = line(P); const n = T.n;
// 乱数（毎回同じ結果になるよう種を決める）
let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2832 * rnd());
// 区間分け：予定の速度が山になる所（ブレーキの始まり）で切る
const flat = (v) => new Float64Array(n).fill(v), v0 = speedPlan(T, car, flat(0.8), flat(0.8), P.acc), cut = [0], minL = T.pads ? 5 : 15;
for (let k = 3; k < n - 3; k++) if (v0[k] >= v0[k - 1] && v0[k] > v0[k + 1] && k - cut.at(-1) >= minL) { let lo = 1e9; for (let j = cut.at(-1); j < k; j++) lo = Math.min(lo, v0[j]); if (lo < v0[k] - 0.7) cut.push(k); }
cut.push(n - 1); const S = cut.length - 1, name = `${out}/${file}-${dir}.json`;
const old = fs.existsSync(name) ? JSON.parse(fs.readFileSync(name)) : null;
// 部品を変えて区間の数が変わった時は、前の区間の設定を同じ場所に当てはめる
if (old && old.set && old.cut && old.set.length !== S) { old.set = Array.from({ length: S }, (_, i) => { const m = (cut[i] + cut[i + 1]) / 2; let j = 0; while (j < old.set.length - 1 && old.cut[j + 1] < m) j++; return old.set[j]; }); old.total = null; }
const reuse = old && old.set && old.set.length === S;
if (reuse && (old.Pset || old.P)) { P = { ...P0, ...(old.Pset || old.P) }; T = line(P); }
let baseT = null; const badN = new Array(S).fill(0); // baseT = 試さない走りの時間、badN = 続けて失敗した回数
const corr = reuse && old.corr ? Float64Array.from(old.corr) : flat(0), lap = T.loop ? c.lapN : 0; let sinceOk = 0;
let set = reuse ? old.set.map((q) => [...q]) : Array.from({ length: S }, () => [0.74, 0.78]), J = new Array(S).fill(null), best = reuse && old.total ? old : { total: Infinity }, sig = set.map(() => 0.05);
const good = set.map((q) => [...q]), cap = set.map(() => [1.4, 1.2]); // good = 前にうまくいった値、cap = 失敗した値（それより上げない）
const t0 = Date.now(); let it = 0, log = [];
while (Date.now() - t0 < secs * 1000) {
  if (best.use && (T.pads || sinceOk > 24)) { set = best.use.map((q) => [...q]); if (best.corrUse) corr.set(best.corrUse); if (best.P) { const q = best.P.mar !== P.mar || best.P.gap !== P.gap; P = best.P; if (q) T = line(P); } if (!T.pads) J.fill(null); sinceOk = 0; } // うまくいかない時は、いちばん良かった走りに戻る
  // 道のコース：試す走り2回ごとに、試さずに確かめる走りを1回。終わりの3割は確かめて直すだけ
  const age = (Date.now() - t0) / secs / 1000, all = it === 0 || (!T.pads && (it % 3 === 2 || age > 0.7)), tryIt = set.map((q, i) => (all || rnd() < (T.pads ? 0.7 : 0.4) ? null : [Math.min(cap[i][0], Math.max(0.3, q[0] * (1 + sig[i] * (0.35 + gauss())))), Math.min(cap[i][1], Math.max(0.3, q[1] * (1 + sig[i] * (0.35 + gauss()))))]));
  // 運転のしかた（ハンドルの直し方、アクセルの踏み方、道の端までの余裕など）も1つずつ変えて試す
  let Pn = P, Tn = T; if ((T.pads ? rnd() < 0.5 : all && it > 5 && baseT !== null)) { const K = ['pre', 'kpsi', 'ke', 'kd', 'slip', 'muF', 'osA', 'kos', 'brA', 'tr', 'acc', T.pads ? 'gap' : 'mar', T.pads ? 'gap' : 'mar'], q = K[Math.floor(rnd() * K.length)]; Pn = { ...P, [q]: Math.max(q === 'mar' ? 0.02 : q === 'gap' ? 0.06 : 0, P[q] * (1 + 0.14 * gauss())) }; if (q === 'mar' || q === 'gap') Tn = line(Pn); }
  const use = set.map((q, i) => tryIt[i] || q), m = flat(0), mb = flat(0); for (let i = 0; i < S; i++) for (let k = cut[i]; k <= cut[i + 1]; k++) { m[k] = use[i][0]; mb[k] = use[i][1]; }
  const R = run(Tn, car, speedPlan(Tn, car, m, mb, Pn.acc), { cont: true, P: Pn, corr }), clean = R.ok && !R.outK.length && !R.hitK.length, bad = new Uint8Array(S), seg = (k) => { let i = 0; while (i < S - 1 && k > cut[i + 1]) i++; return i; };
  for (const [k] of R.fails) { const i = seg(k); bad[i] = 2; if (k - cut[i] < 12 && i) bad[i - 1] = 2; } for (const k of [...R.hitK, ...R.outK]) { const i = seg(k); bad[i] = Math.max(bad[i], 1); if (k - cut[i] < (T.pads ? 2 : 6) && i) bad[i - 1] = Math.max(1, bad[i - 1]); }
  if (Pn !== P && !T.pads) { if (clean && R.total < baseT - 0.01) { P = Pn; T = Tn; baseT = R.total; } else if (!clean || R.total > baseT) bad.fill(3); } // 3 = 運転のしかたのせいなので、場所ごとの設定は変えない
  else if (all) baseT = clean ? R.total : null;
  for (let i = 0; i < S - 1; i++) if (tryIt[i] && bad[i + 1] && !tryIt[i + 1] && !bad[i]) bad[i] = 1; // 次の区間で失敗した時は、手前で速くしすぎたとみなす
  for (let i = 0; i < S; i++) {
    if (bad[i] === 3) continue; if (!tryIt[i]) badN[i] = bad[i] ? badN[i] + 1 : 0;
    const a = R.tk[Math.max(1, cut[i])], b = R.tk[cut[i + 1]]; let t = b - a; if (cut[i + 1] >= n - 5 || Number.isNaN(t)) t = null;
    if (i && bad[i - 1] === 2 && !bad[i]) continue; // 前の区間で走り直した時は比べない
    if (bad[i]) { if (tryIt[i]) sig[i] = Math.max(0.012, sig[i] * 0.8); else { cap[i] = [set[i][0] * 0.995, Math.max(set[i][1] * 0.995, 0.5)]; const g = good[i]; set[i] = g[0] < set[i][0] * 0.999 ? [g[0], Math.min(g[1], set[i][1])] : [set[i][0] * (1 - 0.03 * Math.min(4, badN[i])), set[i][1] * (1 - 0.04 * Math.min(4, badN[i]))]; if (badN[i] > 2 && i) set[i - 1] = set[i - 1].map((v) => v * 0.97); good[i] = set[i].map((v) => v * 0.98); J[i] = null; } continue; }
    if (t === null) continue;
    if (!tryIt[i]) J[i] = J[i] === null ? t : J[i] * 0.5 + t * 0.5; else if (J[i] === null || t < J[i] - 0.004) { good[i] = set[i]; set[i] = tryIt[i]; J[i] = t; sig[i] = Math.min(0.07, sig[i] * 1.15); } else sig[i] = Math.max(0.012, sig[i] * 0.95);
  }
  sinceOk++;
  if (clean && R.total < best.total) {
    best = { total: R.total, splits: R.ta.splits, ghost: R.ta.best.ghost, h: car.spec.cgHeight, fit: FIT, P: Pn, use, corrUse: Array.from(corr) }; sinceOk = 0; if (R.ta.best.time !== R.total) best.ghost = R.ta.rec;
  }
  if (Pn === P && (T.pads ? it % 6 === 0 && age < 0.5 : age < 0.8)) { // ずれを次の走りに持ち越す（ハンドルを切ってから動くまでの遅れ約0.4秒の分、先のずれを見る）
    for (let k = 3; k < n - 3; k++) { if (Number.isNaN(R.tk[k]) || R.fails.some((q) => k > q[0] - 15 && k < q[0] + 40)) continue; const lag = Math.round(Math.min(8, Math.max(1, R.vv[k] * 0.2))); let e = 0, q = 0; for (let j = -3; j <= 3; j++) if (k + j + lag < n) { e += R.err[k + j + lag]; q++; } corr[k] = Math.max(-0.9, Math.min(0.9, corr[k] + (+(process.env.CORR ?? 1)) * (age < 0.55 ? 0.35 : 0.12) * Math.max(-0.5, Math.min(0.5, e / q)))); }
  }
  log.push(R.ok && !R.outK.length ? R.total.toFixed(2) : `x${R.fails.length}+${R.outK.length ? 1 : 0}`);
  fs.writeFileSync(name, JSON.stringify({ ...best, total: Number.isFinite(best.total) ? best.total : null, cut, set, Pset: P, corr: Array.from(corr, (v) => +v.toFixed(3)) })); it++;
  if (process.env.V) console.log(it, log.at(-1), R.fails.map((q) => q.join(':')).join(' ').slice(0, 150), R.temps.join('/'), 'out', [...new Set(R.outK)].map((k) => k + ':' + R.err[k].toFixed(2) + ':' + (use[seg(k)][0]).toFixed(2)).join(' ').slice(0, 400));
}
if (process.env.V) console.log(JSON.stringify(P)); console.log(file, dir, '区間', S, '回数', it, 'いちばん', best.total.toFixed(2), '経過', log.slice(0, 3).join(' '), '…', log.slice(-6).join(' '));
