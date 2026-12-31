// 画面の操作（iPhone）のステアリングアシスト（v0.177 の「カウンターの手助け」。v0.178 で名前を変え、強さは 0.6 だけ、オン・オフ。v0.177、yas「適切なカウンターを当てにくい」）。数値はすべて [推]
// 実車もハンコンも、後輪が流れると、ハンドルは自分から前輪の進む向き（カウンターの向き）へ回ろうとする。指の操作にはこの動きが無く、
// 必要な角度と速さを全部指で出していた。そこで「ひとりでに回る分」g を足し、指はそこからの足し引きだけにする
// 立て直した直後に、反応の遅れた指がカウンターのまま残ると、反対へ振り返される（いわゆる「お釣り」）。滑りが収まって約0.6秒の間は、
// 前輪が進んでいる向き＋ふつうに曲がれる分（SPARE）より先へは切れないようにする
//   st = { g, m, side }（main では input が持つ）、k = 滑りの度合い 0〜1、dir = 前輪の進む向き（切れ角いっぱいを 1 とした比、右が正）
//   help = 強さ 0〜1（0 = 前の版と同じ）、tv = 指・傾きの値 -1〜1、lim = この速さで指だけで切れる上限、tilt = 傾き（傾けた分がそのままハンドルの角度）
const RATE = 8, SPARE = 0.08, HOLD = 0.6, LATE = 0.25, SOFT = 0.8; // RATE = ひとりでに回る速さの上限（いっぱいまで約0.13秒）、SOFT = 滑っている間、切り込む向きの指の効きを小さくする割合
const cl = (x, a, b) => Math.max(a, Math.min(b, x));
export function counterSteer(st, k, dir, help, tv, lim, dt, tilt) {
  if (!help) { st.g = st.m = 0; return tv * lim; }
  const c = k * dir, r = RATE * dt; st.g += cl(cl(c * help, -1, 1) - st.g, -r, r);
  if (k > 0.3 && Math.abs(c) > 0.05) { const w = Math.sign(c); if (w === -st.side && tv * w < -0.1) st.old = HOLD; st.m = 1; st.side = w; } else st.m = Math.max(0, st.m - dt / HOLD);
  // 滑りが反対向きに変わったのに、指が前のカウンターのまま残っている間は、指の分を小さくする
  st.old = Math.abs(tv) < 0.1 || tv * st.side > 0 ? 0 : Math.max(0, (st.old || 0) - dt);
  const g = st.g; let v = tv * lim * (st.old > 0 ? LATE : tv * g < 0 ? 1 - SOFT * k : 1);
  if (tv * g <= 0) v += g; // 戻す向き・切り込む向き：指の分だけ減らす。効きを小さくしてあるので、指で切り込む量を保てば、滑る角度もおおよそ保てる
  else if (tilt) v = Math.sign(g) * Math.max(Math.abs(g), Math.abs(v)); // 傾き：もっと傾けた時だけ、その角度まで
  else v = g + tv * Math.max(0, Math.max(lim, Math.abs(c) * 1.15) - Math.abs(g)); // 同じ向き：足りない分を足す
  if (st.m > 0 && v * st.side > 0) { const top = Math.max(0, dir * st.side) + SPARE; v = st.side * Math.min(Math.abs(v), 1 + (Math.min(1, top) - 1) * st.m); }
  return cl(v, -1, 1);
}
