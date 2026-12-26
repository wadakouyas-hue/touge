// サスペンションの種類。純正（車ごとの値）を元に倍率で作る。倍率・車高・キャンバー（camF / camR = 純正に足す角度 °）はすべて [推]
export const SUSPENSIONS = {
  stock: { label: '純正' },
  sport: { label: 'スポーツ（硬め・車高 -20mm・キャンバー付き）', camF: -1.5, camR: -0.8, k: 1.4, arb: 1.25, bump: 1.3, reb: 1.35, lower: 0.02 },
  soft: { label: 'しなやか（柔らかめ・荒れた道で路面に付きやすい）', k: 0.8, arb: 0.9, bump: 0.95, reb: 1 }, // v0.110
  hard: { label: '練習コース向き（かなり硬い・車高 -35mm・深いキャンバー）', camF: -2.5, camR: -1.5, k: 1.9, arb: 1.5, bump: 1.65, reb: 1.75, lower: 0.035 }, // v0.110
};
// 軽量化（yas 2026-12-24）：内装・座席・ガラスなどを軽くした想定で、車両重量の8%（最大100kg）を減らす [推]。max = 徹底した軽量化（v0.110）は15%（最大200kg）。減らす重さ kg
export const weightCut = (mass, type = 'light') => (type === 'max' ? Math.min(200, Math.round(mass * 0.15)) : type === 'light' ? Math.min(100, Math.round(mass * 0.08)) : 0);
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
