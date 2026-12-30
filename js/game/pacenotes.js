// ペースノート型の案内（v0.152、yas 2026-12-30）。コースの曲がり具合から、カーブを「向き・きつさ 1〜6・だんだんきつく／ゆるく・長い・折り返し」に直す
// 数字は 1 = いちばんきつい、6 = いちばんゆるい。境の半径・角度・長さはすべて [推]
const P = Math.PI, TAU = P * 2;
export const LIMIT = [18, 30, 48, 75, 120, 260]; // きつさ 1〜6 の上の境（半径 m）
export const BEND = [2.1, 1.75, 1.35, 0.98, 0.64, 0.34]; // 矢印の曲がり（rad）
export const levelOf = (r) => { const i = LIMIT.findIndex((m) => r < m); return i < 0 ? 0 : i + 1; };
// 走る順の番号 p（0〜）で返す： { a 始まり, b 終わり, dir 1右/-1左, n きつさ, r 半径, turn 曲がる角度, hair, long, tight 1きつくなる/-1ゆるくなる } と、ゴール { fin: true }
export function paceNotes(C) {
  const n = C.loop ? C.lapN : C.n, d = C.reverse ? -1 : 1, st = (C.loop ? C.lapLen / C.lapN : C.length / (C.n - 1)), k = new Float32Array(n), raw = (p) => C.curv[d > 0 ? p : n - 1 - p] * d;
  for (let p = 0; p < n; p++) { let s = 0, c = 0; for (let j = -2; j <= 2; j++) { let q = p + j; if (C.loop) q = (q + n) % n; else if (q < 0 || q >= n) continue; s += raw(q); c++; } k[p] = s / c; }
  // 周回は、まっすぐな所から数え始める（カーブの途中で切らない）
  let off = 0; if (C.loop) { let m = 9; for (let p = 0; p < n; p++) if (Math.abs(k[p]) < m) { m = Math.abs(k[p]); off = p; } }
  const K = (p) => k[(p + off) % n], on = 1 / 260, out = [], add = (a, b) => {
    // 間で大きくゆるむ所があれば、2つのカーブに分ける
    const N = b - a + 1, s = Math.sign(K(a)), R = new Float32Array(N); let m = 0; for (let i = N - 1; i >= 0; i--) R[i] = m = Math.max(m, Math.abs(K(a + i)));
    let l = 0, best = 2.2, at = -1; for (let i = 0; i < N; i++) { const v = Math.abs(K(a + i)); l = Math.max(l, v); const q = Math.min(l, R[i]) / v; if (q > best) { best = q; at = i; } }
    if (at > 0 && at < N - 1) { add(a, a + at); add(a + at + 1, b); return; }
    let turn = 0; for (let i = a; i <= b; i++) turn += Math.abs(K(i)) * st; if (turn < 0.14) return;
    const r = 1 / m, len = (b - a) * st, third = Math.max(1, Math.round(N / 3)), top = (x) => { let q = 0; for (let i = x; i < x + third && i < N; i++) q += Math.abs(K(a + i)); return q / third; };
    const h = top(0), t = top(N - third), hair = turn > 2.3 && r < 24, tight = len < 40 || hair ? 0 : t > h * 1.7 ? 1 : h > t * 1.7 ? -1 : 0;
    out.push({ a: a + off, b: b + off, dir: s, n: levelOf(r), r, turn, hair, long: !hair && (len > 130 || turn > 1.9), tight });
  };
  for (let p = 0; p < n;) { if (Math.abs(K(p)) < on) { p++; continue; } const s = Math.sign(K(p)); let e = p; while (e + 1 < n) { let j = 1; while (j <= 4 && e + j < n && !(Math.abs(K(e + j)) >= on && Math.sign(K(e + j)) === s)) { if (Math.sign(K(e + j)) !== s && Math.abs(K(e + j)) >= on) j = 9; j++; } if (j > 4 || e + j >= n) break; e += j; } add(p, e); p = e + 1; }
  const fp = d > 0 ? C.lineFinish : n - 1 - C.lineFinish;
  if (!C.loop) { for (const q of out) if (q.a < fp && q.b > fp) q.b = fp; const f = { a: fp, b: fp, fin: true }, i = out.findIndex((q) => q.a >= fp); return { list: i < 0 ? [...out, f] : [...out.slice(0, i), f], n, st, d }; }
  for (const q of out) if (q.a >= n) { q.a -= n; q.b -= n; } return { list: out.sort((x, y) => x.a - y.a), n, st, d };
}
// 今の場所 p から見た次の案内 [番号, 始まりまでの距離 m（中にいる時は 0）, 中での進み 0〜1]。カーブの 3/4 を過ぎたら次へ
export function nextNote(N, C, p) {
  const { list, n, st } = N; let best = -1, bd = 1e9, ba = 0;
  for (let i = 0; i < list.length; i++) { const q = list[i], e = q.a + (q.b - q.a) * 0.75; let to = e - p; if (C.loop) to = ((to % n) + n) % n; if (to < 0 || to >= bd) continue; bd = to; best = i; ba = to - (e - q.a); }
  if (best < 0) return null; const q = list[best]; return [best, Math.max(0, ba) * st, ba < 0 ? Math.min(1, -ba / Math.max(1, (q.b - q.a) * 0.75)) : 0];
}
// 矢印。x, y = 真ん中、z = 大きさ（1 = 高さ約44）
export function arrow(c, x, y, z, q, w, col) {
  c.save(); c.translate(x, y); c.scale(z, z); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = w / z; c.lineCap = c.lineJoin = 'round';
  if (q.fin) { c.beginPath(); c.moveTo(-11, 20); c.lineTo(-11, -19); c.stroke(); c.lineWidth = w / z * 0.7; c.strokeRect(-11, -19, 26, 18); c.fillRect(-11, -19, 8.7, 9); c.fillRect(6.3, -19, 8.7, 9); c.fillRect(-2.3, -10, 8.6, 9); c.restore(); return; }
  const A = q.hair ? P : BEND[q.n - 1], r = q.hair ? 11 : 13, tail = q.hair ? 13 : 17, len = q.hair ? 13 : 15, pt = [[0, 0], [0, -tail]]; // 下から上へ、丸く曲げて、まっすぐ
  for (let i = 1; i <= 10; i++) { const t = A * i / 10; pt.push([r - r * Math.cos(t), -tail - r * Math.sin(t)]); } const e = pt.at(-1), X = Math.sin(A), Y = -Math.cos(A); pt.push([e[0] + X * len, e[1] + Y * len]);
  let x0 = 0, x1 = 0, y0 = 0, y1 = 0; for (const [a, b] of pt) { x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
  c.scale(q.dir, 1); c.translate(-(x0 + x1) / 2, -(y0 + y1) / 2); c.beginPath(); pt.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b)));
  const [hx, hy] = pt.at(-1), g = 7.5; c.moveTo(hx - X * g - Y * g, hy - Y * g + X * g); c.lineTo(hx, hy); c.lineTo(hx - X * g + Y * g, hy - Y * g - X * g); c.stroke(); c.restore();
}
