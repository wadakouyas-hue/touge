// AIのゴースト（yas 2026-12-23）：黒い NSX が同じ物理で走った記録。ゲームの中で計算しながら走るのではなく、前もって走らせた記録を再生する
//   作り方は tools/ai/（driver.mjs 運転、learn.mjs 何度も走らせて詰める、pack.mjs で data/ai/ に置く）。車とパーツは tools/ai/learn.mjs の FIT
//   晴れ・路面の荒れ「ふつう」・気温22℃で走った記録。天気や路面の設定を変えても、AIの走りは変わらない
export const AI = { car: 'nsx_na1', color: 0x121316, name: 'AI（黒いNSX）' };
// コースのファイル名と向き → data/ai/ のファイル名。back = 道のデータと逆向き
export const aiFile = (file, back) => file.replace(/^data\/|\.json$/g, '') + (back ? '-r' : '-f');

export async function loadAi(file, back) {
  try { const r = await fetch(`data/ai/${aiFile(file, back)}.json`, { cache: 'no-cache' }); return r.ok ? await r.json() : null; } catch (e) { return null; }
}
// 周回コースは10周の記録から、選んだ周回数の分だけを使う
export function aiRecord(d, laps) {
  if (!d) return null;
  const all = [...d.splits, d.time], loop = d.laps > 1;
  return { time: loop ? all[laps - 1] : d.time, splits: loop ? d.splits.slice(0, laps - 1) : d.splits, ghost: d.ghost, h: d.h, ai: true };
}
