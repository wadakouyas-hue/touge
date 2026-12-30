// 高速道路（長野自動車道 姨捨SA⇔更埴IC、tools/course/obasute/town.py）だけの物
//   白線・両側の柵・遮音壁・案内標識・照明・料金所・SA の駐車場・新幹線の高架・上を渡る橋・町の家と夜の明かり
//   場所は航空写真から。寸法・色・標識の絵と位置は [推]。見た目だけで、当たりは料金所の島（course.posts）だけ
import * as THREE from 'three';
import { Bag, tint } from './usui.js';
import { buildRails } from './works.js';
import { seasonal } from './season.js';
import { buildService, surfer } from './servicearea.js';

const H1 = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const DS = { side: THREE.DoubleSide };
const plain = (o) => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...DS, ...o });

// 道に沿った座標：点 i、右へ o、路面から h
function on(c, i, o, h) {
  const a = Math.max(0, i - 1), b = Math.min(c.n - 1, i + 1), dx = c.px[b] - c.px[a], dz = c.pz[b] - c.pz[a], L = Math.hypot(dx, dz) || 1, hw = c.hw[i];
  return [c.px[i] - dz / L * o, c.py[i] + c.cross(Math.max(-hw, Math.min(hw, o)), i) + h, c.pz[i] + dx / L * o];
}
// 箱。f(a, b, d) = 中心からの (右, 上, 奥) を世界の座標にする関数
function box(B, f, a0, a1, b0, b1, d0, d1, col) {
  const p = (a, b, d) => f(a, b, d), k = (v) => tint(col, v);
  B.quad(p(a0, b0, d1), p(a1, b0, d1), p(a1, b1, d1), p(a0, b1, d1), k(1)); B.quad(p(a1, b0, d0), p(a0, b0, d0), p(a0, b1, d0), p(a1, b1, d0), k(1));
  B.quad(p(a0, b0, d0), p(a0, b0, d1), p(a0, b1, d1), p(a0, b1, d0), k(0.95)); B.quad(p(a1, b0, d1), p(a1, b0, d0), p(a1, b1, d0), p(a1, b1, d1), k(0.95));
  B.quad(p(a0, b1, d1), p(a1, b1, d1), p(a1, b1, d0), p(a0, b1, d0), k(1)); B.quad(p(a0, b0, d0), p(a1, b0, d0), p(a1, b0, d1), p(a0, b0, d1), k(0.9));
}
// 場所 (x, y, z) と向き yaw の座標
const place = (x, y, z, yaw) => { const cs = Math.cos(yaw), sn = Math.sin(yaw); return (a, b, d) => [x + a * cs + d * sn, y + b, z - a * sn + d * cs]; };

// ---- ほかの所から使う判定 ----
// その場所の下を、もう片方の道が通っているか（橋脚を立てない）
export function under(m, x, z, y) { const r = m.nearestRoad(x, z, null); return !!r && r.d < r.hw + 2.5 && r.y < y - 3; }
// 新幹線の高架と、上を渡る橋のそば（木を置かない）
export function overHighway(c, x, z) {
  const seg = (a, b, p, q, w) => { const dx = p - a, dz = q - b, t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a - dx * t, z - b - dz * t) < w; };
  const S = c.data.shinkansen; if (S && x > 2950) for (let k = 1; k + 3 < S.length; k += 2) if (Math.abs(z - S[k + 1]) < 45 && seg(S[k], S[k + 1], S[k + 2], S[k + 3], 10)) return true;
  for (const [a, b, p, q, w] of c.data.over || []) if (seg(a, b, p, q, w / 2 + 4)) return true;
  return false;
}

// ---- 白線：左右の実線、車線の境の破線（白 8m・間 12m）、加速・減速車線の太い破線 ----
export function highwayLines(c, g, mat) {
  const L = c.hwy.lines, w = (k, d) => (hw, i) => (L[i][k] ?? L[Math.max(0, i - 1)][k] ?? L[Math.min(c.n - 1, i + 1)][k] ?? 0) + d, has = (k) => (i) => L[i][k] !== null && L[i - 1][k] !== null, main = has(0);
  const strip = (a, b, f) => g.add(new THREE.Mesh(c.ribbon(a, b, 0.025, f), mat));
  strip(w(1, -0.1), w(1, 0.1), has(1)); strip(w(2, -0.1), w(2, 0.1), has(2)); // null = 合流・分かれ道のゼブラの所（servicearea.js が描く）
  strip((hw, i) => (L[i][0] ?? 0) - 0.075, (hw, i) => (L[i][0] ?? 0) + 0.075, (i) => main(i) && Math.floor(c.s[i] / 2) % 10 < 4);
  const add = (i) => main(i) && has(1)(i) && L[i][0] - 3.5 - L[i][1] > 1.3; // 左にもう1車線ある所
  strip((hw, i) => (L[i][0] ?? 0) - 3.72, (hw, i) => (L[i][0] ?? 0) - 3.28, (i) => add(i) && Math.floor(c.s[i] / 2) % 7 < 3);
  c.lineMats = [mat];
  return g;
}

// ---- 標識の絵（1枚の絵にまとめる）----
//   出口・SA の予告、方面、川とトンネルの名前、門形の情報板。書き方は本線の写真（yas 2026-12-27）、置く場所と情報板の文は [推]。会社の印は入れない
const SIGNS = { exit2: ['exit', '2km'], exit1: ['exit', '1km'], exit7: ['exit', '700m'], exit: ['exit', ''], sa2: ['sa', '2km'], sa1: ['sa', '1km'], sa: ['sa', ''], jct: ['way', 'E18', '上信越道', '長野 上田'], west: ['way', 'E19', '長野道', '松本 岡谷'], main: ['way', 'E19', '本線', '更埴 長野'] };
const BOARDS = { belt: ['E19 長野道', '全席ベルト着用', '命を守る運転を'], slow: ['E19 長野道', '下り坂 速度注意', '車間距離をとろう'], up: ['E19 長野道', '上り坂 速度低下', '車間距離をとろう'], river: ['千曲川', 'Chikuma Riv.'], t0: ['芝山トンネル'], t1: ['八幡トンネル'], t2: ['小坂トンネル'], t3: ['稲荷山トンネル'], t4: ['長谷トンネル'] };
function sheet(names, W, H, draw) {
  const n = names.length, cols = 4, rows = Math.ceil(n / cols), cv = document.createElement('canvas'); cv.width = W * cols; cv.height = H * rows; const k = cv.getContext('2d'); k.textAlign = 'center'; k.textBaseline = 'middle';
  const at = {}; names.forEach((q, j) => { const x = (j % cols) * W, y = Math.floor(j / cols) * H; k.save(); k.translate(x, y); draw(k, q); k.restore(); at[q] = [x / cv.width, 1 - (y + H) / cv.height, (x + W) / cv.width, 1 - y / cv.height]; });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return { t, at };
}
function arrowUp(k, x, y, h, turn) { k.save(); k.translate(x, y); k.rotate(turn); k.beginPath(); for (const [a, b] of [[0, -0.5], [0.34, -0.1], [0.13, -0.1], [0.13, 0.5], [-0.13, 0.5], [-0.13, -0.1], [-0.34, -0.1]]) k.lineTo(a * h, b * h); k.fill(); k.restore(); }
function guide(k, q) { // 緑の案内標識 512×384
  const [kind, d, a, b] = SIGNS[q], G = '#00704a', F = (px, w = 'bold') => { k.font = `${w} ${px}px sans-serif`; };
  k.fillStyle = G; k.fillRect(0, 0, 512, 384); k.strokeStyle = '#fff'; k.lineWidth = 7; k.beginPath(); k.roundRect(9, 9, 494, 366, 22); k.stroke(); k.fillStyle = '#fff';
  if (kind === 'way') { // 方面
    k.fillRect(34, 34, 126, 62); k.fillStyle = G; F(50); k.fillText(d, 97, 67, 112); k.fillStyle = '#fff'; F(62); k.fillText(a, 330, 68, 300); F(84); k.fillText(b, 256, 182, 450); arrowUp(k, 256, 306, 112, q === 'main' ? 0.7 : 0); return;
  }
  if (kind === 'exit') { // 国道の印・出口の名前・番号・距離
    k.beginPath(); k.moveTo(208, 34); k.quadraticCurveTo(256, 18, 304, 34); k.quadraticCurveTo(300, 84, 256, 104); k.quadraticCurveTo(212, 84, 208, 34); k.fill(); k.fillStyle = '#1c57a5'; k.beginPath(); k.moveTo(215, 39); k.quadraticCurveTo(256, 25, 297, 39); k.quadraticCurveTo(292, 80, 256, 97); k.quadraticCurveTo(220, 80, 215, 39); k.fill(); k.fillStyle = '#fff'; F(40); k.fillText('18', 256, 58);
    F(92); k.fillText('更埴 千曲', 256, 160, 440); F(44); k.fillText('Koshoku Chikuma', 256, 236, 440);
  } else { // SA：名前と、できることの絵（駐車・食事・トイレ）
    F(92); k.fillText('姨捨 SA', 256, 82, 440); F(40); k.fillText('Obasute Service Area', 256, 150, 440);
    const box = (x, f) => { k.fillStyle = '#fff'; k.fillRect(x, 182, 78, 78); k.fillStyle = '#1c57a5'; f(x + 39, 221); }; k.lineWidth = 6; k.strokeStyle = '#1c57a5';
    box(110, (x, y) => { F(66); k.fillText('P', x, y + 4); }); box(217, (x, y) => { for (const e of [-15, -8, -1]) k.fillRect(x + e - 2, y - 28, 4, 20); k.fillRect(x - 11, y - 10, 6, 38); k.fillRect(x - 17, y - 12, 18, 5); k.fillRect(x + 14, y - 28, 6, 56); k.beginPath(); k.ellipse(x + 13, y - 14, 7, 15, 0, 0, 7); k.fill(); }); box(324, (x, y) => { for (const e of [-17, 17]) { k.beginPath(); k.arc(x + e, y - 22, 7, 0, 7); k.fill(); k.beginPath(); if (e < 0) k.rect(x + e - 9, y - 12, 18, 22); else { k.moveTo(x + e, y - 14); k.lineTo(x + e + 13, y + 12); k.lineTo(x + e - 13, y + 12); } k.fill(); k.fillRect(x + e - 6, y + 10, 5, 18); k.fillRect(x + e + 1, y + 10, 5, 18); } k.fillRect(x - 1, y - 30, 2, 60); });
  }
  k.fillStyle = '#fff'; k.fillRect(12, 272, 488, 6); if (kind === 'exit') { k.fillRect(118, 272, 6, 100); F(70); k.fillText('7', 66, 326); }
  const L = kind === 'exit' ? 124 : 12, C = (L + 500) / 2; if (d) { if (kind === 'exit') { F(40); k.fillText('出口', 184, 306); F(30); k.fillText('EXIT', 184, 346); F(78); k.fillText(d, 366, 328, 250); } else { F(80); k.fillText(d, C, 328, 300); } }
  else { F(60); k.fillText(kind === 'exit' ? '出口' : 'SA', C - 60, 328); arrowUp(k, C + 90, 326, 84, -0.75); }
}
function board(k, q) { // 512×256：電光の情報板と、川・トンネルの名前
  const T = BOARDS[q]; k.textAlign = 'center';
  if (T.length === 3) { k.fillStyle = '#17181a'; k.fillRect(0, 0, 512, 256); k.fillStyle = '#0b7a4b'; k.fillRect(150, 14, 212, 44); k.fillStyle = '#dff5e6'; k.font = 'bold 32px sans-serif'; k.fillText(T[0], 256, 38, 200); k.fillStyle = '#ffa62b'; k.font = 'bold 66px sans-serif'; k.fillText(T[1], 256, 112, 480); k.fillText(T[2], 256, 194, 480); k.fillStyle = 'rgba(0,0,0,.28)'; for (let v = 0; v < 512; v += 6) k.fillRect(v, 62, 1.5, 194); for (let v = 62; v < 256; v += 6) k.fillRect(0, v, 512, 1.5); return; }
  k.fillStyle = '#00704a'; k.fillRect(0, 0, 512, 256); k.strokeStyle = '#fff'; k.lineWidth = 7; k.strokeRect(9, 9, 494, 238); k.fillStyle = '#fff'; if (T[1]) { k.font = 'bold 104px sans-serif'; k.fillText(T[0], 256, 98, 460); k.font = 'bold 50px sans-serif'; k.fillText(T[1], 256, 194, 440); } else { k.font = 'bold 84px sans-serif'; k.fillText(T[0], 256, 132, 460); }
}
function small(k, q) { // 丸い速度の標識、黄色の注意、料金所の表示
  k.clearRect(0, 0, 256, 256);
  if (/^\d+$/.test(q)) { k.fillStyle = '#fff'; k.beginPath(); k.arc(128, 128, 124, 0, 7); k.fill(); k.lineWidth = 30; k.strokeStyle = '#c4161c'; k.beginPath(); k.arc(128, 128, 106, 0, 7); k.stroke(); k.fillStyle = '#17408f'; k.font = 'bold 118px sans-serif'; k.fillText(q, 128, 134); return; }
  const [bg, fg, ...T] = { slope: ['#f2c81a', '#17181a', '下り坂', '4%'], care: ['#f2c81a', '#17181a', 'あと5km', '速度注意'], etc: ['#5a2d8c', '#fff', 'ETC', '専用'], gen: ['#0b7a4b', '#fff', '一般', '↓'], toll: ['#0b6b45', '#fff', '料金所', '徐行'], gap0: ['#00704a', '#fff', '車間確認', '0m'], gap5: ['#00704a', '#fff', '車間確認', '50m'], gap1: ['#00704a', '#fff', '車間確認', '100m'], merge: ['#f2c81a', '#17181a', '合流', '注意'] }[q];
  k.fillStyle = bg; k.fillRect(0, 0, 256, 256); k.strokeStyle = fg; k.lineWidth = 8; k.strokeRect(8, 8, 240, 240); k.fillStyle = fg; T.forEach((s, j) => { k.font = 'bold 74px sans-serif'; k.fillText(s, 128, 84 + j * 92, 220); });
}

export function buildHighway(c) {
  const g = new THREE.Group(), D = c.data, low = c.lowDetail, roads = [c, ...c.mates || []], solid = new Bag(), glow = [], bigS = new Bag(), litS = new Bag(), white = new Bag();
  const G = sheet(Object.keys(SIGNS), 512, 384, guide), S = sheet(['80', '40', 'slope', 'care', 'etc', 'gen', 'toll', 'gap0', 'gap5', 'gap1', 'merge'], 256, 256, small), I = sheet(Object.keys(BOARDS), 512, 256, board), infoS = new Bag();
  const surf = surfer(c), steel = 0x9aa1a5, conc = 0xb4b1a8, W1 = [1, 1, 1];
  const panel = (B, f, uv, x, y, w, h, d) => { const [u0, v0, u1, v1] = uv; B.quad(f(x - w / 2, y, d), f(x + w / 2, y, d), f(x + w / 2, y + h, d), f(x - w / 2, y + h, d), W1, [u0, v0], [u1, v0], [u1, v1], [u0, v1]); };
  // 照明：灯の高さ 10m。夜だけ、灯と路面の明かりが出る
  const lamp = (x, y, z, dx, dz, hgt = 10) => {
    const f = place(x, y, z, Math.atan2(dx, dz)); box(solid, f, -0.09, 0.09, -0.5, hgt, -0.09, 0.09, steel); box(solid, f, -0.06, 0.06, hgt - 0.12, hgt, 0, 2.4, steel); box(solid, f, -0.17, 0.17, hgt - 0.24, hgt - 0.08, 1.7, 2.7, 0xe6e4da);
    const p = f(0, hgt - 0.26, 2.2); glow.push([p[0], p[1], p[2], y]);
  };
  for (const r of roads) {
    buildRails(r, g); if (r.hwy.extra) continue; // 本線の手前・先とインターの輪は、柵と白線だけ
    const down = r.hwy.dir === 'down', n = r.n, L = r.hwy.lines, s0 = r.s[r.startIdx], idx = (m) => r.idxAtS(m + s0), main = (i) => L[i] && L[i][0] !== null, a0 = L.findIndex((q) => q[0] !== null); let a1 = n - 1; while (a1 > 0 && !main(a1)) a1--;
    const yaw = (i) => r.yawAt(i), clear = (i) => r.kind[i] !== 2 && r.kind[Math.max(0, i - 10)] !== 2 && r.kind[Math.min(n - 1, i + 10)] !== 2;
    const free = (i) => { let k = i; while (k < n - 2 && !clear(k)) k++; return k; };
    // 路肩の標識：左の柵の外。運転する人の方を向く
    const post = (i, kind, w, h, y = 2, B = litS, T = S) => {
      i = free(i); const o = -r.hw[i] - 1.2 - w / 2, p = on(r, i, o, 0), f = place(p[0], p[1], p[2], yaw(i)); for (const x of w > 1.6 ? [-w / 3, w / 3] : [0]) box(solid, f, x - 0.07, x + 0.07, -2.5, y + h, -0.12, 0, steel);
      box(solid, f, -w / 2, w / 2, y, y + h, -0.05, -0.02, 0x8d9498); panel(B, f, T.at[kind], 0, y, w, h, 0.02);
    };
    const gantry = (i, kinds, back = 0) => { // 門形の柱：道の上に案内と情報板を下げる
      i = free(i); const p = on(r, i, 0, 0), f = place(p[0], p[1], p[2], yaw(i)), hw = r.hw[i] + 1.3; for (const s of [-1, 1]) box(solid, f, s * hw - 0.17, s * hw + 0.17, -2.5, 8.6, -0.4, -0.06, steel); for (const y of [6.6, 8]) box(solid, f, -hw, hw, y, y + 0.22, -0.35, -0.12, steel);
      const W = kinds.map((q) => (G.at[q] ? 4.2 : 4)), sum = W.reduce((a, b) => a + b + 0.35, -0.35); let x = -Math.min(sum / 2, hw - 0.3); if (back) x = -hw + 0.2; // 左に寄せる
      kinds.forEach((q, k) => { const w = W[k], A = G.at[q], h = A ? w * 0.75 : w / 2, y = 7.35 - h / 2 + (A ? 0.35 : 0.2), c0 = x + w / 2; x += w + 0.35; box(solid, f, c0 - w / 2, c0 + w / 2, y, y + h, A ? -0.08 : -0.5, -0.03, A ? 0x8d9498 : 0x3a3d40); panel(A ? bigS : infoS, f, A || I.at[q], c0, y, w, h, 0); });
    };
    const me = r.s[a1] - s0, ms = r.s[a0] - s0, big = (m, q) => post(idx(m), q, 4, 3, 2, bigS, G), name = (m, q, w = 3.2) => post(idx(m), q, w, w / 2, 2.3, infoS, I);
    if (down) {
      big(me - 2000, 'exit2'); big(me - 1000, 'exit1'); gantry(idx(me - 700), ['exit7', 'belt'], 1); gantry(a1 - 18, ['exit', 'jct']); gantry(idx(ms + 520), ['slow']);
      big(ms - 262, 'main'); post(a0 - 45, 'merge', 1.5, 1.5); post(idx(ms + 640), 'slope', 1.7, 1.7); post(idx(ms + 720), 'care', 1.7, 1.7); post(idx(ms + 6346), 'care', 1.7, 1.7);
    } else { big(me - 2000, 'sa2'); big(me - 1000, 'sa1'); gantry(a1 - 18, ['sa', 'west']); gantry(idx(ms + 1700), ['up']); post(a0 - 45, 'merge', 1.5, 1.5); }
    { const T = [], B = []; for (let i = 1; i < n; i++) if (r.kind[i] !== r.kind[i - 1]) { if (r.kind[i] === 2) T.push(i); if (r.kind[i] === 1) { let j = i; while (j < n && r.kind[j] === 1) j++; if (j - i > 200) B.push(i); } }
      T.forEach((i, k) => name(r.s[i] - s0 - 130, 't' + (down ? k : 4 - k))); const i = down ? B[B.length - 1] : B[0]; if (i) name(r.s[i] - s0 - 24, 'river', 2.8); } // トンネルの手前と、千曲川の橋の手前（更埴IC にいちばん近い長い橋）
    for (const [k, q] of ['gap0', 'gap5', 'gap1'].entries()) post(idx((down ? ms + 4000 : 2150) + k * 50), q, 1.5, 1.5, 1.8); // 車間距離を確かめる標識
    for (let m = ms + 330; m < me - 200; m += 2200) post(idx(m), '80', 1.2, 1.2, 2.2);
    post(down ? a1 + 25 : Math.max(8, a0 - 60), '40', 1.1, 1.1, 2.2);
    // 遮音壁：家の近い左側。4m ごとの柱と、灰緑の板
    let run = 0; for (let i = 4; i < n - 4; i += 2) {
      const q = on(r, i, -r.hw[i] - 55, 0), near = main(i) && r.kind[i] !== 2 && c.townAt(q[0], q[2]) >= 9; if (near) run = 16; else if (run-- <= 0) continue; if (!main(i) || r.kind[i] === 2 || r.kind[i + 2] === 2) continue;
      const o = r.kind[i] === 1 && r.kind[i + 2] === 1 ? 0.32 : 1.15, y0 = o < 1 ? 0.85 : 0, A = on(r, i, -r.hw[i] - o, 0), B = on(r, i + 2, -r.hw[i + 2] - o, 0), h = 3;
      const P = (p, y) => [p[0], p[1] + y, p[2]]; for (let k = 0; k < 3; k++) { solid.quad(P(A, y0 + k), P(B, y0 + k), P(B, y0 + k + 0.95), P(A, y0 + k + 0.95), tint(k === 2 ? 0xbfc9c4 : 0x9fb0a6, 1)); solid.quad(P(A, y0 + k + 0.95), P(B, y0 + k + 0.95), P(B, y0 + k + 1), P(A, y0 + k + 1), tint(0x7f8a86, 1)); } if (o > 1) solid.quad(P(A, -0.8), P(B, -0.8), P(B, 0), P(A, 0), tint(conc, 0.9));
      const f = place(A[0], A[1], A[2], yaw(i)); box(solid, f, -0.08, 0.08, -0.6, y0 + h, -0.08, 0.08, 0x7f8a86);
    }
    // 照明：分かれ道（加速・減速車線と、IC・SA の道）は 40m ごと
    for (let i = 6; i < n - 6; i += 20) if (clear(i) && (!main(i) || i < a0 + 110 || i > a1 - 110) && !(r.apron && (r.apron[0][i] > 0.3 || r.apron[1][i] > 0.3))) { const p = on(r, i, -r.hw[i] - 1.2, 0), q = on(r, i, 0, 0); if (r.kind[i] !== 1 || r.hw[i] > 3) lamp(p[0], p[1], p[2], q[0] - p[0], q[2] - p[2]); }
    // トンネルの口の下の基礎：橋から続く所は谷が深いので、足もとにすき間が見えないようにする
    for (let i = 1; i < n; i++) if ((r.kind[i] === 2) !== (r.kind[i - 1] === 2)) { const o = r.kind[i] === 2 ? 1 : -1, k = o > 0 ? i : i - 1, p = on(r, k, 0, 0); box(solid, place(p[0], p[1], p[2], yaw(k) + (o > 0 ? Math.PI : 0)), -r.hw[k] - 9, r.hw[k] + 9, -22, -0.9, 0.3, 12, 0x6f6a55); }
    if (down) tollGate(r, idx(r.hwy.gate), c);
  }

  // ---- 更埴IC の料金所：下り 5・上り 3 車線。大きな平らな屋根1枚（航空写真の屋根は約56m）----
  function tollGate(r, i, c) {
    const p = on(r, i, 0, 0), f = place(p[0], p[1], p[2], r.yawAt(i)), PI = 5.3, isl = [2.65, -2.65, -7.95, -13.25, -18.55], up = [10.25, 15.55, 20.85, 26.15], roof = 0xdfe0dc;
    box(solid, f, -26.4, 30, 6.1, 7.1, -6.5, 6.5, roof); box(solid, f, -26.5, 30.1, 6.3, 6.9, -6.6, 6.6, 0x3f7f63);
    for (const [x, back] of [...isl.map((x) => [x, 0]), ...up.map((x) => [x, 1])]) {
      box(solid, f, x - 0.85, x + 0.85, -0.4, 0.22, -13, 13, conc); for (const d of [-5, 5]) box(solid, f, x - 0.25, x + 0.25, 0, 6.2, d - 0.25, d + 0.25, 0xc9ccc8);
      box(solid, f, x - 0.72, x + 0.72, 0.2, 2.75, -1.7, 1.7, 0xe7e6df); box(solid, f, x - 0.75, x + 0.75, 1.25, 2.1, -1.2, 1.2, 0x2a3338); for (const d of [-12.5, 12.5]) box(solid, f, x - 0.6, x + 0.6, 0.2, 1.2, d - 0.35, d + 0.35, 0xe2b01c);
      for (const d of [-12.6, -8.4, -4.2, 0, 4.2, 8.4, 12.6]) { const q = f(x, 0, d); c.posts.push([q[0], q[2], 0.85, q[1] + 2.5]); }
      const lane = x + (back ? 2.65 : -2.65); if (lane > 27 || lane < -24) continue;
      const etc = back ? lane < 20 : Math.abs(lane) < 1 || lane < -14, ff = back ? (a, b, d) => f(2 * lane - a, b, -d) : f, q = etc ? 'etc' : 'gen'; // 上りは、反対の向きに見せる
      box(solid, ff, lane - 0.75, lane + 0.75, 4.5, 6, 6.67, 6.72, 0x8d9498); panel(litS, ff, S.at[q], lane, 4.5, 1.5, 1.5, 6.75); const w = f(lane, 5.95, 0); glow.push([w[0], w[1], w[2], p[1]]);
    }
  }

  // ---- 姨捨SA：駐車の区切り線・照明（止まっている車は置かない、yas 2026-12-27）----
  (D.lots || []).forEach(([x0, z0, x1, z1, w, big], q) => {
    const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, st = big ? 3.6 : 2.6, at = (a, b) => { const x = x0 + ux * a - uz * b, z = z0 + uz * a + ux * b; return [x, surf(x, z) + 0.03, z]; }, N = Math.floor(L / st);
    for (let k = 0; k <= N; k++) { const a = k * st; for (let e = 0; e < 6; e++) { const b0 = -w / 2 + w * e / 6, b1 = b0 + w / 6, m = at(a, (b0 + b1) / 2), rd = c.roadAt(m[0], m[2]); if (rd && rd.d < rd.hw + 0.8) continue; white.quad(at(a - 0.07, b0), at(a + 0.07, b0), at(a + 0.07, b1), at(a - 0.07, b1), W1); } } // 走る車線の上には引かない
    for (const a of [L * 0.2, L * 0.8]) { const p = at(a, w / 2 + 1.2), t = at(a, 0); if (q % 2 === 0) lamp(p[0], p[1], p[2], t[0] - p[0], t[2] - p[2], 12); }
  });
  if (D.smart) { const [x, z, w] = D.smart, y = surf(x, z), f = place(x, y, z, w); // スマートICのゲート（青い小さな屋根）
    box(solid, f, -4.2, 4.2, 5, 5.5, -2.6, 2.6, 0x3f7fc4); for (const s of [-1, 1]) { box(solid, f, s * 3 - 0.15, s * 3 + 0.15, -1, 5, -0.15, 0.15, steel); box(solid, f, s * 3.2 - 0.5, s * 3.2 + 0.5, -1, 0.2, -4, 4, conc); } box(solid, f, -2.6, 1.6, 0.95, 1.05, 1.4, 1.5, 0xe8e8e4); panel(litS, f, S.at.etc, 0, 3.4, 1.4, 1.4, 2.7); const p = f(0, 4.9, 0); glow.push([p[0], p[1], p[2], y]); }

  buildService(c, g, { box, place, solid, on, glow });

  // ---- 本線の上を渡る橋 ----
  for (const [x0, z0, x1, z1, w, col, y] of D.over || []) {
    const L = Math.hypot(x1 - x0, z1 - z0), f = place((x0 + x1) / 2, y, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0));
    box(solid, f, -w / 2, w / 2, -0.35, 0, -L / 2, L / 2, col); box(solid, f, -w * 0.32, w * 0.32, -1.3, -0.35, -L / 2, L / 2, 0x6f8c86); for (const s of [-1, 1]) { box(solid, f, s * w / 2 - 0.1, s * w / 2 + 0.1, 0, 0.35, -L / 2, L / 2, conc); for (let a = 0; a <= 1.001; a += 0.5) box(solid, f, s * w / 2 - 0.04, s * w / 2 + 0.04, 0.35 + a * 0.75, 0.43 + a * 0.75, -L / 2, L / 2, 0xd7dad8); box(solid, f, -w / 2 - 0.4, w / 2 + 0.4, -7, -0.1, s * L / 2 - 0.6, s * L / 2 + 0.6, conc); }
  }

  // ---- 北陸新幹線の高架 ----
  const K = D.shinkansen; if (K) {
    const top = K[0], P = []; for (let k = 1; k + 1 < K.length; k += 2) P.push([K[k], K[k + 1]]);
    const C = [[-5.7, -0.4], [-5.7, 1.5], [-5.5, 1.5], [-5.5, 0], [5.5, 0], [5.5, 1.5], [5.7, 1.5], [5.7, -0.4], [3, -0.9], [2.6, -2.5], [-2.6, -2.5], [-3, -0.9]]; // 断面：両側の低い壁と、箱形の桁
    const fr = P.map((p, k) => { const a = P[Math.max(0, k - 1)], b = P[Math.min(P.length - 1, k + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return C.map(([o, h]) => [p[0] - (b[1] - a[1]) / L * o, top + h, p[1] + (b[0] - a[0]) / L * o]); });
    for (let k = 1; k < fr.length; k++) {
      for (let q = 0; q < C.length; q++) { const e = (q + 1) % C.length; solid.quad(fr[k - 1][q], fr[k][q], fr[k][e], fr[k - 1][e], tint(q === 3 ? 0x8d8a83 : 0xc4c2ba, q > 7 ? 0.85 : 1)); }
      const [x, z] = P[k], y = c.terrainRaw(x, z), hit = roads.some((r) => { const e = r.nearestRoad(x, z, null); return e && e.d < e.hw + 3.5; }); if (hit || top - 2.5 - y < 1) continue;
      const f = place(x, y, z, Math.atan2(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1])); box(solid, f, -2.4, 2.4, -1, top - 2.5 - y, -0.9, 0.9, 0xbab7ae); box(solid, f, -0.15, 0.15, top - y, top - y + 6.2, -0.15, 0.15, 0x8f9598); if (k % 2) box(solid, f, -4.2, 4.2, top - y + 5.6, top - y + 5.75, -0.08, 0.08, 0x8f9598);
    }
  }

  // ---- 善光寺平の町の家（遠くから見る物なので、箱と切妻の屋根だけ）----
  const T = D.homes || [], homes = new Bag(), WL = [0xd9d4c7, 0xcfc9bb, 0xe3ded2, 0xbfb8a8, 0xc8bfae], RF = [0x3d4248, 0x45494e, 0x4f4a45, 0x3a3f47, 0x553f33, 0x5a6470];
  for (let k = 0; k + 1 < T.length; k += low ? 4 : 2) {
    const x = T[k], z = T[k + 1], u = H1(k), y = c.terrainRaw(x, z) - 0.4, a = 3.6 + H1(k + 1) * 2.4, b = 3 + H1(k + 2) * 1.4, h = 4 + u * 2.4, f = place(x, y, z, H1(Math.floor(x / 150) + Math.floor(z / 150) * 31) * 1.5 + (H1(k + 5) < 0.5 ? 0 : Math.PI / 2)), w = tint(WL[Math.floor(u * 5)], 1), rf = tint(RF[Math.floor(H1(k + 3) * 6)], 1);
    const q = [[-a, -b], [a, -b], [a, b], [-a, b]]; q.forEach((p, j) => { const e = q[(j + 1) % 4]; homes.quad(f(p[0], 0, p[1]), f(e[0], 0, e[1]), f(e[0], h, e[1]), f(p[0], h, p[1]), w); });
    const r0 = f(-a - 0.3, h + b * 0.5, 0), r1 = f(a + 0.3, h + b * 0.5, 0); homes.quad(f(-a - 0.3, h - 0.1, -b - 0.4), f(a + 0.3, h - 0.1, -b - 0.4), r1, r0, rf); homes.quad(f(a + 0.3, h - 0.1, b + 0.4), f(-a - 0.3, h - 0.1, b + 0.4), r0, r1, rf);
  }
  g.add(solid.mesh(plain()));
  if (homes.p.length) { const m = homes.mesh(seasonal(plain(), 'roof')); m.castShadow = false; g.add(m); }
  if (white.p.length) { const m = white.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xeeeeea, ...DS })); m.castShadow = false; g.add(m); }
  for (const [B, t, cut] of [[bigS, G.t, 0], [litS, S.t, 0.5], [infoS, I.t, 0]]) if (B.p.length) { t.anisotropy = c.anisotropy || 4; const m = B.mesh(new THREE.MeshLambertMaterial({ map: t, alphaTest: cut, vertexColors: true, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12, ...DS })); m.castShadow = false; g.add(m); }
  c.hwyGlow = glow;
  return g;
}

// 夜の明かり：町の家、灯と、その下の路面の明るみ。点の集まり1つと面1つだけ。昼は描かない（main.js が毎コマ update）
export class NightLights {
  constructor(course, scene, px = 1) {
    const T = course.data.homes || [], G = course.hwyGlow || []; this.L = []; if (!course.hwy && !G.length) return; /* 浅川の街路灯（asakawa.js）も使う */
    const pos = [], col = [], c = new THREE.Color(); const put = (x, y, z, h, k) => { pos.push(x, y, z); c.setHex(h).multiplyScalar(k); col.push(c.r, c.g, c.b); };
    for (let k = 0; k + 1 < T.length; k += 2) if (H1(k + 11) < 0.8) put(T[k] + H1(k) * 8 - 4, course.terrainRaw(T[k], T[k + 1]) + 3 + H1(k + 4) * 3, T[k + 1] + 4, [0xffc37a, 0xffe2b0, 0xfff4e0, 0xffa850, 0xdfeaff][Math.floor(H1(k + 9) * 5)], 0.45 + 0.55 * H1(k + 2)); // 5軒に1軒は暗い
    const pts = (p, q, size, att) => { const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); e.setAttribute('color', new THREE.Float32BufferAttribute(q, 3)); const m = new THREE.Points(e, new THREE.PointsMaterial({ vertexColors: true, size, sizeAttenuation: att, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); return m; };
    if (pos.length) this.add(scene, pts(pos, col, 2.2 * px, false), 1);
    const gp = [], gc = [], fp = [], fc = [], ix = []; for (const [x, y, z, gy] of G) {
      gp.push(x, y, z); gc.push(1, 0.86, 0.62); const o = fp.length / 3, N = 14, q = course.heightAt(x, z, null, gy).h, y0 = Math.abs(q - gy) < 1.5 ? q : gy; fp.push(x, y0 + 0.12, z); fc.push(0.36, 0.29, 0.19);
      [[3.5, 0.62], [7, 0.22], [11, 0]].forEach(([R, b], j) => { for (let k = 0; k < N; k++) { const a = k / N * 6.2832; let X = x + Math.cos(a) * R, Z = z + Math.sin(a) * R; if (course.data.asa) { const r = course.nearestRoad(X, Z, null, gy); if (r && r.kind === 1 && r.d > r.hw) { const w = course.yawAt(r.i), e = (r.d - r.hw) * Math.sign(r.lat); X -= Math.cos(w) * e; Z += Math.sin(w) * e; } } const h = course.heightAt(X, Z, null, gy).h, A = o + 1 + j * N + k, B = o + 1 + j * N + (k + 1) % N; fp.push(X, (Math.abs(h - y0) < 1.5 ? h : y0) + 0.12, Z); fc.push(0.36 * b, 0.29 * b, 0.19 * b); if (j) ix.push(A - N, B, A, A - N, B - N, B); else ix.push(o, B, A); } }); // 中心から外へ、だんだん暗く
    }
    if (gp.length) {
      this.add(scene, pts(gp, gc, 0.9, true), 1);
      const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); e.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3)); e.setIndex(ix);
      this.add(scene, new THREE.Mesh(e, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...DS })), 0.8);
    }
  }
  add(scene, m, k) { m.visible = false; m.frustumCulled = false; scene.add(m); this.L.push([m, k]); }
  update(dark) { const a = Math.min(1, Math.max(0, (dark - 0.15) / 0.5)); for (const [m, k] of this.L) { m.visible = a > 0; m.material.opacity = a * k; } }
}
