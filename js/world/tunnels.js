// トンネル（v0.92、yas 2026-12-26 の写真2枚：国道406号 裾花隧道・志垣トンネル）
//   data.tunnels = [[名前, 形], ...]（道のデータの順）。形は 'old' 古い隧道 ／ 'stone' 石張りの坑口 ／ 'new' コンクリートの坑口（無い時は new）
//   坑口：壁・アーチの縁・銘板・笠石など。中：丸い断面の覆工、照明、監査廊（old には無い）
//   3つ目に名前があれば、終わりの側の坑口だけその名前にする（梓川の入山隧道／新入山隧道）。data.fork = [[始まりの番号, 終わりの番号, 左 -1 か右 1], ...] は中で分かれる横の坑道（ふさいである）
//   写真に無いトンネルの形と、寸法・色はすべて [推]
import * as THREE from 'three';
import { seasonal } from './season.js';

const DS = { side: THREE.DoubleSide };
const h32 = (i) => { i = (i ^ 61) ^ (i >>> 16); i = i + (i << 3); i = i ^ (i >>> 4); i = Math.imul(i, 0x27d4eb2d); i = i ^ (i >>> 15); return (i >>> 0) / 4294967295; };
export const TUNNEL_SIDE = 0.7; // 道の端から、車が当たる所まで（old は壁、ほかは監査廊の縁石）

// 断面の寸法（中心からの横 R・ふもとの横 foot・円の中心の高さ cy・天井の高さ top）
function dims(style, hw) {
  return style === 'old' ? { foot: hw + 0.85, R: hw + 1.1, cy: 1.9, top: 6.0 } : { foot: hw + 2.05, R: hw + 2.15, cy: 1.0, top: 6.5 };
}
// 断面の点（左のふもと → 天井 → 右のふもと）
function arch(d, n) {
  const P = [[-d.foot, -0.3], [-d.foot, 0]];
  for (let k = 0; k <= n; k++) { const a = Math.PI * (1 - k / n); P.push([Math.cos(a) * d.R, d.cy + Math.sin(a) * (d.top - d.cy)]); }
  P.push([d.foot, 0], [d.foot, -0.3]); return P;
}

function tex(w, h, anis, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; let seed = 23; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const g = cv.getContext('2d'); draw(g, w, h, rnd); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anis; return t;
}
const speck = (g, w, h, rnd, amp) => { const im = g.getImageData(0, 0, w, h); for (let i = 0; i < w * h; i++) { const v = (rnd() - 0.5) * amp; for (let k = 0; k < 3; k++) im.data[i * 4 + k] = Math.max(0, Math.min(255, im.data[i * 4 + k] + v)); } g.putImageData(im, 0, 0); };
// 上から下へ薄くなる水のしみ
const drip = (g, x, y, w, len, a, c = '36,38,28') => { const s = g.createLinearGradient(0, y, 0, y + len); s.addColorStop(0, `rgba(${c},${a})`); s.addColorStop(0.6, `rgba(${c},${a * 0.6})`); s.addColorStop(1, `rgba(${c},0)`); g.fillStyle = s; g.fillRect(x, y, w, len); };
// 石張り（1枚 = 6m 四方。高さ約33cmの段、幅はまちまち、割り肌の線）
const stoneWall = (anis) => tex(512, 512, anis, (g, w, h, rnd) => {
  g.fillStyle = '#6d6b62'; g.fillRect(0, 0, w, h); const H = h / 18;
  for (let r = 0; r < 18; r++) for (let x = -rnd() * 40; x < w;) {
    const L = 34 + rnd() * 62, b = 150 + rnd() * 34 | 0; g.fillStyle = `rgb(${b},${b - 2},${b - 11})`; g.fillRect(x + 1.2, r * H + 1.3, L - 2.4, H - 2.6);
    g.strokeStyle = 'rgba(70,68,60,.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + L * (0.2 + rnd() * 0.2), r * H + 2); g.lineTo(x + L * (0.4 + rnd() * 0.3), r * H + H * (0.4 + rnd() * 0.3)); g.lineTo(x + L * (0.6 + rnd() * 0.3), r * H + H - 2); g.stroke();
    x += L;
  }
  speck(g, w, h, rnd, 26);
});
// 打ち放しコンクリート（1枚 = 6m 四方。型枠の板の跡としみ）
const plainWall = (anis) => tex(512, 512, anis, (g, w, h, rnd) => {
  g.fillStyle = '#a9a69b'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 90; k++) { const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 60, s = g.createRadialGradient(x, y, 0, x, y, r), v = rnd() < 0.6 ? '58,58,48' : '205,203,194'; s.addColorStop(0, `rgba(${v},.13)`); s.addColorStop(1, `rgba(${v},0)`); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2); }
  g.fillStyle = 'rgba(66,64,56,.5)'; for (let k = 0; k < 4; k++) g.fillRect(0, k * h / 4, w, 1.6); for (let k = 0; k < 2; k++) g.fillRect(k * w / 2, 0, 1.6, h);
  speck(g, w, h, rnd, 22);
});
// 覆工（横 = 道に沿って 10.5m、縦 = 左のふもとから右のふもとまで）：打ち継ぎ目、漏水の白と黒のしみ、すす
const lining = (anis) => tex(512, 512, anis, (g, w, h, rnd) => {
  g.fillStyle = '#c4c0b4'; g.fillRect(0, 0, w, h);
  for (const y of [0, h - 90]) { const s = g.createLinearGradient(0, y, 0, y + 90); s.addColorStop(y ? 1 : 0, 'rgba(50,46,38,.6)'); s.addColorStop(y ? 0 : 1, 'rgba(50,46,38,0)'); g.fillStyle = s; g.fillRect(0, y, w, 90); } // すその汚れ
  for (let k = 0; k < 34; k++) { const top = rnd() < 0.5, x = rnd() * w, L = 60 + rnd() * 170, a = 0.12 + rnd() * 0.2, c = rnd() < 0.3 ? '226,224,214' : '44,42,34', y0 = top ? 200 - L + rnd() * 60 : 250 + rnd() * 60, s = g.createLinearGradient(0, y0, 0, y0 + L); s.addColorStop(top ? 1 : 0, `rgba(${c},${a})`); s.addColorStop(top ? 0 : 1, `rgba(${c},0)`); g.fillStyle = s; g.fillRect(x, y0, 3 + rnd() * 20, L); }
  g.strokeStyle = 'rgba(48,46,40,.5)'; g.lineWidth = 1.3; for (let k = 0; k < 5; k++) { let x = rnd() * w, y = 100 + rnd() * 250; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 6; q++) { x += (rnd() - 0.4) * 46; y += (rnd() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
  g.fillStyle = 'rgba(34,32,28,.85)'; g.fillRect(0, 0, 4, h); g.fillStyle = 'rgba(34,32,28,.35)'; g.fillRect(w / 2, 0, 2, h);
  speck(g, w, h, rnd, 18);
});
// 銘板
const plate = (name, gold, w, h) => {
  const t = tex(512, Math.round(512 * h / w), 4, (g, W, H, rnd) => {
    g.fillStyle = gold ? '#23272c' : '#3f3e38'; g.fillRect(0, 0, W, H); g.strokeStyle = gold ? '#c9ab6b' : '#5a584f'; g.lineWidth = 9; g.strokeRect(6, 6, W - 12, H - 12);
    g.fillStyle = gold ? '#dcc48a' : '#6f6c60'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${H * 0.62}px "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", serif`; if (name) g.fillText(name, W / 2, H * 0.53, W - 50); speck(g, W, H, rnd, 14);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t })); m.userData.soft = true; return m;
};

export function tunnelRuns(c) { const R = []; for (let a = 0; a < c.n; a++) if (c.kind[a] === 2) { let b = a; while (b + 1 < c.n && c.kind[b + 1] === 2) b++; const [name, style, name2] = (c.data.tunnels || [])[R.length] || ['', 'new']; R.push({ a, b, name, style, name2: name2 || name }); a = b; } return R; }

export function buildTunnels(c, g, anis) {
  const runs = tunnelRuns(c); if (!runs.length) return 0;
  const n = c.n, low = c.lowDetail, lam = (o) => new THREE.MeshLambertMaterial(o), m4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  const fr = (i) => { const p = Math.max(0, i - 1), q = Math.min(n - 1, i + 1), dx = c.px[q] - c.px[p], dz = c.pz[q] - c.pz[p], L = Math.hypot(dx, dz) || 1; return [-dz / L, dx / L]; };
  const at = (i, o, y) => { const [rx, rz] = fr(i); return [c.px[i] + rx * o, c.py[i] + y, c.pz[i] + rz * o]; };
  // 中の壁は照明の明るさを面の色に入れておき、時刻と関係なく同じ明るさで見せる（昼の太陽の光は中へ届かない）
  const glow = (o, k) => { const m = lam({ vertexColors: true, ...DS, ...o }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${k.toFixed(2)};`); }; m.customProgramCacheKey = () => 'glow' + k; return m; };
  const wallMat = glow({ map: lining(anis) }, 0.75), floorMat = glow({ color: 0xffffff }, 0.6);
  const bags = { wall: { p: [], u: [], c: [] }, floor: { p: [], c: [] } }, lamps = [], refl = [];
  const quad = (B, P, U, C) => { for (const k of [0, 1, 2, 0, 2, 3]) { B.p.push(...P[k]); if (U) B.u.push(...U[k]); B.c.push(...C[k]); } };
  const front = { stone: stoneWall(anis), new: plainWall(anis) }; front.old = front.new;
  const wallM = { stone: lam({ map: front.stone }), new: lam({ map: front.new }), old: lam({ map: front.old, color: 0xc6c4b4 }) };
  const trim = lam({ color: 0x9d9b8e }), trimOld = lam({ color: 0x8f8c7c }), cope = lam({ color: 0x4c4d45 }), steel = lam({ color: 0xb9bcbc }), white = lam({ color: 0xe8e8e4 }), red = lam({ color: 0xc8412f }), orange = lam({ color: 0xf08a1e }), bank = lam({ color: 0x474a30, flatShading: true }), mossy = lam({ color: 0x6b6b5b, flatShading: true });
  const stain = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, map: tex(512, 256, 2, (g2, w, h, rnd) => { g2.clearRect(0, 0, w, h); for (let k = 0; k < 46; k++) drip(g2, rnd() * w, 0, 5 + rnd() * 26, h * (0.3 + rnd() * 0.7), 0.25 + rnd() * 0.4); for (let k = 0; k < 9; k++) drip(g2, rnd() * w, 0, 8 + rnd() * 24, h * (0.4 + rnd() * 0.6), 0.3, '214,212,200'); }) });
  const ivy = [], solid = { p: [], c: [] }, v3 = new THREE.Vector3();
  const done = new Set(), earth = { p: [], c: [] };

  // 横の坑道の口：天井の近く（高さ 4.9m）より下の壁を空ける
  const forks = c.data.fork || [], FY = 4.9;
  const forkAt = (i0, i1, k, M) => forks.some(([p, q, sd]) => { if (i0 < p || i1 > q) return false; const kk = sd < 0 ? k : M - 1 - k; return arch(dims('old', c.hw[i0]), M - 3)[kk + 1][1] <= FY && kk < M / 2; });
  const chamber = ([p, q, sd]) => {
    const deep = 13, N = 6, v = (o) => 0.24 * (1 - o / deep * 0.8), col = (o, f) => [v(o) * f, v(o) * f * 0.95, v(o) * f * 0.85], P = (i, o, y) => at(i, sd * (c.hw[i] + 0.8 + o), y), lim = (i) => { let e = [0, 0]; const S = arch(dims('old', c.hw[i]), low ? 10 : 16); for (const [x, y] of S.slice(0, S.length >> 1)) if (y <= FY) e = [-x - c.hw[i] - 0.8, y]; return e; }; // 残した壁の下の端（横の位置と高さ）
    const W = (a, b, e, f, ca, cb) => quad(bags.wall, [a, b, e, f], [[0, 0], [0.5, 0], [0.5, 0.4], [0, 0.4]], [ca, cb, cb, ca]);
    for (let k = 0; k < N; k++) {
      const o0 = deep * k / N, o1 = deep * (k + 1) / N;
      for (const i of [p, q]) W(P(i, o0 - (k ? 0 : 0.9), 0), P(i, o1, 0), P(i, o1, 6), P(i, o0 - (k ? 0 : 0.9), 6), col(o0, 1), col(o1, 1));
      for (let i = p; i < q; i++) { quad(bags.floor, [P(i, o0, 0.03), P(i + 1, o0, 0.03), P(i + 1, o1, 0.03), P(i, o1, 0.03)], null, [col(o0, 0.7), col(o0, 0.7), col(o1, 0.7), col(o1, 0.7)]); const y1 = 5.1, [xa, ya] = k ? [o0, y1] : lim(i), [xb, yb] = k ? [o0, y1] : lim(i + 1); quad(bags.wall, [P(i, xa, ya), P(i + 1, xb, yb), P(i + 1, o1, y1), P(i, o1, y1)], [[0, 0.5], [0.2, 0.5], [0.2, 0.7], [0, 0.7]], [col(o0, 0.9), col(o0, 0.9), col(o1, 0.9), col(o1, 0.9)]); }
    }
    for (let i = p; i < q; i++) quad(bags.floor, [P(i, deep, 0), P(i + 1, deep, 0), P(i + 1, deep, 5.2), P(i, deep, 5.2)], null, [[0.012, 0.011, 0.01], [0.012, 0.011, 0.01], [0.012, 0.011, 0.01], [0.012, 0.011, 0.01]]);
    // ふさぐ柵（オレンジと白）と、行き先の案内板
    for (let i = p + 1; i < q; i++) { const [x, y, z] = P(i, 0.9, 0); for (const [h, m] of [[0.45, white], [0.72, orange]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 1.7), m); b.position.set(x, y + h, z); b.rotation.y = c.yawAt(i); b.updateMatrixWorld(true); toSolid(b); } for (const e of [-0.7, 0.7]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), steel), yw = c.yawAt(i); b.position.set(x - Math.sin(yw) * e, y + 0.45, z - Math.cos(yw) * e); b.updateMatrixWorld(true); toSolid(b); } }
    const t = tex(512, 192, 4, (g2, w, h) => { g2.fillStyle = '#1d4f9c'; g2.fillRect(0, 0, w, h); g2.strokeStyle = '#f4f4f0'; g2.lineWidth = 8; g2.strokeRect(10, 10, w - 20, h - 20); g2.fillStyle = '#f4f4f0'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.font = '700 70px sans-serif'; g2.fillText(sd < 0 ? '← 渡り川' : '渡り川 →', w / 2, h * 0.31); g2.fillText('↑ 河童平', w / 2, h * 0.71); });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.98), new THREE.MeshBasicMaterial({ map: t, color: 0x9a9a9a })), [x, y, z] = at(p - 1, sd * (c.hw[p] - 1.1), 5.05); sign.position.set(x, y, z); sign.rotation.y = c.yawAt(p - 1); g.add(sign);
  };
  const toSolid = (m) => { const q = m.geometry.toNonIndexed(), a = q.attributes.position, k = m.material.color; for (let i = 0; i < a.count; i++) { v3.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); solid.p.push(v3.x, v3.y, v3.z); solid.c.push(k.r * 0.4, k.g * 0.4, k.b * 0.4); } };
  forks.forEach(chamber);

  runs.forEach((run, no) => {
    const { a, b, name, style } = run, old = style === 'old', N = low ? 10 : 16, step = low ? 2 : 1, idx = []; for (let i = a; i < b; i += step) idx.push(i); idx.push(b);
    const lampEvery = old ? 5 : 6; // 10m・12m ごと
    const bright = (i) => { const d = ((i - a) % lampEvery + lampEvery) % lampEvery, q = Math.min(d, lampEvery - d) / (lampEvery / 2), mouth = Math.exp(-Math.min(i - a, b - i) * 2 / 9); return (old ? 0.1 : 0.14) + (1 - q) * (old ? 0.1 : 0.13) + mouth * 0.42; };
    const rows = idx.map((i) => { const D = dims(style, c.hw[i]), S = arch(D, N), v = bright(i); return { i, D, v, P: S.map(([o, y]) => at(i, o, y)), C: S.map(([, y]) => { const t = v * (0.72 + 0.4 * Math.min(1, Math.max(0, y) / 4)); return [t, t * 0.96, t * 0.86]; }) }; });
    for (let q = 1; q < rows.length; q++) {
      const A = rows[q - 1], B = rows[q], s0 = c.s[A.i] / 10.5, s1 = c.s[B.i] / 10.5, M = A.P.length - 1;
      for (let k = 0; k < M; k++) if (!forkAt(A.i, B.i, k, M)) quad(bags.wall, [A.P[k], B.P[k], B.P[k + 1], A.P[k + 1]], [[s0, k / M], [s1, k / M], [s1, (k + 1) / M], [s0, (k + 1) / M]], [A.C[k], B.C[k], B.C[k + 1], A.C[k + 1]]);
      for (const sg of [-1, 1]) { // 床：古い隧道は路肩まで平ら、ほかは縁石つきの監査廊（高さ25cm）
        const y = (i, o) => c.cross(sg * c.hw[i], i) + o, L = old ? [[0.02, 0.0], [1.0, 0.03]] : [[0.02, 0.0], [TUNNEL_SIDE, 0.02], [TUNNEL_SIDE + 0.02, 0.25], [2.2, 0.28]];
        for (let k = 0; k + 1 < L.length; k++) {
          const col = (v, f) => [v * f, v * f * 0.97, v * f * 0.88], f = old ? 0.62 : k === 1 ? 1.15 : k === 2 ? 0.85 : 0.6, P = (R, m) => at(R.i, sg * (c.hw[R.i] + m[0]), y(R.i, m[1]));
          quad(bags.floor, [P(A, L[k]), P(B, L[k]), P(B, L[k + 1]), P(A, L[k + 1])], null, [col(A.v, f), col(B.v, f), col(B.v, f), col(A.v, f)]);
        }
      }
    }
    for (let i = a + 2; i <= b - 1; i++) {
      const yaw = c.yawAt(i), D = dims(style, c.hw[i]);
      if ((i - a) % lampEvery === 0) for (const sg of [-1, 1]) { const o = old ? 0.85 : D.R * 0.78, y = D.cy + Math.sqrt(1 - (o / D.R) ** 2) * (D.top - D.cy) - 0.12; lamps.push([...at(i, sg * o, y), yaw, old ? 0 : sg * 0.7]); }
      if (!old && (i - a) % 12 === 6) for (const sg of [-1, 1]) refl.push(at(i, sg * (c.hw[i] + TUNNEL_SIDE + 0.12), 0.62));
    }
    for (const [i, out] of [[a, 1], [b, -1]]) portal(i, out, run, no);
  });

  // 坑口。+z が外（走ってくる車の側）、x は外から見て右
  function portal(i, out, { name: nameA, name2, style }, no) {
    const name = out > 0 ? nameA : name2, old = style === 'old', D = dims(style, c.hw[i]), G = new THREE.Group(), R = D.R, T = D.top + (old ? 2.1 : 2.3), add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); G.add(m); return m; }, box = (w, h, d, mat, x, y, z) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
    // 壁（アーチの穴つき、厚さ 0.8m）。old はアーチのまわりだけの四角い壁、ほかは上が広い壁
    const o = old ? [[-R - 1.0, -1], [R + 1.1, -1], [R + 1.1, T], [-R - 1.0, T]] : [[-R - 1.3, -1], [R + 1.3, -1], [R + 1.6, 1.5], [R + 5.2, T - 2.3], [R + 2.6, T], [-R - 4.6, T], [-R - 5.2, T - 0.8], [-R - 1.6, 1.5]];
    const sh = new THREE.Shape(o.map(([x, y]) => new THREE.Vector2(x, y))), hole = arch(D, low ? 10 : 16); hole[0][1] = hole[hole.length - 1][1] = -0.9; sh.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.8, bevelEnabled: false }), uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / 6, uv.getY(k) / 6);
    geo.clearGroups(); add(geo, wallM[style], 0, 0, -0.8);
    // アーチの縁：外へ少し出たコンクリートの輪
    const w = old ? 0.42 : 0.5, ring = new THREE.Shape(), P = arch(D, low ? 10 : 16).slice(1, -1), Q = P.map(([x, y]) => { const l = Math.hypot(x, y - D.cy) || 1; return y < D.cy ? [x + Math.sign(x) * w, y] : [x + x / l * w, y + (y - D.cy) / l * w]; });
    ring.setFromPoints([...P, ...Q.reverse()].map(([x, y]) => new THREE.Vector2(x, y))); add(new THREE.ExtrudeGeometry(ring, { depth: 0.22, bevelEnabled: false }), old ? trimOld : trim, 0, 0, -0.06);
    for (const sg of [-1, 1]) box(5.6, T + 0.4, 0.3, bank, sg * (R + 0.3 + 2.8), T / 2 - 1.2, -1.2); // 壁のわきの地山（後ろの空が見えないように）
    const st = (W, H, x, y) => { const m = add(new THREE.PlaneGeometry(W, H), stain, x, y - H / 2, 0.02); m.userData.soft = true; };
    if (old) {
      st(R * 2 + 2.1, T - D.top + 0.2, 0.05, T); st(1.0, T, -R - 0.5, T); st(1.1, T, R + 0.55, T);
      const pl = plate(name, false, 1.9, 0.5); pl.position.set(0, D.top + 1.25, 0.03); G.add(pl);
      box(R + 1.6, 0.05, 0.05, steel, -(R + 1.6) / 2 + 1.4, D.top + 0.66, 0.05); // 電線の管と、箱2つ
      for (const x of [-1.05, 1.4]) { box(0.38, 0.42, 0.2, white, x, D.top + 0.68, 0.12); box(0.04, 0.5, 0.04, steel, x, D.top + 0.25, 0.06); }
      if (c.data.look?.tall) { // 梓川：坑口の上の落石よけの柵と、黄色いお知らせの板（文字なし）
        const W = R + 0.9; for (const x of [-W, 0, W]) box(0.09, 1.9, 0.09, steel, x, T + 0.95, -0.5); for (const y of low ? [0.5, 1.0, 1.8] : [0.3, 0.6, 0.9, 1.2, 1.5, 1.85]) box(W * 2, 0.035, 0.035, steel, 0, T + y, -0.5);
        for (const s of [-1, 1]) { const m = box(0.07, 2.3, 0.07, steel, s * (W - 0.75), T + 0.9, -0.5); m.rotation.z = s * -0.7; }
        box(1.5, 0.78, 0.05, lam({ color: 0xd9a019 }), R - 0.35, D.top + 0.35, 0.1); for (const y of [0.16, 0, -0.16]) box(1.1, 0.05, 0.01, lam({ color: 0xa8542a }), R - 0.35, D.top + 0.33 + y, 0.13); box(0.5, 0.7, 0.05, white, R + 0.45, D.top - 0.65, 0.1); box(0.45, 0.65, 0.2, steel, R + 0.75, 1.5, 0.12); box(0.06, D.top + 0.6, 0.06, steel, R + 0.98, D.top / 2 + 0.3, 0.05);
      }
      box(1.9, 4.4, 0.6, mossy, -R - 2.9, 1.4, -0.9); box(1.3, 2.6, 0.6, mossy, R + 2.4, 0.8, 0.3); // わきの古い土留め
      // つた：上のふちと右側から垂れる葉のかたまり
      for (let k = 0; k < 46; k++) { const q = h32(no * 977 + k * 31 + (out > 0 ? 0 : 7)), q2 = h32(no * 977 + k * 31 + 5 + (out > 0 ? 0 : 7)), side = k % 3 === 0 ? 0 : k % 3; const x = side === 0 ? (q - 0.5) * (R * 2 + 3) : side === 1 ? R + 0.7 + q * 3.6 : -R - 0.9 - q * 3.2, y = side === 0 ? T + 0.2 - q2 * q2 * 1.5 : 0.4 + q2 * (T + 0.6); ivy.push([i, out, x, y, -0.15 - (side ? q * 0.7 : 0), 0.5 + h32(k * 7 + no) * 0.75, h32(k * 13 + no)]); }
    } else {
      box(R * 2 + 7.4, 0.32, 1.1, cope, -1.0, T + 0.12, -0.35); st(R * 2 + 6.4, T - D.top + 0.9, -0.8, T); st(3.4, T * 0.8, -R - 2.6, T); st(3.2, T * 0.7, R + 2.4, T - 0.3);
      if (name) { const W = Math.max(3.2, name.length * 0.62), pl = plate(name, true, W, 0.72); pl.position.set(0, D.top + 1.35, 0.06); G.add(pl); }
      box(0.7, 0.5, 0.06, cope, -R - 0.85, 1.5, 0.03); // 竣工の銘板
      const x = R - 0.75; for (const [e, y, W, H, mat] of [[-0.42, 0.45, 0.09, 0.9, white], [0.42, 0.45, 0.09, 0.9, white], [0, 0.92, 0.93, 0.1, red], [-0.42, 0.62, 0.1, 0.18, red], [0.42, 0.62, 0.1, 0.18, red]]) box(W, H, 0.09, mat, x + e, y + 0.25, 0.35); // 監査廊の車止め
      box(0.09, 0.8, 0.09, orange, c.hw[i] + TUNNEL_SIDE + 0.15, 0.6, 0.35); box(0.09, 0.8, 0.09, white, -c.hw[i] - TUNNEL_SIDE - 0.15, 0.6, 0.35);
    }
    G.position.set(c.px[i], c.py[i], c.pz[i]); G.rotation.y = c.yawAt(i) + (out > 0 ? 0 : Math.PI); // 模様のある物（壁・銘板・しみ）は別に、ほかは面の色だけにして全部の坑口で1つにまとめる（描く回数を減らす）
    const S = new THREE.Group(); S.position.copy(G.position); S.rotation.copy(G.rotation); S.add(...G.children.filter((m) => m.userData.soft || Array.isArray(m.material) || m.material.map));
    S.traverse((m) => { if (m.isMesh && !m.userData.soft) m.castShadow = m.receiveShadow = true; }); g.add(S);
    G.updateMatrixWorld(true); G.traverse((m) => { if (!m.isMesh) return; const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, a = q.attributes.position, k = m.material.color; for (let i = 0; i < a.count; i++) { v3.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); solid.p.push(v3.x, v3.y, v3.z); solid.c.push(k.r, k.g, k.b); } });
    fillHoles(i, out, D, T);
  }

  // 坑口のまわりで描かれていない地形のマス（course.holes）を 2m ごとに分け、トンネルにかかる所だけ空けて描き直す
  function fillHoles(i0, out, D0, T) {
    const EARTH = c.data.asa ? 0x4b5a34 : 0x59583a, H = c.holes || [], X = c.T, near = c.hwy ? 48 : 34, K = new THREE.Color(), yaw = c.yawAt(i0) + (out > 0 ? 0 : Math.PI), cs = Math.cos(yaw), sn = Math.sin(yaw), wide = D0.R + (D0.cy > 1.5 ? 1.6 : 4.6);
    // 高速道路は、すぐ横に反対側のトンネルの口もある。両方の口の前をあける
    const mouths = []; if (c.hwy) for (const r of [c, c.mate || c.pair]) for (let i = 1; r && i < r.n; i++) if ((r.kind[i] === 2) !== (r.kind[i - 1] === 2)) { const o = r.kind[i] === 2 ? 1 : -1, k = o > 0 ? i : i - 1, w = r.yawAt(k) + (o > 0 ? 0 : Math.PI); if (Math.hypot(r.px[k] - c.px[i0], r.pz[k] - c.pz[i0]) < 90) mouths.push([r.px[k], r.pz[k], Math.cos(w), Math.sin(w)]); }
    const front = (p) => mouths.some(([x, z, cs, sn]) => { const dx = p[0] - x, dz = p[2] - z, d = dx * sn + dz * cs; return d > 0.4 && d < 34 && Math.abs(dx * cs - dz * sn) < wide; });
    for (let h = 0; h < H.length; h += 2) {
      const ix = H[h], iz = H[h + 1], id = iz * X.nx + ix, x0 = X.x0 + ix * X.cell, z0 = X.z0 + iz * X.cell; if (done.has(id) || c.T.filled?.has(id) || Math.hypot(x0 + X.cell / 2 - c.px[i0], z0 + X.cell / 2 - c.pz[i0]) > near) continue; done.add(id); if (c.mate || c.data.isMate) (c.T.filled ||= new Set()).add(id);
      const N = 6, st = X.cell / N, V = [];
      for (let b = 0; b <= N; b++) for (let a = 0; a <= N; a++) {
        const x = x0 + a * st, z = z0 + b * st, r = c.data.isMate ? c.pair.roadAt(x, z) : c.roadAt(x, z); let y = c.terrainRaw(x, z), t = 0; // t: 1 = トンネルの上、2 = 口の前の道の上
        if (r && r.kind === 2 && r.d < D0.R + 2.9) { t = 1; y = Math.max(y, r.y + D0.top + 0.6); }
        else if (r && r.kind !== 2 && r.d < r.hw + c.shoulder + 0.8) { t = 2; y = Math.min(y, r.y - 0.3); }
        const dx = x - c.px[i0], dz = z - c.pz[i0]; V.push([x, y, z, t, dx * sn + dz * cs, Math.abs(dx * cs - dz * sn), r ? Math.min(c.terrainRaw(x, z), r.y - 0.3) : y]); // 坑口から外への距離、横の距離
      }
      if (c.hwy) for (const p of V) if (front(p)) { p[1] = Math.min(p[1], p[6]); p[3] = 2; } // 点ごとに下げる（面ごとだと、とがった三角が残る）
      if (c.hwy) { // となりの地形との段差は、縦の面でふさぐ
        const hole = (x, z) => { for (let q = 0; q < H.length; q += 2) if (H[q] === x && H[q + 1] === z) return true; return false; }, M = N + 1;
        for (const [ox, oz, f] of [[-1, 0, (k) => k * M], [1, 0, (k) => k * M + N], [0, -1, (k) => k], [0, 1, (k) => N * M + k]]) if (!hole(ix + ox, iz + oz)) for (let k = 0; k < N; k++) {
          const u = V[f(k)], w = V[f(k + 1)], yu = c.terrainRaw(u[0], u[2]), yw = c.terrainRaw(w[0], w[2]); if (Math.abs(yu - u[1]) < 0.1 && Math.abs(yw - w[1]) < 0.1) continue;
          if ([u, w].some((p) => { const r = c.data.isMate ? c.pair.roadAt(p[0], p[2]) : c.roadAt(p[0], p[2]); return r && r.d < (r.kind === 2 ? D0.R + 3 : r.hw + 1.5) && Math.max(yu, yw, p[1]) > r.y - 0.2; })) continue; // 道の上・トンネルの中には作らない
          for (const [x, y, z] of [[u[0], u[1], u[2]], [w[0], w[1], w[2]], [w[0], yw, w[2]], [u[0], u[1], u[2]], [w[0], yw, w[2]], [u[0], yu, u[2]]]) { earth.p.push(x, y, z); K.setHex(EARTH); earth.c.push(K.r, K.g, K.b); }
        }
      }
      for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) for (const q of [[0, N + 1, 1], [1, N + 1, N + 2]]) {
        const P = q.map((k) => V[b * (N + 1) + a + k].slice()); const up = P.some((p) => p[3] === 1);
        if (up && P.some((p) => p[3] === 2 || p[4] > 0.4 && p[5] < wide)) for (const p of P) if (p[3] === 1) p[1] = p[6]; // 口をふさぐ面や、坑口の壁の前に出る急な面ができないよう、路面の下へ下げる
        const u = P[1].map((v, k) => v - P[0][k]), w = P[2].map((v, k) => v - P[0][k]), ny = Math.abs(u[2] * w[0] - u[0] * w[2]), L = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) || 1;
        K.setHex(ny / L < 0.55 ? EARTH : 0x4c5f36).multiplyScalar(0.9 + h32(id * 13 + a * 5 + b * 31) * 0.2); for (const p of P) { earth.p.push(p[0], p[1], p[2]); earth.c.push(K.r, K.g, K.b); }
      }
    }
  }

  const mesh = (B, mat, cast) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3)); if (B.u) q.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); q.computeVertexNormals(); const m = new THREE.Mesh(q, mat); m.castShadow = cast; g.add(m); return m; };
  mesh(bags.wall, wallMat, true); mesh(bags.floor, floorMat, false);
  mesh(solid, lam({ vertexColors: true, flatShading: true }), true).receiveShadow = true;
  if (earth.p.length) mesh(earth, seasonal(lam({ vertexColors: true, flatShading: true, ...DS }), 'ground'), true).receiveShadow = true;
  const inst = (geo, mat, L, set) => { if (!L.length) return; const im = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((q, k) => { set(q, k, im); im.setMatrixAt(k, m4); }); g.add(im); return im; };
  const E = new THREE.Euler(0, 0, 0, 'YXZ');
  inst(new THREE.BoxGeometry(0.34, 0.12, 1.1), new THREE.MeshBasicMaterial({ color: 0xfff0d2 }), lamps, ([x, y, z, yaw, roll]) => m4.compose(new THREE.Vector3(x, y, z), quat.setFromEuler(E.set(0, yaw, roll)), one));
  inst(new THREE.BoxGeometry(0.1, 0.1, 0.05), new THREE.MeshBasicMaterial({ color: 0xffa630 }), refl, ([x, y, z]) => m4.makeTranslation(x, y, z));
  const lv = inst(new THREE.IcosahedronGeometry(1, low ? 0 : 1), seasonal(lam({ color: 0xffffff, flatShading: true }), 'ground'), ivy, ([i, out, x, y, z, r, q], k, im) => { const yaw = c.yawAt(i) + (out > 0 ? 0 : Math.PI), cs = Math.cos(yaw), sn = Math.sin(yaw); m4.compose(new THREE.Vector3(c.px[i] + x * cs + z * sn, c.py[i] + y, c.pz[i] - x * sn + z * cs), quat.setFromAxisAngle(Y, yaw), new THREE.Vector3(r * 1.1, r * (0.8 + q * 0.7), 0.34)); im.setColorAt(k, new THREE.Color(q < 0.5 ? 0x4a6b2c : 0x5d7d35).multiplyScalar(0.85 + q * 0.3)); });
  if (lv) lv.castShadow = lv.receiveShadow = true;
  return lamps.length;
}
