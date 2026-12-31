// 学習した走り（tools/ai/all.sh の保存先）を data/ai_crx/ に置く：node tools/ai/pack.mjs /tmp/ai_all [置き場所]（車は環境変数 AICAR、無しは CR-X）
//   置く前に確かめる：最後まで走っているか、記録の長さがタイムと合うか、位置がとんでいないか、車の中心が道・舗装の中か、周ごとのタイムがそろっているか
import fs from 'fs';
import { makeCourse } from './driver.mjs';
const src = process.argv[2] || '/tmp/ai_all', out = process.argv[3] || 'data/ai_crx'; fs.mkdirSync(out, { recursive: true });
const NAMES = ['course', 'togakushi', 'kinasa', 'nana', 'sanada', 'venus', 'usui', 'azusa', 'shibu', 'norikura', 'obasute', 'obasute_up', 'zenkoji', 'gunsai_b', 'mwave_circle_s', 'mwave_circle_l', 'mwave_slalom', 'mwave_gymkhana', 'mwave_drift'];
const index = {}; let bad = 0;
for (const f of NAMES) for (const k of f.startsWith('obasute') || f.startsWith('mwave') ? ['f'] : f === 'gunsai_b' ? ['r'] : ['f', 'r']) { // 練習コースは順走だけ（群サイB の順走は r）。 高速道路は車線ごとに別のデータ（逆向きは無い）
  const id = `${f}-${k}`, p = `${src}/${id}.json`, d = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p)) : {};
  if (!d.total) { bad++; console.log('NG', id, '完走した記録が無い'); continue; }
  const c = makeCourse(f, k === 'r'), g = d.ghost, n = g.length / 7, hint = {}, ng = []; let jump = 0, off = -9, top = 0;
  if (Math.abs(n * 0.1 - d.total) > 0.25) ng.push(`長さ ${n / 10}`);
  for (let a = 0; a < g.length; a += 7) {
    if (a) { const v = Math.hypot(g[a] - g[a - 7], g[a + 2] - g[a - 5]) * 10; jump = Math.max(jump, a > 7 ? Math.abs(v - top) : 0); top = v; }
    if (c.pads) continue;
    const r = c.nearestRoad(g[a], g[a + 2], hint, g[a + 1]); if (!r) { ng.push('道から外れ'); break; }
    off = Math.max(off, Math.abs(r.lat) - c.hw[r.i]);
  }
  if (jump > 6) ng.push(`とび ${jump.toFixed(1)}`); if (!c.pads && off > -0.5) ng.push(`端 ${off.toFixed(2)}`);
  const laps = c.loop ? d.splits.length + 1 : 1; if (c.loop && laps !== 3) ng.push('周 ' + laps);
  const o = { time: +d.total.toFixed(3), laps, splits: d.splits.map((v) => +v.toFixed(3)), h: d.h, fit: d.fit, ghost: g };
  if (ng.length) { bad++; console.log('NG', id, ng.join('・')); continue; }
  fs.writeFileSync(`${out}/${id}.json`, JSON.stringify(o)); index[id] = laps > 1 ? [...o.splits, o.time] : o.time;
  console.log('OK', id, d.total.toFixed(2), `端まで ${(-off).toFixed(2)}m`, `${(fs.statSync(`${out}/${id}.json`).size / 1024) | 0}KB`);
}
fs.writeFileSync(`${out}/index.json`, JSON.stringify(index)); console.log(bad ? `NG ${bad}件` : '全部 OK');
