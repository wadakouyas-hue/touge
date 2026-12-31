// 車ごとの声（v0.170 試作、yas 2026-12-31「マフラー径と長さに応じるように」）
//   排気管を4つの区間（枝管 → 主管 → タイコ → 尾管）の長さ m と内径 mm で表し、engine-worklet.js が、
//   区間のつなぎ目と出口での圧力の波のはね返りを計算する。高さ・太さ・こもり方は、この寸法から自然に決まる。
//   長さは車の寸法（軸距・後ろの張り出し・エンジンの位置）から、内径は諸元の exhaust.pipeDia から。寸法の細部は [推]
// 今は聞き比べ用に3台だけ。全車へ広げる時は V に足す
const V = {
  // gain: 今までの音と同じ大きさにそろえる倍率（tools/test_voice.mjs で測る）
  // runner: 枝管 [長さ, 内径]、can: リアのタイコ [長さ m, 直径 mm]、tail: 尾管の長さ、cat: 触媒と中間タイコが高い音を吸う量 0〜1
  // sharp: 排気の立ち上がりの鋭さ、uneven: 1回ごとの強さのばらつき、inLen: 吸気管の長さ m（吸気の「クォー」の高さ）、intake / mech: 吸気・機械の音の大きさ
  // tick: 機械の音の高さ Hz、at: エンジンの位置、cab: 車内のこもり { hz: 高い音が残る上限, boom: 室内で膨らむ高さ Hz, db: その量 }
  ep3: { gain: 16, runner: [0.62, 42], can: [0.5, 190], tail: 0.35, cat: 0.45, sharp: 1.15, uneven: 0.05, inLen: 0.42, intake: 1.15, mech: 1, tick: 3600, at: 'front', cab: { hz: 2900, boom: 92, db: 4 } },
  sg9: { gain: 17, runner: [0.95, 45], can: [0.55, 210], tail: 0.4, cat: 0.7, sharp: 0.75, uneven: 0.12, inLen: 0.75, intake: 0.5, mech: 0.8, tick: 2500, at: 'front', cab: { hz: 2200, boom: 68, db: 5 } },
  nsx_na1: { gain: 12, runner: [0.45, 43], can: [0.6, 200], tail: 0.25, cat: 0.35, sharp: 1.05, uneven: 0.04, inLen: 0.33, intake: 1.5, mech: 1.1, tick: 4300, at: 'mid', cab: { hz: 3600, boom: 125, db: 3 } },
};
export const hasVoice = (id) => id in V;

export function voiceOf(spec) {
  const v = V[spec.id]; if (!v) return null;
  const X = spec.exhaust || {}, rear = (spec.length || 4.3) - (spec.wheelbase || 2.6) - (spec.frontOverhang || 0.85);
  // 主管：前にエンジンがある車は床下を通って後ろの端まで、中央の車は後ろの車軸の前からすぐ
  const run = v.at === 'mid' ? rear + 0.35 : (spec.wheelbase || 2.6) + rear - 0.1;
  const main = Math.max(0.3, run - v.can[0] - v.tail);
  return { ...v, main, dia: X.pipeDia || 55, turbo: !!spec.turbo && !spec.turbo.sc, cc: (spec.cc || 2000) / ({ i3: 3, i4: 4, b4: 4, i5: 5, v8: 8, v12: 12 }[spec.engineLayout] || 6) };
}
