// リアウインドウに貼る白いステッカーの絵（v0.188、yas 2027-01-02「DCDをただの白い文字ステッカーに」「増やしたい」）。3Dの形（dressup.js）と、選ぶ画面の小さな絵（paintshop.js）が同じ物を使う
//   座標は、横 x = 真ん中が 0、縦 y = 0〜1（高さを1とする）。S = 線 [x0, y0, x1, y1, 太さの半分]、B = 塗りつぶしの形 [中心x, 中心y, 角度 → 半径]
export const STROKE = { E: [[0.08, 0, 0.08, 1], [0.08, 0.92, 0.62, 0.92], [0.08, 0.5, 0.54, 0.5], [0.08, 0.08, 0.62, 0.08]], V: [[0.06, 1, 0.35, 0.04], [0.64, 1, 0.35, 0.04]], L: [[0.08, 0, 0.08, 1], [0.08, 0.08, 0.62, 0.08]], ' ': [],
  B: [[0.08, 0, 0.08, 1], [0.08, 0.92, 0.5, 0.92], [0.5, 0.92, 0.58, 0.74], [0.58, 0.74, 0.5, 0.53], [0.08, 0.53, 0.5, 0.53], [0.5, 0.53, 0.62, 0.3], [0.62, 0.3, 0.5, 0.08], [0.08, 0.08, 0.5, 0.08]] };
const word = (G, t, y, h, th) => [...t].flatMap((c, i) => (STROKE[c] || G[c]).map(([a, b, e, d]) => [(a + i * 0.98 - (t.length * 0.98 - 0.28) / 2) * h, y + b * h, (e + i * 0.98 - (t.length * 0.98 - 0.28) / 2) * h, y + d * h, th * h]));
const line = (P, th) => P.slice(1).map((q, i) => [...P[i], ...q, th]);
const appleR = (R) => (t) => { const c = Math.cos(t), q = Math.sin(t); return R * (1 - 0.2 * Math.exp(-((c / 0.28) ** 2)) * (q > 0 ? 1 : 0.45)); };
const oval = (a, b, r = 0) => (t) => a * b / Math.hypot(b * Math.cos(t - r), a * Math.sin(t - r));
const apple = (x, y, R) => ({ S: [[x, y + R * 0.72, x + R * 0.1, y + R * 1.3, R * 0.07]], B: [[x, y, appleR(R)], [x + R * 0.46, y + R * 1.14, oval(R * 0.36, R * 0.16, 0.5)]] });
const join = (...A) => ({ S: A.flatMap((a) => a.S), B: A.flatMap((a) => a.B) });
// G = 文字の線（wheel.js の GLYPH）
export function rearArt(id, G) {
  if (id === 'dcd') return { w: 2.68, max: 0.22, S: word(G, 'DCD', 0, 1, 0.1), B: [] };
  if (id === 'shinshu') return { w: 6.6, max: 0.15, S: word(G, 'SHINSHU', 0, 1, 0.1), B: [] };
  if (id === 'ringo') return { w: 4.64, max: 0.17, S: word(G, 'RINGO', 0, 1, 0.1), B: [] };
  if (id === 'club') return { w: 4, max: 0.25, S: [...word(G, 'SHINSHU', 0.42, 0.58, 0.1), ...word(G, 'DRIVE CLUB', 0, 0.28, 0.09)], B: [] };
  if (id === 'yama') return { w: 3.3, max: 0.24, S: [...line([[-1.6, 0.04], [-1.1, 0.55], [-0.92, 0.42], [-0.35, 0.96], [0.1, 0.48], [0.28, 0.6], [0.72, 0.2], [0.98, 0.42], [1.6, 0.04]], 0.035), ...line([[-0.66, 0.66], [-0.5, 0.56], [-0.37, 0.68], [-0.24, 0.54], [-0.06, 0.64]], 0.025), ...line([[-1.24, 0.4], [-1.12, 0.32], [-1, 0.42]], 0.022)], B: [] };
  if (id === 'apple') return { w: 0.9, max: 0.26, ...apple(0, 0.42, 0.42) };
  if (id === 'family') return { w: 2.9, max: 0.22, ...join(apple(-1.04, 0.4, 0.4), apple(-0.14, 0.36, 0.36), apple(0.62, 0.27, 0.27), apple(1.2, 0.2, 0.2)) };
  if (id === 'paw') { const one = (x, y, k) => [[x, y + 0.2 * k, oval(0.27 * k, 0.2 * k)], ...[[-0.33, 0.45, 0.3], [-0.12, 0.66, 0.1], [0.12, 0.66, -0.1], [0.33, 0.45, -0.3]].map(([a, b, r]) => [x + a * k, y + b * k, oval(0.085 * k, 0.13 * k, r)])]; return { w: 2.5, max: 0.24, S: [], B: [...one(-0.85, 0, 0.72), ...one(0, 0.4, 0.72), ...one(0.85, 0, 0.72)] }; }
  const S = []; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6, p = (r, d) => [r * Math.cos(a) - d * Math.sin(a), 0.5 + r * Math.sin(a) + d * Math.cos(a)]; S.push([...p(0, 0), ...p(0.47, 0), 0.026]); for (const [r, l] of [[0.2, 0.1], [0.32, 0.13]]) for (const s of [-1, 1]) S.push([...p(r, 0), ...p(r + l * 0.8, s * l), 0.022]); }
  return { w: 0.9, max: 0.28, S, B: [] }; // snow
}
// 選ぶ画面の絵（svg）。窓の形の中に、白で描く
export function rearSvg(id, G) {
  const A = id && id !== 'stock' ? rearArt(id, G) : null; let g = ''; if (A) { const k = Math.min(22, 44 / A.w), X = (x) => (36 + x * k).toFixed(1), Y = (y) => (26 + k / 2 - y * k).toFixed(1);
    g = A.S.map(([a, b, c, d, t]) => `<path d="M${X(a)} ${Y(b)}L${X(c)} ${Y(d)}" stroke="#fff" stroke-width="${Math.max(0.9, t * 2 * k).toFixed(1)}"/>`).join('') + A.B.map(([x, y, r]) => `<path fill="#fff" d="M${Array.from({ length: 24 }, (_, i) => { const t = i / 12 * Math.PI, q = r(t); return X(x + q * Math.cos(t)) + ' ' + Y(y + q * Math.sin(t)); }).join('L')}Z"/>`).join(''); }
  return `<svg class="pkDress" viewBox="0 0 72 50"><path d="M15 9h42l9 32H6z" fill="#34383b" stroke="#a9b0b3" stroke-width="1"/><path d="M18 12h36l6.500 25h-49z" fill="#1b1c1e"/>${g}</svg>`;
}
