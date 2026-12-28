// 車とコースの選択画面。左に一覧、右に選んだもののくわしい内容。決めると onPick(id)
import { rankings } from '../game/ranking.js';
import { LAPS } from '../game/timeattack.js';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;

export class Picker {
  constructor(el) {
    this.el = el;
    el.innerHTML = '<div class="pkHead"><h2></h2><button class="pkClose">閉じる</button></div><div class="pkBody"><div class="pkLeft"><div class="pkTools"></div><div class="pkList"></div></div><div class="pkDetail"><div class="pkInfo"></div><button class="pkOk"></button></div></div>';
    this.q = (c) => el.querySelector(c);
    this.q('.pkClose').onclick = () => this.close();
    this.q('.pkOk').onclick = () => this.ok();
    this.q('.pkTools').onchange = (e) => { const s = e.target.closest('select'); if (!s) return; this.pick[s.dataset.f] = s.value; this.applyTools(s.dataset.f); s.blur(); };
    // 順走・逆走の切り替え（コースの時だけ出る）
    this.q('.pkInfo').onclick = (e) => { const b = e.target.closest('[data-rev]'); if (b) { this.rev = b.dataset.rev === '1'; this.select(this.i); } };
    // 開いている間のキーはゲームに渡さない
    addEventListener('keydown', (e) => {
      if (!this.opened) return;
      e.stopImmediatePropagation();
      const d = { ArrowDown: [0, 1], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowLeft: [-1, 0] }[e.key];
      if (d) { e.preventDefault(); this.move(...d); }
      else if (e.key === 'Enter') { e.preventDefault(); this.ok(); }
      else if (e.key === 'Escape') this.close();
    }, true);
  }
  get opened() { return this.el.classList.contains('open'); }
  // o: { title, items: [{ id, card, detail(rev) }], current, start = 始めに見せる物（無ければ current）, okLabel, onPick(id, rev), rev = 逆走か（コースだけ） }
  open(o) {
    Object.assign(this, { rev: false, lock: null, tools: null, unit: '台', note: '', after: null, start: null }, o); this.sure = null; this.rev0 = this.rev; this.all = o.items;
    this.q('h2').textContent = o.title;
    this.q('.pkTools').hidden = !this.tools;
    this.el.classList.add('open');
    if (this.tools) { // 絞り込みは開くたびに「すべて」から始める（使用中の車が必ず見えるように）
      this.pick = Object.fromEntries(this.tools.map((t) => [t.id, t.options[0].v]));
      this.q('.pkTools').innerHTML = this.tools.map((t) => `<select data-f="${t.id}" aria-label="${esc(t.label)}">${t.options.map((x) => `<option value="${esc(x.v)}">${esc(x.name)}</option>`).join('')}</select>`).join('') + `<span class="pkMemo">${esc(this.note)}</span><span class="pkCount"></span>`;
      this.applyTools();
    } else { this.items = o.items; this.show(o.start ?? o.current); }
  }
  // 絞り込みと並べ替え。1台も無くなる組み合わせになった時は、今変えた物だけを残す
  applyTools(changed) {
    const run = () => this.tools.reduce((L, t) => { const x = t.options.find((x) => x.v === this.pick[t.id]); return x.keep ? L.filter((it) => x.keep(it, this)) : x.sort ? [...L].sort(x.sort) : L; }, this.all);
    let L = run();
    if (!L.length) { for (const t of this.tools) if (t.id !== changed) this.pick[t.id] = t.options[0].v; L = run(); }
    if (!L.length) { this.pick[changed] = this.tools.find((t) => t.id === changed).options[0].v; L = run(); }
    for (const s of this.q('.pkTools').querySelectorAll('select')) { s.value = this.pick[s.dataset.f]; s.classList.toggle('on', s.selectedIndex > 0); }
    this.q('.pkCount').textContent = `${L.length}${this.unit}`;
    const keep = changed && this.items[this.i] ? this.items[this.i].id : this.start ?? this.current;
    this.items = L; this.show(keep);
  }
  // 1つ目の絞り込み（メーカー）を順に切り替える（コントローラー・ハンコンのタブのボタン）
  stepTool(d) {
    if (!this.tools) return;
    const t = this.tools[0], n = t.options.length, i = t.options.findIndex((x) => x.v === this.pick[t.id]);
    this.pick[t.id] = t.options[(i + d + n) % n].v; this.applyTools(t.id);
  }
  // 一覧を作り、id の物を選ぶ（無ければ先頭）
  show(id) {
    const o = this, list = this.q('.pkList');
    list.innerHTML = o.items.map((it) => `<button class="pkCard">${it.card}${it.id === o.current ? '<span class="pkNow">使用中</span>' : this.locked(it.id) ? '<span class="pkLock">りんごチケット1枚</span>' : ''}</button>`).join('');
    [...list.children].forEach((b, i) => { b.onclick = () => this.select(i); });
    this.i = -1; this.select(Math.max(0, o.items.findIndex((it) => it.id === id)), true);
  }
  // まだ開放していないか。lock = { has(id), tickets(), nextKm(), open(id) }
  locked(id) { return !!this.lock && !this.lock.has(id); }
  okText() {
    const it = this.items[this.i], lock = this.locked(it.id), n = lock ? this.lock.tickets() : 0;
    this.q('.pkOk').classList.toggle('off', lock && n < 1);
    if (lock) { this.q('.pkOk').textContent = n < 1 ? `りんごチケット不足（次の1枚まで あと ${this.lock.nextKm().toFixed(1)}km）` : this.sure === it.id ? 'もう一度押すと開放して使う' : `りんごチケット1枚で開放（残り ${n}枚）`; return; }
    this.q('.pkOk').textContent = it.id === this.current && this.rev === this.rev0 ? 'このまま使う' : this.okLabel;
  }
  select(i, scroll) {
    if (i !== this.i) this.sure = null;
    this.i = i;
    const cards = [...this.q('.pkList').children];
    cards.forEach((b, k) => b.classList.toggle('on', k === i));
    if (scroll) cards[i].scrollIntoView({ block: 'nearest' });
    this.q('.pkInfo').innerHTML = this.items[i].detail(this.rev);
    this.q('.pkInfo').scrollTop = 0;
    this.okText(); this.after?.(this.el);
  }
  // 左右 = 1つ、上下 = 1段。端では止まる
  move(dx, dy) {
    if (!dx && !dy) return;
    const cols = getComputedStyle(this.q('.pkList')).gridTemplateColumns.split(' ').length, n = this.items.length, j = this.i + dx + dy * cols;
    if (j >= 0 && j < n) this.select(j, true);
    else if (dy > 0 && Math.floor(this.i / cols) < Math.floor((n - 1) / cols)) this.select(n - 1, true);
  }
  flipRev() { if (this.q('[data-rev]')) { this.rev = !this.rev; this.select(this.i); } }
  ok() {
    const id = this.items[this.i].id;
    if (this.locked(id)) { // 押し間違いで使わないよう、2回押して開放する
      if (this.lock.tickets() < 1) return;
      if (this.sure !== id) { this.sure = id; this.okText(); return; }
      if (!this.lock.open(id)) return;
    }
    this.close(); if (id !== this.current || this.rev !== this.rev0) this.onPick(id, this.rev);
  }
  close() { this.el.classList.remove('open'); }
}

const table = (rows) => `<table>${rows.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</table>`;

export function carItems(cards) {
  const max = { ps: Math.max(...cards.map((c) => c.ps)), nm: Math.max(...cards.map((c) => c.nm)), pwr: Math.min(...cards.map((c) => c.pwr)) };
  const bar = (label, r) => `<div class="pkBar"><span>${label}</span><i><b style="width:${Math.round(r * 100)}%"></b></i></div>`;
  return cards.map((c) => ({
    id: c.id, c,
    card: `<img loading="lazy" src="img/cars/${c.id}.png" alt=""><span class="pkName"><small>${esc(c.maker)} ${esc(c.sub.split("・")[0])}</small>${esc(c.jp)}<small>${c.ps}PS・${c.mass.toLocaleString()}kg・${c.drive === 'AWD' ? '4WD' : c.drive}</small></span>${c.paint ? `<i class="pkDot" style="background:#${c.paint.hex.toString(16).padStart(6, '0')}"></i>` : ''}`,
    detail: () => `<img class="pkBig" src="img/cars/${c.id}.png" alt=""><h3><small>${esc(c.maker)}</small>${esc(c.jp)}<small>${esc(c.sub)}</small></h3>`
      + (c.paint ? `<p class="pkNote">ボディカラー：${c.paint.name}（絵は純正の色）</p>` : '')
      + bar('出力', c.ps / max.ps) + bar('トルク', c.nm / max.nm) + bar('身軽さ', max.pwr / c.pwr)
      + table(c.rows) + (c.check ? `<p class="pkNote">※${esc(c.check)}</p>` : ''),
  }));
}

// 車の選択画面の絞り込みと並べ替え（v0.68。車が増えても探せるように）
export function carTools(items) {
  const count = (f) => items.reduce((m, it) => m.set(f(it.c), (m.get(f(it.c)) || 0) + 1), new Map()), dr = (c) => (c.drive === 'AWD' ? '4WD' : c.drive);
  const by = (f, name, m = count(f)) => [{ v: '', name }, ...[...m].map(([v, n]) => ({ v, name: `${v}（${n}）`, keep: (it) => f(it.c) === v }))];
  return [
    { id: 'maker', label: 'メーカー', options: by((c) => c.maker, 'すべてのメーカー') },
    { id: 'drive', label: '駆動方式', options: by(dr, 'すべての駆動方式') },
    { id: 'own', label: '開放', options: [{ v: '', name: '開放：すべて' }, { v: '1', name: '開放済み', keep: (it, p) => !p.locked(it.id) }, { v: '0', name: 'まだの車', keep: (it, p) => p.locked(it.id) }] },
    { id: 'sort', label: '並べ方', options: [{ v: '', name: '追加した順' }, { v: 'ps', name: '馬力の大きい順', sort: (a, b) => b.c.ps - a.c.ps }, { v: 'mass', name: '軽い順', sort: (a, b) => a.c.mass - b.c.mass }, { v: 'pwr', name: '身軽さの順', sort: (a, b) => a.c.pwr - b.c.pwr }] },
  ];
}

// コース図（北が上）と標高の線
function mapSvg(c, big, fwd = true) {
  const W = big ? 420 : 120, H = big ? 250 : 76, pad = big ? 16 : 6;
  // 測点 v の、線の上での番号（小数）
  const idx = (v) => { let f = (v + (c.pt0 || 0)) / c.length; if (c.loop) f %= 1; return Math.max(0, Math.min(1, fwd ? f : 1 - f)) * (c.line.length - 1); };
  const on = (Q, q) => { const i = Math.min(Q.length - 2, Math.floor(q)), t = q - i; return [Q[i][0] + (Q[i + 1][0] - Q[i][0]) * t, Q[i][1] + (Q[i + 1][1] - Q[i][1]) * t]; };
  const xs = c.line.map((p) => p[0]), zs = c.line.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const k = Math.min((W - 2 * pad) / Math.max(1, x1 - x0), (H - 2 * pad) / Math.max(1, z1 - z0));
  const P = c.line.map(([x, z]) => [(W - (x1 - x0) * k) / 2 + (x - x0) * k, (H - (z1 - z0) * k) / 2 + (z - z0) * k]);
  const dot = (p, col) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${big ? 6 : 3}" fill="${col}"/>`;
  // 測点（m）：順走のスタートから。長いコースは 2km、短いコースは 500m ごと
  let pts = '';
  const step = c.length > 6000 ? 2000 : 500;
  if (big) for (let v = step; v < c.length - (c.pt0 || 0); v += step) {
    const [x, y] = on(P, idx(v));
    pts += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="#cfe8d8" stroke="#1a1d20"/><text x="${(x + 7).toFixed(1)}" y="${(y + 4).toFixed(1)}" font-size="12" fill="#cfe8d8" stroke="#14181b" stroke-width="3" paint-order="stroke">${v}</text>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" class="${big ? 'pkMap' : 'pkMini'}"><polyline points="${P.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#f2f2ee" stroke-width="${big ? 4 : 2}" stroke-linejoin="round" stroke-linecap="round"/>${c.loop ? '' : dot(P[P.length - 1], '#ff5a40')}${dot(P[0], '#2fe07a')}${pts}</svg>`;
}
function profSvg(c) {
  const W = 420, H = 70, r = Math.max(40, c.max - c.min), n = c.prof.length - 1;
  const P = c.prof.map((y, i) => `${(i / n * W).toFixed(1)},${(H - 6 - (y - c.min) / r * (H - 16)).toFixed(1)}`);
  return `<svg viewBox="0 0 ${W} ${H}" class="pkProf"><polygon points="0,${H} ${P.join(' ')} ${W},${H}" fill="#2fe07a33" stroke="none"/><polyline points="${P.join(' ')}" fill="none" stroke="#2fe07a" stroke-width="2"/></svg>`;
}
// 走行記録（game/ranking.js）。車種を混ぜて速い順
const day = (d) => { const t = new Date(d || NaN); return isNaN(t) ? '' : `${t.getFullYear()}/${t.getMonth() + 1}/${t.getDate()}`; };
function rankHtml(all, carName, n) {
  return all.map((g) => `${g.laps ? `<p class="pkNote">${g.laps}周</p>` : ''}<table class="pkRank">${g.list.slice(0, n).map((e, i) => `<tr class="${i < 3 ? 'top' : ''}"><th>${i + 1}</th><td>${fmt(e.t)}</td><td>${esc(carName(e.c))}</td><td>${day(e.d)}</td></tr>`).join('')}</table>`).join('') || '<p class="pkText">まだ記録がありません。ゴールすると残ります。</p>';
}
// AIのゴースト（game/rival.js）のタイム。周回コースは決めた周回数の分
const aiHtml = (name, t) => (!t ? '' : `<p class="pkNote">${name} ${Array.isArray(t) ? `${LAPS}周 ${fmt(t[LAPS - 1])}` : fmt(t)}</p>`);
// rank = true はランキングの画面（記録だけを長く出す）
export function courseItems(courses, info, carName, rank = false, ai = []) { // ai = [{ name, times }]
  return courses.filter((c) => info[c.id]).map((m) => {
    // 道のデータの向き → 順走の向きにそろえる（flip のコースは逆にする）。逆走の時はさらに逆
    const flip = (c) => ({ ...c, line: [...c.line].reverse(), prof: [...c.prof].reverse() });
    const c0 = m.flip ? flip(info[m.id]) : info[m.id], km0 = (c0.length / 1000).toFixed(1) + 'km', D = m.dirs || ['順走', '逆走'];
    return {
      id: m.id,
      card: `${mapSvg(c0)}<span class="pkName"><small>${esc(m.kind)}</small>${esc(m.name)}<small>${c0.pad ? `${c0.length}m・パイロン ${c0.cones}本` : `${c0.loop ? '1周 ' : ''}${km0}・標高差 ${c0.max - c0.min}m`}</small></span>`,
      detail(rev) {
        const c = m.revFile && rev ? info[m.id].rev : c0, km = (c.length / 1000).toFixed(1) + 'km', back = m.revFile ? false : !!rev !== !!m.flip; // revFile = 反対側の車線は別の道のデータ
        const d = rev && !m.revFile ? flip(c) : c, dir = `<div class="pkDir"><button data-rev="0" class="${rev ? '' : 'on'}">${D[0]}</button><button data-rev="1" class="${rev ? 'on' : ''}">${D[1]}</button></div>`;
        const rec = `<div data-part="rec"><p class="pkNote">走行記録ランキング（${D[rev ? 1 : 0]}・全車種）</p>${rankHtml(rankings(c.dataId, back), carName, rank ? 50 : 5)}${ai.map((a) => aiHtml(a.name, a.times[`${(m.revFile && rev ? m.revFile : m.file).replace(/^data\/|\.json$/g, '')}-${back ? 'r' : 'f'}`])).join('')}</div>`;
        if (rank) return `<h3><small>${esc(m.kind)}・${esc(m.area)}</small>${esc(m.name)}</h3>${dir}${rec}<p class="pkNote">この端末のブラウザに残っている自分の記録です。</p>`;
        return `${mapSvg(d, true, m.revFile ? true : !rev)}<h3><small>${esc(m.kind)}・${esc(m.area)}</small>${esc(m.name)}</h3>${dir}`
          + `<p class="pkText">${esc(m.text)}${rev && !m.revFile ? '（逆走は、この反対の向きに走る）' : ''}</p>`
          + (c.pad ? '' : `<p class="pkNote">標高（左がスタート）</p>${profSvg(d)}`)
          + table(c.pad ? [['長さ', c.length + 'm'], ['パイロン', `${c.cones}本（当たると1本 +5秒）`], ['通り間違い', '1か所 +10秒'], ['場所', '架空の施設（舗装は実際の敷地の位置）']] : [['長さ', (c.loop ? '1周 ' : '') + km], ['標高', `${c.min}〜${c.max}m（差 ${c.max - c.min}m）`], ['道幅（平均）', `${c.width}m`], ['形', c.loop ? '周回' : 'スタート → ゴール']])
          + rec;
      },
    };
  });
}
