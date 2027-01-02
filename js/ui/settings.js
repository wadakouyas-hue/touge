// 設定画面「目次」（v0.150、yas 2026-12-29）：左に絵と名前の目次、真ん中に項目、右に選んだ項目の選択肢と説明
//   値を持っているのは、前と同じ select・input（#m〜）。ここはそれを見やすく並べ直すだけで、選ぶと select を変えて change を出す
import { ICONS } from './ridge.js';
import { PARTS, part } from './particons.js';
const TAB = {
  car: '<path d="M3 15.500l1-4 3.500-3.500h7l3.500 3.500 3 1v3z"/><circle cx="7.500" cy="16" r="1.800"/><circle cx="16.500" cy="16" r="1.800"/>',
  looks: '<path d="M14 4l6 6-8.500 8.500H6v-5.500zM11 7l6 6M4 21h16"/>',
  parts: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 4v5M12 15v5M4 12h5M15 12h5"/>', tune: ICONS.set,
  view: '<rect x="3" y="5" width="18" height="13" rx="2"/><path d="M9 21h6"/>',
  snd: '<path d="M4 10v4h3.500L12 18V6L7.500 10zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>', ctl: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="2"/><path d="M3.500 11h6.500M14 11h6.500M12 14v6.500"/>',
  kit: '<path d="M6.500 3.500h11v17L12 16.500l-5.500 4z"/><path d="M9.500 8.500h5"/>',
  save: '<path d="M12 4v10M8 10.500l4 4 4-4M4 16v4h16v-4"/>',
};
export const UI = { back10: ICONS.back10, back: '<path d="M14.500 5L8 12l6.500 7"/>', again: '<path d="M5 12a7 7 0 1 0 2.400-5.300M5 4.500V8h3.600"/>', replay: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M10.500 9.500v5l4-2.500z"/>', home: '<path d="M4 11l8-7 8 7M6.500 9.500V20h11V9.500"/>', eye: '<path d="M2.500 12c5-7.500 14-7.500 19 0-5 7.500-14 7.500-19 0z"/><circle cx="12" cy="12" r="2.800"/>', set: ICONS.set, book: ICONS.zukan };
export const pic = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${UI[k]}</svg>`;
// 選択肢に説明の付いていない項目の、短い説明
export const NOTE = {
   mClutch: 'クラッチペダルのあるハンコンで、手動変速の時に使えます', mAbs: '強いブレーキで車輪が止まってしまうのを防ぎます', mDevPw: 'パスワードを入れると、チケット無しで全部を試せます',
  mLensGuide: 'ペースノートだけの時は、中央の円に出会った生きものが出ます。ふちの点は出会った種類の数です。ペースノートの数字は、1がいちばんきつく、6がいちばんゆるいカーブです。LONGは長いカーブ、＞は先できつく、＜は先でゆるくなる印です。ペースノートの位置は「操作」の「画面の配置」で変えられます。練習場では、いつもマップです', mStations: '道に沿って100mごとに立つ、距離の札です', mMapStations: '走行画面のマップに、0.5kmごとの数字を出します',
  mVol: 'ゲーム全体の音の大きさです', mEngVol: '100%が標準です', mAmb: '街のざわめき・風・森・虫や鳥の声などの大きさです。100%が標準で、0%で消えます', mSqueal: '100%が標準です。動かすと、試しに鳴ります', mFfbStr: 'ハンドルの重さです', mFfbRoad: '沈下や段差で伝わる振動です。初めの値は40%です', mFfbSlip: '滑り始めとABSの振動です。初めの値は60%です', mFfbTest: 'ハンドルが左右に動きます。つないだハンコンが動くかを確かめられます', mMap: 'ハンドル・ペダル・ボタンを、画面の案内に沿って覚えさせ直します', mSnap: '1日に1つ、7日分が端末の中に残ります', mAuto: 'ゴールするたびに、選んだフォルダーのファイルを新しくします',
};
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LOCK = ' ※りんごチケット1枚';
// 「スポーツ（低めの音）」→ [短い名前, 説明, 鍵つきか]
export const cut = (t) => { const lk = t.endsWith(LOCK), m = (lk ? t.slice(0, -LOCK.length) : t).match(/^([^（]+)(?:（(.*)）)?$/); return m ? [m[1], m[2] || '', lk] : [t, '', lk]; };
// select の i 番目。短い名前が同じ物がほかにもある時は、かっこの中も名前に入れる（手動（パドル）と 手動（シフター）など）
const optOf = (sel, i) => { const [a, b, lk] = cut(sel.options[i]?.textContent || ''), twin = b && [...sel.options].some((o, k) => k !== i && cut(o.textContent)[0] === a); return twin ? [`${a}（${b}）`, '', lk] : [a, b, lk]; };
// 画面の大きさ → 1px の大きさ --u と左右の余白（選択画面・開始画面と同じ決まり）
export function fitBox(el) {
  const W = innerWidth, H = innerHeight, ph = H <= 480, cs = getComputedStyle(el), u = Math.max(ph ? 0.8 : 0.72, ph ? Math.min(W / 844, H / 390) : Math.min(W / 1280, H / 720)), S = el.style;
  const L = Math.max((ph ? 34 : 56) * u, (parseFloat(cs.paddingLeft) || 0) + 8), R = Math.max((ph ? 34 : 56) * u, (parseFloat(cs.paddingRight) || 0) + 8);
  S.setProperty('--u', u + 'px'); S.setProperty('--L', L + 'px'); S.setProperty('--R', R + 'px'); return { W, H, u, ph, L, R };
}

export class SettingsView {
  // o: { ticket() = [枚数, 次までのkm]、fitted(select の id) = 今付いている物、onPick(操作部) = 選んだ項目をコントローラーの位置に合わせる }
  constructor(el, o) {
    this.el = el; this.o = o; this.pane = el.querySelector('#mPane'); this.cur = null; this.html = '';
    for (const b of el.querySelectorAll('[data-tab]')) b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${TAB[b.dataset.tab]}</svg><span>${b.textContent}</span>`;
    this.rows = [...el.querySelectorAll('.row')].map((row) => {
      const sel = row.querySelector('select'), rng = row.querySelector('input[type=range]'), btn = [...row.querySelectorAll('button:not(.buy)')], tune = !!row.dataset.t, q = { row, sel, rng, btn: btn[0], ctl: sel || rng || row.querySelector('input:not([hidden])') || btn[0], name: row.querySelector('label').textContent, tune };
      const A = PARTS[(sel || row.querySelector('span') || btn[0])?.id]; if (A) { q.about = A; row.insertAdjacentHTML('afterbegin', part(A[0])); row.querySelector('label').insertAdjacentHTML('beforeend', `<small>${A[1]}</small>`); } // パーツの絵と短い説明（particons.js）
      if (sel || rng && !tune) { q.val = document.createElement('span'); q.val.className = 'rv'; (sel || rng).after(q.val); }
      if (sel) sel.setAttribute('aria-label', q.name); if (rng) rng.setAttribute('aria-label', q.name);
      row.classList.add(sel ? 'sel' : rng ? 'rng' : btn.length === 1 && !row.querySelector('input, span') ? 'one' : btn.length ? 'many' : 'txt');
      if (q.ctl) row.addEventListener('click', (e) => { this.pick(q); if (!e.target.closest('button, input, output')) o.onPick(q.ctl); });
      row.addEventListener('focusin', () => this.pick(q)); row.addEventListener('pointerdown', (e) => { if (e.target === rng) this.pick(q); });
      return q;
    });
    const nm = (e) => e.target.dataset.name; // カスタムの名前。打った字がゲームの操作にならないように
    this.pane.addEventListener('keydown', (e) => { if (!nm(e)) return; if (e.key !== 'Escape') e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) e.target.blur(); });
    this.pane.addEventListener('change', (e) => { if (nm(e)) this.o.kit().rename(nm(e), e.target.value); });
    this.pane.onclick = (e) => {
      const x = e.target.closest('[data-del]'); if (x) { this.o.kit().act('del', x.dataset.del); this.sync(); return; }
      const b = e.target.closest('[data-o]'), c = this.cur; if (e.target.closest('[data-buy]')) { c?.row.querySelector('.buy').click(); this.sync(); return; }
      if (!b || !c?.sel || c.sel.disabled) return; const k = +b.dataset.o; if (k !== c.sel.selectedIndex) { c.sel.selectedIndex = k; c.sel.dispatchEvent(new Event('change')); } this.sync();
    };
    for (const k of ['input', 'change', 'click']) el.addEventListener(k, () => this.sync());
    addEventListener('resize', () => { if (this.open) fitBox(el); });
  }
  get open() { return this.el.classList.contains('open'); }
  pick(q) { if (this.cur === q) return; this.cur?.row.classList.remove('cur'); this.cur = q; q?.row.classList.add('cur'); if (q?.tune) q.rng.onpointerdown?.(); this.sync(); }
  // 画面を開いた時・見出しを変えた時：初めに選んでおく項目
  tab(k) { if (k === 'kit') this.o.kit().sync(); this.pick(this.rows.find((q) => (q.sel || q.rng || q.row.dataset.c) && !q.tune && q.row.closest('[data-sec]').dataset.sec === k && q.row.style.display !== 'none' && !q.sel?.disabled) || null); this.el.querySelector('#mTuneNote').style.display = k === 'tune' ? '' : 'none'; if (!this.cur) this.sync(); this.pane.parentNode.scrollTop = 0; }
  start() { fitBox(this.el); clearInterval(this.t); this.t = setInterval(() => (this.open ? this.sync() : clearInterval(this.t)), 300); this.sync(); } // 後から変わる値（保存の状態など）に合わせる
  sync() {
    if (!this.open) return;
    const put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
    for (const { row, sel, rng, val, tune } of this.rows) {
      if (row.offsetParent === null) continue;
      if (sel) { const [a, , lk] = optOf(sel, sel.selectedIndex); put(val, a); val.classList.toggle('lk', lk); row.classList.toggle('want', lk); row.classList.toggle('dis', sel.disabled); }
      if (rng) { const lo = +rng.min, w = rng.max - lo, f = (rng.value - lo) / w, z = lo < 0 ? -lo / w : 0, S = rng.style; S.setProperty('--a', Math.min(f, z) * 100 + '%'); S.setProperty('--b', Math.max(f, z) * 100 + '%'); if (!tune) put(val, Math.round(rng.value * 100) + '%'); }
    }
    this.draw();
  }
  draw() {
    const q = this.cur; let s = '';
    if (q?.row.dataset.c) s = this.o.kit().pane(q.row.dataset.c); // カスタム（ui/customs.js）
    else if (q && !q.tune) {
      const note = NOTE[q.ctl.id] || '', d = (t) => (t ? `<p>${esc(t)}</p>` : '');
      const A = q.about; s = `<h3>${A ? part(A[0]) : ''}${esc(q.name)}</h3>` + (A ? d(A[2]) : '');
      if (q.sel) s += [...q.sel.options].map((o, i) => { if (o.hidden && i !== q.sel.selectedIndex) return ''; const [a, b, lk] = optOf(q.sel, i), on = i === q.sel.selectedIndex; const tag = !A || lk ? '' : o.value === this.o.fitted(q.sel.id) ? '使用中' : '付ける', ds = b || (A && !i ? '出荷時のままです' : '');
        return `<button data-o="${i}" class="opt${on ? ' on' : ''}"><span>${esc(a)}${ds ? `<small>${esc(ds)}</small>` : ''}</span>${lk ? `<em><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS.apple}</svg>1枚</em>` : tag ? `<em>${tag}</em>` : on ? `<em><svg viewBox="0 0 24 24" aria-label="選択中"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg></em>` : ''}</button>${on && lk ? this.buy() : ''}`; }).join('') + d(note);
      else s += (q.rng ? `<b>${q.val.textContent}</b>` : '') + d(note);
    }
    if (s !== this.html) { this.pane.innerHTML = s; this.html = s; }
  }
  buy() { const [n, km] = this.o.ticket(); return n < 1 ? `<p>りんごチケットが足りません。あと ${km.toFixed(1)}km 走ると1枚もらえます</p>` : `<button data-buy class="open">りんごチケット1枚で開放して付ける<small>残り${n}枚・一度開放すれば、いつでも付け替えられます</small></button>`; }
}
