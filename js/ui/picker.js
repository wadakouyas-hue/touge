// 車とコースの選択画面。左に一覧、右に選んだもののくわしい内容。決めると onPick(id)
import { rankings } from '../game/ranking.js';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;

export class Picker {
  constructor(el) {
    this.el = el;
    el.innerHTML = '<div class="pkHead"><h2></h2><button class="pkClose">閉じる</button></div><div class="pkBody"><div class="pkList"></div><div class="pkDetail"><div class="pkInfo"></div><button class="pkOk"></button></div></div>';
    this.q = (c) => el.querySelector(c);
    this.q('.pkClose').onclick = () => this.close();
    this.q('.pkOk').onclick = () => this.ok();
    // 順走・逆走の切り替え（コースの時だけ出る）
    this.q('.pkInfo').onclick = (e) => { const b = e.target.closest('[data-rev]'); if (b) { this.rev = b.dataset.rev === '1'; this.select(this.i); return; }
      // 区間：全区間／区間を選ぶ、−＋、記録のある区間
      const it = this.items[this.i], s = e.target.closest('[data-sec]'), n = e.target.closest('[data-step]'), id = it.id;
      if (s) { this.secs[id] = s.dataset.sec === 'all' ? null : s.dataset.sec === 'on' ? this.secs[id] || this.kept[id] || it.secInit() : s.dataset.sec.split('-').map(Number); if (this.secs[id]) this.kept[id] = this.secs[id]; this.select(this.i, false, true); }
      else if (n) { const [w, d] = n.dataset.step.split(','); this.setSec(w, (w === 'go') === !this.rev ? this.secs[id][0] + Number(d) : this.secs[id][1] + Number(d)); }
    };
    this.q('.pkInfo').oninput = (e) => { const w = e.target.dataset.end; if (w) this.setSec(w, Number(e.target.value)); };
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
  // o: { title, items: [{ id, card, detail(rev) }], current, okLabel, onPick(id, rev), rev = 逆走か（コースだけ） }
  open(o) {
    Object.assign(this, { rev: false, secs: {}, lock: null }, o); this.sure = null; this.rev0 = this.rev;
    this.secs = { ...this.secs }; this.kept = { ...this.secs, ...o.kept }; this.sec0 = String(this.secs[o.current] || '');
    this.q('h2').textContent = o.title;
    const list = this.q('.pkList');
    list.innerHTML = o.items.map((it) => `<button class="pkCard">${it.card}${it.id === o.current ? '<span class="pkNow">使用中</span>' : this.locked(it.id) ? '<span class="pkLock">りんごチケット1枚</span>' : ''}</button>`).join('');
    [...list.children].forEach((b, i) => { b.onclick = () => this.select(i); });
    this.el.classList.add('open');
    this.select(Math.max(0, o.items.findIndex((it) => it.id === o.current)), true);
  }
  // 区間の端を動かす（w = go スタート・to ゴール、v = 測点）。もう片方とは 200m 以上あける
  setSec(w, v) {
    const it = this.items[this.i], s = [...this.secs[it.id]], k = (w === 'go') === !this.rev ? 0 : 1, m = it.secMax;
    s[k] = Math.max(k ? 200 : 0, Math.min(k ? m : m - 200, v)); if (s[1] - s[0] < 200) s[1 - k] = s[k] + (k ? -200 : 200);
    this.secs[it.id] = this.kept[it.id] = s;
    const P = it.parts(this.rev, s); for (const e of this.q('.pkInfo').querySelectorAll('[data-part]')) e.innerHTML = P[e.dataset.part];
    for (const e of this.q('.pkInfo').querySelectorAll('[data-end]')) e.value = s[(e.dataset.end === 'go') === !this.rev ? 0 : 1];
    this.okText();
  }
  // まだ開放していないか。lock = { has(id), tickets(), nextKm(), open(id) }
  locked(id) { return !!this.lock && !this.lock.has(id); }
  okText() {
    const it = this.items[this.i], s = this.secs[it.id], lock = this.locked(it.id), n = lock ? this.lock.tickets() : 0;
    this.q('.pkOk').classList.toggle('off', lock && n < 1);
    if (lock) { this.q('.pkOk').textContent = n < 1 ? `りんごチケット不足（次の1枚まで あと ${this.lock.nextKm().toFixed(1)}km）` : this.sure === it.id ? 'もう一度押すと開放して使う' : `りんごチケット1枚で開放（残り ${n}枚）`; return; }
    this.q('.pkOk').textContent = it.id === this.current && this.rev === this.rev0 && String(s || '') === this.sec0 ? 'このまま使う' : s ? 'この区間で走る' : this.okLabel;
  }
  select(i, scroll, keep) {
    if (i !== this.i) this.sure = null;
    this.i = i;
    const cards = [...this.q('.pkList').children];
    cards.forEach((b, k) => b.classList.toggle('on', k === i));
    if (scroll) cards[i].scrollIntoView({ block: 'nearest' });
    this.q('.pkInfo').innerHTML = this.items[i].detail(this.rev, this.secs[this.items[i].id]);
    if (!keep) this.q('.pkInfo').scrollTop = 0;
    this.okText();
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
    this.close(); if (id !== this.current || this.rev !== this.rev0 || String(this.secs[id] || '') !== this.sec0) this.onPick(id, this.rev, this.secs[id] || null);
  }
  close() { this.el.classList.remove('open'); }
}

const table = (rows) => `<table>${rows.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</table>`;

export function carItems(cards) {
  const max = { ps: Math.max(...cards.map((c) => c.ps)), nm: Math.max(...cards.map((c) => c.nm)), pwr: Math.min(...cards.map((c) => c.pwr)) };
  const bar = (label, r) => `<div class="pkBar"><span>${label}</span><i><b style="width:${Math.round(r * 100)}%"></b></i></div>`;
  return cards.map((c) => ({
    id: c.id,
    card: `<img src="img/cars/${c.id}.png" alt=""><span class="pkName"><small>${esc(c.maker)} ${esc(c.sub.split("・")[0])}</small>${esc(c.jp)}<small>${c.ps}PS・${c.mass.toLocaleString()}kg・${c.drive === 'AWD' ? '4WD' : c.drive}</small></span>`,
    detail: () => `<img class="pkBig" src="img/cars/${c.id}.png" alt=""><h3><small>${esc(c.maker)}</small>${esc(c.jp)}<small>${esc(c.sub)}</small></h3>`
      + bar('出力', c.ps / max.ps) + bar('トルク', c.nm / max.nm) + bar('身軽さ', max.pwr / c.pwr)
      + table(c.rows) + (c.check ? `<p class="pkNote">※${esc(c.check)}</p>` : ''),
  }));
}

// コース図（北が上）と標高の線
// sec = [a, b] 測点。その区間だけを緑で重ねる
function mapSvg(c, big, fwd = true, sec = null) {
  const W = big ? 420 : 120, H = big ? 250 : 76, pad = big ? 16 : 6;
  // 測点 v の、線の上での番号（小数）
  const idx = (v) => { let f = (v + (c.pt0 || 0)) / c.length; if (c.loop) f %= 1; return Math.max(0, Math.min(1, fwd ? f : 1 - f)) * (c.line.length - 1); };
  const inSec = (Q) => { const a = idx(sec[fwd ? 0 : 1]), b = idx(sec[fwd ? 1 : 0]), k = (i) => (a <= b ? i > a && i < b : i > a || i < b); return a <= b ? Q.filter((_, i) => k(i)) : [...Q.filter((_, i) => i > a), ...Q.filter((_, i) => i < b)]; };
  const on = (Q, q) => { const i = Math.min(Q.length - 2, Math.floor(q)), t = q - i; return [Q[i][0] + (Q[i + 1][0] - Q[i][0]) * t, Q[i][1] + (Q[i + 1][1] - Q[i][1]) * t]; };
  // 区間を選んでいる時は、その区間が大きく見えるように寄る（まわりも少し入れる）
  const see = sec ? [on(c.line, idx(sec[0])), ...inSec(c.line), on(c.line, idx(sec[1]))] : c.line;
  const xs = see.map((p) => p[0]), zs = see.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const mg = sec ? 45 : pad, k = Math.min((W - 2 * mg) / Math.max(1, x1 - x0), (H - 2 * mg) / Math.max(1, z1 - z0));
  const P = c.line.map(([x, z]) => [(W - (x1 - x0) * k) / 2 + (x - x0) * k, (H - (z1 - z0) * k) / 2 + (z - z0) * k]);
  const dot = (p, col) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${big ? 6 : 3}" fill="${col}"/>`;
  // 測点（m）：順走のスタートから。長いコースは 2km、短いコースは 500m ごと
  let pts = '';
  const step = sec ? [100, 200, 500, 1000, 2000].find((v) => (sec[1] - sec[0]) / v <= 6) || 2000 : c.length > 6000 ? 2000 : 500;
  if (big) for (let v = step; v < c.length - (c.pt0 || 0); v += step) {
    const [x, y] = on(P, idx(v)); if (x < 0 || x > W || y < 0 || y > H) continue;
    pts += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="#cfe8d8" stroke="#1a1d20"/><text x="${(x + 7).toFixed(1)}" y="${(y + 4).toFixed(1)}" font-size="12" fill="#cfe8d8" stroke="#14181b" stroke-width="3" paint-order="stroke">${v}</text>`;
  }
  let hi = '', ends = [P[0], P[P.length - 1]];
  if (sec) {
    ends = [on(P, idx(sec[fwd ? 0 : 1])), on(P, idx(sec[fwd ? 1 : 0]))]; const mid = inSec(P);
    hi = `<polyline points="${[ends[0], ...mid, ends[1]].map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#2fe07a" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" class="${big ? 'pkMap' : 'pkMini'}"><polyline points="${P.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${sec ? '#7c838a' : '#f2f2ee'}" stroke-width="${big ? 4 : 2}" stroke-linejoin="round" stroke-linecap="round"/>${hi}${c.loop && !sec ? '' : dot(ends[1], '#ff5a40')}${dot(ends[0], sec ? '#ffffff' : '#2fe07a')}${pts}</svg>`;
}
function profSvg(c, x0 = 0, x1 = 0) { // x0〜x1 = 選んだ区間（左端からの割合）
  const W = 420, H = 70, r = Math.max(40, c.max - c.min), n = c.prof.length - 1;
  const P = c.prof.map((y, i) => `${(i / n * W).toFixed(1)},${(H - 6 - (y - c.min) / r * (H - 16)).toFixed(1)}`);
  return `<svg viewBox="0 0 ${W} ${H}" class="pkProf"><polygon points="0,${H} ${P.join(' ')} ${W},${H}" fill="#2fe07a33" stroke="none"/>${x1 > x0 ? `<rect x="${(x0 * W).toFixed(1)}" y="0" width="${((x1 - x0) * W).toFixed(1)}" height="${H}" fill="#2fe07a44"/>` : ''}<polyline points="${P.join(' ')}" fill="none" stroke="#2fe07a" stroke-width="2"/></svg>`;
}
// 走行記録（game/ranking.js）。車種を混ぜて速い順。sec = [a, b] ならその区間、無しなら全区間
const day = (d) => { const t = new Date(d || NaN); return isNaN(t) ? '' : `${t.getFullYear()}/${t.getMonth() + 1}/${t.getDate()}`; };
function rankHtml(all, sec, carName, n) {
  const G = all.filter((g) => g.sec === (sec ? sec.join('-') : ''));
  return G.map((g) => `${g.laps ? `<p class="pkNote">${g.laps}周</p>` : ''}<table class="pkRank">${g.list.slice(0, n).map((e, i) => `<tr class="${i < 3 ? 'top' : ''}"><th>${i + 1}</th><td>${fmt(e.t)}</td><td>${esc(carName(e.c))}</td><td>${day(e.d)}</td></tr>`).join('')}</table>`).join('') || '<p class="pkText">まだ記録がありません。ゴールすると残ります。</p>';
}
const STEP = 50; // 区間の端を動かす単位 m
// rank = true はランキングの画面（記録だけを長く出す）
export function courseItems(courses, info, carName, rank = false) {
  return courses.filter((c) => info[c.id]).map((m) => {
    // 道のデータの向き → 順走の向きにそろえる（flip のコースは逆にする）。逆走の時はさらに逆
    const flip = (c) => ({ ...c, line: [...c.line].reverse(), prof: [...c.prof].reverse() });
    const c = m.flip ? flip(info[m.id]) : info[m.id], km = (c.length / 1000).toFixed(1) + 'km', secMax = Math.floor((c.loop ? c.length - 50 : c.length - (c.pt0 || 0)) / STEP) * STEP;
    return {
      id: m.id,
      card: `${mapSvg(c)}<span class="pkName"><small>${esc(m.kind)}</small>${esc(m.name)}<small>${c.pad ? `${c.length}m・パイロン ${c.cones}本` : `${c.loop ? '1周 ' : ''}${km}・標高差 ${c.max - c.min}m`}</small></span>`,
      secMax, secInit: () => { const q = Math.round(secMax / 3 / STEP) * STEP; return [q, Math.max(q + 200, Math.min(secMax, q * 2))]; },
      parts: (rev, sec) => {
        const d = rev ? flip(c) : c, all = rankings(c.dataId, !!rev !== !!m.flip), secs = [...new Set(all.map((g) => g.sec).filter(Boolean))].sort((a, b) => parseInt(a, 10) - parseInt(b, 10)), name = rev ? '逆走' : '順走';
        const fr = (v) => { const f = (v + (c.pt0 || 0)) / c.length; return rev ? 1 - f : f; }, x = sec ? [fr(sec[0]), fr(sec[1])].sort((a, b) => a - b) : [0, 0];
        return {
          map: mapSvg(d, true, !rev, sec), prof: profSvg(d, x[0], x[1]), go: sec ? `${sec[rev ? 1 : 0]}m` : '', to: sec ? `${sec[rev ? 0 : 1]}m` : '', len: sec ? `区間の長さ ${((sec[1] - sec[0]) / 1000).toFixed(2)}km。スタートの約100m手前から走り出す` : '',
          rec: `<p class="pkNote">走行記録ランキング（${name}${sec ? `・区間 ${sec[rev ? 1 : 0]}→${sec[rev ? 0 : 1]}m` : ''}・全車種）</p>` + rankHtml(all, sec, carName, rank ? 50 : 5),
          old: secs.length ? `<p class="pkNote">記録のある区間</p><div class="pkSecs">${secs.map((v) => { const [a, b] = v.split('-'); return `<button data-sec="${v}"${sec && sec.join('-') === v ? ' class="on"' : ''}>${rev ? b : a}→${rev ? a : b}m</button>`; }).join('')}</div>` : '',
        };
      },
      detail(rev, sec) {
        const P = this.parts(rev, sec), part = (k, tag = 'div') => `<${tag} data-part="${k}">${P[k]}</${tag}>`;
        if (rank) return `<h3><small>${esc(m.kind)}・${esc(m.area)}</small>${esc(m.name)}</h3><div class="pkDir"><button data-rev="0" class="${rev ? '' : 'on'}">順走</button><button data-rev="1" class="${rev ? 'on' : ''}">逆走</button></div>`
          + part('rec') + (P.old ? `<div class="pkDir"><button data-sec="all" class="${sec ? '' : 'on'}">全区間</button></div>${part('old')}` : '') + '<p class="pkNote">この端末のブラウザに残っている自分の記録です。</p>';
        const end = (w, label) => `<div class="pkEnd"><span>${label}</span><button data-step="${w},-${STEP}">−</button><input type="range" data-end="${w}" min="0" max="${secMax}" step="${STEP}" value="${sec[(w === 'go') === !rev ? 0 : 1]}"><button data-step="${w},${STEP}">＋</button>${part(w, 'b')}</div>`;
        return `${part('map')}<h3><small>${esc(m.kind)}・${esc(m.area)}</small>${esc(m.name)}</h3><div class="pkDir"><button data-rev="0" class="${rev ? '' : 'on'}">順走</button><button data-rev="1" class="${rev ? 'on' : ''}">逆走</button></div>`
          + (c.pad ? '' : `<div class="pkDir"><button data-sec="all" class="${sec ? '' : 'on'}">全区間</button><button data-sec="on" class="${sec ? 'on' : ''}">区間を選ぶ</button></div>`)
          + (sec ? end('go', 'スタート') + end('to', 'ゴール') + `<p class="pkNote" data-part="len">${P.len}</p>` : '')
          + `<p class="pkText">${esc(m.text)}${rev ? '（逆走は、この反対の向きに走る）' : ''}</p>`
          + (c.pad ? '' : `<p class="pkNote">標高（左がスタート）</p>${part('prof')}`)
          + table(c.pad ? [['長さ', c.length + 'm'], ['パイロン', `${c.cones}本（当たると1本 +5秒）`], ['通り間違い', '1か所 +10秒'], ['場所', '架空の施設（舗装は実際の敷地の位置）']] : [['長さ', (c.loop ? '1周 ' : '') + km], ['標高', `${c.min}〜${c.max}m（差 ${c.max - c.min}m）`], ['道幅（平均）', `${c.width}m`], ['形', c.loop ? '周回' : 'スタート → ゴール']])
          + part('rec') + part('old');
      },
    };
  });
}
