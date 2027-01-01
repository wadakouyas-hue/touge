// チューニング（v0.109、yas 2026-12-26「足回りなどの細かい調整」）：つまみで変える値。車ごとに保存（garage.js の fit.tune）。効き方の数値はすべて [推]
//   値は「今付けているパーツからの差」。0（標準）の時は、計算が前の版と1桁も変わらない（AI の走りは作り直し不要）
//   入れる所: 車高・ばね・減衰・スタビ・角度 = vehicle.js setSuspension、空気圧 = setTire、ブレーキ配分・ギア比・LSD・羽 = driveparts.js、前後の駆動配分 = vehicle.js の AWD
export const TUNE = [
  { k: 'rideF', group: '車高', name: '前の車高', min: -40, max: 20, step: 5, lo: '下げると重心が下がって傾きが減る。前だけ下げると前のめりになる', hi: '上げると大きな凹凸に強くなるが、傾きが増える' },
  { k: 'rideR', name: '後ろの車高', min: -40, max: 20, step: 5, lo: '下げると重心が下がって傾きが減る', hi: '上げると大きな凹凸に強くなるが、傾きが増える' },
  { k: 'springF', group: 'ばねと減衰', name: '前のばね', min: -40, max: 60, step: 5, lo: '柔らかいと荒れた道で路面に付きやすいが、車体が傾く', hi: '硬いと傾きが減って反応が速いが、荒れた道で跳ねやすい' },
  { k: 'springR', name: '後ろのばね', min: -40, max: 60, step: 5, lo: '柔らかいと後ろが落ち着く', hi: '硬いと向きが変わりやすいが、後ろが流れやすい' },
  { k: 'dampF', name: '前の減衰力', min: -50, max: 80, step: 5, lo: '弱いとゆれが長く残る', hi: '強いとゆれがすぐ止まるが、細かい凹凸で跳ねやすい' },
  { k: 'dampR', name: '後ろの減衰力', min: -50, max: 80, step: 5, lo: '弱いとゆれが長く残る', hi: '強いとゆれがすぐ止まるが、細かい凹凸で跳ねやすい' },
  { k: 'arbF', name: '前のスタビ', min: -100, max: 100, step: 10, lo: '弱いと車体が傾きやすい', hi: '強いと傾きが減るが、車によっては前が外へふくらみやすい' },
  { k: 'arbR', name: '後ろのスタビ', min: -100, max: 100, step: 10, lo: '弱いと後ろが落ち着く', hi: '強いと向きが変わりやすいが、後ろが流れやすい' },
  { k: 'camF', group: 'タイヤの角度と空気圧', name: '前のキャンバー', min: -3, max: 1, step: 0.5, lo: 'マイナスにするとカーブで踏ん張るが、つけすぎると加速とブレーキが弱くなる', hi: 'プラスに近いと、まっすぐの加速とブレーキに強い' },
  { k: 'camR', name: '後ろのキャンバー', min: -3, max: 1, step: 0.5, lo: 'マイナスにするとカーブで踏ん張るが、つけすぎると加速とブレーキが弱くなる', hi: 'プラスに近いと、まっすぐの加速とブレーキに強い' },
  { k: 'toeF', name: '前のトー', min: -0.4, max: 0.4, step: 0.1, lo: '外向きにすると、曲がり始めの反応が良くなる', hi: '内向きにすると、まっすぐ安定する' },
  { k: 'toeR', name: '後ろのトー', min: -0.4, max: 0.4, step: 0.1, lo: '外向きにすると、向きが変わりやすく不安定になる', hi: '内向きにすると、後ろが安定する' },
  { k: 'presF', name: '前の空気圧', min: -50, max: 50, step: 10, lo: '低めはグリップが少し増えるが、反応がゆっくりになり、転がりが重い', hi: '高めは反応が速く転がりが軽いが、グリップが少し減る' },
  { k: 'presR', name: '後ろの空気圧', min: -50, max: 50, step: 10, lo: '低めはグリップが少し増えるが、反応がゆっくりになり、転がりが重い', hi: '高めは反応が速く転がりが軽いが、グリップが少し減る' },
  { k: 'bias', group: 'ブレーキと駆動', name: 'ブレーキの前後配分', min: -12, max: 12, step: 1, lo: '後ろ寄りにすると、ブレーキ中に向きが変わりやすいが、後ろが滑りやすい', hi: '前寄りにすると、ブレーキ中に安定するが、前が曲がりにくい' },
  { k: 'final', name: '最終減速比', min: -15, max: 15, step: 1, lo: '小さくすると回転が下がり、1つの段で長く伸びる', hi: '大きくすると加速が良くなるが、早く回りきる' },
  { k: 'lsd', name: 'LSDの効き', min: -50, max: 50, step: 10, lo: '弱いと曲がりやすい', hi: '強いとカーブの出口で空転しにくいが、曲がりにくくなる' },
  { k: 'split', name: '前後の駆動配分', min: -20, max: 20, step: 5, lo: '後ろ寄りにすると、アクセルで向きが変わりやすい', hi: '前寄りにすると、安定する' },
  { k: 'wingF', group: '空気の力', name: '前の板の効き', min: -50, max: 50, step: 10, lo: '弱いと空気抵抗が減る', hi: '強いと高速で前がよく曲がるが、空気抵抗が増える' },
  { k: 'wingR', name: '後ろの羽の効き', min: -50, max: 50, step: 10, lo: '弱いと空気抵抗が減る', hi: '強いと高速で後ろが安定するが、空気抵抗が増える' },
];
// まとまりごとに、りんごチケット1枚で開放する（v0.110、yas 2026-12-26「調整もりんごチケット必要でいい」）。車ごと。q.g = まとまりの番号（保存に使うので変えない）
export const TUNE_GROUPS = { ride: '車高', spring: 'ばねと減衰', angle: 'タイヤの角度と空気圧', drive: 'ブレーキと駆動', air: '空気の力' };
{ let g = null; for (const q of TUNE) q.g = g = q.group ? Object.keys(TUNE_GROUPS).find((k) => TUNE_GROUPS[k] === q.group) : g; }
const BY = Object.fromEntries(TUNE.map((t) => [t.k, t]));
// 保存されていた値を確かめる。知らない物と標準は捨て、範囲と刻みに合わせる
export function cleanTune(t) {
  const o = {};
  for (const [k, v] of Object.entries(t || {})) {
    const q = BY[k]; if (!q || !Number.isFinite(v)) continue;
    const x = +(Math.round(Math.max(q.min, Math.min(q.max, v)) / q.step) * q.step).toFixed(2); if (x) o[k] = x;
  }
  return o;
}
export const tuned = (t, ...keys) => keys.some((k) => t?.[k]);
export const pct = (t, k) => 1 + (t?.[k] || 0) / 100;
// その車（と今のパーツ）で使えるつまみか
export function tuneFits(car, k) {
  const s = car.spec;
  if (k === 'lsd') return !!s.lsd && s.lsd.type !== 'open';
  if (k === 'split') return s.drive === 'AWD';
  if (k === 'wingF' || k === 'wingR') return !!(k === 'wingF' ? s.aeroF : s.aeroR);
  return true;
}
// 外見の「車高」「キャンバー」を付けている間、そちらで決まるつまみ（v0.188、yas「悩み中」→ 重なる所だけ固定）。戻り値 = 決めている物 'lift'・'camber'、無ければ null
export const tuneFixed = (car, k) => (k.startsWith('ride') && car.spec.liftH ? 'lift' : (k === 'camF' || k === 'camR') && car.spec.camX ? 'camber' : null);
// 空気圧。d = 標準からの差 kPa。グリップは標準より約20低い所がいちばん高く（+0.4%）、+50 で -4.5%
export function pressTire(T, d) {
  if (!d) return T;
  const x = d / 50;
  return { ...T, mu: T.mu * (1 - 0.02 * x - 0.025 * x * x), peakSlipAngle: T.peakSlipAngle * (1 - 0.08 * x), relaxY: T.relaxY * (1 - 0.15 * x), rolling: T.rolling * (1 - 0.15 * x), vertStiff: T.vertStiff * (1 + 0.18 * x) };
}
// 画面に出す値（今のパーツに調整を足した、実際の値）
const sg = (v, u, d = 0) => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(d) + u;
export function tuneText(car, k) {
  const s = car.spec, v = car.tune[k] || 0;
  if (k.startsWith('ride')) return sg(v, 'mm');
  if (k === 'camF' || k === 'camR') { const c = k === 'camF' ? s.camberF : s.camberR; return (c < 0 ? '−' : '') + Math.abs(c).toFixed(1) + '°'; }
  if (k.startsWith('toe')) return v ? `${v > 0 ? '内' : '外'} ${Math.abs(v).toFixed(1)}°` : '0°';
  if (k.startsWith('pres')) return sg(v, 'kPa');
  if (k === 'bias') { const f = Math.round(100 * s.brakeF / (s.brakeF + s.brakeR)); return `前${f}：後${100 - f}`; }
  if (k === 'final') return s.finalDrive.toFixed(2);
  if (k === 'split') { const f = Math.round(100 * car.awdSplit()); return `前${f}：後${100 - f}`; }
  return `${100 + v}%`;
}
