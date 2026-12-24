// 走るたびの天気・開始時刻・霧の抽選（yas 2026-12-24）。割合・速さ・霧の濃さはすべて Claude が決めた値 [推]
// 見た目だけを変える。路面の滑りやすさ・気温（タイヤの温度）は、いつも晴れの時と同じ
import { WEATHERS } from './sky.js';

const pick = (list) => { // [値, 割合] の並びから1つ選ぶ
  let r = Math.random() * list.reduce((a, b) => a + b[1], 0);
  for (const [v, w] of list) if ((r -= w) < 0) return v;
  return list[0][0];
};
const rnd = (a, b) => a + Math.random() * (b - a);

// 時間帯：日の出（sr）・日の入り（ss）からの時間。真っ暗な時間は「おまかせ」に入れない
const BANDS = {
  dawn: { p: 22, t: (sr) => [sr - 0.1, sr + 0.4] },
  morning: { p: 20, t: (sr) => [sr + 0.5, sr + 2.3] },
  day: { p: 24, t: (sr, ss) => [sr + 2.3, ss - 2.2] },
  evening: { p: 16, t: (sr, ss) => [ss - 2.2, ss - 1] },
  dusk: { p: 18, t: (sr, ss) => [ss - 0.9, ss - 0.3] },
};
const KINDS = [['clear', 42], ['cloudy', 26], ['rain', 16], ['snow', 16]];
export const FLOW = 10;        // 時間の流れ：実際の何倍か。6分走ると1時間たつ
const DARK = -1.5;             // おまかせの時、太陽がこの高さ（度）まで沈んだら時計を止める＝夕暮れのまま、真っ暗にしない

// コースの標高から、高い所の霧が出る割合
export function fogChance(course) {
  if (course.data.id === 'venus_line') return 0.5; // 霧ヶ峰は多め（yas）
  const hi = course.data.pts.reduce((a, p) => Math.max(a, p[2]), 0);
  return course.circuit || course.pads ? 0.1 : hi > 900 ? 0.22 : 0;
}

// 霧の層 { d: 濃さ(1/m), y0: 境の標高, k: 境から離れると薄くなる割合(1/m)、正 = 下にたまる・負 = 上をおおう, kind }
export function valleyMist(lo, hi) { const r = hi - lo; return { d: rnd(0.0045, 0.0065), y0: lo + r * rnd(0.12, 0.35) + 4, k: 1 / (10 + r * 0.04), kind: 'morning' }; }
export function mountainFog(lo, hi) { const r = hi - lo; return { d: rnd(0.0045, 0.0065), y0: hi - r * rnd(0.12, 0.5), k: -1 / (12 + r * 0.06), kind: 'mountain' }; }

let last = null; // 前の回（続けて同じ組み合わせにしない）
export function rollSky(sky, course, set) {
  const ys = course.data.pts.map((p) => p[2]), lo = Math.min(...ys), hi = Math.max(...ys);
  const { sr, ss } = sky.sunTimes();
  const auto = set.timeMode !== 'fixed', wAuto = !WEATHERS[set.weather];
  let band, w, n = 0;
  do {
    band = auto ? pick(Object.entries(BANDS).map(([k, b]) => [k, b.p])) : null;
    w = wAuto ? pick(KINDS) : set.weather;
  } while (last && (auto || wAuto) && last.band === band && last.w === w && n++ < 8);
  last = { band, w };
  const time = auto ? rnd(...BANDS[band].t(sr, ss)) : set.time;
  let mist = null;
  if (w === 'fog') mist = { d: 0.006, y0: hi + 200, k: 0.01, kind: 'mountain' }; // 「霧」を自分で選んだ時は全体に
  else if (wAuto) {
    const early = time > sr - 0.5 && time < sr + 1.8;
    if (Math.random() < fogChance(course)) mist = mountainFog(lo, hi);
    else if (early && (w === 'clear' || w === 'cloudy') && Math.random() < 0.7) mist = valleyMist(lo, hi);
  }
  return { weather: w, time, flow: set.flow, auto, mist };
}

// 始まりの状態と、走り始めてからの秒数から、今の時刻を出す（リプレイも同じ式なので同じ空になる）
export function clockAt(sky, st, sec) {
  const t = st.time + st.flow * sec / 3600;
  if (!st.auto) return ((t % 24) + 24) % 24;
  return Math.min(t, sky.sunTimes(DARK).ss);
}
export function applySky(sky, st) { sky.weather = st.weather; sky.mist = st.mist; sky.time = clockAt(sky, st, 0); }

export function skyLabel(sky, st) {
  const { sr, ss } = sky.sunTimes(), t = sky.time;
  const when = t < sr - 1.3 || t > ss + 1.3 ? '夜' : t < sr + 0.6 ? '朝焼け' : t < sr + 2.3 ? '朝' : t < ss - 2.2 ? '昼' : t < ss - 1 ? '夕方' : '夕暮れ';
  const fog = st.weather === 'fog' || !st.mist ? '' : st.mist.kind === 'morning' ? '・朝もや' : '・山に霧';
  return { when, sky: WEATHERS[st.weather].label + fog };
}
