// 走るたびの天気・開始時刻・霧の抽選（yas 2026-12-24）。割合・速さ・霧の濃さはすべて Claude が決めた値 [推]
// 見た目だけを変える。路面の滑りやすさ・気温（タイヤの温度）は、いつも晴れの時と同じ
import { WEATHERS } from './sky.js';
import { SEASONS } from './season.js';
import { rollShow, seaOfClouds } from './moments.js';
import { rollWork } from './roadwork.js';
import { rollSights } from './sights.js';
const withMore = (show, work, sights) => (work || sights ? { ...show, ...(work && { work }), ...(sights && { sights }) } : show);

const pick = (list) => { // [値, 割合] の並びから1つ選ぶ
  let r = Math.random() * list.reduce((a, b) => a + b[1], 0);
  for (const [v, w] of list) if ((r -= w) < 0) return v;
  return list[0][0];
};
const rnd = (a, b) => a + Math.random() * (b - a);

// 時間帯：日の出（sr）・日の入り（ss）からの時間。夜も入れる（yas 2026-12-26）
const BANDS = {
  dawn: { p: 19, t: (sr) => [sr - 0.1, sr + 0.4] },
  morning: { p: 18, t: (sr) => [sr + 0.5, sr + 2.3] },
  day: { p: 21, t: (sr, ss) => [sr + 2.3, ss - 2.2] },
  evening: { p: 14, t: (sr, ss) => [ss - 2.2, ss - 1] },
  dusk: { p: 14, t: (sr, ss) => [ss - 0.9, ss - 0.3] },
  night: { p: 14, t: (sr, ss) => [ss + 0.8, 24 + sr - 1.6] },
};
// 雪は冬だけ、雨は冬以外。4つの季節が同じ割合なので、合わせると雨も雪も約6%（yas「雨は雪と同じぐらい」）
const KINDS = (season) => (season === 'winter' ? [['clear', 48], ['cloudy', 28], ['snow', 24]] : [['clear', 58], ['cloudy', 34], ['rain', 8]]);
export const FLOW = 24;        // 時間の流れ：実際の何倍か。5分走ると2時間たつ（yas 2026-12-26、変更はできない）
const DARK = -1.5;             // v0.92 までのリプレイ（auto）だけ：太陽がこの高さ（度）まで沈んだら時計を止める

// コースの標高から、高い所の霧が出る割合
export function fogChance(course) {
  if (course.data.id === 'venus_line') return 0.5; // 霧ヶ峰は多め（yas）
  if (course.data.id === 'usui_r18') return 0.35; // 碓氷峠は霧の出やすい所 [推]
  const hi = course.data.pts.reduce((a, p) => Math.max(a, p[2]), 0);
  return course.circuit || course.pads ? 0.1 : hi > 900 ? 0.22 : 0;
}

// 霧の層 { d: 濃さ(1/m), y0: 境の標高, k: 境から離れると薄くなる割合(1/m)、正 = 下にたまる・負 = 上をおおう, kind }
export function valleyMist(lo, hi) { const r = hi - lo; return { d: rnd(0.0045, 0.0065), y0: lo + r * rnd(0.12, 0.35) + 4, k: 1 / (10 + r * 0.04), kind: 'morning' }; }
export function mountainFog(lo, hi) { const r = hi - lo; return { d: rnd(0.0045, 0.0065), y0: hi - r * rnd(0.12, 0.5), k: -1 / (12 + r * 0.06), kind: 'mountain' }; }

// その日の風 0〜1（v0.167、yas 2026-12-31「どの日も風が強く聞こえる。穏やかな日があっても良い」）[推]
//   穏やか 55%・そよ風 32%・風の強い日 13%。夜明けと夜は弱め、もやや霧の日はほぼ無風。環境音と、雨・雪の流れる向きだけに使う
export function rollWind(w, band, mist) {
  const k = w === 'clear' ? [62, 28, 10] : w === 'cloudy' ? [48, 36, 16] : [50, 34, 16], v = pick([[rnd(0, 0.12), k[0]], [rnd(0.28, 0.5), k[1]], [rnd(0.75, 1), k[2]]]);
  return Math.round(100 * (mist ? Math.min(v, 0.1) : band === 'dawn' || band === 'night' ? v * 0.7 : v)) / 100;
}

let last = null; // 前の回（続けて同じ組み合わせにしない）
export function rollSky(sky, course, set) {
  const ys = course.data.pts.map((p) => p[2]), lo = Math.min(...ys), hi = Math.max(...ys);
  const auto = set.timeMode !== 'fixed', wAuto = !WEATHERS[set.weather]; // fixed はレクチャーと試験だけ（画面からは選べない）
  let band, w, season, n = 0;
  do {
    season = auto ? pick(Object.keys(SEASONS).filter((k) => wAuto || (set.weather === 'snow' ? k === 'winter' : set.weather !== 'rain' || k !== 'winter')).map((k) => [k, 1])) : set.season || 'summer';
    band = auto ? pick(Object.entries(BANDS).map(([k, b]) => [k, b.p])) : null;
    w = wAuto ? pick(KINDS(season)) : set.weather;
  } while (last && auto && (last.season === season || last.band === band && last.w === w) && n++ < 8); // 季節は続けて同じにしない
  last = { band, w, season }; sky.setSeason(season);
  const { sr, ss } = sky.sunTimes(), time = auto ? rnd(...BANDS[band].t(sr, ss)) % 24 : set.time;
  let mist = null;
  if (w === 'fog') mist = { d: 0.006, y0: hi + 200, k: 0.01, kind: 'mountain' }; // 「霧」を自分で選んだ時は全体に
  else if (wAuto) {
    const early = time > sr - 0.5 && time < sr + 1.8;
    if (season === 'autumn' && hi > 1000 && time < sr + 2.2 && time > sr - 0.6 && (w === 'clear' || w === 'cloudy') && Math.random() < 0.7) mist = seaOfClouds(lo, hi); // 雲海（v0.103）
    else if (Math.random() < fogChance(course)) mist = mountainFog(lo, hi);
    else if (early && (w === 'clear' || w === 'cloudy') && Math.random() < 0.7) mist = valleyMist(lo, hi);
  }
  return { weather: w, time, wind: rollWind(w, band, mist), flow: set.flow ?? FLOW, auto: false, mist, season, show: auto ? withMore(rollShow(season, w, time, sr, ss, hi), rollWork(course, season), rollSights({ season, w, time, el: Math.asin(sky.sunDirection(time).y) * 180 / Math.PI, sr, ss, lo, hi, mist, id: course.data.id, spots: course.workSpots?.length || 0 })) : null };
}

// 始まりの状態と、走り始めてからの秒数から、今の時刻を出す（リプレイも同じ式なので同じ空になる）
export function clockAt(sky, st, sec) {
  const t = st.time + st.flow * sec / 3600;
  if (!st.auto) return ((t % 24) + 24) % 24;
  return Math.min(t, sky.sunTimes(DARK).ss);
}
export function applySky(sky, st) { sky.setSeason(st.season); sky.weather = st.weather; sky.wind = st.wind ?? 0.4; sky.mist = st.mist; sky.time = clockAt(sky, st, 0); }

export function skyLabel(sky, st) {
  const { sr, ss } = sky.sunTimes(), t = sky.time;
  const when = t < sr - 1.3 || t > ss + 1.3 ? '夜' : t < sr + 0.6 ? '朝焼け' : t < sr + 2.3 ? '朝' : t < ss - 2.2 ? '昼' : t < ss - 1 ? '夕方' : '夕暮れ';
  const fog = st.weather === 'fog' || !st.mist ? '' : st.mist.sea ? '・雲海' : st.mist.kind === 'morning' ? '・朝もや' : '・山に霧';
  return { when, sky: (SEASONS[st.season] ? SEASONS[st.season].label + '・' : '') + WEATHERS[st.weather].label + fog };
}
