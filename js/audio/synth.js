// 環境音を作る計算の道具（ambience.js と ambmore.js が使う）
export const SR = 24000, LOOP = 6, TAU = 2 * Math.PI, clamp01 = (x) => Math.max(0, Math.min(1, x)), smooth = (x, a, b) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const R = Math.random, rr = (a, b) => a + (b - a) * R();

// ---- 計算の道具 ----
// 帯域フィルター（音のもと x を書きかえずに返す）
export function band(x, hz, q, type = 'bp') {
  const w = TAU * Math.min(hz, SR * 0.45) / SR, a = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + a, y = new Float32Array(x.length); let b0, b1, b2, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  if (type === 'lp') { b0 = b2 = (1 - c) / 2; b1 = 1 - c; } else if (type === 'hp') { b0 = b2 = (1 + c) / 2; b1 = -1 - c; } else { b0 = a; b1 = 0; b2 = -a; }
  for (let i = 0; i < x.length; i++) { const v = (b0 * x[i] + b1 * x1 + b2 * x2 + 2 * c * y1 - (1 - a) * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
  return y;
}
export const noise = (sec) => { const x = new Float32Array(Math.round(sec * SR)); for (let i = 0; i < x.length; i++) x[i] = R() * 2 - 1; return x; };
export const norm = (x, rms) => { let e = 0; for (const v of x) e += v * v; const k = rms / Math.sqrt(e / x.length + 1e-12); for (let i = 0; i < x.length; i++) x[i] *= k; return x; };
export const peak = (x, p = 0.8) => { let m = 1e-9; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= p / m; return x; };
// 輪の継ぎ目が分からないよう、余分に作った終わりを始まりへ重ねる
export const loop = (x) => { const n = LOOP * SR, k = x.length - n, y = x.slice(0, n); for (let i = 0; i < k; i++) { const t = i / k; y[i] = x[i] * Math.sqrt(t) + x[n + i] * Math.sqrt(1 - t); } return y; };
export const LEN = LOOP + 0.5;
// ゆっくりした強弱（0〜1、gap 秒ごとに新しい高さ）
export const swell = (n, gap, lo) => { const y = new Float32Array(n), g = gap * SR; let a = R(), b = R(), t = 0; for (let i = 0; i < n; i++) { if (++t > g) { t = 0; a = b; b = R(); } const u = t / g, k = u * u * (3 - 2 * u); y[i] = lo + (1 - lo) * (a + (b - a) * k); } return y; };
export const mul = (x, y) => { for (let i = 0; i < x.length; i++) x[i] *= y[i]; return x; }, add = (x, y, k = 1) => { for (let i = 0; i < x.length; i++) x[i] += y[i] * k; return x; };

// 声の1音：t から d 秒、高さは f の表 [[時の割合, Hz], …] をつなぐ。h = 倍音の強さ、am = [1秒のふるえ, 深さ]、br = 息の音
export function note(out, t, d, f, a = 1, { h = [1], am = null, vib = null, br = 0, at = 0.012, rl = 0.03 } = {}) {
  const i0 = Math.round(t * SR), n = Math.round(d * SR); let ph = R() * TAU, k = 0;
  for (let i = 0; i < n; i++) {
    const s = i / SR, u = i / n; while (k < f.length - 2 && u > f[k + 1][0]) k++;
    const [ua, fa] = f[k], [ub, fb] = f[Math.min(k + 1, f.length - 1)], hz = (ub > ua ? fa + (fb - fa) * clamp01((u - ua) / (ub - ua)) : fa) * (vib ? 1 + vib[1] * Math.sin(TAU * vib[0] * s) : 1); ph += TAU * hz / SR;
    let v = 0; for (let j = 0; j < h.length; j++) if (hz * (j + 1) < SR * 0.45) v += h[j] * Math.sin(ph * (j + 1)); if (br) v += br * (R() * 2 - 1);
    const e = Math.min(1, s / at, (d - s) / rl); if (i0 + i < out.length && e > 0) out[i0 + i] += v * a * e * (am ? 1 - am[1] * (0.5 + 0.5 * Math.cos(TAU * am[0] * s)) : 1);
  }
}
export const make = (sec, fn) => { const x = new Float32Array(Math.round(sec * SR)); fn(x); return x; };
// のどの響き（低い声の動物用）：倍音の多い音を、2つの山で通す
export const throat = (x, f1, f2, k = 0.6) => add(band(x, f1, 3), band(x, f2, 4), k);
export const RICH = [1, 0.8, 0.65, 0.5, 0.42, 0.35, 0.3, 0.25, 0.2, 0.16, 0.12, 0.1];
