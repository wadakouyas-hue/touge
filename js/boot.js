// 開いた画面（index.html）と本体の版が違う時、画面を取り直して1回だけ読み直す（v0.152）。公開する時に build_public.mjs が __BUILD__ と data-v に同じ印を入れる。作業用（印なし）では何もしない
const mine = '__BUILD__', page = document.documentElement.dataset.v;
if (page && page !== mine) {
  let done = ''; try { done = sessionStorage['touge.boot'] || ''; if (done !== mine) sessionStorage['touge.boot'] = mine; } catch (e) { done = mine; }
  if (done !== mine) { try { await fetch(location.href, { cache: 'reload' }); } catch (e) { /* つながらない時は、そのまま読み直す */ } location.reload(); await new Promise(() => {}); }
}
