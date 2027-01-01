// タイヤの幅・リムの径（インチ）・リムの幅（v0.189、yas 2027-01-02）。数値はすべて [推]。3Dの部品は読まない（走りの計算と試験も使うため）
//   決まり：タイヤの幅を先に決める → そのタイヤに合うリムの幅が「標準」→ リムの幅は標準からの差 s.rimJ（J = 25.4mm）で選ぶ。だから、付けられない組み合わせは無い。
//   リムの径を変えても、タイヤの外径は純正のまま（大きいほどタイヤが薄くなる）。s.inchUp = 純正からの差
const IN = 0.0254, rad = (s, rear) => (rear && s.tireRadiusR) || s.tireRadius, wid = (s, rear) => s.tireWidth + (rear ? s.tireStagger || 0 : 0);
// 純正のリムの径 [前, 後]（インチ）。諸元の表示「225/45R17」から読む（TRX の 415mm はインチに直す）
export function rimInch(s) { const L = [...(s.info?.tire || '').matchAll(/R(\d+)/g)].map((m) => (+m[1] > 100 ? Math.round(m[1] / 25.4) : +m[1])); return L.length ? [L[0], L.at(-1)] : [s.tireRadius / IN * 1.4, s.tireRadius / IN * 1.4].map(Math.round); }
export const wallOf = (s, rear, up = s.inchUp || 0) => rad(s, rear) - (rimInch(s)[+!!rear] + up) * IN / 2; // タイヤの横の面の高さ m
// 付けられる径：タイヤの横の面が6cm以上残り、12インチ以上
export const inchFits = (s, up) => s.id !== 'canter_dump' && [0, 1].every((r) => wallOf(s, r, up) >= 0.06 && rimInch(s)[r] + up >= 12);
// 見た目のホイールのふちの半径 [前, 後]。spec.rim の大きさは後輪の物
export function rimRadius(s, up = s.inchUp || 0) { const R0 = s.rim?.radius || s.tireRadius * 0.7 / (s.rimFrontK || 1); return [R0 * (s.rimFrontK || 1), R0].map((r) => r + up * IN / 2); }
export const stdJ = (mm) => Math.round(mm * 0.88 / 25.4 * 2) / 2;
// ふちがタイヤの幅より外へ出る量（片側 m、マイナスは中へ入る）
export const rimOut = (j) => j * IN / 2;
const size = (s, r, up) => `${wid(s, r)}/${Math.max(5, Math.round(wallOf(s, r, up) * 1000 / wid(s, r) * 20) * 5)}R${rimInch(s)[+!!r] + up}`, both = (s, f) => { const a = f(0), b = f(1); return s.tireStagger || a !== b ? `前${a}・後${b}` : a; };
export const sizeText = (s, up = s.inchUp || 0) => both(s, (r) => size(s, r, up));
export const jText = (s, j = s.rimJ || 0) => both(s, (r) => stdJ(wid(s, r)) + j + 'J');
export const inchText = (s, up = s.inchUp || 0) => both(s, (r) => rimInch(s)[r] + up + 'インチ');
// 走りへの効き方。T = makeTire の値。何も変えていない時は T をそのまま返す（計算は前と1桁も同じ）
//   薄いタイヤ・引っ張ったタイヤは、反応が速く、縦に硬い。引っ張りすぎ・リムが細すぎは、つかむ力が少し落ちる
export function sizeTire(T, s, rear) {
  const up = s.inchUp || 0, j = s.rimJ || 0, over = Math.max(0, (s.tireMm || 0) - 20); if (!up && !j && !over) return T;
  const q = wallOf(s, rear, up) / wallOf(s, rear, 0);
  return { ...T, relaxY: T.relaxY * q ** 0.45 * (1 - 0.05 * j), peakSlipAngle: T.peakSlipAngle * q ** 0.25 * (1 - 0.03 * j), vertStiff: T.vertStiff * q ** -0.35,
    mu: T.mu * ({ '-1': 0.985, 1: 1.005, 2: 0.985 }[j] || 1) * (1 - 0.25 * over / 205) };
}
// 車輪の重さと回りにくさの倍率 [重さ, 回りにくさ]
export function sizeMass(up, j, mm) { const w = 0.02 * j + 0.012 * Math.max(0, mm - 10) / 10; return [1 + 0.03 * up + w, 1 + 0.04 * up + w]; }
