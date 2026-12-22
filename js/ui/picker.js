// 車とコースの選択画面。左に一覧、右に選んだもののくわしい内容。決めると onPick(id)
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
  // o: { title, items: [{ id, card, detail(rev) }], current, okLabel, onPick(id, rev), rev = 逆走か（コースだけ） }
  open(o) {
    Object.assign(this, { rev: false }, o); this.rev0 = this.rev;
    this.q('h2').textContent = o.title;
    const list = this.q('.pkList');
    list.innerHTML = o.items.map((it) => `<button class="pkCard">${it.card}${it.id === o.current ? '<span class="pkNow">使用中</span>' : ''}</button>`).join('');
    [...list.children].forEach((b, i) => { b.onclick = () => this.select(i); });
    this.el.classList.add('open');
    this.select(Math.max(0, o.items.findIndex((it) => it.id === o.current)), true);
  }
  select(i, scroll) {
    this.i = i;
    const cards = [...this.q('.pkList').children];
    cards.forEach((b, k) => b.classList.toggle('on', k === i));
    if (scroll) cards[i].scrollIntoView({ block: 'nearest' });
    this.q('.pkInfo').innerHTML = this.items[i].detail(this.rev);
    this.q('.pkInfo').scrollTop = 0;
    this.q('.pkOk').textContent = this.items[i].id === this.current && this.rev === this.rev0 ? 'このまま使う' : this.okLabel;
  }
  // 左右 = 1つ、上下 = 1段。端では止まる
  move(dx, dy) {
    if (!dx && !dy) return;
    const cols = getComputedStyle(this.q('.pkList')).gridTemplateColumns.split(' ').length, n = this.items.length, j = this.i + dx + dy * cols;
    if (j >= 0 && j < n) this.select(j, true);
    else if (dy > 0 && Math.floor(this.i / cols) < Math.floor((n - 1) / cols)) this.select(n - 1, true);
  }
  flipRev() { if (this.q('[data-rev]')) { this.rev = !this.rev; this.select(this.i); } }
  ok() { const id = this.items[this.i].id; this.close(); if (id !== this.current || this.rev !== this.rev0) this.onPick(id, this.rev); }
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
function mapSvg(c, big, fwd = true) {
  const W = big ? 420 : 120, H = big ? 250 : 76, pad = big ? 16 : 6;
  const xs = c.line.map((p) => p[0]), zs = c.line.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const k = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (z1 - z0));
  const P = c.line.map(([x, z]) => [(W - (x1 - x0) * k) / 2 + (x - x0) * k, (H - (z1 - z0) * k) / 2 + (z - z0) * k]);
  const dot = (p, col) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${big ? 6 : 3}" fill="${col}"/>`;
  // 測点（m）：順走のスタートから。長いコースは 2km、短いコースは 500m ごと
  let pts = '';
  if (big) for (let v = c.length > 6000 ? 2000 : 500, st = v; v < c.length - (c.pt0 || 0); v += st) {
    const f = (v + (c.pt0 || 0)) / c.length, q = (fwd ? f : 1 - f) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(q)), t = q - i;
    const x = P[i][0] + (P[i + 1][0] - P[i][0]) * t, y = P[i][1] + (P[i + 1][1] - P[i][1]) * t;
    pts += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="#cfe8d8" stroke="#1a1d20"/><text x="${(x + 7).toFixed(1)}" y="${(y + 4).toFixed(1)}" font-size="12" fill="#cfe8d8" stroke="#14181b" stroke-width="3" paint-order="stroke">${v}</text>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" class="${big ? 'pkMap' : 'pkMini'}"><polyline points="${P.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#f2f2ee" stroke-width="${big ? 4 : 2}" stroke-linejoin="round" stroke-linecap="round"/>${c.loop ? '' : dot(P[P.length - 1], '#ff5a40')}${dot(P[0], '#2fe07a')}${pts}</svg>`;
}
function profSvg(c) {
  const W = 420, H = 70, r = Math.max(40, c.max - c.min), n = c.prof.length - 1;
  const P = c.prof.map((y, i) => `${(i / n * W).toFixed(1)},${(H - 6 - (y - c.min) / r * (H - 16)).toFixed(1)}`);
  return `<svg viewBox="0 0 ${W} ${H}" class="pkProf"><polygon points="0,${H} ${P.join(' ')} ${W},${H}" fill="#2fe07a33" stroke="none"/><polyline points="${P.join(' ')}" fill="none" stroke="#2fe07a" stroke-width="2"/></svg>`;
}
// そのコースの記録を車ごとに集める（timeattack.js の保存の形に合わせる）
function records(c, back, carName) {
  const pre = `touge.best.${c.dataId}${back ? '-rev' : ''}.`, out = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i); if (!k.startsWith(pre)) continue;
    try { const [car, laps] = k.slice(pre.length).split('.'); const b = JSON.parse(localStorage.getItem(k)); if (b && b.time) out.push([b.time, carName(car) + (laps ? `（${parseInt(laps, 10)}周）` : '')]); } catch (e) { /* 読めない記録は出さない */ }
  }
  return out.sort((a, b) => a[0] - b[0]);
}
export function courseItems(courses, info, carName) {
  return courses.filter((c) => info[c.id]).map((m) => {
    // 道のデータの向き → 順走の向きにそろえる（flip のコースは逆にする）。逆走の時はさらに逆
    const flip = (c) => ({ ...c, line: [...c.line].reverse(), prof: [...c.prof].reverse() });
    const c = m.flip ? flip(info[m.id]) : info[m.id], km = (c.length / 1000).toFixed(1) + 'km';
    return {
      id: m.id,
      card: `${mapSvg(c)}<span class="pkName"><small>${esc(m.area)}</small>${esc(m.name)}<small>${c.loop ? '1周 ' : ''}${km}・標高差 ${c.max - c.min}m</small></span>`,
      detail: (rev) => {
        const d = rev ? flip(c) : c, rec = records(c, !!rev !== !!m.flip, carName);
        return `${mapSvg(d, true, !rev)}<h3><small>${esc(m.area)}</small>${esc(m.name)}</h3><div class="pkDir"><button data-rev="0" class="${rev ? '' : 'on'}">順走</button><button data-rev="1" class="${rev ? 'on' : ''}">逆走</button></div><p class="pkText">${esc(m.text)}${rev ? '（逆走は、この反対の向きに走る）' : ''}</p>`
          + `<p class="pkNote">標高（左がスタート）</p>${profSvg(d)}`
          + table([['長さ', (c.loop ? '1周 ' : '') + km], ['標高', `${c.min}〜${c.max}m（差 ${c.max - c.min}m）`], ['道幅（平均）', `${c.width}m`], ['形', c.loop ? '周回' : 'スタート → ゴール']])
          + `<p class="pkNote">ベスト記録（${rev ? '逆走' : '順走'}）</p>` + (rec.length ? table(rec.slice(0, 5).map(([t, n]) => [n, fmt(t)])) : '<p class="pkText">まだありません</p>');
      },
    };
  });
}
