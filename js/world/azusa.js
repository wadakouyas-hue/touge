// 梓川のダム街道（国道158号、tools/course/azusa/town.py）：アーチダム3つ・発電所・洪水吐・大白川大橋（建設中）・湖のつり橋と浮き
// 見た目だけで、当たり判定はなし。ダムの長さと高さは公表値に合わせ、厚さ・色・細かい形は [推]
import * as THREE from 'three';
import { Bag, tint } from './usui.js';
import { shotTex } from './works.js';

const DS = { side: THREE.DoubleSide };
// ダムのコンクリート（1枚 = 30m × 15m）：2m ごとの打ち継ぎの線、15m ごとの縦の継ぎ目、水のしみ
function damTex(anis) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const k = cv.getContext('2d'); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  k.fillStyle = '#c3bfb3'; k.fillRect(0, 0, 1024, 512);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 2; x++) { const v = 0.93 + r() * 0.12; k.fillStyle = `rgba(${190 * v | 0},${186 * v | 0},${174 * v | 0},.7)`; k.fillRect(x * 512, y * 64, 512, 64); }
  for (let q = 0; q < 70; q++) { const x = r() * 1024, w = 5 + r() * 34; k.fillStyle = `rgba(${r() < 0.7 ? '58,56,48' : '226,223,214'},${0.02 + r() * 0.055})`; k.fillRect(x, 0, w, 512); }
  k.fillStyle = 'rgba(70,68,60,.42)'; for (let y = 0; y < 8; y++) k.fillRect(0, y * 64, 1024, 2); k.fillStyle = 'rgba(60,58,50,.55)'; for (const x of [0, 512]) k.fillRect(x, 0, 3, 512);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anis; return t;
}

export function buildAzusa(c, g) {
  const D = c.data; if (!D.archDam) return;
  const wall = new Bag(), plain = new Bag(), W = [1, 1, 1], low = c.lowDetail, ground = (x, z) => c.terrainRaw(x, z);
  const box = (F, x0, x1, y0, y1, z0, z1, col) => { // F(x, y, z) = 部品の座標から世界の座標へ
    const q = (a, b, d, e, k) => plain.quad(F(...a), F(...b), F(...d), F(...e), tint(col, k));
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 1); q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 1);
    q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 0.94); q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], 0.94); q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 1.05);
  };
  const frame = (x0, z0, x1, z1, y) => { const L = Math.hypot(x1 - x0, z1 - z0) || 1, ux = (x1 - x0) / L, uz = (z1 - z0) / L; return [L, (a, b, d) => [x0 + ux * a - uz * d, y + b, z0 + uz * a + ux * d]]; };

  // ---- アーチダム：弓なりの天端の線に沿って、下ほど厚い断面をつなぐ。谷の形に合わせ、両岸へ行くほど低い ----
  for (const { line, top, h, w0, w1, road, gate, house } of D.archDam) {
    const V = []; for (let i = 0; i < line.length; i += 2) V.push(new THREE.Vector3(line[i], 0, line[i + 1]));
    const cur = new THREE.CatmullRomCurve3(V), LEN = cur.getLength(), N = low ? 28 : 56, M = low ? 5 : 9, sec = [];
    const at = (t, off, y) => { const p = cur.getPointAt(t), d = cur.getTangentAt(t); return [p.x - d.z * off, y, p.z + d.x * off]; }; // off = 下流へ
    for (let i = 0; i <= N; i++) {
      const t = i / N, e = Math.abs(2 * t - 1), dep = Math.max(5, h * (1 - e ** 2.3)) + 5, p = cur.getPointAt(t);
      let tp = top; if (road) { const r = c.nearestRoad(p.x, p.z, null); if (r) tp = r.y - 0.4; }
      const dn = []; for (let j = 0; j <= M; j++) { const v = j / M, y = v * dep; dn.push([at(t, w0 / 2 + (w1 - w0) * (Math.min(1, y / h) ** 1.35), tp - y), y]); }
      sec.push({ s: t * LEN, tp, a: at(t, -w0 / 2, tp), a2: at(t, -w0 / 2, tp - Math.min(dep, 26)), dn });
    }
    for (let i = 0; i < N; i++) {
      const A = sec[i], B = sec[i + 1], U = (s, y) => [s / 30, -y / 15];
      for (let j = 0; j < M; j++) { const [p, y] = A.dn[j], [p2, y2] = A.dn[j + 1], [q, v] = B.dn[j], [q2, v2] = B.dn[j + 1]; wall.quad(p, q, q2, p2, W, U(A.s, y), U(B.s, v), U(B.s, v2), U(A.s, y2)); }
      wall.quad(B.a, A.a, A.a2, B.a2, tint(0xffffff, 0.8), U(B.s, 0), U(A.s, 0), U(A.s, 26), U(B.s, 26)); // 湖の側
      wall.quad(A.a, B.a, B.dn[0][0], A.dn[0][0], tint(0xffffff, 0.95), U(A.s, 0), U(B.s, 0), U(B.s, w0), U(A.s, w0));
      if (!road) for (const off of [-w0 / 2 + 0.15, w0 / 2 - 0.15]) { // 天端の通路の低い壁
        const a = at(i / N, off, A.tp), b = at((i + 1) / N, off, B.tp), up = (p, y) => [p[0], p[1] + y, p[2]]; plain.quad(a, b, up(b, 1), up(a, 1), tint(0xb7b3a7, 1)); const a2 = at(i / N, off * 0.94, A.tp + 1), b2 = at((i + 1) / N, off * 0.94, B.tp + 1); plain.quad(up(a, 1), up(b, 1), b2, a2, tint(0xc9c5b8, 1)); plain.quad(a2, b2, up(b2, -1), up(a2, -1), tint(0xb7b3a7, 0.9));
      }
    }
    // 下流の面：点検の通路（細い手すり付きの足場）2段
    for (const y of road ? [38, 78] : [24]) for (let i = 0; i < N; i++) { const f = (S) => { const last = S.dn[M][1]; if (y > last - 9) return null; const k = Math.min(M - 1, Math.floor(y / last * M)), [p, y0] = S.dn[k], [q, y1] = S.dn[k + 1], u = (y - y0) / (y1 - y0); return p.map((v, n) => v + (q[n] - v) * u); }, a = f(sec[i]), b = f(sec[i + 1]); if (!a || !b) continue; const d = cur.getTangentAt((i + 0.5) / N), o = (p, e, v) => [p[0] - d.z * e, p[1] + v, p[2] + d.x * e]; plain.quad(o(a, 0, 0), o(b, 0, 0), o(b, 1.4, 0), o(a, 1.4, 0), tint(0x8d8a80, 1)); plain.quad(o(a, 1.4, -0.3), o(b, 1.4, -0.3), o(b, 1.4, 0.15), o(a, 1.4, 0.15), tint(0xa29f94, 1)); plain.quad(o(a, 1.4, 0.95), o(b, 1.4, 0.95), o(b, 1.4, 1.1), o(a, 1.4, 1.1), tint(0x77766f, 1)); }
    if (gate) { // 天端のゲート：柱・門扉・上の通路と巻き上げ機の小屋
      const [t0, t1, n] = gate, gw = (t1 - t0) * LEN / n;
      for (let k = 0; k <= n; k++) {
        const t = t0 + (t1 - t0) * k / n, p = cur.getPointAt(t), d = cur.getTangentAt(t), F = (a, b, e) => [p.x + d.x * a - d.z * e, top + b, p.z + d.z * a + d.x * e];
        box(F, -1.1, 1.1, -13, 8.5, -w0 * 0.75, w0 * 0.95, 0xbab6aa); if (k === n) continue;
        const t2 = t + (t1 - t0) / n / 2, q = cur.getPointAt(t2), e = cur.getTangentAt(t2), G = (a, b, o) => [q.x + e.x * a - e.z * o, top + b, q.z + e.z * a + e.x * o], w = gw / 2 - 1;
        box(G, -w, w, -6.5, 1.8, w0 * 0.5, w0 * 0.62, 0x4f7f93); for (const y of [-4.6, -2.4, -0.2]) box(G, -w, w, y, y + 0.35, w0 * 0.62, w0 * 0.72, 0x3f6a7c); // 門扉と横の桁
        box(G, -w - 1, w + 1, 7.3, 8.5, -w0 * 0.55, w0 * 0.55, 0xb0ac9f); box(G, -1.7, 1.7, 8.5, 11, -1.5, 1.5, 0xd9d6cb); box(G, -w, w, 9.4, 9.5, w0 * 0.5, w0 * 0.55, 0x6d6c66);
      }
    }
    if (house) for (let i = 2; i < N; i += low ? 6 : 3) { const p = at(i / N, w0 / 2 - 0.3, top); box((a, b, e) => [p[0] + a, p[1] + b, p[2] + e], -0.05, 0.05, 1, 5, -0.05, 0.05, 0xc7c9c9); } // 照明の柱
  }

  // ---- 発電所・管理の建物（箱に窓の帯） ----
  for (const [col, x, z, yaw, w, d, h, y] of D.blocks || []) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), F = (a, b, e) => [x + cs * a + sn * e, y + b, z - sn * a + cs * e];
    box(F, -w / 2, w / 2, -8, h, -d / 2, d / 2, col); box(F, -w / 2 - 0.3, w / 2 + 0.3, h, h + 0.35, -d / 2 - 0.3, d / 2 + 0.3, 0x8d8c85);
    if (h >= 4.5) for (let fl = 0; fl < Math.max(1, Math.floor(h / 4)); fl++) for (let a = -w / 2 + 1.6; a < w / 2 - 1.6; a += 3.4) for (const s of [-1, 1]) { const Y = 1.4 + fl * 3.8; plain.quad(F(a, Y, s * (d / 2 + 0.04)), F(a + 1.9, Y, s * (d / 2 + 0.04)), F(a + 1.9, Y + 1.4, s * (d / 2 + 0.04)), F(a, Y + 1.4, s * (d / 2 + 0.04)), tint(0x46565f, 1)); }
  }
  // ---- 洪水吐の水路：ゲート2門と、斜めにおりる両側に壁のある水路。先は跳ね上げた形 ----
  for (const [x0, z0, x1, z1, y0, y1, w] of D.chute || []) {
    const [L, F] = frame(x0, z0, x1, z1, 0), n = 12, Y = (a) => { const u = Math.max(0, Math.min(1, a / L)); return y0 + (y1 - y0) * (u < 0.86 ? u / 0.86 * 1.06 : 1.06 - (u - 0.86) / 0.14 * 0.06); };
    for (let i = 0; i < n; i++) { const a = L * i / n, b = L * (i + 1) / n, A = Y(a), B = Y(b), U = (s, y) => [s / 30, y / 15]; wall.quad(F(a, A, -w / 2), F(a, A, w / 2), F(b, B, w / 2), F(b, B, -w / 2), tint(0xffffff, 0.92), U(-w / 2, a), U(w / 2, a), U(w / 2, b), U(-w / 2, b)); for (const s of [-1, 0, 1]) { const o = s * w / 2, e = 0.6; for (const f of [-e, e]) wall.quad(F(a, A - (s ? 22 : 0), o + f), F(b, B - (s ? 22 : 0), o + f), F(b, B + 4, o + f), F(a, A + 4, o + f), W, U(a, 0), U(b, 0), U(b, 5), U(a, 5)); plain.quad(F(a, A + 4, o - e), F(b, B + 4, o - e), F(b, B + 4, o + e), F(a, A + 4, o + e), tint(0xcac6ba, 1)); } }
    plain.quad(F(L, y1 - 24, -w / 2 - 0.6), F(L, y1 - 24, w / 2 + 0.6), F(L, y1, w / 2 + 0.6), F(L, y1, -w / 2 - 0.6), tint(0xa9a598, 1));
    for (const s of [-1, 0, 1]) box((a, b, e) => F(a, y0 + b, e), -9, 3, -6, 13, s * w / 2 - 1.1, s * w / 2 + 1.1, 0xb9b5a9); for (const s of [-1, 1]) { box((a, b, e) => F(a, y0 + b, e), -3.4, -2.9, -3, 7.4, s * w / 4 - w / 4 + 1.1, s * w / 4 + w / 4 - 1.1, 0x4f7f93); box((a, b, e) => F(a, y0 + b, e), -6, 1, 11.6, 13, s * w / 4 - w / 4, s * w / 4 + w / 4, 0xb0ac9f); }
  }
  // ---- 線に沿った壁 [色, 底, 上, 厚さ, x, z, ...] ----
  for (const [col, y0, y1, t, ...q] of D.wallLine || []) for (let i = 0; i + 3 < q.length; i += 2) { const [L, F] = frame(q[i], q[i + 1], q[i + 2], q[i + 3], 0); box((a, b, e) => F(a, b, e), 0, L, y0, y1, -t / 2, t / 2, col); }
  // ---- 湖の浮き（流木止め）：オレンジの丸太を並べる ----
  const lake = Math.max(...D.archDam.map((q) => q.top)) - 8.2;
  for (const q of D.boom || []) for (let i = 0; i + 3 < q.length; i += 2) { const [L, F] = frame(q[i], q[i + 1], q[i + 2], q[i + 3], lake); for (let a = 0; a < L; a += 3) box(F, a, a + 2.4, -0.1, 0.4, -0.3, 0.3, 0xe07a2e); }

  // ---- 湖をわたる白いつり橋（人道）：主塔2本・主索・つり材 ----
  for (const [x0, z0, x1, z1, y, w] of D.footSpan || []) {
    const [L, F] = frame(x0, z0, x1, z1, y), WH = 0xe9e9e4, sag = L * 0.1, n = 24, cab = (a) => 1.6 + 4 * sag * (a / L - 0.5) ** 2; box(F, -4, L + 4, -0.35, 0, -w / 2, w / 2, 0xc9c6bc);
    for (const s of [-1, 1]) {
      const o = s * (w / 2 + 0.25); for (const a of [0, L]) { box(F, a - 0.35, a + 0.35, ground(...((p) => [p[0], p[2]])(F(a, 0, 0))) - y - 1, cab(0) + 0.6, o - 0.35, o + 0.35, WH); }
      for (let k = 0; k < n; k++) { const a = L * k / n, b = L * (k + 1) / n; plain.quad(F(a, cab(a), o), F(b, cab(b), o), F(b, cab(b) + 0.16, o), F(a, cab(a) + 0.16, o), tint(WH, 1)); box(F, a - 0.03, a + 0.03, -0.2, cab(a), o - 0.03, o + 0.03, WH); box(F, a, b, 1, 1.06, o - 0.03, o + 0.03, WH); }
      for (const [a, e] of [[0, -9], [L, L + 9]]) plain.quad(F(a, cab(0), o), F(e, -1, o), F(e, -0.8, o), F(a, cab(0) + 0.2, o), tint(WH, 1));
    }
    for (const a of [0, L]) box(F, a - 0.3, a + 0.3, cab(0) - 0.2, cab(0) + 0.4, -w / 2, w / 2, WH);
  }
  // ---- 大白川大橋（建設中）：鋼の桁の上に床版。両端は橋台と、ふさいだ新しいトンネルの口 ----
  for (const [x0, z0, x1, z1, y, w] of D.newBridge || []) {
    const [L, F] = frame(x0, z0, x1, z1, y), ST = 0x7d8f93; box(F, -4, L + 4, -0.45, 0, -w / 2, w / 2, 0xcfccc2);
    for (const e of [-0.36, -0.12, 0.12, 0.36]) { box(F, -3, L + 3, -3.2, -0.45, e * w - 0.12, e * w + 0.12, ST); box(F, -3, L + 3, -3.35, -3.2, e * w - 0.45, e * w + 0.45, ST); }
    for (let a = 4; a < L; a += 7) box(F, a - 0.1, a + 0.1, -2.7, -0.9, -w * 0.36, w * 0.36, ST);
    for (const s of [-1, 1]) { box(F, -1, L + 1, 0, 0.35, s * w / 2 - 0.25, s * w / 2 + 0.05, 0xd8d5cb); for (let a = 0; a <= L; a += 2.5) box(F, a - 0.04, a + 0.04, 0.35, 1.3, s * w / 2 - 0.14, s * w / 2 - 0.06, 0xd6dbdc); box(F, 0, L, 1.22, 1.3, s * w / 2 - 0.14, s * w / 2 - 0.06, 0xd6dbdc); }
    for (const a of [12.5, L - 15]) { // 道のすぐ谷側の橋脚：2本の太い柱と、上の横桁（yas の写真）
      const p = F(a, 0, 0), d = ground(p[0], p[2]) - y - 3; box(F, a - 1.1, a + 1.1, -5.4, -3.35, -w / 2 - 0.3, w / 2 + 0.3, 0xcfcbc0); for (const s of [-1, 1]) box(F, a - 1, a + 1, d, -5.4, s * w * 0.3 - 1.1, s * w * 0.3 + 1.1, 0xc6c2b6);
    }
    for (const [a, s] of [[0, -1], [L, 1]]) { // 橋台と坑口。坑口は橋から山の側へ 7m
      box(F, Math.min(a + s * 3, a + s * 9), Math.max(a + s * 3, a + s * 9), -15, -0.1, -w / 2 - 0.4, w / 2 + 0.4, 0xc4c0b4);
      const f = a + s * 8, R = w / 2 - 0.4, n = 14, pt = (k, r) => [Math.cos(Math.PI * k / n) * r, 1.6 + Math.sin(Math.PI * k / n) * r * 0.95], q = (A) => plain.quad(...A.map(([o, b]) => F(f, b, o)), tint(0xc6c2b6, 1)), T = 9.4, X = w / 2 + 3.6;
      q([[-X, -4], [-R, -4], [-R, T], [-X, T]]); q([[R, -4], [X, -4], [X, T], [R, T]]); for (let k = 0; k < n; k++) { const [o1, b1] = pt(k, R), [o2, b2] = pt(k + 1, R); q([[o1, b1], [o2, b2], [o2, T], [o1, T]]); plain.tri(F(f + s * 1.5, 0, 0), F(f + s * 1.5, b1, o1), F(f + s * 1.5, b2, o2), tint(0x15161a, 1)); plain.quad(F(f, b1, o1), F(f, b2, o2), F(f + s * 1.5, b2, o2), F(f + s * 1.5, b1, o1), tint(0x8d8a80, 1)); }
      plain.quad(F(f + s * 1.5, 0, -R), F(f + s * 1.5, 0, R), F(f + s * 1.5, 1.7, R), F(f + s * 1.5, 1.7, -R), tint(0x15161a, 1)); box(F, Math.min(f, f + s * 9), Math.max(f, f + s * 9), T, T + 0.4, -X, X, 0x9d998d); for (const o of [-X, X]) plain.quad(F(f, -4, o), F(f + s * 9, -4, o), F(f + s * 9, T, o), F(f, T, o), tint(0xaeaa9e, 1));
      for (let o = -R + 0.4; o < R - 0.6; o += 1.5) box(F, a + s * 5 - 0.05, a + s * 5 + 0.05, 0.4, 1.05, o, o + 1.3, 0xe8822a); // 工事中の柵
    }
  }
  buildCrest(c, g, plain, box);
  if (wall.p.length) g.add(wall.mesh(new THREE.MeshLambertMaterial({ map: damTex(c.anisotropy || 8), vertexColors: true, ...DS })));
  if (plain.p.length) g.add(plain.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...DS })));
}

// ---- 奈川渡ダムの堤の上と両岸（yas の写真 2026年6月）：両側の歩道・鎖の柵・古いコンクリートの欄干、門形の塔、坑口の階段、吹付の斜面。寸法は [推] ----
// 歩道は当たり（道の端）の外側にあるので、車は歩道の縁石の所で止まる
export const WALK = 1.35; // 歩道の幅
function buildCrest(c, g, plain, box) {
  const D = c.data, L = D.look; if (!L || !L.tall) return;
  const low = c.lowDetail, at = (i, sd, o) => { const y = c.yawAt(i), rx = Math.cos(y) * sd, rz = -Math.sin(y) * sd, w = c.hw[i] + o, h = c.py[i] + c.cross(sd * c.hw[i], i); return (a, b, d) => [c.px[i] + rx * (w + a) - Math.sin(y) * d, h + b, c.pz[i] + rz * (w + a) - Math.cos(y) * d]; };
  for (const [a, b] of D.noPier || []) for (const sd of [-1, 1]) for (let i = a + 1; i <= b; i++) {
    const P = at(i - 1, sd, 0), Q = at(i, sd, 0), strip = (o0, y0, o1, y1, col, k = 1) => plain.quad(P(o0, y0, 0), Q(o0, y0, 0), Q(o1, y1, 0), P(o1, y1, 0), tint(col, k)), v = 0.94 + ((i * 7919) % 13) / 100, X = WALK;
    strip(0.02, 0, 0.05, 0.17, 0x8d8875, v); strip(0.05, 0.17, 0.24, 0.17, 0x99947f, v); strip(0.24, 0.16, X, 0.15, 0x6b6c6a, v);      // 縁石・歩道の舗装
    strip(X, 0.1, X + 0.03, 0.98, 0x7f7a6b, v); strip(X + 0.03, 0.98, X - 0.06, 1.0, 0x6f6b5d); strip(X - 0.06, 1.0, X - 0.04, 1.16, 0x8b8675, v); strip(X - 0.04, 1.16, X + 0.36, 1.16, 0x98937f, v); strip(X + 0.36, 1.16, X + 0.34, -1.3, 0x86816f, v); // 欄干：上に張り出した笠
    if (i % 2 === 0) { const F = at(i, sd, X); box((x, y, z) => F(x, y, z), -0.012, 0.02, 0.48, 0.78, -0.75, 0.75, 0xc9c8bf); }                       // 欄干の明るい板
    if ((i - a) % 2 === 1) { const F = at(i, sd, 0.15); box(F, -0.035, 0.035, 0.15, 0.82, -0.035, 0.035, 0x6f5a3c); box(F, -0.045, 0.045, 0.82, 0.98, -0.045, 0.045, 0xd68a22); // 鎖の柵の柱
      if (i > a + 2) { const G = at(i - 2, sd, 0.15), n = low ? 2 : 4, p = (u) => { const A = G(0, 0.86, 0), B = F(0, 0.86, 0); return A.map((q, k) => q + (B[k] - q) * u - (k === 1 ? 1.6 * u * (1 - u) : 0)); }; for (let k = 0; k < n; k++) { const s = p(k / n), e = p((k + 1) / n), up = (q) => [q[0], q[1] + 0.035, q[2]]; plain.quad(s, e, up(e), up(s), tint(0xb7b4aa, 1)); } } }
  }
  for (const [a, b] of D.noPier || []) for (const sd of [-1, 1]) for (const [i, s] of [[a, 1], [b, -1]]) box(at(i, sd, WALK), -0.12, 0.42, -1.3, 1.35, -0.3, 0.3, 0x98937f); // 欄干の端の柱
  // 門形の塔（堤の北の端、下流側）：4本の柱の上に箱、柱の間に斜めの階段
  for (const [x, z, yaw, hs, h, w, d, y] of L.gantry || []) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), F = (a, b, e) => [x + cs * a + sn * e, y + b, z - sn * a + cs * e], C = 0xc9c6ba, R = 0x9a6b45;
    for (const s of [-1, 1]) for (const t of [-1, 1]) { box(F, s * (w / 2 - 0.5) - 0.5, s * (w / 2 - 0.5) + 0.5, -4, 4, t * (d / 2 - 0.5) - 0.45, t * (d / 2 - 0.5) + 0.45, R); box(F, s * (w / 2 - 0.5) - 0.55, s * (w / 2 - 0.5) + 0.55, 4, hs, t * (d / 2 - 0.5) - 0.5, t * (d / 2 - 0.5) + 0.5, C); }
    box(F, -w / 2, w / 2, 3.6, 4.4, -d / 2, d / 2, C); box(F, -w / 2 - 0.25, w / 2 + 0.25, hs, h, -d / 2 - 0.25, d / 2 + 0.25, 0xd3d0c5); box(F, -w / 2, w / 2, h, h + 0.3, -d / 2, d / 2, 0x9a978b);
    for (const t of [-1, 1]) { plain.quad(F(-w / 2 + 1, 4.4, t * d * 0.2), F(-w / 2 + 2.2, 4.4, t * d * 0.2), F(w / 2 - 1, hs, t * d * 0.2), F(w / 2 - 2.2, hs, t * d * 0.2), tint(0xb4b1a6, 1)); for (const a of [-1.3, 1.3]) box(F, a - 0.5, a + 0.5, hs + 1.1, hs + 1.9, t * (d / 2 + 0.27) - 0.02, t * (d / 2 + 0.27) + 0.02, 0x3a3f42); }
  }
  // 坑口の両わきの階段と手すり、壁の上の通路 [点の番号, 向き 1/-1]
  for (const [i, out] of L.stairs || []) {
    const yw = c.yawAt(i) + (out > 0 ? 0 : Math.PI), cs = Math.cos(yw), sn = Math.sin(yw), F = (a, b, e) => [c.px[i] + a * cs + e * sn, c.py[i] + b, c.pz[i] - a * sn + e * cs], T = 8.4, X0 = 8.6, X1 = 19, n = 14, ST = 0xc3c8c9;
    for (const s of [-1, 1]) {
      const m = (a0, a1, b0, b1, e0, e1, col) => box(F, Math.min(s * a0, s * a1), Math.max(s * a0, s * a1), b0, b1, e0, e1, col), Y = (a) => T * (1 - (a - X0) / (X1 - X0));
      const foot = [F(s * 5.5, -1, 0.3), F(s * (X1 + 14), -1, 0.3), F(s * (X1 + 14), 3.6, 0), F(s * 5.5, T, 0)]; plain.quad(...(s > 0 ? foot : foot.reverse()), tint(0x8f8b7e, 1));           // 足もとの擁壁
      for (let k = 0; k < n; k++) { const a = X0 + (X1 - X0) * k / n, b = X0 + (X1 - X0) * (k + 1) / n; m(a, b, Y(b) - 0.5, Y(b) + 0.1, 0.3, 1.6, 0xaaa698); if (k % 2 === 0) for (const e of [0.35, 1.55]) m(a - 0.03, a + 0.03, Y(a), Y(a) + 1.05, e - 0.03, e + 0.03, ST); }
      for (const e of [0.35, 1.55]) for (const h of [0.6, 1.05]) plain.quad(F(s * X0, T + h, e), F(s * X1, h, e), F(s * X1, h + 0.06, e), F(s * X0, T + h + 0.06, e), tint(ST, 1));
      m(X1 + 0.5, X1 + 14, 3.6, 3.75, -0.4, 0.2, 0xaaa698);
    }
    box(F, -X0, X0, T - 0.3, T, 0, 1.6, 0xaaa698); for (const h of [0.5, 1.05]) box(F, -X0, X0, T + h, T + h + 0.06, 1.52, 1.58, ST); for (let a = -X0; a <= X0; a += X0 / 6) box(F, a - 0.03, a + 0.03, T, T + 1.05, 1.52, 1.58, ST);
  }
  // 吹付の斜面とロックボルト：円の中の急な地面に、2.5m のマスで沿わせる
  const shot = new Bag(), S = 2.5, W = [1, 1, 1];
  const Y = (x, z) => { const r = c.nearestRoad(x, z, null); let y = c.terrainRaw(x, z); if (r && r.kind === 2 && r.d < r.hw + 6) y = Math.max(y, r.y + 8.6); return [y, r]; };
  for (const [cx, cz, R] of L.shot || []) {
    const N = Math.ceil(R / S), M = new Map(), pt = (i, j) => { const k = i * 1000 + j; if (!M.has(k)) { const x = cx + i * S, z = cz + j * S, [y0, r] = Y(x, z), q = Math.hypot(i, j) * S / R / (0.8 + 0.2 * Math.sin(i * 0.9 + 1) * Math.cos(j * 0.7)), y = y0 + 0.35 - Math.max(0, q - 0.7) * 5, bad = r && (r.kind === 2 ? y < r.y + 7 : r.d < r.hw + 3.5 || y < r.y + 1.2); M.set(k, { p: [x, y, z], bad: bad || q > 1 }); } return M.get(k); };
    for (let i = -N; i < N; i++) for (let j = -N; j < N; j++) {
      const q = [pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j)]; if (q.some((v) => v.bad)) continue; const P = q.map((v) => v.p), ys = P.map((v) => v[1]), dh = Math.max(...ys) - Math.min(...ys); if (dh < 1.1 || dh > 14) continue;
      const U = P.map((v) => [(v[0] + v[2] * 0.6) / 6, v[1] / 6]), k = 0.86 + ((i * 31 + j * 17) % 7 + 7) % 7 * 0.022; shot.quad(...P, tint((i * 5 + j * 3) % 11 === 0 ? 0xb9b08c : 0xe6dfd0, k), ...U); if ((i + j) % 2) continue;
      const a = P[0], u = [P[3][0] - a[0], P[3][1] - a[1], P[3][2] - a[2]], w = [P[1][0] - a[0], P[1][1] - a[1], P[1][2] - a[2]], n = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]], l = Math.hypot(...n) || 1, m = [a[0] + n[0] / l * 0.2, a[1] + n[1] / l * 0.2, a[2] + n[2] / l * 0.2], e = 0.08;
      if (!low || i % 2 === 0) plain.quad(...[[-e, -e], [-e, e], [e, e], [e, -e]].map(([s, t]) => m.map((v, z) => v + u[z] * s + w[z] * t)), tint(0xe2e0d6, 1)); // ロックボルトの頭
    }
  }
  if (shot.p.length) { const m = shot.mesh(new THREE.MeshLambertMaterial({ map: shotTex(c.anisotropy || 8), vertexColors: true, flatShading: true, ...DS })); g.add(m); }
}
