// 入口の画面（v0.158、yas「疑似ロード画面を作ってタップしたらタイトル画面へ」）。ブラウザは画面に1回触れるまで音を鳴らさせないので、
// 「読み込み → 触れる → 音と景色 → 開始画面の順に現れる」形にして、音の無い開始画面を見せない。
// 読み直すと音の許しも消えるので、ゲームの中の読み直し（車・コースを変えた時など）でも毎回出す（v0.166、yas 2026-12-31）。
// その時は again() / stay() の印（html.quick）で、現れる動きだけ短くする。html.again = 試験の自動操作の時だけ、触れずに開く。
const KEY = 'touge.in';
export const stay = () => { try { sessionStorage[KEY] = '1'; } catch (e) { /* 印を残せない時は、いつもの長さで現れる */ } };
export const again = () => { stay(); location.reload(); };

export class Gate {
  // onOpen(hand) = 開く時に1回だけ呼ぶ。hand = 人が触れて開いた
  constructor(el, onOpen) {
    this.el = el; this.open = !el; this.set = false; if (!el) return;
    const h = document.documentElement.classList; this.auto = h.contains('again'); this.quick = h.contains('quick'); document.body.classList.add('gating');
    const go = (hand) => {
      if (this.open || !this.set) return; this.open = true; onOpen(hand); removeEventListener('keydown', key, true);
      el.classList.add('off'); document.body.classList.remove('gating'); setTimeout(() => el.remove(), this.quick ? 1300 : 2600);
    };
    // Esc と修飾キーは、ブラウザが「触れた」と数えない。押したキーが、開始画面のボタンまで届かないようにここで止める
    const key = (e) => { e.stopImmediatePropagation(); if (e.metaKey || e.ctrlKey || e.altKey || /^(Escape|Shift|Control|Alt|Meta|Tab|F\d+)/.test(e.key)) return; e.preventDefault(); if (!e.repeat) go(true); };
    this.go = go; addEventListener('keydown', key, true); el.addEventListener('click', () => go(true));
  }
  // 最初の絵を何回か描いてから呼ぶ（初めの1〜2回は準備で引っかかるため）
  ready() { if (this.open || this.set) return; this.set = true; if (this.auto) this.go(false); else this.el.classList.add('set'); }
}
