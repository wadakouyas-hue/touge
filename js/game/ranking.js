// コースごとの走行記録ランキング（yas 2026-12-23）。車種は混ぜて速い順。この端末のブラウザに残る自分の記録だけ
//   ゴールするたびに1件足し、コース・向き・周回数・区間ごとに速い順で50件まで残す。始める前（v0.40 まで）のベスト記録も混ぜて出す
const MAX = 50;
const base = (id, back) => `${id}${back ? '-rev' : ''}`;
const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const same = (a, b) => a.c === b.c && Math.abs(a.t - b.t) < 0.006;

// 1つのコース・向きの全記録。戻り値 = [{ laps, sec, list: [{ t, c = 車, d = 日時 }] }]
export function rankings(id, back) {
  const b = base(id, back), out = new Map();
  const put = (rest, e) => { const x = rest.filter(Boolean), laps = parseInt(x.find((v) => v.endsWith('laps')), 10) || 0, sec = (x.find((v) => v.startsWith('sec')) || '').slice(3), k = laps + '/' + sec; if (!out.has(k)) out.set(k, { laps, sec, list: [] }); const L = out.get(k).list; if (!L.some((o) => same(o, e))) L.push(e); };
  const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
  for (const k of keys) if (k === `touge.rank.${b}` || k.startsWith(`touge.rank.${b}.`)) for (const e of read(k) || []) put(k.slice(`touge.rank.${b}`.length).split('.'), e);
  for (const k of keys) if (k.startsWith(`touge.best.${b}.`)) { const [c, ...x] = k.slice(`touge.best.${b}.`.length).split('.'), r = read(k); if (r && r.time) put(x, { t: r.time, c, d: r.date }); }
  for (const g of out.values()) g.list.sort((p, q) => p.t - q.t);
  return [...out.values()].sort((p, q) => p.laps - q.laps);
}
const keyOf = (ta) => 'touge.rank.' + base(ta.course.data.id || ta.course.name, ta.course.reverse) + (ta.loop ? `.${ta.laps}laps` : '') + (ta.course.section ? `.sec${ta.course.section.join('-')}` : '');
const groupOf = (ta) => rankings(ta.course.data.id || ta.course.name, ta.course.reverse).find((g) => g.laps === (ta.loop ? ta.laps : 0) && g.sec === (ta.course.section ? ta.course.section.join('-') : ''));

// ゴールした走りを足す。戻り値 = { place 今回の順位, of 記録の数 }
export function addRank(ta, car, t) {
  const e = { t: +t.toFixed(3), c: car, d: new Date().toISOString() }, k = keyOf(ta), old = read(k) || [], b = ta.best && { t: +ta.best.time.toFixed(3), c: car, d: ta.best.date };
  if (b && !old.some((o) => same(o, b))) old.push(b); // ランキングを始める前のベストは、更新されると消えるのでここで写しておく
  const L = [...old, e].sort((a, b) => a.t - b.t).slice(0, MAX);
  try { localStorage.setItem(k, JSON.stringify(L)); } catch (err) { console.warn(err); }
  const all = groupOf(ta)?.list || L; return { place: all.filter((o) => o.t < e.t - 1e-9 && !same(o, e)).length + 1, of: Math.max(all.length, 1) };
}
// この車の記録だけを消す（ベスト記録を消した時）
export function clearRank(ta, car) { const k = keyOf(ta), L = (read(k) || []).filter((e) => e.c !== car); if (L.length) localStorage.setItem(k, JSON.stringify(L)); else localStorage.removeItem(k); }
