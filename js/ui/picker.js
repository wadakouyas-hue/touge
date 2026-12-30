// 選択画面（v0.149、yas 2026-12-29：車は「見渡す」、コースは「稜線に並ぶ」）。決めると onPick(id)
//   kind = car（メーカーごとの小さな絵と、選んだ1台）/ course（高低の線と、全コースの形）/ rank（記録の表）/ 無し（図鑑・ボディカラー）。大きさは開始画面と同じ --u で決める
import { ICONS } from './ridge.js';
import { rankings } from '../game/ranking.js';
import { LAPS } from '../game/timeattack.js';
import { LEVELS, runKey, cupSvg } from '../game/cry.js';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;

const svg = (p) => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;

export class Picker {
  constructor(el) {
    this.el = el;
    el.innerHTML = `<div class="pkHead"><button class="pkClose" aria-label="閉じる">${svg('<path d="M14.500 5L8 12l6.500 7"/>')}</button><h2></h2><div class="pkTools"></div><button class="pkI" aria-label="くわしい内容">${svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.500v.2"/>')}</button><span class="pkTk" title="りんごチケット">${svg(ICONS.apple)}<b></b></span></div><div class="pkBody"><div class="pkLeft"><p class="pkMemo"></p><div class="pkList"></div></div><div class="pkDetail"><div class="pkInfo"></div><button class="pkOk"><i></i><span></span></button></div></div>`;
    this.q = (c) => el.querySelector(c);
    this.q('.pkClose').onclick = () => this.close();
    this.q('.pkOk').onclick = () => this.ok(); this.q('.pkI').onclick = () => this.toggleInfo();
    addEventListener('resize', () => { if (this.opened) { this.fit(); this.select(this.i); } });
    this.q('.pkTools').onchange = (e) => { const s = e.target.closest('select'); if (!s) return; this.pick[s.dataset.f] = s.value; this.applyTools(s.dataset.f); s.blur(); };
    // 順走・逆走の切り替え（コースの時だけ出る）
    this.q('.pkInfo').onclick = (e) => { const b = e.target.closest('[data-rev]'); if (b) { this.rev = b.dataset.rev === '1'; this.select(this.i); } const l = e.target.closest('[data-lv]'); if (l) { this.cry.lv = +l.dataset.lv; this.select(this.i); } };
    // 開いている間のキーはゲームに渡さない
    addEventListener('keydown', (e) => {
      if (!this.opened) return;
      e.stopImmediatePropagation();
      const d = { ArrowDown: [0, 1], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowLeft: [-1, 0] }[e.key];
      if (d) { e.preventDefault(); this.move(...d); }
      else if (e.key === 'Enter') { e.preventDefault(); this.ok(); }
      else if (e.key === 'Escape') this.close();
      else if (e.key === 'i' || e.key === 'I') this.toggleInfo();
    }, true);
  }
  // 画面に合わせた大きさ（開始画面と同じ決まり：Mac 1280×720・iPhone 844×390 が基準）
  fit() {
    const W = innerWidth, H = innerHeight, ph = H <= 480, cs = getComputedStyle(this.el), u = Math.max(ph ? 0.8 : 0.72, ph ? Math.min(W / 844, H / 390) : Math.min(W / 1280, H / 720)), S = this.el.style;
    const L = Math.max((ph ? 34 : 56) * u, (parseFloat(cs.paddingLeft) || 0) + 8), R = Math.max((ph ? 34 : 56) * u, (parseFloat(cs.paddingRight) || 0) + 8);
    S.setProperty('--u', u + 'px'); S.setProperty('--L', L + 'px'); S.setProperty('--R', R + 'px'); this.box = { W, H, u, ph, L, R };
  }
  toggleInfo() { if (this.q('.pkPanel')) this.el.classList.toggle('info'); }
  get opened() { return this.el.classList.contains('open'); }
  // o: { title, items: [{ id, card, detail(rev) }], current, start = 始めに見せる物（無ければ current）, okLabel, onPick(id, rev), rev = 逆走か（コースだけ） }
  open(o) {
    Object.assign(this, { rev: false, lock: null, tools: null, unit: '台', note: '', after: null, start: null, kind: '', cry: null }, o); this.sure = null; this.rev0 = this.rev; this.all = o.items;
    this.q('h2').textContent = o.title;
    this.q('.pkTools').hidden = !this.tools; this.q('.pkMemo').textContent = this.note; this.el.dataset.kind = this.kind; this.el.classList.remove('info');
    this.q('.pkTk').hidden = !this.lock; if (this.lock) this.q('.pkTk b').textContent = this.lock.tickets();
    this.fit(); this.el.classList.add('open'); document.body.classList.add('picking');
    if (this.tools) { // 絞り込みは開くたびに「すべて」から始める（使用中の車が必ず見えるように）
      this.pick = Object.fromEntries(this.tools.map((t) => [t.id, t.options[0].v]));
      this.q('.pkTools').innerHTML = this.tools.map((t) => `<select data-f="${t.id}" aria-label="${esc(t.label)}">${t.options.map((x) => `<option value="${esc(x.v)}">${esc(x.name)}</option>`).join('')}</select>`).join('') + '<span class="pkCount"></span>';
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
    if (!this.tools) { this.toggleInfo(); return; }
    const t = this.tools[0], n = t.options.length, i = t.options.findIndex((x) => x.v === this.pick[t.id]);
    this.pick[t.id] = t.options[(i + d + n) % n].v; this.applyTools(t.id);
  }
  // 一覧を作り、id の物を選ぶ（無ければ先頭）
  show(id) {
    const o = this, list = this.q('.pkList');
    const grp = this.tools?.map((t) => t.options.find((x) => x.v === this.pick[t.id]).group).find(Boolean); let g0 = null; // 並べ方が「メーカーごと」の時は見出しを入れる
    const top = (it) => { const g = grp?.(it); if (!g || g === g0) return ''; g0 = g; return `<h4>${esc(g)}</h4>`; };
    list.innerHTML = o.items.map((it) => `${top(it)}<button class="pkCard${this.locked(it.id) ? ' lk' : ''}"${it.tip ? ` title="${esc(it.tip)}"` : ''}>${it.card}${it.id === o.current ? '<span class="pkNow">使用中</span>' : this.locked(it.id) ? '<span class="pkLock">りんごチケット1枚</span>' : ''}</button>`).join('');
    this.cards = [...list.querySelectorAll('.pkCard')]; this.cards.forEach((b, i) => { b.onclick = () => this.select(i); });
    this.i = -1; this.select(Math.max(0, o.items.findIndex((it) => it.id === id)), true);
  }
  // まだ開放していないか。lock = { has(id), tickets(), nextKm(), open(id) }
  locked(id) { return !!this.lock && !this.lock.has(id); }
  okText() {
    const it = this.items[this.i], lock = this.locked(it.id), n = lock ? this.lock.tickets() : 0, use = !this.cry && it.id === this.current && (it.one || this.rev === this.rev0);
    const b = this.q('.pkOk'); b.classList.toggle('off', lock && n < 1); b.classList.toggle('go', !lock);
    b.querySelector('i').innerHTML = svg(lock ? ICONS.apple : '<path d="M5 12.500l4.500 4.500L19 7.500"/>');
    b.querySelector('span').textContent = lock ? (n < 1 ? `りんごチケット不足（次の1枚まで あと ${this.lock.nextKm().toFixed(1)}km）` : this.sure === it.id ? 'もう一度押すと開放して使う' : `りんごチケット1枚で開放（残り ${n}枚）`) : use ? 'このまま使う' : this.okLabel;
  }
  select(i, scroll) {
    if (i !== this.i) this.sure = null;
    this.i = i;
    const cards = this.cards;
    cards.forEach((b, k) => b.classList.toggle('on', k === i));
    if (scroll) { const h = cards[i].previousElementSibling; if (h?.tagName === 'H4') h.scrollIntoView({ block: 'nearest' }); cards[i].scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    this.q('.pkInfo').innerHTML = this.items[i].detail(this.rev, this.box, this.cry?.lv);
    this.q('.pkInfo').scrollTop = 0;
    this.okText(); this.after?.(this.el);
  }
  // 左右 = 1つ、上下 = 見えている上下の段でいちばん近い物。端では止まる。コースは1列なので、上下で向き（順走・逆走）を変える
  move(dx, dy) {
    if (dx) { const j = this.i + dx; if (j >= 0 && j < this.items.length) this.select(j, true); return; }
    if (!dy) return;
    if (this.cry) { // 黒いCR-Y のモード：上下で、向きと速さを順に変える
      const one = this.items[this.i].one, n = LEVELS.length, k = (one || !this.rev ? 0 : n) + this.cry.lv + dy; if (k < 0 || k >= (one ? n : 2 * n)) return;
      this.rev = k >= n; this.cry.lv = k % n; this.select(this.i); return;
    }
    if (this.kind === 'course' || this.kind === 'rank') { if (!this.items[this.i].one && this.rev !== dy > 0) this.flipRev(); return; }
    const c = this.cards, a = c[this.i], y = a.offsetTop, L = c.map((e, k) => [e.offsetTop, Math.abs(e.offsetLeft - a.offsetLeft), k]).filter((e) => (e[0] - y) * dy > 4);
    if (!L.length) return;
    const row = dy > 0 ? Math.min(...L.map((e) => e[0])) : Math.max(...L.map((e) => e[0]));
    this.select(L.filter((e) => Math.abs(e[0] - row) < 4).sort((p, q) => p[1] - q[1])[0][2], true);
  }
  flipRev() { if (this.q('[data-rev]')) { this.rev = !this.rev; this.select(this.i); } else this.toggleInfo(); }
  ok() {
    const { id, one } = this.items[this.i];
    if (this.locked(id)) { // 押し間違いで使わないよう、2回押して開放する
      if (this.lock.tickets() < 1) return;
      if (this.sure !== id) { this.sure = id; this.okText(); return; }
      if (!this.lock.open(id)) return;
    }
    this.close(); if (this.cry) { this.onPick(id, !one && this.rev, this.cry.lv); return; } if (id !== this.current || !one && this.rev !== this.rev0) this.onPick(id, !one && this.rev);
  }
  close() { this.el.classList.remove('open', 'info'); document.body.classList.remove('picking'); }
}

const table = (rows) => `<table>${rows.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</table>`;

export function carItems(cards) {
  const max = { ps: Math.max(...cards.map((c) => c.ps)), nm: Math.max(...cards.map((c) => c.nm)), pwr: Math.min(...cards.map((c) => c.pwr)) };
  const bar = (label, v, r) => `<div class="pkBar"><span>${label}</span><em>${v}</em><i><b style="width:${Math.round(r * 100)}%"></b></i></div>`;
  return cards.map((c) => ({
    id: c.id, c, tip: `${c.maker} ${c.jp}`,
    card: `<img loading="lazy" src="img/cars/${c.id}.png" alt=""><span class="pkName"><small>${esc(c.maker)} ${esc(c.sub.split("・")[0])}</small>${esc(c.jp)}<small>${c.ps}PS・${c.mass.toLocaleString()}kg・${c.drive === 'AWD' ? '4WD' : c.drive}</small></span>${c.paint ? `<i class="pkDot" style="background:#${c.paint.hex.toString(16).padStart(6, '0')}"></i>` : ''}`,
    detail: (rev, box) => `<h3${long(c.jp, box, 30, 19)}><small>${esc(c.maker)}　${esc(c.sub)}</small>${esc(c.jp)}</h3><div class="pkStage"><img class="pkBig" src="img/cars/${c.id}.png" alt=""></div>`
      + `<div class="pkStat">${driveSvg(c.drive)}<div>${bar('出力', c.ps + 'PS', c.ps / max.ps)}${bar('トルク', c.nm + 'N·m', c.nm / max.nm)}${bar('軽さ', c.mass.toLocaleString() + 'kg', max.pwr / c.pwr)}</div></div>`
      + (c.paint ? `<p class="pkNote">ボディカラー：${c.paint.name}（絵は純正の色）</p>` : '')
      + `<div class="pkPanel">${table(c.rows)}${c.check ? `<p class="pkNote">※${esc(c.check)}</p>` : ''}</div>`,
  }));
}
// 長い名前は、右の欄に1行で収まる大きさまで縮める
function long(t, box, pc, ph) {
  if (!box) return '';
  const w = [...t].reduce((a, e) => a + (e < '\u0100' ? 0.62 : 1), 0), room = (box.W - box.L - box.R) / box.u - (box.ph ? 436 : 764), s = box.ph ? ph : pc;
  return ` style="font-size:calc(var(--u) * ${Math.max(box.ph ? 11 : 13, Math.min(s, room / w)).toFixed(1)})"`;
}
// 駆動方式：上から見た車。動く車輪だけ薄い緑
function driveSvg(d) {
  const f = d === 'FF' || d === 'AWD', r = d !== 'FF', w = (x, y, on) => `<rect x="${x}" y="${y}" width="3.4" height="6" rx="1"${on ? ' class="on"' : ''}/>`, name = d === 'AWD' ? '4WD' : d;
  return `<svg class="pkDrv" viewBox="0 0 24 24" role="img" aria-label="${name}"><title>${name}</title><rect x="7.5" y="2" width="9" height="20" rx="3" opacity=".6"/>${w(3, 4, f)}${w(17.6, 4, f)}${w(3, 14, r)}${w(17.6, 14, r)}</svg>`;
}

// 車の選択画面の絞り込みと並べ替え（v0.68。車が増えても探せるように）
export function carTools(items) {
  const count = (f) => items.reduce((m, it) => m.set(f(it.c), (m.get(f(it.c)) || 0) + 1), new Map()), dr = (c) => (c.drive === 'AWD' ? '4WD' : c.drive);
  const by = (f, name, m = count(f)) => [{ v: '', name }, ...[...m].map(([v, n]) => ({ v, name: `${v}（${n}）`, keep: (it) => f(it.c) === v }))];
  const mk = [...count((c) => c.maker)].sort((a, b) => b[1] - a[1]).map((e) => e[0]); // 台数の多いメーカーから
  return [
    { id: 'maker', label: 'メーカー', options: by((c) => c.maker, 'すべてのメーカー') },
    { id: 'drive', label: '駆動方式', options: by(dr, 'すべての駆動方式') },
    { id: 'own', label: '開放', options: [{ v: '', name: '開放：すべて' }, { v: '1', name: '開放済み', keep: (it, p) => !p.locked(it.id) }, { v: '0', name: 'まだの車', keep: (it, p) => p.locked(it.id) }] },
    { id: 'sort', label: '並べ方', options: [{ v: '', name: 'メーカーごと', sort: (a, b) => mk.indexOf(a.c.maker) - mk.indexOf(b.c.maker), group: (it) => it.c.maker }, { v: 'add', name: '追加した順' }, { v: 'ps', name: '馬力の大きい順', sort: (a, b) => b.c.ps - a.c.ps }, { v: 'mass', name: '軽い順', sort: (a, b) => a.c.mass - b.c.mass }, { v: 'pwr', name: '身軽さの順', sort: (a, b) => a.c.pwr - b.c.pwr }] },
  ];
}

// コース図（北が上）と標高の線
function mapSvg(c, big, fwd = true, num = true) {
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
  if (big && num) for (let v = step; v < c.length - (c.pt0 || 0); v += step) {
    const [x, y] = on(P, idx(v));
    pts += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="#e4e4e4" stroke="#181818"/><text x="${(x + 7).toFixed(1)}" y="${(y + 4).toFixed(1)}" font-size="12" fill="#e4e4e4" stroke="#181818" stroke-width="3" paint-order="stroke">${v}</text>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" class="${big ? 'pkMap' : 'pkMini'}"><polyline points="${P.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#fff" stroke-width="${big ? 2.2 : 1.6}" stroke-linejoin="round" stroke-linecap="round"/>${c.loop ? '' : dot(P[P.length - 1], '#fff')}${dot(P[0], '#96f0cd')}${pts}</svg>`;
}
// 高低の線（左がスタート）。画面の幅いっぱいに、開始画面と同じ形で描く
function ridgeSvg(c, { W, H, u, ph, L, R }) {
  const x0 = L + (ph ? 6 : 10) * u, x1 = W - R - (ph ? 6 : 10) * u, y0 = (ph ? 264 : 500) * u + (H - (ph ? 390 : 720) * u), hh = (ph ? 72 : 145) * u, lo = Math.min(...c.prof), k = hh / Math.max(25, Math.max(...c.prof) - lo), n = c.prof.length - 1;
  const P = c.prof.map((y, i) => [x0 + (x1 - x0) * i / n, y0 - (y - lo) * k]), d = P.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L'), s = P[0], e = P[n];
  return `<svg class="pkRidge" viewBox="0 0 ${W} ${H}"><path d="M0 ${s[1]}L${d}L${W} ${e[1]}V${H}H0Z" class="gnd"/><path d="M0 ${s[1]}H${s[0]}M${e[0]} ${e[1]}H${W}" opacity=".35"/><path d="M${d}" class="ln"/><circle cx="${s[0]}" cy="${s[1]}" r="${(ph ? 4 : 6) * u}" class="st"/><circle cx="${e[0]}" cy="${e[1]}" r="${(ph ? 3 : 4) * u}" class="en"/></svg>`;
}
// 走行記録（game/ranking.js）。車種を混ぜて速い順
const day = (d) => { const t = new Date(d || NaN); return isNaN(t) ? '' : `${t.getFullYear()}/${t.getMonth() + 1}/${t.getDate()}`; };
function rankHtml(all, carName, n) {
  return all.map((g) => `${g.laps ? `<p class="pkNote">${g.laps}周</p>` : ''}<table class="pkRank">${g.list.slice(0, n).map((e, i) => `<tr class="${i < 3 ? 'top' : ''}"><th>${i + 1}</th><td>${fmt(e.t)}</td><td>${esc(carName(e.c))}</td><td>${day(e.d)}</td></tr>`).join('')}</table>`).join('') || '<p class="pkText">まだ記録がありません。ゴールすると残ります。</p>';
}
// AIのゴースト（game/rival.js）のタイム。周回コースは決めた周回数の分
const aiHtml = (name, t) => (!t ? '' : `<p class="pkNote">${name} ${Array.isArray(t) ? `${LAPS}周 ${fmt(t[LAPS - 1])}` : fmt(t)}</p>`);
// rank = true はランキングの画面（記録だけを長く出す）
export function courseItems(courses, info, carName, rank = false, ai = [], cry = null) { // cry = { trophies }：黒いCR-Y のモード
  // ai = [{ name, times }]
  return courses.filter((c) => info[c.id]).map((m) => {
    // 道のデータの向き → 順走の向きにそろえる（flip のコースは逆にする）。逆走の時はさらに逆
    const flip = (c) => ({ ...c, line: [...c.line].reverse(), prof: [...c.prof].reverse() });
    const c0 = m.flip ? flip(info[m.id]) : info[m.id], km0 = (c0.length / 1000).toFixed(1) + 'km', D = m.dirs || ['順走', '逆走'];
    return {
      id: m.id, one: !!m.one, // one = 順走だけ
      tip: m.name, card: `${mapSvg(c0)}<span class="pkName"><small>${esc(m.kind)}</small>${esc(m.name)}<small>${c0.pad ? `${c0.length}m・パイロン ${c0.cones}本` : `${c0.loop ? '1周 ' : ''}${km0}・標高差 ${c0.max - c0.min}m`}</small></span>${cry ? `<span class="cups">${(m.one ? [false] : [false, true]).map((r) => cry.trophies.get(runKey(m, r))).map((v) => (v < 0 ? '<i></i>' : cupSvg(v))).join('')}</span>` : ''}`,
      detail(rev, box, lv = 0) {
        if (m.one) rev = false; const c = m.revFile && rev ? info[m.id].rev : c0, km = (c.length / 1000).toFixed(1) + 'km', back = m.revFile ? false : !!rev !== !!m.flip; // revFile = 反対側の車線は別の道のデータ
        const d = rev && !m.revFile ? flip(c) : c, dir = m.one && !cry ? '' : `<div class="pkDir">${m.one ? '' : `<button data-rev="0" class="${rev ? '' : 'on'}">${D[0]}</button><button data-rev="1" class="${rev ? 'on' : ''}">${D[1]}</button>`}${cry ? `<span class="pkLv">${LEVELS.map((l, i) => `<button data-lv="${i}" class="${i === lv ? 'on' : ''}">${l.name}</button>`).join('')}</span>` : ''}</div>`;
        const rec = `<div data-part="rec"><p class="pkNote">走行記録ランキング（${m.one ? '' : D[rev ? 1 : 0] + '・'}全車種）</p>${rankHtml(rankings(c.dataId, back), carName, rank ? 50 : 5)}${ai.map((a) => aiHtml(a.name, a.times[`${(m.revFile && rev ? m.revFile : m.file).replace(/^data\/|\.json$/g, '')}-${back ? 'r' : 'f'}`])).join('')}</div>`;
        const [, nm, sub] = m.name.match(/^([^（]+)(?:（(.+)）)?$/) || [0, m.name], best = rankings(c.dataId, back)[0]?.list[0]; // 周回コースは決めた周回数のベスト
        const t0 = cry && ai[0]?.times[runKey(m, rev)], cryT = Array.isArray(t0) ? t0[LAPS - 1] : t0, got = cry ? cry.trophies.get(runKey(m, rev)) : -1;
        const facts = [sub, c.pad ? `${c.length}m` : `${c.loop ? '1周 ' : ''}${km}`, c.pad ? '' : `標高 ${c.min}〜${c.max}m`, best && !rank ? `ベスト ${fmt(best.t)}` : '', cry && cryT ? `CR-Y ${fmt(cryT * LEVELS[lv].k)}` : ''].filter(Boolean).map((t) => `<span>${esc(t)}</span>`).join('') + (got >= 0 ? `<span>${cupSvg(got)}${LEVELS[got].name}</span>` : '');
        const head = `<h3><small>${esc(m.area)}</small>${esc(nm)}</h3><p class="pkFact">${facts}</p>${dir}`, map = mapSvg(d, true, m.revFile ? true : !rev, false).replace('pkMap', 'pkPlan');
        if (rank) return `${head}${map}<div class="pkRec">${rec}<p class="pkNote">この端末のブラウザに残っている自分の記録です。</p></div>`;
        return `${ridgeSvg(d, box)}${head}${map}<div class="pkPanel"><p class="pkText">${esc(m.text)}${rev && !m.revFile ? '（逆走は、この反対の向きに走る）' : ''}</p>${mapSvg(d, true, m.revFile ? true : !rev)}`
          + table(c.pad ? [['長さ', c.length + 'm'], ['パイロン', `${c.cones}本（当たると1本 +5秒）`], ['通り間違い', '1か所 +10秒'], ['場所', '架空の施設（舗装は実際の敷地の位置）']] : [['長さ', (c.loop ? '1周 ' : '') + km], ['標高', `${c.min}〜${c.max}m（差 ${c.max - c.min}m）`], ['道幅（平均）', `${c.width}m`], ['形', c.loop ? '周回' : 'スタート → ゴール']])
          + rec + '</div>';
      },
    };
  });
}
