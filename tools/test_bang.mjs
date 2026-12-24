// 破裂音「パァン！」の確認：node tools/test_bang.mjs。①起きる割合（マフラー別・きっかけ別）②波形
import { CARS } from '../js/car/cars.js';
import { popAmount } from '../js/car/engineparts.js';
import { EngineFeel } from '../js/audio/enginefeel.js';
import { makeBang } from '../js/audio/sound.js';
let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
const N = 400;
// 1回 = 3秒踏む → きっかけ → 3秒
const rate = (s, pop, ev, k = 0.9) => { let hit = 0, all = 0; const F = new EngineFeel(); F.pop = pop; for (let n = 0; n < N; n++) { let b = 0; for (let i = 0; i < 375; i++) { const a = i >= 187, off = ev !== 'up' && i >= (ev === 'down' ? 60 : 187); const e = F.update({ spec: s, gear: ev === 'up' ? (a ? 4 : 3) : ev === 'down' ? (a ? 3 : 4) : 3, rpm: s.redline * k, speed: 25, input: { throttle: off ? 0 : 1 }, autoShift: false, autoClutch: true }, 0.016, true); if (e.bang && a) b++; else if (e.bang) all++; } if (b) hit++; F.gear = null; } return { p: 100 * hit / N, early: all }; };
console.log('① 鳴る割合 %：アクセルを戻した時（純正・スポーツ・直管）｜直管で 上の段へ・下の段へ');
for (const s of CARS) {
  const pp = ['stock', 'sport', 'straight'].map((m) => popAmount(s, { muffler: m, ecu: 'stock' })), r = pp.map((p) => rate(s, p, 'off').p), up = rate(s, pp[2], 'up').p, dn = rate(s, pp[2], 'down').p;
  console.log('  ', s.id.padEnd(15), r.map((x) => x.toFixed(0).padStart(3)).join(' '), '｜', up.toFixed(0).padStart(3), dn.toFixed(0).padStart(3));
  if (!pp[0] && r[0]) ok(false, s.id + ' 純正で鳴った'); if (!pp[2] && (r[2] || up || dn)) ok(false, s.id + ' 鳴らない車で鳴った'); if (pp[2] >= 1 && (r[2] < 25 || r[2] > 85 || r[1] < 10)) ok(false, `${s.id} 鳴る割合が外れた ${r}`);
}
ok(rate(CARS[0], 1, 'off', 0.4).p === 0, '低い回転で戻した時は鳴らない');
ok(true, '全車を確認');
const d = makeBang(48000), en = (a, b) => Math.sqrt(d.slice(a * 48 | 0, b * 48 | 0).reduce((q, x) => q + x * x, 0) / ((b - a) * 48));
let pk = 0; d.forEach((x, i) => { if (Math.abs(x) > Math.abs(d[pk])) pk = i; });
console.log('② 波形：いちばん大きい所', (pk / 48).toFixed(2) + 'ms', '大きさ 0-10ms', en(0, 10).toFixed(2), '20-40ms', en(20, 40).toFixed(2), '100-200ms', en(100, 200).toFixed(3), '終わり', Math.abs(d.at(-1)).toFixed(4));
ok(pk < 48 * 8 && en(0, 10) > 4 * en(60, 100) && Math.abs(d.at(-1)) < 1e-3 && d.every(Number.isFinite), '鋭く始まり、短く消える');
console.log(ng ? `NG ${ng}件` : '全部OK');
