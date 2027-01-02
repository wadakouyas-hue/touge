// 設定の「カスタム」（v0.192、yas 2027-01-02「車のカスタムを保存する機能とリセットする機能が欲しい」）
//   今付けている物（外見・パーツ・調整）を、車ごとに5つまで保存して、いつでも付け替えられる。純正へは、全部・外見だけ・パーツと調整だけ の3通りで戻せる
//   中身を持っているのは game/garage.js。ここは行と右の板の表示だけ
import { PARTS as KINDS, SLOTS } from '../game/garage.js';
import { stockTire } from '../car/tires.js';
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const day = (t) => { const d = new Date(t), z = (n) => String(n).padStart(2, '0'); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${z(d.getMinutes())}`; };
const RESET = { all: ['すべて純正に戻す', '外見・パーツ・調整を、全部純正にします。'], looks: ['外見だけ戻す', '色・ホイール・車高・エアロなどを純正にします。パーツと調整は残ります。'], parts: ['パーツと調整だけ戻す', 'エンジンや足まわりなどを純正にします。外見は残ります。'] };
export const ROWS = `<h3>今のカスタム</h3><div class="row" data-c="now"><label id="ckNow"></label><button data-do="undo">ひとつ前に戻す</button></div>
  <h3>保存したカスタム</h3>${Array.from({ length: SLOTS }, (_, i) => `<div class="row" data-c="${i}"><label></label><button data-do="put">付ける</button><button data-do="keep"></button></div>`).join('')}
  <h3>純正に戻す</h3>${Object.entries(RESET).map(([k, [t]]) => `<div class="row" data-c="${k}"><label>${t}</label><button data-do="reset">戻す</button></div>`).join('')}`;

export class Customs {
  // o: { garage, id = 車の id、name(k, v) = [項目の名前, 付けている物の名前]、fits(k, v)、tunes(tune) = 変えている調整の数、apply() = 付け替えた後に車へ入れ直す }
  constructor(el, o) {
    this.el = el; this.o = o; this.sure = ''; this.rows = [...el.querySelectorAll('.row')];
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) this.act(b.dataset.do, b.closest('.row').dataset.c); });
  }
  // 純正と違う物の一覧。まだ開放していない物（デベロッパーモードで保存した物など）は、付けられないので分ける
  list(f) {
    const { garage: g, id } = this.o, on = [], off = [];
    for (const k of Object.keys(KINDS)) { const v = f[k], std = k === 'tire' ? stockTire(id) : KINDS[k].free[0]; if (v && v !== std && this.o.fits(k, v)) (g.hasPart(id, k, v) ? on : off).push(this.o.name(k, v)); }
    const n = this.o.tunes(f.tune || {}); if (n) on.push(['調整', `${n}か所${(f.susp || 'stock') === 'stock' ? '（純正の足の間は効きません）' : ''}`]);
    return { on, off };
  }
  same(a, b) { const t = (f) => JSON.stringify([this.list(f).on, Object.entries(f.tune || {}).filter(([, v]) => v).sort()]); return t(a) === t(b); }
  label(i) { return this.o.garage.kits(this.o.id)[i]?.n || `カスタム${+i + 1}`; }
  // 上書きと消すのは、2回押して決まる（5秒たつと元に戻る）
  twice(k) { clearTimeout(this.tm); if (this.sure === k) { this.sure = ''; return true; } this.sure = k; this.tm = setTimeout(() => { this.sure = ''; this.sync(); }, 5000); return false; }
  act(a, c) {
    if (this.el.querySelector(`[data-c="${c}"] [data-do=${a}]`)?.classList.contains('dim')) return;
    const { garage: g, id } = this.o, q = g.kits(id)[c];
    if (a === 'undo' && g.d.undo?.[id]) { g.putFit(id, g.d.undo[id]); this.o.apply(); }
    else if (a === 'put' && q) { g.putFit(id, q.f); this.o.apply(); }
    else if (a === 'keep' && (!q || this.twice('keep' + c))) g.keepKit(id, c);
    else if (a === 'del' && q && this.twice('del' + c)) g.setKit(id, c, null);
    else if (a === 'reset') { g.clear(id, c); this.o.apply(); }
    this.sync();
  }
  rename(c, n) { this.o.garage.nameKit(this.o.id, c, n); this.sync(); }
  sync() {
    const { garage: g, id } = this.o, now = g.whole(id), { on } = this.list(now), L = g.kits(id), put = (e, t) => { if (e.innerHTML !== t) e.innerHTML = t; };
    const dim = (e, x) => { e.classList.toggle('dim', x); e.setAttribute('aria-disabled', x); }; // 押しても何も起きない状態。disabled にすると、コントローラーの位置が上へ飛ぶ
    for (const r of this.rows) {
      const c = r.dataset.c, b = (k) => r.querySelector(`[data-do=${k}]`), lb = r.querySelector('label');
      if (c === 'now') { put(lb, on.length ? `純正から${on.length}か所` : 'すべて純正'); b('undo').style.display = g.d.undo?.[id] && !this.same(g.d.undo[id], now) ? '' : 'none'; }
      else if (RESET[c]) { const f = this.list(now).on.length; dim(b('reset'), !f || !this.any(c, now)); }
      else {
        const q = L[c], use = q && this.same(q.f, now); put(lb, `${esc(this.label(c))}<small>${q ? `${day(q.at)} 保存・${this.list(q.f).on.length || '純正のまま'}${this.list(q.f).on.length ? 'か所' : ''}` : '空き'}</small>`);
        b('put').style.display = q ? '' : 'none'; dim(b('put'), !!use); put(b('put'), use ? '使用中' : '付ける'); put(b('keep'), !q ? '今の状態を保存' : this.sure === 'keep' + c ? 'もう一度で上書き' : '上書き'); dim(b('keep'), !!use);
      }
    }
  }
  any(what, f) { return this.list(this.pickOf(what, f)).on.length > 0; }
  pickOf(what, f) { if (what === 'all') return f; const o = {}; for (const [k, v] of Object.entries(f)) if (k === 'tune' ? what === 'parts' : this.o.looks.includes(k) === (what === 'looks')) o[k] = v; return o; }
  // 右の板
  pane(c) {
    const { garage: g, id } = this.o, rows = (L) => `<dl>${L.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>`, body = (f) => { const { on, off } = this.list(f); return (on.length ? rows(on) : '<p>すべて純正です</p>') + (off.length ? `<p>まだ開放していない物は付きません</p>${rows(off)}` : ''); };
    if (c === 'now') return `<h3>今のカスタム</h3>${body(g.whole(id))}`;
    if (RESET[c]) return `<h3>${RESET[c][0]}</h3><p>${RESET[c][1]}</p><p>開放した物とりんごチケットは減りません。戻した後でも「ひとつ前に戻す」で、元のカスタムに戻せます。</p>`;
    const q = g.kits(id)[c]; if (!q) return `<h3>${this.label(c)}</h3><p>今の外見・パーツ・調整を、まとめて保存できます。車ごとに${SLOTS}つまでです。</p><p>チケットは使いません。</p>`;
    return `<h3>${esc(this.label(c))}</h3><label class="ckN">名前<input type="text" data-name="${c}" maxlength="12" value="${esc(q.n)}" placeholder="カスタム${+c + 1}" autocomplete="off" enterkeyhint="done"></label>${body(q.f)}<button class="opt" data-del="${c}">${this.sure === 'del' + c ? 'もう一度押すと消えます' : 'この保存を消す'}</button>`;
  }
}
