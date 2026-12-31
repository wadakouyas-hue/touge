// 土木構造物（v0.91、yas 2026-12-26「土木業目線で土木構造物にこだわりたい」）
//   山側：ブロック積擁壁・重力式擁壁・側溝と、その上の切土（法枠・モルタル吹付・草の法面、高さ7mごとに小段）
//   谷側：除雪で押されて曲がったガードレールと、傾いた支柱
//   浅川ダム（data.dam）と、まわりの法枠（data.frames）
// 見た目だけ。車の動きと当たり（course.barrier）は変えない。どこに何を置くかは、地形の高さと場所ごとの乱数で決める [推]
import { retro } from './headbeam.js';
import { seasonal } from './season.js';
import * as THREE from 'three';

const h32 = (i) => { i = (i ^ 61) ^ (i >>> 16); i = i + (i << 3); i = i ^ (i >>> 4); i = Math.imul(i, 0x27d4eb2d); i = i ^ (i >>> 15); return (i >>> 0) / 4294967295; };
const noise = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (h32(i) * (1 - u) + h32(i + 1) * u) * 2 - 1; }; // -1〜1
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const LEAN = 0.4;             // 擁壁の勾配 1:0.4（ブロック積の標準は 1:0.3〜0.5）
const TIER = 7, BERM = 1.2;   // 小段：高さ7mごと、幅1.2m
const MAXCUT = 14;            // 切土の高さの上限
const REACH = 26;             // 道の端から法面を作る幅（conformTerrain が地形を道に合わせる幅 = 9+16m の外まで）
export const GRASS = 0, FRAME = 1, SHOT = 2;
const SLOPE = [1.2, 1.0, 0.6]; // 勾配 1:n（草・法枠・吹付）

const frameOf = (c, i) => { const a = Math.max(0, i - 1), b = Math.min(c.n - 1, i + 1), dx = c.px[b] - c.px[a], dz = c.pz[b] - c.pz[a], L = Math.hypot(dx, dz) || 1; return [-dz / L, dx / L]; };
// 切土の面の、擁壁の上からの高さ（u = 擁壁の上の端からの水平距離）
const cutY = (u, m) => { const u1 = TIER * m; return u < u1 ? u / m : u < u1 + BERM ? TIER : TIER + (u - u1 - BERM) / m; };

// ---------- 法面の計画（conformTerrain の後に呼ぶ） ----------
// c.works[side] = 点ごとの { type, h 擁壁の高さ, o2 切土の始まり, oc 切土の終わり, E 法面の外の端, N 元の地面の高さの表, foot } か null
export function planWorks(c) {
  c.works = [new Array(c.n).fill(null), new Array(c.n).fill(null)];
  if (c.circuit || c.pads || c.town) return;
  const D = c.data, near = new Set(), key = (x, z) => Math.floor(x / 6) * 100003 + Math.floor(z / 6);
  const mark = (P, close) => { for (let i = 0; i + (close ? 0 : 1) < P.length; i++) { const [ax, az] = P[i], [bx, bz] = P[(i + 1) % P.length], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 4) || 1; for (let k = 0; k <= n; k++) near.add(key(ax + (bx - ax) * k / n, az + (bz - az) * k / n)); } };
  const pairs = (a, from) => { const P = []; for (let i = from; i + 1 < a.length; i += 2) P.push([a[i], a[i + 1]]); return P; };
  for (const b of D.bld || []) mark(pairs(b, 2), true);
  for (const b of D.side || []) mark(pairs(b, 1), false);
  for (const b of [...(D.water || []), ...(D.field || [])]) mark(pairs(b, 1), true);
  for (const b of D.river || []) { const P = []; for (let i = 0; i < b.length; i += 3) P.push([b[i], b[i + 2]]); mark(P, true); }
  const keepOut = (x, z) => {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (near.has(key(x + a * 5, z + b * 5))) return true;
    for (const [sx, sz, r] of D.yard || []) if ((x - sx) ** 2 + (z - sz) ** 2 < (r + 3) ** 2) return true;
    return false;
  };
  // 渋峠（data.hi）：写真で形の分かる擁壁 [始まり, 終わり, 左0/右1, 1 横目地の高いコンクリート壁＋上の金網・2 石積み]、網をかけた岩肌 [始まり, 終わり, 左0/右1]
  const hi = D.hi, pick = (L, i, side) => { const m = c.s[i] - c.s[c.startIdx]; return (L || []).find(([a, b, sd]) => sd === side && m >= a && m < b); };
  if (hi) { c.hiW = [0, 1].map((side) => Uint8Array.from({ length: c.n }, (_, i) => pick(hi.wall, i, side)?.[3] || 0)); c.hiN = [0, 1].map((side) => Uint8Array.from({ length: c.n }, (_, i) => pick(hi.net, i, side) ? 1 : 0)); }
  const jz = D.jizo; // 地蔵峠：8 = 法枠、16 = 低い縁石と落ち葉の斜面（写真）
  const mark2 = (i, side) => jz ? (pick(jz.frame, i, side) ? 8 : c.inRange(jz.low, i) ? 16 : 0) : hi ? c.hiW[side][i] + c.hiN[side][i] * 4 : 0;
  for (const side of [0, 1]) {
    const sg = side ? 1 : -1, W = c.works[side], wh = c.wallH[side];
    for (let a = 0; a < c.n; a++) {
      if (!(wh[a] > 0)) continue;
      let b = a; while (b + 1 < c.n && wh[b + 1] > 0) b++;
      const n = b - a + 1, E = new Float32Array(n), rows = [];
      for (let j = 0; j < n; j++) { // 外の端：ほかの道・建物・急なカーブの内側では短くする
        const i = a + j, [rx, rz] = frameOf(c, i), e = c.hw[i] + c.shoulder; let k = 0, lim = e + REACH;
        for (let q = -8; q <= 8; q++) { const v = c.curv[clamp(i + q, 0, c.n - 1)] * sg; if (v > k) k = v; } // 内側（右カーブの右）
        if (k > 0) lim = Math.min(lim, 0.75 / k);
        for (let o = e + 2; o <= lim; o += 3) {
          const x = c.px[i] + rx * sg * o, z = c.pz[i] + rz * sg * o, r = c.nearestRoad(x, z, null);
          if ((r && Math.abs(r.i - i) > 30) || keepOut(x, z)) { lim = o - 3; break; }
        }
        E[j] = lim;
      }
      for (let j = 0; j < n; j++) { let m = 1e9; for (let q = Math.max(0, j - 3); q <= Math.min(n - 1, j + 3); q++) m = Math.min(m, E[q]); rows.push(m); }
      const G = []; // 元の地面の高さ（道の端から 2m おき、前後 6m でならす）
      for (let j = 0; j < n; j++) { const i = a + j, [rx, rz] = frameOf(c, i), e = c.hw[i] + c.shoulder, L = new Float32Array(15); for (let q = 0; q < 15; q++) { const o = sg * (e + q * 2); L[q] = c.terrainRawFrom(c.T0, c.px[i] + rx * o, c.pz[i] + rz * o); } G.push(L); }
      const N = G.map((_, j) => { const L = new Float32Array(15); for (let q = 0; q < 15; q++) { let s = 0, m = 0; for (let v = Math.max(0, j - 3); v <= Math.min(n - 1, j + 3); v++) { s += G[v][q]; m++; } L[q] = s / m; } return L; });
      const a0 = a, at = (j, o) => { const t = clamp((o - c.hw[a0 + j] - c.shoulder) / 2, 0, 13.999), q = Math.floor(t); return N[j][q] * (1 - t + q) + N[j][q + 1] * (t - q); };
      const plan = (j, type, low = 1.8) => { // 法枠・吹付のある所は、擁壁を低くして法面を長く見せる
        const i = a + j, e = c.hw[i] + c.shoulder, h = type === GRASS && (!D.look || D.look.tall) && low > 0.5 ? wh[i] : Math.min(wh[i], low), lean = hi && (c.hiW[side][i] === 1 || c.hiN[side][i]) ? 0.12 : type === SHOT ? SLOPE[SHOT] : LEAN, o2 = e + 0.05 + lean * h + (type === SHOT ? 0 : 0.5), top = c.py[i] + c.cross(sg * c.hw[i], i) + h, EE = Math.max(o2 + 1.5, rows[j] + 1);
        let oc = o2; while (oc < EE - 1 && top + cutY(oc - o2, SLOPE[type]) < at(j, oc) && cutY(oc - o2, SLOPE[type]) < MAXCUT) oc += 0.4;
        return { type, h, lean, o2, oc, E: EE, top, cut: cutY(oc - o2, SLOPE[type]) };
      };
      // 60m くらいの区間ごとに、切土の高さから種類を決める
      let j0 = 0;
      while (j0 < n) {
        const id = Math.floor(c.s[a + j0] / 62); let j1 = j0; const mk = mark2(a + j0, side); while (j1 + 1 < n && mark2(a + j1 + 1, side) === mk && (Math.floor(c.s[a + j1 + 1] / 62) === id || n - j1 < 14 || j1 - j0 < 12)) j1++;
        let cut = 0; for (let j = j0; j <= j1; j++) cut += plan(j, FRAME).cut / (j1 - j0 + 1);
        const q = h32(id * 53 + side * 17 + 5), type = mk === 8 ? FRAME : mk === 16 ? GRASS : mk > 3 ? SHOT : D.look || mk ? GRASS : cut > 2.6 ? (q < 0.5 ? FRAME : q < 0.8 ? SHOT : GRASS) : cut > 1.5 ? (q < 0.2 ? FRAME : q < 0.45 ? SHOT : GRASS) : GRASS;
        const inner = h32(id * 53 + side * 17 + 9) < 0.7 ? 0 : 1, foot = type === SHOT && !mk && h32(id * 53 + side * 17 + 13) < 0.55; // foot = 擁壁なしで足元から吹付
        const low = mk >= 8 ? 0.45 : mk > 3 ? 9 : 1.5 + Math.floor(h32(id * 53 + side * 17 + 21) * 3) * 0.5;
        for (let j = j0; j <= j1; j++) { const p = plan(j, type, low); p.inner = mk === 8 ? 1 : inner; p.foot = foot; p.wild = mk === 16; if (D.look?.tall) p.old = [c.inRange(D.look.conc, a + j) || h32(id * 31 + side * 11 + 3) < 0.2, q < 0.72 ? 3 : 0]; /* 梓川：高い積みブロックか古いコンクリート、上はめっきの柵 */ else if (D.look) p.old = [h32(id * 31 + side * 11 + 3) < 0.35, q < 0.42 ? 1 : q < 0.72 ? 2 : 0]; /* 碓氷峠：[古いコンクリートの擁壁か, 上の柵 1=緑の金網 2=柱とワイヤー 0=なし] [推] */ if (mk) p.old = [0, (mk & 3) === 1 && mk < 4 ? 3 : 0]; if (hi?.top && pick(hi.top, a + j, side)) p.old = [0, 2]; p.anchor = type === FRAME && h32(id * 7 + 3) < 0.5; W[a + j] = p; p.nat = (o) => at(j, o); }
        j0 = j1 + 1;
      }
      // 切土の終わりを前後でならし、両端は低くして地面へすりつける
      const oc = W.slice(a, b + 1).map((p) => p.oc - p.o2);
      for (let j = 0; j < n; j++) {
        const p = W[a + j]; let s = 0, m = 0; for (let v = Math.max(0, j - 3); v <= Math.min(n - 1, j + 3); v++) if (W[a + v].type === p.type) { s += oc[v]; m++; }
        p.k = smooth((Math.min(j, n - 1 - j) + 1) / 9); p.oc = Math.min(p.o2 + s / m * p.k, p.E - 0.8); p.sg = sg; p.i = a + j;
        const h = p.h * (0.45 + 0.55 * p.k), d = p.lean * (p.h - h); /* 低くした分だけ道に寄せる */ p.o2 -= d; p.oc -= d; p.top -= p.h - h; p.h = h; wh[a + j] = Math.max(0.6, h);
      }
      a = b;
    }
  }
}
// 法面の高さ（o = 中心からの距離）。擁壁の上から外側だけ
export function slopeY(c, p, o) {
  const [rx, rz] = frameOf(c, p.i), g = c.terrainRaw(c.px[p.i] + rx * p.sg * o, c.pz[p.i] + rz * p.sg * o), u = o - p.o2;
  if (u <= 0) return p.top;
  let y = clamp(p.nat(o), p.top - u / 1.5, p.top + cutY(u, SLOPE[p.type]));
  if (o < p.oc) y = p.top + cutY(u, SLOPE[p.type]);
  y = Math.min(y, g + 0.2 + (p.E - o) * 1.1);                    // 外の端で地形につなぐ
  if (o > p.o2 + 0.6) y = g + (y - g) * (0.15 + 0.85 * p.k);     // 区間の両端
  return Math.max(y, g + 0.06);
}
// 木を植える高さ。法面の上なら { y, ok }（ok = 木があってよい所）、ほかは null
export function workAt(c, r) {
  if (!c.works || !r || r.kind !== 0) return null;
  const p = c.works[r.lat > 0 ? 1 : 0][r.i]; if (!p || r.d > p.E || r.d < p.o2 - 4) return null;
  return { y: slopeY(c, p, r.d), ok: r.d > (p.type === GRASS ? p.o2 + 2.5 : p.oc + 1.5) };
}

// ---------- 模様 ----------
function tex(w, h, anis, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  draw(cv.getContext('2d'), w, h, rnd); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anis; return t;
}
const speck = (g, w, h, rnd, amp) => { const im = g.getImageData(0, 0, w, h); for (let i = 0; i < w * h; i++) { const v = (rnd() - 0.5) * amp; for (let k = 0; k < 3; k++) im.data[i * 4 + k] = clamp(im.data[i * 4 + k] + v, 0, 255); } g.putImageData(im, 0, 0); };
// 水抜き穴（塩ビ管）と、その下の水のしみ
const pipe = (g, x, y, r, len) => {
  const s = g.createLinearGradient(0, y, 0, y + len); s.addColorStop(0, 'rgba(38,38,30,.6)'); s.addColorStop(1, 'rgba(38,38,30,0)');
  g.fillStyle = s; g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.lineTo(x + r * 1.9, y + len); g.lineTo(x - r * 1.6, y + len); g.fill();
  g.fillStyle = '#c9c8c2'; g.beginPath(); g.arc(x, y, r * 1.35, 0, 7); g.fill(); g.fillStyle = '#15150f'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
};
// 間知ブロックの谷積み（1枚 = 3m 四方。ひし形の対角 0.5m）、水抜き穴は約3m²に1か所
export const blockTex = (anis) => tex(512, 512, anis, (g, w, h, rnd) => {
  g.fillStyle = '#5f5d55'; g.fillRect(0, 0, w, h); const s = w / 6;
  const V = []; for (let k = 0; k < 144; k++) V.push(rnd());
  for (let r = 0; r <= 12; r++) for (let q = 0; q <= 6; q++) {
    const x = q * s + (r % 2) * s / 2, y = r * s / 2, v = V[(r % 12) * 12 + q % 6], b = 142 + v * 40 | 0, d = s / 2 - 2.2;
    g.fillStyle = `rgb(${b},${b - 3},${b - 11})`; g.beginPath(); g.moveTo(x, y - d); g.lineTo(x + d, y); g.lineTo(x, y + d); g.lineTo(x - d, y); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,248,.28)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - d + 2, y); g.lineTo(x, y - d + 2); g.lineTo(x + d - 2, y); g.stroke(); // 上のふちの明るみ
    if (v > 0.8) { g.fillStyle = 'rgba(70,82,46,.33)'; g.fill(); } // こけ
  }
  for (const [x, y] of [[1, 3], [3, 7], [5, 3]]) pipe(g, x * s, y * s / 2 + s / 2, 5.5, 95);
  speck(g, w, h, rnd, 26);
});
// コンクリート（重力式擁壁）：型枠の板の跡、セパレーターの穴、しみ
const concTex = (anis) => tex(256, 256, anis, (g, w, h, rnd) => {
  g.fillStyle = '#b3b0a6'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 26; k++) { const x = rnd() * w, s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, 'rgba(50,50,42,.32)'); s.addColorStop(1, 'rgba(50,50,42,0)'); g.fillStyle = s; g.fillRect(x, 0, 2 + rnd() * 12, h * (0.3 + rnd() * 0.7)); }
  g.strokeStyle = 'rgba(70,68,60,.5)'; g.lineWidth = 1.4; for (const y of [0, 128]) { g.beginPath(); g.moveTo(0, y + 1); g.lineTo(w, y + 1); g.stroke(); } for (const x of [0, 128]) { g.beginPath(); g.moveTo(x + 1, 0); g.lineTo(x + 1, h); g.stroke(); }
  g.fillStyle = 'rgba(60,58,50,.7)'; for (const x of [32, 96, 160, 224]) for (const y of [40, 88, 168, 216]) { g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); }
  pipe(g, 70, 150, 6, 80); speck(g, w, h, rnd, 22);
});
// 碓氷峠の古い石積み（玉石、1枚 = 3m 四方）：こけ・ツタ・すき間の草
const stoneTex = (anis, grey = false) => tex(512, 512, anis, (g, w, h, rnd) => {
  g.fillStyle = '#34352a'; g.fillRect(0, 0, w, h); const wrap = (x, y, r, f) => { for (const a of [0, w, -w]) for (const b of [0, h, -h]) if (x + a > -r && x + a < w + r && y + b > -r && y + b < h + r) f(x + a, y + b); };
  for (let r = 0; r < 11; r++) for (let q = 0; q < 10; q++) {
    const x = (q + (r % 2) / 2 + (rnd() - 0.5) * 0.35) * w / 10, y = (r + 0.5 + (rnd() - 0.5) * 0.3) * h / 11, a = 23 + rnd() * 6, b = 19 + rnd() * 6, t = (rnd() - 0.5) * 0.8, v = 92 + rnd() * 46 | 0, green = rnd() < (grey ? 0.06 : 0.5), lift = grey ? 30 : 0;
    wrap(x, y, 34, (X, Y) => { g.fillStyle = green ? `rgb(${v * 0.82 | 0},${v * 0.92 | 0},${v * 0.55 | 0})` : `rgb(${v + lift},${v - 5 + lift},${v - (grey ? 10 : 17) + lift})`; g.beginPath(); g.ellipse(X, Y, a, b, t, 0, 7); g.fill(); g.fillStyle = 'rgba(222,224,190,.13)'; g.beginPath(); g.ellipse(X - 3, Y - 5, a * 0.65, b * 0.5, t, 0, 7); g.fill(); });
  }
  for (let k = 0; k < (grey ? 60 : 900); k++) { const x = rnd() * w, y = Math.pow(rnd(), 1.5) * h, r = 3 + rnd() * 7, c = ['62,84,34', '82,104,42', '104,122,54', '50,64,32'][rnd() * 4 | 0]; g.fillStyle = `rgba(${c},.6)`; wrap(x, y, r, (X, Y) => { g.beginPath(); g.ellipse(X, Y, r, r * 0.7, 0.6, 0, 7); g.fill(); }); }
  speck(g, w, h, rnd, 30);
});
// 碓氷峠の古いコンクリート擁壁：黒ずみと、こけの茶色がかった緑
const oldConcTex = (anis) => tex(256, 256, anis, (g, w, h, rnd) => {
  g.fillStyle = '#77735f'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 380; k++) { const x = rnd() * w, y = rnd() * h, r = 5 + rnd() * 17, c = ['56,62,30', '88,92,46', '44,42,32', '126,120,98'][rnd() * 4 | 0]; g.fillStyle = `rgba(${c},.26)`; for (const a of [0, w, -w]) for (const b of [0, h, -h]) { g.beginPath(); g.ellipse(x + a, y + b, r, r * 1.4, 0, 0, 7); g.fill(); } }
  g.fillStyle = 'rgba(36,34,26,.55)'; for (const y of [0, 128]) g.fillRect(0, y, w, 2); speck(g, w, h, rnd, 30);
});
// 渋峠の高いコンクリート壁：0.75m ごとの横の目地と、水抜き穴、白い垂れ（1枚 = 3m 四方）
const panTex = (anis) => tex(512, 512, anis, (g, w, h, rnd) => {
  g.fillStyle = '#a29e94'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 4; r++) for (let q = 0; q < 2; q++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '70,68,60' : '214,210,200'},${0.05 + rnd() * 0.12})`; g.fillRect(q * w / 2, r * h / 4, w / 2, h / 4); }
  for (let k = 0; k < 46; k++) { const x = rnd() * w, y = Math.floor(rnd() * 4) * h / 4, L = 40 + rnd() * 200, s = g.createLinearGradient(0, y, 0, y + L), v = rnd() < 0.45 ? '226,223,214' : '58,56,48'; s.addColorStop(0, `rgba(${v},.34)`); s.addColorStop(1, `rgba(${v},0)`); g.fillStyle = s; g.fillRect(x, y, 2 + rnd() * 13, L); }
  for (let r = 0; r < 4; r++) { g.fillStyle = 'rgba(48,46,40,.85)'; g.fillRect(0, r * h / 4, w, 3); g.fillStyle = 'rgba(230,228,218,.35)'; g.fillRect(0, r * h / 4 + 3, w, 2); }
  g.fillStyle = 'rgba(58,56,48,.55)'; g.fillRect(0, 0, 2, h); for (const [x, y] of [[120, 200], [376, 330]]) pipe(g, x, y, 5, 90); speck(g, w, h, rnd, 24);
});
// 緑の金網（ひし形の目、縦 1.1m ぶん）
const meshTex = (anis, col = '96,150,126') => tex(128, 128, anis, (g, w, h) => { g.strokeStyle = `rgba(${col},.95)`; g.lineWidth = 3; for (let k = -4; k <= 8; k++) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(k * 32, 0); g.lineTo(k * 32 + s * 128, 128); g.stroke(); } });

// 擁壁の上から垂れるこけ（梓川）：上（v=1）ほど厚く、下はまばら。1枚 = 4m
const mossTex = (anis) => tex(512, 256, anis, (g, w, h, rnd) => {
  g.clearRect(0, 0, w, h); const C = ['92,120,38', '120,146,48', '142,162,62', '74,98,36', '108,112,52'];
  for (let k = 0; k < 2600; k++) { const x = rnd() * w, y = Math.pow(rnd(), 1.9) * h, r = 3 + rnd() * 9 * (1 - y / h * 0.6); g.fillStyle = `rgba(${C[rnd() * 5 | 0]},${0.75 - y / h * 0.35})`; for (const a of [0, w, -w]) { g.beginPath(); g.ellipse(x + a, y, r, r * 1.25, 0, 0, 7); g.fill(); } }
});
// モルタル吹付：灰色のむら、ひび、水のしみ（1枚 = 6m 四方）
export const shotTex = (anis) => tex(512, 512, anis, (g, w, h, rnd) => {
  g.fillStyle = '#a19d92'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 170; k++) { const x = rnd() * w, y = rnd() * h, r = 14 + rnd() * 50, v = rnd() < 0.5 ? '60,58,50' : '205,201,190'; for (const [a, b] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { const s = g.createRadialGradient(x + a, y + b, 0, x + a, y + b, r); s.addColorStop(0, `rgba(${v},.16)`); s.addColorStop(1, `rgba(${v},0)`); g.fillStyle = s; g.fillRect(x + a - r, y + b - r, r * 2, r * 2); } }
  for (let k = 0; k < 12; k++) { const x = rnd() * w, y = rnd() * h * 0.5, L = 120 + rnd() * 240, s = g.createLinearGradient(0, y, 0, y + L); s.addColorStop(0, 'rgba(44,42,34,.45)'); s.addColorStop(1, 'rgba(44,42,34,0)'); g.fillStyle = s; g.fillRect(x, y, 5 + rnd() * 22, L); }
  g.strokeStyle = 'rgba(42,40,34,.75)'; g.lineWidth = 1.5; for (let k = 0; k < 7; k++) { let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 9; q++) { x += (rnd() - 0.5) * 50; y += 8 + rnd() * 26; g.lineTo(x, y); } g.stroke(); }
  for (const [x, y] of [[90, 120], [270, 60], [440, 200], [180, 330], [360, 400]]) pipe(g, x, y, 4.5, 90);
  speck(g, w, h, rnd, 30);
});

// 面を集める入れ物（色・模様の位置つき）
class Bag {
  constructor() { this.p = []; this.u = []; this.c = []; }
  tri(a, b, c, col, ua, ub, uc) { this.p.push(...a, ...b, ...c); if (col) this.c.push(...col, ...col, ...col); if (ua) this.u.push(...ua, ...ub, ...uc); }
  quad(a, b, c, d, col, ua, ub, uc, ud) { this.tri(a, b, c, col, ua, ub, uc); this.tri(a, c, d, col, ua, uc, ud); }
  quadC(a, b, c, d, ca, cb) { this.p.push(...a, ...b, ...c, ...a, ...c, ...d); this.c.push(...ca, ...cb, ...cb, ...ca, ...cb, ...ca); } // a・d と b・c で色を変える
  mesh(mat, shadow = true) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); if (this.u.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true; return m;
  }
}
const DS = { side: THREE.DoubleSide };

// ---------- 擁壁と法面の見た目 ----------
export function buildWorks(c, g, anis) {
  const block = new Bag(), conc = new Bag(), shot = new Bag(), plain = new Bag(), soil = new Bag(), pan = new Bag(), rock = new Bag(), net3 = new Bag(), K = new THREE.Color();
  const rgb = (h, k = 1) => K.setHex(h).multiplyScalar(k).toArray();
  const old = c.data.look, tall = old?.tall, net = new Bag(), net2 = new Bag(), moss = new Bag(), CAP = rgb(tall ? 0x86856f : old ? 0x6c6f50 : 0xb9b6ac), JOINT = rgb(0x3b3a35), DITCH = rgb(old ? 0x6e7440 : 0xa5a298), HOLE = rgb(old ? 0x6f5636 : 0x23241f), BEAM = rgb(0xaeaba0), BEAMD = rgb(0x98958a), PLATE = rgb(0x7f8486);
  const heads = [];
  for (const side of [0, 1]) {
    const sg = side ? 1 : -1, W = c.works[side];
    // 点 i の、中心から o・高さ y の位置
    const at = (i, o, y) => { const [rx, rz] = frameOf(c, i); return [c.px[i] + rx * sg * o, y, c.pz[i] + rz * sg * o]; };
    const Q = (B, a, b, cc, d, col, ...uv) => (sg > 0 ? B.quad(a, b, cc, d, col, ...uv) : B.quad(d, cc, b, a, col, ...[...uv].reverse())); // 道の側を表に
    const cols = W.map((p) => { // 横断の形：切土4点＋小段＋切土2点、その外の地面3点
      if (!p) return null;
      const m = SLOPE[p.type], u = p.oc - p.o2, u1 = TIER * m, a = Math.min(u, u1), L = [0, a / 3, a * 2 / 3, a, Math.min(u, u1 + BERM), (Math.min(u, u1 + BERM) + u) / 2, u].map((v) => p.o2 + v), cut = L.length;
      for (const t of [0.25, 0.6, 1]) L.push(p.oc + (p.E - p.oc) * t);
      return { o: L, y: L.map((o) => slopeY(c, p, o)), cut };
    });
    for (let i = 1; i < c.n; i++) {
      const p = W[i - 1], q = W[i]; if (!p && !q) continue;
      if (!p || !q) { // 区間の端：小口止め（横断の形で地面までふさぐ）
        const j = p ? i - 1 : i, w = p || q, C = cols[j], y0 = c.py[j] + c.cross(sg * c.hw[j], j) - 0.4, e = c.hw[j] + c.shoulder, B = w.type === GRASS ? soil : plain, foot = w.o2 - (w.foot ? 0 : 0.5);
        plain.quad(at(j, e, y0), at(j, foot, y0), at(j, foot, w.top), at(j, foot - 0.1, w.top), CAP); plain.tri(at(j, foot, y0), at(j, w.o2, y0), at(j, w.o2, w.top), CAP); plain.tri(at(j, foot, y0), at(j, w.o2, w.top), at(j, foot, w.top), CAP);
        for (let k = 0; k + 1 < C.o.length; k++) { const g0 = (o) => { const v = at(j, o, 0); return c.terrainRaw(v[0], v[2]) - 0.6; }; B.quad(at(j, C.o[k], g0(C.o[k])), at(j, C.o[k + 1], g0(C.o[k + 1])), at(j, C.o[k + 1], C.y[k + 1]), at(j, C.o[k], C.y[k]), B === soil ? rgb(0x5d6b3f) : CAP); }
        continue;
      }
      const e0 = c.hw[i - 1] + c.shoulder, e1 = c.hw[i] + c.shoulder, b0 = c.py[i - 1] + c.cross(sg * c.hw[i - 1], i - 1), b1 = c.py[i] + c.cross(sg * c.hw[i], i), s0 = c.s[i - 1], s1 = c.s[i];
      const same = p.type === q.type && p.foot === q.foot, off = (w) => w.lean * w.h, foot = p.foot && q.foot;
      // 1) 擁壁。低い所は重力式のコンクリート、ほかはブロック積
      const low = !foot && (old ? p.old[0] : Math.max(p.h, q.h) < 1.55), wk = c.hiW && !foot ? c.hiW[side][i] || (c.hiN[side][i] ? 1 : 0) : 0, B = foot ? shot : wk === 1 ? pan : wk === 2 ? rock : low ? conc : block, U = foot ? 6 : wk ? 3 : low ? 2 : 3;
      const A0 = at(i - 1, e0 + 0.05, b0 - 0.3), A1 = at(i, e1 + 0.05, b1 - 0.3), T0 = at(i - 1, e0 + 0.05 + off(p), p.top), T1 = at(i, e1 + 0.05 + off(q), q.top);
      Q(B, A0, A1, T1, T0, null, [s0 / U, 0], [s1 / U, 0], [s1 / U, (q.h + 0.3) / U], [s0 / U, (p.h + 0.3) / U]);
      if (!foot) {
        // 天端コンクリート（厚さ10cm、道の側へ3cm出る）と、その後ろの小段
        const cap = (j, w, o, y) => at(j, (j === i ? e1 : e0) + 0.05 + off(w) + o, w.top + y);
        Q(plain, cap(i - 1, p, -0.03, -0.12), cap(i, q, -0.03, -0.12), cap(i, q, -0.03, 0.02), cap(i - 1, p, -0.03, 0.02), CAP);
        Q(plain, cap(i - 1, p, -0.03, 0.02), cap(i, q, -0.03, 0.02), cap(i, q, 0.5, 0.03), cap(i - 1, p, 0.5, 0.03), CAP);
        if (tall) { // こけ：壁の上から、場所ごとに違う長さで垂れる
          const v = (s) => clamp(0.55 + 0.75 * noise(s / 19 + side * 37) + (p.old[0] ? 0.25 : 0), 0, 0.96), n = (j, w, k) => { const e = (j === i ? e1 : e0), h = w.h * k; return at(j, e + 0.03 + LEAN * h, (j === i ? b1 : b0) + h); }, k0 = v(s0), k1 = v(s1);
          if (k0 > 0.08 || k1 > 0.08) Q(moss, n(i - 1, p, 1 - k0), n(i, q, 1 - k1), n(i, q, 1), n(i - 1, p, 1), null, [s0 / 4, 0], [s1 / 4, 0], [s1 / 4, 1], [s0 / 4, 1]);
        }
        if (p.old?.[1] && q.old?.[1] === p.old[1]) { // 擁壁の上の柵
          const f = (j, w, y) => cap(j, w, 0.28, y), post = (j, w, r, h, col) => { const a = f(j, w, 0), [rx, rz] = frameOf(c, j); for (const [ux, uz] of [[rx, rz], [-rz, rx]]) plain.quad([a[0] - ux * r, a[1], a[2] - uz * r], [a[0] + ux * r, a[1], a[2] + uz * r], [a[0] + ux * r, a[1] + h, a[2] + uz * r], [a[0] - ux * r, a[1] + h, a[2] - uz * r], col); };
          if (p.old[1] === 1) { post(i, q, 0.035, 1.15, rgb(0x3f8468)); Q(net, f(i - 1, p, 0.03), f(i, q, 0.03), f(i, q, 1.08), f(i - 1, p, 1.08), null, [s0 / 0.45, 0], [s1 / 0.45, 0], [s1 / 0.45, 2.4], [s0 / 0.45, 2.4]); }
          else if (p.old[1] === 3) { if (i % 2) post(i, q, 0.05, 1.6, rgb(0xb4babb)); Q(net2, f(i - 1, p, 0.05), f(i, q, 0.05), f(i, q, 1.5), f(i - 1, p, 1.5), null, [s0 / 0.6, 0], [s1 / 0.6, 0], [s1 / 0.6, 2.5], [s0 / 0.6, 2.5]); for (const y of [0.05, 1.48]) Q(plain, f(i - 1, p, y), f(i, q, y), f(i, q, y + 0.05), f(i - 1, p, y + 0.05), rgb(0xa9b0b1)); }
          else { if (i % 2) post(i, q, 0.06, 1.55, rgb(c.data.hi ? 0xd9dad6 : 0x7f8a86)); for (const y of c.lowDetail ? [0.4, 0.8, 1.2] : [0.25, 0.5, 0.75, 1.0, 1.25, 1.5]) Q(plain, f(i - 1, p, y), f(i, q, y), f(i, q, y + 0.022), f(i - 1, p, y + 0.022), rgb(0x9aa09c)); }
        }
        // 伸縮目地（10m ごと）
        if (!old && Math.floor(s0 / 10) !== Math.floor(s1 / 10)) { const f = (d) => { const lerp = (a, b) => a.map((v, k) => v + (b[k] - v) * d); return [lerp(A0, A1), lerp(T0, T1)]; }, [a, b] = f(0.5), [a2, b2] = f(0.513), out = at(i, -0.02, 0), ce = at(i, 0, 0), n = [out[0] - ce[0], 0.005, out[2] - ce[2]], sh = (v) => [v[0] + n[0], v[1], v[2] + n[2]]; Q(plain, sh(a), sh(a2), sh(b2), sh(b), JOINT); }
      }
      // 側溝（ふたの無いU字溝：両側の縁石と、中の暗い底）
      const d = (j, o, y) => at(j, (j === i ? e1 : e0) + o, (j === i ? b1 : b0) + y);
      for (const [a, b, y, col] of [[-0.44, -0.37, 0, DITCH], [-0.37, -0.09, -0.012, HOLE], [-0.09, 0.06, 0, DITCH]]) Q(plain, d(i - 1, a, y), d(i, a, y), d(i, b, y), d(i - 1, b, y), col);
      // 2) 切土と、その外の地面
      const C = cols[i - 1], F = cols[i], ty = same ? p.type : GRASS;
      const P0 = (k) => at(i - 1, C.o[k], C.y[k]), P1 = (k) => at(i, F.o[k], F.y[k]);
      const vg = c.vegAt(...[0, 2].map((k) => at(i, q.oc + 6, 0)[k])), wood = vg === 1 || vg === 2, shade = 0.92 + h32(i * 31 + side) * 0.14;
      for (let k = 0; k + 1 < C.o.length; k++) {
        const cut = k + 1 < C.cut;
        if (cut && C.o[k + 1] - C.o[k] < 0.02 && F.o[k + 1] - F.o[k] < 0.02) continue;
        if (cut && ty === SHOT) { // 吹付：地山のでこぼこ（面から ±12cm）
          const rough = (j, kk, v) => { const w = kk === 0 || kk === C.cut - 1 ? 0 : (h32(j * 17 + kk * 101 + side * 7) - 0.4) * 0.3, o = at(j, 1, 0), z = at(j, 0, 0); return [v[0] - (o[0] - z[0]) * w, v[1], v[2] - (o[2] - z[2]) * w]; }, v0 = (cols_, kk) => (cols_.o[kk] - cols_.o[0]) * 1.95 / 6;
          Q(shot, rough(i - 1, k, P0(k)), rough(i, k, P1(k)), rough(i, k + 1, P1(k + 1)), rough(i - 1, k + 1, P0(k + 1)), null, [s0 / 6, v0(C, k)], [s1 / 6, v0(F, k)], [s1 / 6, v0(F, k + 1)], [s0 / 6, v0(C, k + 1)]);
          if (c.hiN?.[side][i] && c.hiN[side][i - 1]) { const up = (v) => [v[0], v[1] + 0.28, v[2]], t = 1 / 0.9; Q(net3, up(P0(k)), up(P1(k)), up(P1(k + 1)), up(P0(k + 1)), null, [s0 * t, v0(C, k) * 6 * t], [s1 * t, v0(F, k) * 6 * t], [s1 * t, v0(F, k + 1) * 6 * t], [s0 * t, v0(C, k + 1) * 6 * t]); } // 落石よけの網
        } else Q(soil, P0(k), P1(k), P1(k + 1), P0(k + 1), cut && ty === FRAME ? (p.inner ? rgb(0x96928a, shade) : rgb(k % 2 ? 0x66733f : 0x707a48, shade)) : cut ? rgb(old || p.wild ? (h32(i * 7 + k * 3 + side) < 0.35 ? 0x5f6f38 : 0x72593a) : 0x6f8648, shade) : rgb(old || p.wild ? (h32(i * 7 + k * 3 + side) < 0.3 ? 0x5c6a38 : 0x6b5638) : wood ? 0x465c36 : 0x64803f, shade));
      }
      // 3) 法枠：2m ごとの縦と横の梁（幅30cm・高さ25cm）、上の端の梁
      if (ty === FRAME && same) {
        const m = SLOPE[FRAME], ux = 2 / Math.hypot(1, 1 / m) , w = 0.15, Hb = 0.25, L = Math.hypot(1, 1 / m), nx = 1 / m / L, ny = 1 / L; // 面の外向き（道の側と上）
        const uEnd = (r) => r.oc - r.o2, pt = (j, r, u, up, du = 0) => at(j, r.o2 + u + du * (m / Math.hypot(m, 1)) - nx * up, slopeY(c, r, r.o2 + clamp(u, 0, uEnd(r) - 0.01)) + du / Math.hypot(m, 1) + ny * up);
        const across = (ua, ub) => { // 横の梁
          const v = [[-w, 0], [-w, Hb], [w, Hb], [w, 0]].map(([du, up]) => [pt(i - 1, p, ua, up, du), pt(i, q, ub, up, du)]);
          for (let k = 0; k < 3; k++) Q(plain, v[k][0], v[k][1], v[k + 1][1], v[k + 1][0], k === 1 ? BEAM : BEAMD);
        };
        const u1 = TIER * m;
        for (const [a, b] of [[0, u1], [u1 + BERM, 99]]) {
          for (let u = a + (a ? 0.2 : 0.15); u < Math.min(b, Math.max(uEnd(p), uEnd(q))); u += ux) if (uEnd(p) >= u && uEnd(q) >= u) across(u, u);
          const z = Math.min(uEnd(q), b); if (z - a < 0.6 || q.k < 0.35) continue; // 縦の梁：点 i の所
          const dx = c.px[i] - c.px[i - 1], dz = c.pz[i] - c.pz[i - 1], l = Math.hypot(dx, dz) || 1, mv = (v, t) => [v[0] + dx / l * t, v[1], v[2] + dz / l * t];
          const lo = [pt(i, q, a, 0), pt(i, q, a, Hb)], hi = [pt(i, q, z, 0), pt(i, q, z, Hb)];
          Q(plain, mv(lo[1], -w), mv(lo[1], w), mv(hi[1], w), mv(hi[1], -w), BEAM); for (const t of [-w, w]) plain.quad(mv(lo[0], t), mv(lo[1], t), mv(hi[1], t), mv(hi[0], t), BEAMD);
          if (q.anchor && i % 2) for (let u = a + (a ? 0.2 : 0.15) + ux; u < z - 0.3; u += ux * 2) heads.push(pt(i, q, u, Hb + 0.05)); // ロックボルトの頭
        }
        if (uEnd(p) > 0.8 && uEnd(q) > 0.8) across(uEnd(p), uEnd(q));
      }
    }
  }
  const curb = c.data.hi ? [0x8d897e, 0xaaa69a] : [0x4d4b44, 0x66635a]; // 谷側：黒ずんだアスファルトの縁石（高さ12cm）。渋峠はコンクリートで、柵の無い所にもある
  if (old || c.data.hi) for (const side of [0, 1]) for (let i = 1; i < c.n; i++) {
    if (old ? !c.rail[side][i] || !c.rail[side][i - 1] : c.kind[i] || c.kind[i - 1] || c.shed[i] || c.shed[i - 1] || c.wallH[side][i] > 0 || c.wallH[side][i - 1] > 0 || c.apron?.[side][i] > 0 || c.apron?.[side][i - 1] > 0) continue; const sg = side ? 1 : -1, P = (j, o, y) => { const [rx, rz] = frameOf(c, j), e = c.hw[j] + o; return [c.px[j] + rx * sg * e, c.py[j] + c.cross(sg * c.hw[j], j) + y, c.pz[j] + rz * sg * e]; };
    for (const [a, ya, b, yb, col] of [[0.24, -0.02, 0.29, 0.11, curb[0]], [0.29, 0.11, 0.42, 0.11, curb[1]]]) { const v = [P(i - 1, a, ya), P(i, a, ya), P(i, b, yb), P(i - 1, b, yb)]; if (sg < 0) v.reverse(); plain.quad(...v, rgb(col)); }
  }
  const lam = (o) => new THREE.MeshLambertMaterial({ ...DS, ...o });
  if (net.p.length) { const m = net.mesh(lam({ map: meshTex(anis), transparent: true, depthWrite: false }), false); g.add(m); }
  if (net2.p.length) g.add(net2.mesh(lam({ map: meshTex(anis, '176,184,186'), transparent: true, depthWrite: false }), false));
  if (moss.p.length) g.add(moss.mesh(lam({ map: mossTex(anis), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), false));
  if (net3.p.length) g.add(net3.mesh(lam({ map: meshTex(anis, '52,56,60'), transparent: true, depthWrite: false }), false));
  if (pan.p.length) g.add(pan.mesh(lam({ map: panTex(anis) }))); if (rock.p.length) g.add(rock.mesh(lam({ map: stoneTex(anis, true) })));
  const out = [[block, lam({ map: old && !tall ? stoneTex(anis) : blockTex(anis) })], [conc, lam({ map: old ? oldConcTex(anis) : concTex(anis) })], [shot, lam({ map: shotTex(anis), flatShading: true })], [plain, lam({ vertexColors: true })], [soil, seasonal(lam({ vertexColors: true, flatShading: true }), 'ground')]];
  for (const [b, m] of out) if (b.p.length) g.add(b.mesh(m, b !== soil));
  if (heads.length) { const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.14, 0.22), lam({ color: 0x8b9092 }), heads.length), m = new THREE.Matrix4(); heads.forEach((v, k) => im.setMatrixAt(k, m.makeTranslation(...v))); im.receiveShadow = true; g.add(im); }
}

// ---------- 雪で曲がったガードレール ----------
// 場所 s での傷み：out = 谷側への押され（m）、sag = 高さのずれ、roll = 傾き（rad）、rust = さび。標高が高い（雪が多い）ほど大きい
export function railBend(c, s, side, y) {
  if (c.hwy || c.data.jizo?.fresh.some(([a, b, sd]) => sd === side && s - c.s[c.startIdx] >= a && s - c.s[c.startIdx] < b)) return { out: 0, sag: 0, roll: 0, rust: 0, fresh: true }; // 高速道路は、手入れされてまっすぐ
  const k = clamp((y - 250) / 400, 0.65, 1), q = s + side * 4000, blk = Math.floor(q / 64), fresh = h32(blk * 13 + 7) < 0.12 ? 0.1 : 1; // 8区間に1つは取り替えた新しい物
  const N = (x) => clamp(noise(x) * 1.7, -1, 1), sev = k * fresh * (0.8 + 0.35 * N(q / 38 + 3)), out0 = 0.5 + 0.5 * N(q / 5.7), cell = Math.floor(q / 13), dc = cell * 13 + 2 + h32(cell * 19 + 1) * 9, hit = h32(cell * 19 + 5) < 0.5 ? Math.exp(-(((q - dc) / (0.8 + h32(cell * 19 + 7) * 1.3)) ** 2)) : 0; // 除雪車の刃が当たった所
  return { out: sev * (0.42 * out0 + 0.1 * N(q / 2.3 + 70) + 0.34 * hit + 0.1), sag: sev * (0.17 * N(q / 4.7 + 9) + 0.06 * N(q / 2.1 + 15) - 0.17 * hit), roll: sev * (0.45 * out0 + 0.3 * N(q / 3.3 + 21) + 0.55 * hit), rust: clamp(sev * (0.3 * (0.5 + 0.5 * N(q / 9 + 40)) + 0.8 * hit), 0, 0.8), fresh: fresh < 1 };
}
// ワイヤーの防護柵：太い白い支柱（4m ごと）と、さびた4本のワイヤー。雪で少し傾く（渋峠、yas の写真。高さと本数は [推]）
function buildWire(c, g, wire) {
  const S0 = c.s[c.startIdx], hide = (c.data.echo?.noWire || []), bare = (i, side) => hide.some(([a, b, sd]) => sd === side && c.s[i] - S0 >= a && c.s[i] - S0 < b); // 乗鞍：ロープの柵や車止めのある所
  const bag = new Bag(), L = [], Y = new THREE.Vector3(0, 1, 0), RU = [0.19, 0.13, 0.1], K = new THREE.Color(), ys = c.lowDetail ? [0.4, 0.7] : [0.32, 0.46, 0.6, 0.74];
  for (const side of [0, 1]) {
    const sg = side ? 1 : -1, on = (i) => i >= 0 && i < c.n && c.rail[side][i] && wire(i) && !bare(i, side);
    const top = (i) => { const [rx, rz] = frameOf(c, i), o = c.hw[i] + 0.72, y = c.py[i] + c.cross(sg * c.hw[i], i), b = railBend(c, c.s[i], side, y); return { f: [c.px[i] + rx * sg * o, y - 0.2, c.pz[i] + rz * sg * o], t: [c.px[i] + rx * sg * (o + b.out * 0.35), y + 0.84 + Math.min(0, b.sag) * 0.4, c.pz[i] + rz * sg * (o + b.out * 0.35)], y }; };
    let last = null;
    for (let i = 0; i < c.n; i++) {
      if (!on(i)) { last = null; continue; } if (i % 2 && last && on(i + 1)) continue;
      const p = top(i), at = (q, h) => { const k = (h + 0.2) / (q.t[1] - q.y + 0.2); return [q.f[0] + (q.t[0] - q.f[0]) * k, q.f[1] + (q.t[1] - q.f[1]) * k, q.f[2] + (q.t[2] - q.f[2]) * k]; }; L.push([p, i, side]);
      if (last) for (const h of ys) { const a = at(last, h), b = at(p, h), w = c.lowDetail ? 0.02 : 0.013; bag.quad([a[0], a[1] - w, a[2]], [b[0], b[1] - w, b[2]], [b[0], b[1] + w, b[2]], [a[0], a[1] + w, a[2]], RU); }
      last = p;
    }
  }
  if (!L.length) return; g.add(bag.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, ...DS }), false));
  const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.07, 1, c.lowDetail ? 6 : 9), new THREE.MeshLambertMaterial({ color: 0xffffff }), L.length), band = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.075, 0.09, c.lowDetail ? 6 : 9), retro(new THREE.MeshBasicMaterial({ color: 0xb9bcbc }), 5), L.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), d = new THREE.Vector3(), p3 = new THREE.Vector3(), sc = new THREE.Vector3();
  L.forEach(([{ f, t }, i, side], k) => { d.set(t[0] - f[0], t[1] - f[1], t[2] - f[2]); const l = d.length(); q.setFromUnitVectors(Y, d.divideScalar(l)); im.setMatrixAt(k, m.compose(p3.set((f[0] + t[0]) / 2, (f[1] + t[1]) / 2, (f[2] + t[2]) / 2), q, sc.set(1, l, 1))); const r = h32(i * 7 + side); im.setColorAt(k, K.setHex(0xe6e6e0).lerp(new THREE.Color(0x9a6248), r > 0.72 ? (r - 0.72) * 2.2 : 0)); band.setMatrixAt(k, m.compose(p3.set(t[0] - d.x * 0.14, t[1] - d.y * 0.14, t[2] - d.z * 0.14), q, sc.set(1, 1, 1))); });
  im.castShadow = im.receiveShadow = true; g.add(im, band);
}
export function buildRails(c, g) {
  // 断面（W 形の鋼板、幅 35cm）：[道の側への出, 高さ]
  const PC = [[0, -0.175], [0.075, -0.13], [0.075, -0.075], [0.0, 0], [0.075, 0.075], [0.075, 0.13], [0, 0.175]], PH = [[0, -0.175], [0.075, -0.1], [0, 0], [0.075, 0.1], [0, 0.175]], SEC = c.lowDetail ? PH : PC;
  const step = c.lowDetail ? 1 : 0.5, beam = new Bag(), posts = [], refl = [], K = new THREE.Color(), WH = new THREE.Color(0xe9e9e4), OLD = new THREE.Color(0xc9c8bf), look = c.data.look, BR = new THREE.Color(0x5a463a), RU = new THREE.Color(0x8b5a3a);
  const n = c.n, H = 0.6, hi = c.data.hi, wire = (i) => hi && !c.inRange(hi.beam, i); // 渋峠：ほとんどが、白い支柱とワイヤーの柵
  if (hi) buildWire(c, g, wire);
  for (const side of [0, 1]) {
    const sg = side ? 1 : -1, on = (i) => i >= 0 && i < n && c.rail[side][i] && !wire(i);
    const ring = (i, t) => { // 点 i から t（0〜1）進んだ所の断面
      const j = Math.min(n - 1, i + 1), A = frameOf(c, i), B = frameOf(c, j), mix = (a, b) => a + (b - a) * t, rx = mix(A[0], B[0]) * sg, rz = mix(A[1], B[1]) * sg, hw = mix(c.hw[i], c.hw[j]);
      const y = mix(c.py[i] + c.cross(sg * c.hw[i], i), c.py[j] + c.cross(sg * c.hw[j], j)), b = railBend(c, mix(c.s[i], c.s[j]), side, y), cs = Math.cos(b.roll), sn = Math.sin(b.roll), o0 = hw + 0.63 + b.out;
      K.copy(b.fresh ? WH : OLD).lerp(RU, b.rust); if (look && c.inRange(look.brown, i)) K.copy(BR);
      return { v: SEC.map(([d, h]) => { const dd = d * cs - h * sn, hh = h * cs + d * sn; return [mix(c.px[i], c.px[j]) + rx * (o0 - dd), y + H + b.sag + hh, mix(c.pz[i], c.pz[j]) + rz * (o0 - dd)]; }), col: K.toArray(), b, y, hw, rx, rz };
    };
    let cnt = 0;
    for (let i = 1; i < n; i++) {
      if (!on(i) || !on(i - 1)) continue;
      let a = ring(i - 1, 0);
      if (!on(i - 2)) endCap(a, i - 1, -1);
      for (let t = step; t < 1.001; t += step) {
        const b = ring(i - 1, t); for (let k = 0; k + 1 < SEC.length; k++) { const f = k % 2 ? 0.93 : 1; beam.quadC(a.v[k], b.v[k], b.v[k + 1], a.v[k + 1], a.col.map((v) => v * f), b.col.map((v) => v * f)); } a = b;
      }
      if (!on(i + 1)) endCap(a, i, 1);
      if ((i & 1) === 0) { // 支柱：4m ごと。根元はそのまま、頭が板と一緒に押されて傾く
        const r = ring(i, 0), o = r.hw + 0.72, foot = [c.px[i] + r.rx * o, r.y - 0.25, c.pz[i] + r.rz * o], fr = (h32(i * 3 + side) - 0.5) * 0.4 * (r.b.fresh ? 0.1 : clamp(r.b.out * 5, 0.15, 1));
        const top = [c.px[i] + r.rx * (o + r.b.out + 0.1 * r.b.roll) + r.rz * fr, r.y + H + 0.2 + r.b.sag * 0.6, c.pz[i] + r.rz * (o + r.b.out + 0.1 * r.b.roll) - r.rx * fr];
        posts.push([foot, top, r.col]); if (cnt++ % 3 === 0) refl.push([top, Math.atan2(-r.rx, -r.rz) + Math.PI / 2]);
      }
    }
    function endCap(r, i, dir) { // 端の袖ビーム：外側へ丸く巻く
      const dx = c.px[Math.min(n - 1, i + 1)] - c.px[Math.max(0, i - 1)], dz = c.pz[Math.min(n - 1, i + 1)] - c.pz[Math.max(0, i - 1)], L = Math.hypot(dx, dz) || 1; let a = r.v;
      for (let k = 1; k <= 5; k++) { const w = k / 5 * 2.6, f = 0.22 * Math.sin(w) * dir, o = 0.22 * (1 - Math.cos(w)), b = r.v.map((v) => [v[0] + dx / L * f + r.rx * o, v[1], v[2] + dz / L * f + r.rz * o]); for (let q = 0; q + 1 < a.length; q++) beam.quad(a[q], b[q], b[q + 1], a[q + 1], r.col); a = b; }
    }
  }
  if (!posts.length) return 0;
  g.add(beam.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, ...DS })));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.057, 0.057, 1, c.lowDetail ? 6 : 10), new THREE.MeshLambertMaterial({ color: 0xffffff }), posts.length);
  posts.forEach(([f, t, col], k) => { d.set(t[0] - f[0], t[1] - f[1], t[2] - f[2]); const L = d.length(); q.setFromUnitVectors(Y, d.divideScalar(L)); im.setMatrixAt(k, m4.compose(p.set((f[0] + t[0]) / 2, (f[1] + t[1]) / 2, (f[2] + t[2]) / 2), q, one.set(1, L, 1))); im.setColorAt(k, K.fromArray(col)); });
  im.castShadow = im.receiveShadow = true; g.add(im);
  const rf = new THREE.InstancedMesh(look ? new THREE.CylinderGeometry(0.065, 0.065, 0.03, 8).rotateX(Math.PI / 2) : new THREE.BoxGeometry(0.1, 0.09, 0.03), retro(new THREE.MeshBasicMaterial({ color: look ? 0xe9e9ea : 0xffa630 }), 6), refl.length); one.set(1, 1, 1);
  refl.forEach(([t, yaw], k) => rf.setMatrixAt(k, m4.compose(p.set(t[0], t[1] + (look ? 0.12 : 0.06), t[2]), q.setFromAxisAngle(Y, yaw + Math.PI / 2), one))); g.add(rf);
  return posts.length;
}

// ---------- 重力式コンクリートダム（data.dam、浅川ダム）と、地形に沿った法枠（data.frames） ----------
const damTex = (anis) => tex(512, 512, anis, (g, w, h, rnd) => { // 1枚 = 15m 四方：横継目（15m ごと）と、1.5m ごとの打ち継ぎ目
  g.fillStyle = '#bdbab0'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 10; k++) { const v = 176 + rnd() * 20 | 0; g.fillStyle = `rgba(${v},${v - 3},${v - 11},.6)`; g.fillRect(0, k * h / 10, w, h / 10); g.fillStyle = 'rgba(88,85,74,.45)'; g.fillRect(0, k * h / 10, w, 1.6); }
  for (let k = 0; k < 26; k++) { const x = rnd() * w, y = rnd() * h * 0.6, L = 60 + rnd() * 260, s = g.createLinearGradient(0, y, 0, y + L); s.addColorStop(0, 'rgba(52,50,42,.2)'); s.addColorStop(1, 'rgba(52,50,42,0)'); g.fillStyle = s; g.fillRect(x, y, 3 + rnd() * 16, L); }
  g.fillStyle = 'rgba(60,58,50,.8)'; g.fillRect(0, 0, 2.4, h); speck(g, w, h, rnd, 18);
});
export function buildDam(c, g, anis) {
  const D = c.data, lam = (o) => new THREE.MeshLambertMaterial({ ...DS, ...o }), K = new THREE.Color(), rgb = (h, k = 1) => K.setHex(h).multiplyScalar(k).toArray(), ground = (x, z) => c.terrainRaw(x, z);
  const plain = new Bag(), box = (x, y, z, w, h, d, yaw, col) => { // 直方体（中心 x,z・底 y）
    const cs = Math.cos(yaw), sn = Math.sin(yaw), P = (a, b, e) => [x + a * w / 2 * cs + e * d / 2 * sn, y + (b > 0 ? h : 0), z - a * w / 2 * sn + e * d / 2 * cs];
    for (const [q, k] of [[[[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], 1], [[[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]], 1], [[[1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]], 1], [[[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]], 0.96], [[[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]], 0.96]]) plain.quad(...q.map((v) => P(...v)), rgb(col, k));
  };
  // 地形に沿った法枠：2.5m おきの梁を、傾きの向きと等高線の向きに並べる
  const inP = (P, x, z) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; };
  for (const P of D.frames || []) {
    const cx = P.reduce((s, p) => s + p[0], 0) / P.length, cz = P.reduce((s, p) => s + p[1], 0) / P.length; let gx = 0, gz = 0;
    for (const [x, z] of P) for (const k of [0.3, 0.7]) { const X = cx + (x - cx) * k, Z = cz + (z - cz) * k; gx += ground(X + 4, Z) - ground(X - 4, Z); gz += ground(X, Z + 4) - ground(X, Z - 4); }
    const l = Math.hypot(gx, gz) || 1; gx /= l; gz /= l; const at = (a, b, up) => { const x = cx + gx * a - gz * b, z = cz + gz * a + gx * b; return [x, ground(x, z) + up, z]; }, ok = (a, b) => inP(P, cx + gx * a - gz * b, cz + gz * a + gx * b), S = 2.4, N = 24;
    for (let i = -N; i < N; i++) for (let j = -N; j < N; j++) {
      const a = i * S, b = j * S, q = ok(a, b), r = ok(a + S, b), t = ok(a, b + S), v = ok(a + S, b + S); if (!(q || r || t || v)) continue;
      if (q && r && t && v) plain.quad(at(a, b, 0.12), at(a + S, b, 0.12), at(a + S, b + S, 0.12), at(a, b + S, 0.12), rgb(h32(i * 91 + j * 7 + 9999) < 0.75 ? 0x7f8762 : 0x9a968a, 0.9 + h32(i * 13 + j * 57 + 5000) * 0.2));
      const bar = (a0, b0, a1, b1, wa, wb) => { const p = (A, B2, up) => at(A, B2, up); plain.quad(p(a0 - wa, b0 - wb, 0.42), p(a1 - wa, b1 - wb, 0.42), p(a1 + wa, b1 + wb, 0.42), p(a0 + wa, b0 + wb, 0.42), rgb(0xbab7ac)); for (const s of [-1, 1]) plain.quad(p(a0 + s * wa, b0 + s * wb, 0), p(a1 + s * wa, b1 + s * wb, 0), p(a1 + s * wa, b1 + s * wb, 0.42), p(a0 + s * wa, b0 + s * wb, 0.42), rgb(0x99968b)); };
      if (q && r) bar(a, b, a + S, b, 0, 0.2); if (q && t) bar(a, b, a, b + S, 0.2, 0);
    }
  }
  const M = D.dam; if (!M) { if (plain.p.length) g.add(plain.mesh(lam({ vertexColors: true, flatShading: true }))); return; }
  // 天端の線に沿った位置（s = 右岸の端からの距離、o = 下流へのずれ）
  const P = M.line, cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = cum.at(-1), at = (s, o, y) => { let i = 0; while (i < P.length - 2 && cum[i + 1] <= s) i++; const u = (s - cum[i]) / (cum[i + 1] - cum[i]), dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], q = Math.hypot(dx, dz); return [P[i][0] + dx * u - dz / q * o, y, P[i][1] + dz * u + dx / q * o]; };
  const yawAt = (s) => { const a = at(s, 0, 0), b = at(Math.min(L, s + 0.5), 0, 0); return Math.atan2(-(b[2] - a[2]), b[0] - a[0]) || 0; };
  const [s0, s1, gates] = M.spill, face = new Bag(), w = M.w / 2, sill = M.top - 2.9, U = 15, spill = (s) => s > s0 && s < s1;
  const uv = (s, y) => [s / U, (y - M.top) / U];
  // 堤体：上流面（まっすぐ）・天端・下流面（1:m）。越流する所は、天端の橋の下で低い
  const cut = [0]; for (let s = 2.5; s < L; s += 2.5) cut.push(s); for (const v of [s0, s1, cum[1]]) if (!cut.includes(v)) cut.push(v); cut.push(L); cut.sort((a, b) => a - b);
  const toe = (s) => { for (let o = w + 1; o < 60; o += 1) { const y = M.top - 4 - (o - w) / M.m, q = at(s, o, 0); if (y < ground(q[0], q[2]) - 0.8) return [o, y]; } return [60, M.top - 80]; };
  for (let k = 0; k + 1 < cut.length; k++) {
    const a = cut[k], b = cut[k + 1], sp = spill((a + b) / 2), y = sp ? sill : M.top, sec = (s) => { const [o, yt] = toe(s), u = at(s, -w, 0), low = Math.min(ground(u[0], u[2]), yt) - 3; return { up: [at(s, -w, low), at(s, -w, y)], cr: at(s, w - (sp ? 1.5 : 0), y), br: at(s, w, M.top - 4), to: at(s, o, yt), low, yt }; }, A = sec(a), B = sec(b);
    face.quad(B.up[0], A.up[0], A.up[1], B.up[1], null, uv(b, B.low), uv(a, A.low), uv(a, y), uv(b, y));
    face.quad(A.up[1], A.cr, B.cr, B.up[1], null, uv(a, 0), uv(a, 5), uv(b, 5), uv(b, 0));
    face.quad(A.cr, A.br, B.br, B.cr, null, uv(a, y), uv(a, M.top - 4), uv(b, M.top - 4), uv(b, y));
    face.quad(A.br, A.to, B.to, B.br, null, uv(a, M.top - 4), uv(a, A.yt), uv(b, B.yt), uv(b, M.top - 4));
  }
  // 天端：道路と高欄、越流部の橋げたと門柱（非常用洪水吐き 6門、幅13m・高さ1.8m）、照明
  const strip = (a, b, o0, o1, y0, y1, col) => { const N = Math.max(1, Math.ceil((b - a) / 12)), S = [a, b]; for (let k = 1; k < N; k++) S.push(a + (b - a) * k / N); if (a < cum[1] && b > cum[1]) S.push(cum[1]); S.sort((p, q) => p - q);
    for (let k = 0; k + 1 < S.length; k++) { const p = (s, o, y) => at(s, o, y), u = S[k], v = S[k + 1]; plain.quad(p(u, o0, y1), p(u, o1, y1), p(v, o1, y1), p(v, o0, y1), rgb(col)); for (const o of [o0, o1]) plain.quad(p(u, o, y0), p(v, o, y0), p(v, o, y1), p(u, o, y1), rgb(col, 0.95)); plain.quad(p(u, o0, y0), p(u, o1, y0), p(v, o1, y0), p(v, o0, y0), rgb(col, 0.7)); } };
  strip(s0, s1, -w, w, M.top - 1.05, M.top + 0.01, 0xb6b3a9); strip(0, L, -w + 0.3, w - 0.3, M.top, M.top + 0.06, 0x77797b);
  for (const o of [-w, w - 0.3]) strip(0, L, o, o + 0.3, M.top, M.top + 1.1, 0xc4c1b7);
  const gw = (s1 - s0) / gates; for (let k = 0; k <= gates; k++) { const s = s0 + gw * k, q = at(s, 0.6, 0), e = k === 0 || k === gates; box(q[0], sill - 4, q[2], 1.6, 6.9, M.w + 2.6, yawAt(s), 0xb9b6ac); if (e) { // 両端の導流壁：下流面に沿って下りる
    const [o, yt] = toe(s); for (const t of [-0.6, 0.6]) plain.quad(at(s + t, w, M.top - 5), at(s + t, o + 1, yt - 1), at(s + t, o + 2, yt + 2.6), at(s + t, w, M.top - 1), rgb(0xaeaba0)); plain.quad(at(s - 0.6, w, M.top - 1), at(s + 0.6, w, M.top - 1), at(s + 0.6, o + 2, yt + 2.6), at(s - 0.6, o + 2, yt + 2.6), rgb(0xc2bfb5)); } }
  for (let s = 8; s < L; s += 19) { const q = at(s, -w + 0.15, 0); box(q[0], M.top + 1, q[2], 0.14, 5, 0.14, 0, 0x8f9496); const r = at(s, -w + 0.9, 0); box(r[0], M.top + 5.9, r[2], 0.2, 0.12, 1.6, yawAt(s), 0x8f9496); }
  { const q = at(s0 + gw * 3, -w - 2.2, 0), y0 = ground(q[0], q[2]) - 2; box(q[0], y0, q[2], 7, M.top - y0 + 0.5, 4.4, yawAt(60), 0xb2afa5); box(q[0], M.top + 0.5, q[2], 6, 3.6, 4, yawAt(60), 0xcac7bd); box(q[0], M.top + 4.1, q[2], 6.6, 0.3, 4.6, yawAt(60), 0x5b5f62); } // 上流側の塔（写真にある出っぱり。形は [推]）
  // 常用洪水吐き（高さ1.45×幅1.3m）の出口
  { const s = s0 + gw * 3.4, [o, yt] = toe(s), q = at(s, o - 1.5, 0), r = at(s, o + 1.05, 0); box(q[0], yt - 1.5, q[2], 6, 6.5, 5, yawAt(s), 0xb4b1a7); box(r[0], yt + 0.4, r[2], 1.3, 1.45, 0.12, yawAt(s), 0x15161a); }
  // 減勢工：池の床、両側の壁（段々に下がる）、下流の副ダム
  const bs = M.basin, wallAt = (A, B, y0, y1, th, seg = 4) => { for (let k = 0; k < seg; k++) { const t = (k + 0.5) / seg, l = Math.hypot(B[0] - A[0], B[1] - A[1]) / seg; box(A[0] + (B[0] - A[0]) * t, 512, A[1] + (B[1] - A[1]) * t, l + 0.05, y0 + (y1 - y0) * k / Math.max(1, seg - 1) - 512, th, Math.atan2(-(B[1] - A[1]), B[0] - A[0]), 0xb9b6ac); } };
  plain.quad(...bs.map(([x, z]) => [x, M.floor, z]), rgb(0xa19e94)); plain.quad(...bs.map(([x, z]) => [x, M.floor + 0.35, z]), rgb(0x5f7f7c));
  wallAt(bs[0], bs[1], 531, 525.5, 1.6); wallAt(bs[3], bs[2], 531, 525.5, 1.6); wallAt(bs[1], bs[2], 521.5, 521.5, 2, 1);
  const L0 = at(s0, toe(s0)[0], 0), L1 = at(s1, toe(s1)[0], 0); wallAt([L0[0], L0[2]], bs[0], toe(s0)[1] + 3, 531.5, 1.4, 6); wallAt([L1[0], L1[2]], bs[3], toe(s1)[1] + 3, 531.5, 1.4, 5);
  // 左岸の広場
  { const Y = M.yard, y = M.top + 0.03, V = THREE.ShapeUtils.triangulateShape(Y.map(([x, z]) => new THREE.Vector2(x, z)), []); for (const t of V) plain.tri(...t.map((k) => [Y[k][0], y, Y[k][1]]), rgb(0x7d7f80)); Y.forEach(([x, z], k) => { const [a, b] = Y[(k + 1) % Y.length]; plain.quad([x, y - 6, z], [a, y - 6, b], [a, y, b], [x, y, z], rgb(0xaeaba0)); }); }
  g.add(face.mesh(lam({ map: damTex(anis), flatShading: true })), plain.mesh(lam({ vertexColors: true, flatShading: true })));
}
