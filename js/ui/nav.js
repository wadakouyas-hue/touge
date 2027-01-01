// 画面（開始・メニュー・選択・結果）を、PS4 コントローラー・ハンコン・矢印キーで選べるようにする。
//   PS4: 十字キー／左スティック = 動く・値を変える、× = 決定、○ = もどる、L1/R1 = 項目の切り替え、△ = 順走・逆走
//   G29: 左右のパドル（割り当て済みのもの）= 前へ／次へ。十字キー・×・○・△・Enter の番号は [推]（実機未確認）
import { hatDir } from '../input.js';
const REP0 = 0.4, REP = 0.12; // 押し続けた時に動き始めるまでと、その後の間隔（秒）

export class UiNav {
  // getLayer() = いま開いている画面 { el, back(), picker } または null
  constructor(input, getLayer) {
    this.input = input; this.getLayer = getLayer; this.prev = {}; this.cur = null; this.el = null; this.hold = 0;
    addEventListener('keydown', (e) => {
      const l = this.getLayer(); if (!l || l.picker) return; // 選択画面は picker.js が受ける
      const a = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
      if (a) { e.preventDefault(); this.act(l, a); }
      else if (e.key === 'Enter' && this.el && document.activeElement !== this.el) { e.preventDefault(); this.act(l, 'ok'); }
    });
    addEventListener('pointerover', (e) => { const l = this.getLayer(); if (!l || l.picker || l.el.id === 'menu' || e.pointerType === 'touch') return; const t = this.items(l).find((x) => x.contains(e.target)); if (t) this.focus(t, false); });
  }
  read() {
    const o = {};
    for (const raw of this.input.pads()) {
      const p = this.input.view(raw);
      const b = (i) => !!(p.buttons[i] && p.buttons[i].pressed), on = (k, v) => { if (v) o[k] = true; };
      if (this.input.isWheel(p)) {
        const m = this.input.mapFor(raw)?.buttons || {};
        on('prev', b(m.down)); on('next', b(m.up));
        if (p.axes.length > 9) { const d = hatDir(p.axes[9]); on('up', d === 0); on('right', d === 2); on('down', d === 4); on('left', d === 6); }
        const free = (i) => i !== m.up && i !== m.down && i !== m.menu && b(i);
        on('ok', free(0) || free(23)); on('back', free(2)); on('alt', free(3));
      } else if (p.mapping === 'standard') {
        const x = p.axes[0], y = p.axes[1];
        on('up', b(12) || y < -0.6); on('down', b(13) || y > 0.6); on('left', b(14) || x < -0.6); on('right', b(15) || x > 0.6);
        on('ok', b(0)); on('back', b(1)); on('alt', b(3)); on('tabPrev', b(4)); on('tabNext', b(5));
      }
    }
    return o;
  }
  // 毎フレーム。画面が開いていれば true（その間、ゲームの操作は受け付けない）
  poll(dt) {
    const l = this.getLayer(), now = this.read();
    if (!l) { if (this.cur) this.leave(); this.prev = now; return false; }
    if (l.el !== this.cur) {
      // 開いた瞬間に押しているボタンは数えない（走行中のアクセルやスティックで選ばれないように）
      this.leave(); this.cur = l.el; this.prev = now; this.hold = REP0;
      if (!l.picker) this.focus(l.el.querySelector('[data-first]') || this.items(l)[0], true);
      return true;
    }
    if (!l.picker && (!this.el || this.el.offsetParent === null)) this.focus(this.items(l)[0], false);
    let rep = false;
    for (const k of Object.keys(now)) {
      const move = !['ok', 'back', 'alt'].includes(k);
      if (!this.prev[k]) { if (move) this.hold = REP0; this.act(l, k); if (this.getLayer()?.el !== l.el) break; } else if (move) rep = true;
    }
    if (rep && (this.hold -= dt) <= 0) { this.hold = REP; for (const k of Object.keys(now)) if (this.prev[k] && !['ok', 'back', 'alt', 'tabPrev', 'tabNext'].includes(k)) this.act(l, k); }
    this.prev = now;
    return true;
  }
  leave() { if (this.el) { this.el.classList.remove('foc'); this.el.blur(); } this.el = null; this.cur = null; }
  // 選べるもの（見えているものだけ。タブは今のタブだけ）
  items(l) { return [...l.el.querySelectorAll('button, select, input')].filter((e) => !e.disabled && e.offsetParent !== null && !e.closest('.mnP') && !e.classList.contains('st') && !(e.dataset.tab && !e.classList.contains('on'))); }
  focus(e, scroll = true, dom = true) { // dom = false は、印だけ動かす（iPhone で select の一覧が開かないように）
    if (!e || e === this.el) return;
    this.el?.classList.remove('foc'); this.el = e; e.classList.add('foc'); if (dom) e.focus({ preventScroll: true });
    if (scroll) e.scrollIntoView({ block: 'nearest' });
  }
  act(l, a) {
    if (l.picker) {
      const p = l.picker;
      if (a === 'ok') p.ok(); else if (a === 'back') p.close(); else if (a === 'alt') p.flipRev(); else if (a === 'tabPrev' || a === 'tabNext') p.stepTool(a === 'tabNext' ? 1 : -1);
      else p.move({ left: -1, right: 1, prev: -1, next: 1 }[a] || 0, { up: -1, down: 1 }[a] || 0);
      return;
    }
    const it = this.items(l), i = it.indexOf(this.el), e = it[i];
    const go = (d) => this.focus(it[(Math.max(i, 0) + d + it.length) % it.length]);
    if (a === 'back') l.back?.();
    else if (l.el.id === 'menu') this.menu(l, a, it, e);
    else if ('spatial' in l.el.dataset && ['up', 'down', 'left', 'right'].includes(a)) this.near(it, e, a); // 開始画面：見えている場所の通りに動く
    else if (a === 'up' || a === 'prev') go(-1);
    else if (a === 'down' || a === 'next') go(1);
    else if (a === 'tabPrev' || a === 'tabNext') this.tab(l, a === 'tabNext' ? 1 : -1);
    else if (a === 'ok') { if (e?.tagName === 'SELECT') this.change(e, 1, true); else if (e?.tagName === 'BUTTON') e.click(); }
    else if (a === 'left' || a === 'right') {
      const d = a === 'right' ? 1 : -1;
      if (!e) return;
      if (e.dataset.tab) this.tab(l, d);
      else if (e.tagName !== 'BUTTON') this.change(e, d);
      else if (e.closest('.hz')) go(d);
    }
  }
  // 設定画面（目次）：左の見出しは上下で切り替え、→ か決定で項目へ。項目は上下で動き、左右で値を変える。いちばん上の項目から ↑、ボタンの項目から ← で見出しへ戻る
  menu(l, a, it, e) {
    const zone = (x) => (x.dataset.tab ? 0 : x.closest('.mnH') ? 1 : 2), rows = it.filter((x) => zone(x) === 2), head = it.filter((x) => zone(x) === 1), tabs = [...l.el.querySelectorAll('[data-tab]')], k = tabs.findIndex((x) => x.classList.contains('on')), on = tabs[k], z = e ? zone(e) : 1;
    const list = z === 1 ? head : rows, i = list.indexOf(e), same = (n) => n && n.closest('.row, h3') === e.closest('.row, h3');
    const up = a === 'up' || a === 'prev', down = a === 'down' || a === 'next';
    if (a === 'tabPrev' || a === 'tabNext') this.tab(l, a === 'tabNext' ? 1 : -1);
    else if (z === 0) {
      if (up) { if (k) this.tab(l, -1); else this.focus(head[a === 'up' ? 0 : head.length - 1]); } else if (down) { if (k < tabs.length - 1) this.tab(l, 1); else if (a === 'next') this.focus(rows[0]); }
      else this.focus(a === 'left' ? head[0] : rows[0]);
    } else if (z === 1) {
      if (a === 'ok') e?.click(); else if (a === 'down' || (a === 'next' && i === head.length - 1)) this.focus(on); else if (a !== 'up') this.focus(head[i + (a === 'right' || a === 'next' ? 1 : -1)]);
    } else if (up) this.focus(rows[i - 1] || on); else if (down) this.focus(rows[i + 1]);
    else if (a === 'ok') { if (e.tagName === 'SELECT') this.change(e, 1, true); else if (e.tagName === 'BUTTON') e.click(); }
    else if (e.tagName === 'BUTTON') { const n = rows[i + (a === 'right' ? 1 : -1)]; if (same(n)) this.focus(n); else if (a === 'left') this.focus(on); }
    else this.change(e, a === 'right' ? 1 : -1);
  }
  near(it, e, a) {
    if (!e) { this.focus(it[0]); return; }
    const c = (x) => { const r = x.getBoundingClientRect(); return [r.left + Math.min(r.width, r.height) / 2, r.top + r.height / 2]; }, [x0, y0] = c(e), hz = a === 'left' || a === 'right', sg = a === 'left' || a === 'up' ? -1 : 1;
    let best = null, bd = 1e9;
    for (const t of it) { if (t === e) continue; const [x, y] = c(t), al = (hz ? x - x0 : y - y0) * sg, ac = Math.abs(hz ? y - y0 : x - x0); if (al < 6) continue; const d = hz ? al + ac * 6 : al * 4 + ac; if (d < bd) { bd = d; best = t; } }
    this.focus(best);
  }
  tab(l, d) { const t = [...l.el.querySelectorAll('[data-tab]')]; if (!t.length) return; const n = t[(t.findIndex((x) => x.classList.contains('on')) + d + t.length) % t.length]; n.click(); this.focus(n); }
  change(e, d, wrap) {
    if (e.tagName === 'SELECT') {
      const n = e.options.length, k = wrap ? (e.selectedIndex + d + n) % n : Math.max(0, Math.min(n - 1, e.selectedIndex + d));
      if (k !== e.selectedIndex) { e.selectedIndex = k; e.dispatchEvent(new Event('change')); }
    } else {
      const v = e.value, step = Number(e.dataset.step) || Math.max(Number(e.step) || 1, (e.max - e.min) / 24);
      e.value = String(Number(v) + d * step); if (e.value !== v) e.dispatchEvent(new Event('input'));
    }
  }
}
