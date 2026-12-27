// 前の公開URLだけに出す、引っ越しの案内（yas 2026-12-27「公開URLをゲーム用の名前に変える」）。公開用の中身には入らない（tools/build_public.mjs が除く）
//   記録はブラウザがURLごとに持つので、ファイルに保存 → 新しいURLで読み込む、の順に移してもらう。?moved=1 で確認できる
if (location.hostname.endsWith('.github.io') || new URLSearchParams(location.search).has('moved')) {
  const e = document.createElement('div');
  e.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9999;box-sizing:border-box;width:min(520px,92vw);max-height:94vh;overflow:auto;padding:16px 20px;background:#0c1210f5;color:#fff;border:1px solid #2fe07a;font:14px/1.6 system-ui,sans-serif';
  e.innerHTML = `<b style="font-size:16px">新しいURLに引っ越しました</b><br>
    <a href="https://shinshu-drive-sim.github.io/" style="color:#2fe07a;font-size:16px">https://shinshu-drive-sim.github.io/</a>
    <div style="margin:8px 0 10px">記録とチケットを移すには：<br>1. この画面を閉じ、設定 →「記録」→「今のデータを保存する」<br>2. 新しいURLを開き、設定 →「記録」→「ファイルを選ぶ」→「この内容に戻す」</div>
    <button style="font:inherit;padding:6px 22px;background:#2fe07a;color:#000;border:0">閉じる</button>`;
  e.querySelector('button').onclick = () => e.remove();
  for (const t of ['keydown', 'touchstart', 'pointerdown']) e.addEventListener(t, (v) => v.stopPropagation());
  document.body.append(e);
}
