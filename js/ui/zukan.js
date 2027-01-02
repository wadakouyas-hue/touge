// 信州図鑑の画面（v0.102、v0.120 で景色も）。選択画面（picker.js）をそのまま使う。絵はファイルを持たず、ゲームの中の形をその場で小さく描く
import { specimen } from '../world/flora.js';
import { shapeOf } from '../world/critters.js';
import { drawSight } from './sightart.js';
import { ALL, STEP, FULL, BONUS, BONUS2 } from '../game/zukan.js';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const star = (r) => (r > 4 ? '超激レア' : r > 3 ? '極まれ' : '★'.repeat(r) + '☆'.repeat(3 - r)), day = (d) => { const t = new Date(d); return `${t.getFullYear()}/${t.getMonth() + 1}/${t.getDate()}`; };
// 形を斜め前から描く。奥の面から順に塗る。known = false は影だけ
export function paint(cv, sp, known, winter = false, back = '#7d8f84') {
  if (sp.scene) return drawSight(cv, sp.k, known);
  const S = sp.plant ? specimen(sp) : shapeOf(sp.k2 ?? sp.k, sp.v, winter), g = cv.getContext('2d'), W = cv.width, H = cv.height, fly = S.fly, a = S.front ? Math.PI - 0.45 : fly ? 0.7 : 1.0, b = S.gait === 'flit' ? 0.95 : fly && !S.big ? 0.75 : fly ? 0.62 : S.front ? 0.08 : S.wave ? 0.6 : S.plant ? 0.35 : 0.2, [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
  const n = S.n, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < n; i++) { const y = S.p[i * 3 + 1], z = S.p[i * 3 + 2], x = S.p[i * 3] + (S.wave ? Math.sin(z * 11) * 0.09 : 0), u = x * ca + z * sa, w = -x * sa + z * ca; X[i] = u; Z[i] = w * cb + y * sb; Y[i] = y * cb - w * sb; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, Y[i]); y1 = Math.max(y1, Y[i]); }
  const k = Math.min(W * 0.86 / (x1 - x0), H * 0.84 / (y1 - y0)), T = [], ox = W / 2 - (x0 + x1) / 2 * k, oy = H / 2 + (y0 + y1) / 2 * k; g.clearRect(0, 0, W, H); if (known) { g.fillStyle = back; g.fillRect(0, 0, W, H); } // 黒い動物も見えるように、明るい地色
  for (let i = 0; i < S.idx.length; i += 3) { const [p, q, r] = [S.idx[i], S.idx[i + 1], S.idx[i + 2]]; T.push([Z[p] + Z[q] + Z[r], p, q, r]); }
  T.sort((p, q) => p[0] - q[0]); g.lineWidth = 0.7;
  for (const [, p, q, r] of T) {
    const ux = X[q] - X[p], uy = Y[q] - Y[p], uz = Z[q] - Z[p], vx = X[r] - X[p], vy = Y[r] - Y[p], vz = Z[r] - Z[p]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz) || 1, f = nz < 0 ? -1 : 1;
    const l = 0.5 + 0.55 * Math.max(0, (nx * -0.35 + ny * 0.75 + nz * 0.55) * f / L), c = (j) => Math.round(255 * Math.min(1, Math.pow(Math.max(0, (S.c[p * 3 + j] + S.c[q * 3 + j] + S.c[r * 3 + j]) / 3) * l * 1.25, 1 / 2.2)));
    g.fillStyle = g.strokeStyle = known ? `rgb(${c(0)},${c(1)},${c(2)})` : '#7d837f'; g.beginPath(); g.moveTo(ox + X[p] * k, oy - Y[p] * k); g.lineTo(ox + X[q] * k, oy - Y[q] * k); g.lineTo(ox + X[r] * k, oy - Y[r] * k); g.closePath(); g.fill(); g.stroke();
  }
}
// run / start = 結果画面から開く時：その走行で出会った種類だけを、選んだ物から見せる
export function zukanScreen(zk, run = null, start = null) {
  const seen = zk.d.seen, items = ALL.map((s, i) => { const e = seen[s.id], nm = e ? s.name : '？？？';
    return { id: s.id, s, e, card: `<canvas data-z="${i}" width="208" height="128"></canvas><span class="pkName"><small>No.${i + 1}　${star(s.r)}</small>${esc(nm)}<small>${e ? `${e[0]}回` : 'まだ見ていない'}</small></span>`,
      detail: () => `<canvas class="pkBig" data-z="${i}" width="760" height="440"></canvas><h3><small>No.${i + 1}　めずらしさ ${star(s.r)}</small>${esc(nm)}</h3><p class="pkText">${e ? esc(s.t) : s.scene ? '走っていて画面の中に見えると、ここに載ります。' : '走っていて近くで出会うと、ここに載ります。'}</p>${s.food ? '<p class="pkText"><small>※ 本物の見分けや、食べられるかの判断には使わないでください。</small></p>' : ''}<table><tr><th>${s.scene ? '見える時' : '出る所'}</th><td>${esc(s.at)}</td></tr>${e ? `<tr><th>出会った回数</th><td>${e[0]}回</td></tr><tr><th>初めて見た日</th><td>${day(e[1])}</td></tr><tr><th>初めて見た場所</th><td>${esc(e[2])}</td></tr>` : ''}</table>${s.r > 1 ? `<p class="pkText"><small>${s.r > 2 ? `出会うたびに りんごチケット${BONUS[s.r]}枚（同じ種類は1日1回）` : `初めて出会うと りんごチケット${BONUS2}枚`}</small></p>` : ''}` }; }).filter((it) => !run || run.includes(it.id));
  const kind = (s) => { if (s.odd) return s.odd; if (s.scene) return 'scene'; if (s.plant) return 'plant'; const S = shapeOf(s.k, s.v); return S.bug ? 'bug' : S.fly && !S.fur ? 'bird' : 'beast'; }, only = (k) => (it) => kind(it.s) === k;
  const n = zk.count, next = STEP - n % STEP;
  return { title: run ? `この走行で出会ったもの　${items.length}種類` : `信州図鑑　${n} / ${ALL.length}`, items, unit: '種類', current: null, start, okLabel: '閉じる', onPick() {},
    note: n >= ALL.length ? '全部そろいました' : n + next <= ALL.length ? `あと${next}種類で りんごチケット1枚（全部そろうと${FULL}枚）` : `あと${ALL.length - n}種類で完成（りんごチケット${FULL}枚）`,
    tools: run ? null : [{ id: 'kind', label: '種類', options: [{ v: '', name: 'すべての種類' }, { v: 'bird', name: '鳥', keep: only('bird') }, { v: 'beast', name: 'けもの・小さな生き物', keep: only('beast') }, { v: 'bug', name: '虫', keep: only('bug') }, { v: 'scene', name: '景色・気象', keep: only('scene') }, { v: 'plant', name: '花・植物', keep: only('plant') }, { v: 'sansai', name: '山菜', keep: (it) => it.s.food === 'sansai' }, { v: 'kinoko', name: 'キノコ', keep: (it) => it.s.food === 'kinoko' }, { v: 'myth', name: '不思議なもの（超激レア）', keep: only('myth') }, { v: 'far', name: '日本にいないもの（超激レア）', keep: only('far') }] }, { id: 'own', label: '見たか', options: [{ v: '', name: 'すべて' }, { v: '1', name: '見たもの', keep: (it) => !!it.e }, { v: '0', name: 'まだのもの', keep: (it) => !it.e }] },
      { id: 'when', label: '昼夜', options: [{ v: '', name: '昼と夜' }, { v: 'd', name: '昼', keep: (it) => !/^(夜|.*の夜)/.test(it.s.at) }, { v: 'n', name: '夜', keep: (it) => /夜/.test(it.s.at) }] }],
    after: (el) => { for (const c of el.querySelectorAll('canvas[data-z]')) if (!c.done) { const s = ALL[+c.dataset.z]; paint(c, s, !!seen[s.id]); c.done = true; } } };
}
