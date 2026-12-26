// サスペンションの種類。純正（車ごとの値）を元に倍率で作る。倍率・車高・キャンバー（camF / camR = 純正に足す角度 °）はすべて [推]
export const SUSPENSIONS = {
  stock: { label: '純正' },
  sport: { label: 'スポーツ（硬め・車高 -20mm・キャンバー付き）', camF: -1.5, camR: -0.8, k: 1.4, arb: 1.25, bump: 1.3, reb: 1.35, lower: 0.02 },
};
// 軽量化（yas 2026-12-24）：内装・座席・ガラスなどを軽くした想定で、車両重量の8%（最大100kg）を減らす [推]。減らす重さ kg
export const weightCut = (mass) => Math.min(100, Math.round(mass * 0.08));
const G = 9.807, SAG = 0.08; // 停車時の縮み m（vehicle.js の setHardpoints と同じ約束）
const spring = (su, c) => su.preload + su.kMin * c + (su.kMax - su.kMin) * c * c / (2 * su.travel);

// light = 軽量化で純正より軽い（純正の足回りでも初期荷重を合わせて、車高が上がらないようにする）
// su = 純正の値、mass = その車輪が支えるばね上の重さ kg。ばねを硬くしても停車時の縮みが変わらないよう、初期荷重を減らして合わせる。
// 初期荷重を 0 にしても余る時は、停車時の縮み sag の方を小さくする
// t = 細かい調整（tuning.js）の倍率 { k, damp, arb }。無ければ前と同じ
export function tuneSuspension(su, type, mass, light = false, t = null) {
  const T = { k: 1, arb: 1, bump: 1, reb: 1, ...SUSPENSIONS[type] };
  if (t) { T.k *= t.k; T.arb *= t.arb; T.bump *= t.damp; T.reb *= t.damp; }
  if (T.k === 1 && !light) return t ? { ...su, arb: su.arb * T.arb, cBump: su.cBump * T.bump, cReb: su.cReb * T.reb } : su;
  const load = Math.min(spring(su, SAG), mass * G);
  const o = { ...su, kMin: su.kMin * T.k, kMax: su.kMax * T.k, arb: su.arb * T.arb, cBump: su.cBump * T.bump, cReb: su.cReb * T.reb, preload: 0, sag: SAG };
  const rest = load - spring(o, SAG);
  if (rest >= 0) o.preload = rest;
  else { const q = (o.kMax - o.kMin) / (2 * o.travel); o.sag = q > 0 ? (-o.kMin + Math.sqrt(o.kMin ** 2 + 4 * q * load)) / (2 * q) : load / o.kMin; }
  return o;
}
