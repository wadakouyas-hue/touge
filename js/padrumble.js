// PS4 などのコントローラーの振動：ABS は強いモーターの脈、ブレーキの限界・横滑り・空転・路面の模様は弱いモーター（v0.57、数値は [推]、実機未確認）
let next = 0, was = false;
export function padRumble(pad, E, now, strength) {
  const act = pad && pad.vibrationActuator; if (!act || !act.playEffect || now < next) return;
  next = now + 75; // 命令は1秒に13回まで
  const beat = Math.floor(now / 75) % 2;
  const strong = Math.min(1, strength * E.abs * (beat ? 0.7 : 0.15));
  const weak = Math.min(1, strength * Math.max(0.45 * E.warn, 0.3 * E.under, 0.35 * E.spin, 0.12 * E.hum, 0.3 * E.loose));
  const on = strong > 0.02 || weak > 0.02;
  if (!on && !was) return;
  was = on;
  act.playEffect('dual-rumble', { duration: 110, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {});
}
