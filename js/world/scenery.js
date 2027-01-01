// 名所の景色（戸隠）：池・鳥居・石段・石燈籠・桟橋・ボート。位置は data の water / torii / steps / lantern / pier / boats
// （tools/course/togakushi_town.py が作る）。見た目だけで当たり判定はなし。形と大きさは [推]（中社の大鳥居の高さ 11m は公表値）
import * as THREE from 'three';
import { buildUsui } from './usui.js';
import { buildAzusa } from './azusa.js';
import { buildNorikura } from './norikura.js';
import { buildEcho } from './echo.js';
import { buildAsakawa } from './asakawa.js';
import { buildJizo } from './jizo.js';
import { buildR406 } from './r406.js';
import { buildShibu } from './shibu.js';

// 動かない部品をたくさん使う物を、材質ごとに1つの形にまとめる（描く回数を減らす）
export function bake(group) {
  const by = new Map(), out = new THREE.Group(), v = new THREE.Vector3();
  group.updateMatrixWorld(true);
  group.traverse((m) => {
    if (!m.isMesh) return;
    const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, a = q.attributes.position;
    if (!by.has(m.material)) by.set(m.material, []);
    const L = by.get(m.material);
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); L.push(v.x, v.y, v.z); }
  });
  for (const [mat, pos] of by) {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; out.add(m);
  }
  return out;
}

export function buildScenery(c) {
  const D = c.data, g = new THREE.Group();
  const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
  const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };

  // 池：平らな水面。空の色を映したような青緑
  if (D.water) {
    const mat = new THREE.MeshLambertMaterial({ color: 0x86b4c2, side: THREE.DoubleSide });
    for (const w of D.water) {
      const P = []; for (let i = 1; i + 1 < w.length; i += 2) P.push(new THREE.Vector2(w[i], w[i + 1]));
      const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(P)).rotateX(Math.PI / 2), mat);
      m.geometry.computeVertexNormals();
      const N = m.geometry.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, -1, 0); // 上から見えるのは面の裏側で、向きは描く時に反転される
      m.position.y = w[0]; m.receiveShadow = true; g.add(m);
    }
  }

  // 鳥居（明神鳥居の形）：柱2本、貫、額束、島木と笠木（端が少し反る）
  for (const [x, z, yaw, h, kind] of D.torii || []) {
    const t = new THREE.Group(), mat = lam(kind ? 0xa9a79f : h > 10 ? 0xb58f62 : 0x84694c), cap = lam(kind ? 0x9d9b94 : 0x4a3a2e);
    const W = h * 0.42, r = h * 0.042; // 柱の中心までの半分の幅、柱の太さ
    for (const s of [-1, 1]) {
      const p = mesh(new THREE.CylinderGeometry(r * 0.88, r, h * 0.9, 12), mat, s * W, h * 0.45, 0); p.rotation.z = s * 0.03; t.add(p);
      t.add(mesh(new THREE.CylinderGeometry(r * 1.35, r * 1.45, h * 0.05, 12), lam(0x8d8b85), s * (W + h * 0.013), h * 0.025, 0));
    }
    t.add(mesh(new THREE.BoxGeometry(W * 2.5, h * 0.055, r * 0.9), mat, 0, h * 0.72, 0));
    t.add(mesh(new THREE.BoxGeometry(r * 1.2, h * 0.14, r * 0.8), mat, 0, h * 0.81, 0));
    t.add(mesh(new THREE.BoxGeometry(W * 2.75, h * 0.055, r * 1.7), mat, 0, h * 0.905, 0));
    for (const s of [-1, 1]) { // 笠木：左右に分けて、外へ少し上がる
      const k = mesh(new THREE.BoxGeometry(W * 1.56, h * 0.05, r * 2.5), cap, s * W * 0.76, h * 0.965, 0); k.rotation.z = s * 0.045; t.add(k);
    }
    t.position.set(x, c.terrainRaw(x, z) - 0.15, z); t.rotation.y = yaw; g.add(t);
  }

  // 石段：地面に沿って段を並べる
  for (const [x0, z0, x1, z1, w] of D.steps || []) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 0.7), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-(x1 - x0), -(z1 - z0)));
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(w, 0.9, 0.72), lam(0x9b988f), n);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      const y = Math.round((c.terrainRaw(x, z) + 0.2) / 0.16) * 0.16;
      im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y - 0.45, z), q, one));
    }
    im.castShadow = im.receiveShadow = true; g.add(im);
  }

  // 石燈籠
  const st = lam(0x8f8d86);
  for (const [x, z] of D.lantern || []) {
    const t = new THREE.Group();
    t.add(mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.3, 6), st, 0, 0.15, 0), mesh(new THREE.CylinderGeometry(0.17, 0.2, 1.2, 8), st, 0, 0.9, 0),
      mesh(new THREE.CylinderGeometry(0.4, 0.25, 0.2, 6), st, 0, 1.6, 0), mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), lam(0xc9c2a4), 0, 1.9, 0),
      mesh(new THREE.ConeGeometry(0.62, 0.42, 6), st, 0, 2.3, 0));
    t.position.set(x, c.terrainRaw(x, z) - 0.05, z); g.add(t);
  }

  // 桟橋と、つないであるボート（スワンとパンダ。大座法師池のキャンプ場の貸しボート）
  for (const [x, z, dx, dz, len, y] of D.pier || []) {
    const t = new THREE.Group(), wood = lam(0x8a7355);
    t.add(mesh(new THREE.BoxGeometry(1.8, 0.14, len + 6), wood, 0, 0.55, -(len - 6) / 2));
    for (let k = 0; k <= len; k += 4) for (const s of [-0.8, 0.8]) t.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 6), wood, s, -0.4, -k));
    t.position.set(x, y, z); t.rotation.y = Math.atan2(-dx, -dz); g.add(t);
  }
  const white = lam(0xf2f1ec), black = lam(0x26272a), beak = lam(0xe08a2c), seat = lam(0x5c89a8);
  for (const [x, z, yaw, panda, y] of D.boats || []) {
    const b = new THREE.Group();
    b.add(mesh(new THREE.SphereGeometry(1, 10, 6).scale(0.85, 0.55, 1.5), white, 0, 0.25, 0), mesh(new THREE.BoxGeometry(1.0, 0.3, 1.0), seat, 0, 0.75, 0.2));
    b.add(mesh(new THREE.BoxGeometry(1.5, 0.08, 1.6), white, 0, 1.75, 0.25));
    for (const s of [-0.65, 0.65]) b.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 5), white, s, 1.2, 0.8));
    if (panda) {
      b.add(mesh(new THREE.SphereGeometry(0.48, 10, 8), white, 0, 1.25, -1.1));
      for (const s of [-1, 1]) b.add(mesh(new THREE.SphereGeometry(0.16, 8, 6), black, s * 0.36, 1.66, -1.05), mesh(new THREE.SphereGeometry(0.1, 8, 6), black, s * 0.18, 1.3, -1.54));
    } else {
      const neck = mesh(new THREE.CylinderGeometry(0.13, 0.2, 1.5, 8), white, 0, 1.2, -1.25); neck.rotation.x = 0.15; b.add(neck);
      b.add(mesh(new THREE.SphereGeometry(0.24, 8, 6), white, 0, 1.95, -1.42), mesh(new THREE.ConeGeometry(0.09, 0.35, 6).rotateX(-Math.PI / 2), beak, 0, 1.92, -1.76));
    }
    b.position.set(x, y, z); b.rotation.y = yaw; g.add(b);
  }
  buildKinasa(c, D, g, lam, mesh);
  buildNana(c, D, g, lam, mesh);
  buildSanada(c, D, g, lam, mesh);
  buildUsui(c, g);
  buildAzusa(c, g);
  buildShibu(c, g);
  buildNorikura(c, g); if (D.echo || c.spurs) buildEcho(c, g); if (D.asa) buildAsakawa(c, g); if (D.jizo) buildJizo(c, g); if (D.r406) buildR406(c, g);
  return g;
}

// 国道406号（tools/course/kinasa/town.py）：川と湖・ダム・グラウンド・学校や自治会館の窓・ガソリンスタンド・歩道橋。大きさと色の多くは [推]
function buildKinasa(c, D, g, lam, mesh) {
  const geoOf = (pos) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.computeVertexNormals(); return q; };
  const DS = { side: THREE.DoubleSide };
  // 上から見た多角形を三角形に分ける
  const tris = (xz) => { const P = xz.map(([x, z]) => new THREE.Vector2(x, z)); return THREE.ShapeUtils.triangulateShape(P, []); };
  if (D.river) {
    const pos = [];
    for (const w of D.river) {
      const P = []; for (let i = 0; i < w.length; i += 3) P.push([w[i], w[i + 2], w[i + 1]]);
      for (const t of tris(P)) { // どの三角形も上向きにそろえる
        const [a, b, e] = t.map((k) => P[k]), up = (b[1] - a[1]) * (e[0] - a[0]) - (b[0] - a[0]) * (e[1] - a[1]) > 0;
        for (const p of up ? [a, b, e] : [a, e, b]) pos.push(p[0], p[2], p[1]);
      }
    }
    const m = new THREE.Mesh(geoOf(pos), lam(0x6f9a98)); m.receiveShadow = true; g.add(m);
  }
  // ダム：上の線に沿って台形の断面をつなぐ。ゲートのある所は柱と青い板
  for (const [top, bot, w0, w1, line, gate] of D.dams || []) {
    const dg = new THREE.Group();
    const P = []; for (let i = 0; i < line.length; i += 2) P.push([line[i], line[i + 1]]);
    const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const L = cum[cum.length - 1], at = (t, off) => { // t = 0〜1、off = 下流側（東）へのずれ
      const s = t * L; let i = 0; while (i < P.length - 2 && cum[i + 1] < s) i++;
      const u = (s - cum[i]) / (cum[i + 1] - cum[i]), dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], q = Math.hypot(dx, dz);
      return [P[i][0] + dx * u + dz / q * off, P[i][1] + dz * u - dx / q * off, Math.atan2(dx, dz)];
    };
    const mat = lam(0xb4b0a6, DS), pos = [], N = 24, sec = (t) => { const a = at(t, -w0 / 2), b = at(t, w0 / 2), e = at(t, w1 - w0 / 2); return [[a[0], bot, a[1]], [a[0], top, a[1]], [b[0], top, b[1]], [e[0], bot, e[1]]]; };
    for (let k = 0; k < N; k++) { const A = sec(k / N), B = sec((k + 1) / N); for (let j = 0; j < 3; j++) pos.push(...A[j], ...A[j + 1], ...B[j + 1], ...A[j], ...B[j + 1], ...B[j]); }
    for (const t of [0, 1]) { const A = sec(t); pos.push(...A[0], ...A[1], ...A[2], ...A[0], ...A[2], ...A[3]); }
    const m = new THREE.Mesh(geoOf(pos), mat); m.castShadow = m.receiveShadow = true; dg.add(m);
    const [t0, t1, num, col] = gate, gm = lam(col, DS), h = Math.min(11, (top - bot) * 0.62);
    for (let k = 0; k <= num; k++) {
      const t = t0 + (t1 - t0) * k / num, [x, z, yaw] = at(t, w0 * 0.6);
      const p = mesh(new THREE.BoxGeometry(w0 * 1.9, h + 5, 1.8), mat, x, top + 5 - (h + 5) / 2, z); p.rotation.y = yaw; dg.add(p);
      if (k === num) continue;
      const [x1, z1, y1] = at(t + (t1 - t0) / num / 2, w0 * 0.95), gw = (t1 - t0) * L / num - 1.8;
      const q = mesh(new THREE.BoxGeometry(1, h * 0.7, gw), gm, x1, top - h * 0.45, z1); q.rotation.y = y1; dg.add(q);
      const r = mesh(new THREE.BoxGeometry(w0 * 0.7, 1, gw + 2), mat, x1, top + 4.6, z1); r.rotation.y = y1; dg.add(r);
    }
    for (let k = 0; k < N; k++) for (const off of [-w0 / 2, w0 / 2]) { // 上の通路の手すり
      const a = at(k / N, off), b = at((k + 1) / N, off), r = mesh(new THREE.BoxGeometry(0.2, 0.9, Math.hypot(b[0] - a[0], b[1] - a[1])), mat, (a[0] + b[0]) / 2, top + 0.45, (a[1] + b[1]) / 2);
      r.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]); dg.add(r);
    }
    g.add(bake(dg));
  }
  // グラウンドと走路：地面にそわせた面（4m ごとに区切る）
  const drape = (xz, color, up) => {
    const X = xz.map((p) => p[0]), Z = xz.map((p) => p[1]), pos = [], S = 3;
    const y = (x, z) => c.terrainRaw(x, z) + up;
    // マスごとに形を切り取る（ふちがぎざぎざにならないように）
    const cut = (P, k, v, sg) => { const o = []; P.forEach((a, n) => { const b = P[(n + 1) % P.length], da = (a[k] - v) * sg, db = (b[k] - v) * sg; if (da >= 0) o.push(a); if (da >= 0 !== db >= 0) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); return o; };
    for (let x = Math.min(...X); x < Math.max(...X); x += S) {
      const col = cut(cut(xz, 0, x, 1), 0, x + S, -1); if (col.length < 3) continue;
      for (let z = Math.min(...Z); z < Math.max(...Z); z += S) {
        const q = cut(cut(col, 1, z, 1), 1, z + S, -1); if (q.length < 3) continue;
        for (const t of tris(q)) {
          const [a, b, e] = t.map((k) => q[k]), w = (b[1] - a[1]) * (e[0] - a[0]) - (b[0] - a[0]) * (e[1] - a[1]); if (Math.abs(w) < 1e-6) continue;
          for (const p of w > 0 ? [a, b, e] : [a, e, b]) pos.push(p[0], y(...p), p[1]);
        }
      }
    }
    const m = new THREE.Mesh(geoOf(pos), lam(color)); m.receiveShadow = true; g.add(m);
  };
  const pairs = (a) => { const o = []; for (let i = 0; i + 1 < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
  for (const [col, ...q] of D.field || []) if (col >= 0) drape(pairs(q), col, 0.3);
  for (const [col, w, x0, z0, x1, z1] of D.track || []) { const L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L * w / 2, nz = (x1 - x0) / L * w / 2; drape([[x0 + nx, z0 + nz], [x1 + nx, z1 + nz], [x1 - nx, z1 - nz], [x0 - nx, z0 - nz]], col, 0.42); }
  // 学校・自治会館：壁を明るくして、階ごとに窓の帯を付ける
  const glass = [], walls = new Map(), roofs = new Map();
  for (const [bi, wc, rc] of D.facade || []) {
    const b = D.bld[bi], xz = pairs(b.slice(2)), hs = xz.map(([x, z]) => c.terrainRaw(x, z)), top = Math.max(...hs) + b[0], low = Math.min(...hs) - 0.5;
    if (!walls.has(wc)) walls.set(wc, []); if (!roofs.has(rc)) roofs.set(rc, []);
    let area = 0; xz.forEach(([x, z], i) => { const [p, q] = xz[(i + 1) % xz.length]; area += x * q - p * z; });
    const sg = area > 0 ? 1 : -1;
    const quad = (out, a, e, d, y0, y1, t0, t1) => {
      const dx = e[0] - a[0], dz = e[1] - a[1], L = Math.hypot(dx, dz), nx = dz / L * sg * d, nz = -dx / L * sg * d;
      const p = [a[0] + dx * t0 + nx, a[1] + dz * t0 + nz], q = [a[0] + dx * t1 + nx, a[1] + dz * t1 + nz];
      out.push(p[0], y0, p[1], q[0], y0, q[1], q[0], y1, q[1], p[0], y0, p[1], q[0], y1, q[1], p[0], y1, p[1]);
    };
    xz.forEach((a, i) => {
      const e = xz[(i + 1) % xz.length], L = Math.hypot(e[0] - a[0], e[1] - a[1]); if (L < 0.5) return;
      quad(walls.get(wc), a, e, 0.08, low, top + 0.5, 0, 1);
      const cnt = Math.floor((L - 1) / 4); if (cnt < 1) return;
      for (let y = top - 0.9; y - 1.7 > Math.max(...hs); y -= 3.5) for (let k = 0; k < cnt; k++) { const w = 1.55 / L, m = (k + 0.5) / cnt * (1 - 1 / L) + 0.5 / L; quad(glass, a, e, 0.16, y - 1.7, y, m - w, m + w); }
    });
    for (const t of tris(xz)) for (const k of t) roofs.get(rc).push(xz[k][0], top + 0.35, xz[k][1]);
  }
  for (const [col, p] of [...walls, ...roofs]) { const m = new THREE.Mesh(geoOf(p), lam(col, DS)); m.castShadow = m.receiveShadow = true; g.add(m); }
  if (glass.length) g.add(new THREE.Mesh(geoOf(glass), lam(0x54697a, DS)));
  // ガソリンスタンド：キャノピー・計量機・事務所・看板（会社の印は入れない）
  for (const [x, z, yaw, L, W, tight] of D.gasStand || []) { // tight = 道ぎわの狭い店（事務所は地図の建物を使う）
    const t = new THREE.Group(), wh = lam(0xf1f0ea), gr = lam(tight ? 0x2f6fb5 : 0x2f8a57), gy = lam(0x8f9192);
    t.add(mesh(new THREE.BoxGeometry(W + (tight ? 0.6 : 6), 0.16, L + (tight ? 5 : 8)), lam(0xb2b0a8), 0, 0.05, 0), mesh(new THREE.BoxGeometry(W, 0.7, L), wh, 0, 5.1, 0), mesh(new THREE.BoxGeometry(W + 0.12, 0.3, L + 0.12), gr, 0, 5.1, 0));
    for (const a of [-1, 1]) {
      t.add(mesh(new THREE.BoxGeometry(0.35, 4.8, 0.35), wh, -W * 0.2, 2.4, a * L * 0.3), mesh(new THREE.BoxGeometry(1.1, 0.25, 4), gy, -W * 0.2, 0.2, a * L * 0.22));
      for (const k of [-1, 1]) t.add(mesh(new THREE.BoxGeometry(0.6, 1.6, 0.9), wh, -W * 0.2, 1.1, a * L * 0.22 + k), mesh(new THREE.BoxGeometry(0.64, 0.4, 0.94), gr, -W * 0.2, 1.7, a * L * 0.22 + k));
    }
    // 事務所は道から遠い側（道は +x か -x のどちらか）
    const i = c.nearestRoad(x, z, null), away = i && ((c.px[i.i] - x) * Math.cos(yaw) - (c.pz[i.i] - z) * Math.sin(yaw)) > 0 ? -1 : 1;
    if (!tight) t.add(mesh(new THREE.BoxGeometry(5, 3.4, 9), wh, away * (W / 2 - 1.5), 1.7, 0), mesh(new THREE.BoxGeometry(0.1, 1.7, 7.4), lam(0x54697a), away * (W / 2 - 4.05), 1.6, 0));
    const sx = -away * (W / 2 + (tight ? -1 : 1.5)), sz = tight ? 1.5 : 2.5;
    t.add(mesh(new THREE.BoxGeometry(0.25, 6.5, 0.25), gy, sx, 3.25, L / 2 + sz), mesh(new THREE.BoxGeometry(1.8, 1.8, 0.3), gr, sx, 6.6, L / 2 + sz), mesh(new THREE.BoxGeometry(1.4, 0.5, 0.34), wh, sx, 6.6, L / 2 + sz));
    if (away > 0) t.children.forEach((m) => { if (m.position.x === -W * 0.2) m.position.x = -W * 0.2; }); else t.children.forEach((m) => { if (m.position.x === -W * 0.2) m.position.x = W * 0.2; });
    t.position.set(x, i ? c.py[i.i] - 0.1 : c.terrainRaw(x, z), z); t.rotation.y = yaw; g.add(bake(t));
  }
  // 横断歩道橋：橋げた・手すり・柱・両側の階段（下の空きは 4.8m）
  for (const i of D.footbridge || []) {
    const t = new THREE.Group(), mat = lam(0x9fb7a4), h = 4.9, X = c.hw[i] + 1.9;
    t.add(mesh(new THREE.BoxGeometry(X * 2 + 1.6, 0.6, 1.9), mat, 0, h + 0.3, 0));
    for (const s of [-1, 1]) {
      t.add(mesh(new THREE.BoxGeometry(X * 2 + 1.6, 1.1, 0.08), mat, 0, h + 1.15, s * 0.95), mesh(new THREE.CylinderGeometry(0.22, 0.22, h, 10), mat, s * X, h / 2, 0));
      const n = 14, z1 = s > 0 ? 1 : -1; // 階段は、左右で前後反対の向きにおりる
      for (let k = 0; k < n; k++) t.add(mesh(new THREE.BoxGeometry(1.5, 0.18, 0.46), mat, s * X, h + 0.4 - (k + 1) * h / n, z1 * (1.1 + k * 0.44)));
      for (const e of [-0.78, 0.78]) { const r = mesh(new THREE.BoxGeometry(0.06, 0.9, Math.hypot(n * 0.44, h)), mat, s * X + e, h / 2 + 0.85, z1 * (0.9 + n * 0.22)); r.rotation.x = z1 * Math.atan2(h, n * 0.44); t.add(r); }
    }
    t.position.set(c.px[i], c.py[i], c.pz[i]); t.rotation.y = c.yawAt(i); g.add(bake(t));
  }
}

// 善光寺〜七曲り（tools/course/nana/town.py）：一本松の切り株・団子屋・墓地・仏舎利塔。形と大きさの多くは [推]
function buildNana(c, D, g, lam, mesh) {
  // 一本松の切り株（高さ約1m、注連縄と御札。道の真ん中の中央分離帯）
  for (const [x, z, r, h] of D.posts || []) {
    const t = new THREE.Group(), R = c.nearestRoad(x, z, null), curb = lam(0xc9c5b8), bark = lam(0x5b4635), rope = lam(0xd9c793), paper = lam(0xf6f4ec, { side: THREE.DoubleSide }), yel = lam(0xe2b21f), blk = lam(0x26272a);
    const L = 3.2, sh = new THREE.Shape(); sh.absarc(0, L, 0.75, 0, Math.PI, false); sh.absarc(0, -L, 0.75, Math.PI, Math.PI * 2, false);
    t.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false, curveSegments: 8 }).rotateX(-Math.PI / 2), curb, 0, -0.18, 0));
    t.add(mesh(new THREE.CylinderGeometry(r * 0.88, r * 1.12, h, 11), bark, 0, h / 2, 0), mesh(new THREE.CylinderGeometry(r * 0.8, r * 0.8, 0.03, 11), lam(0xc4a273), 0, h + 0.01, 0));
    t.add(mesh(new THREE.TorusGeometry(r * 1.02, 0.05, 6, 14).rotateX(Math.PI / 2), rope, 0, h * 0.72, 0));
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283, q = mesh(new THREE.PlaneGeometry(0.12, 0.26), paper, Math.cos(a) * r * 1.13, h * 0.72 - 0.17, Math.sin(a) * r * 1.13); q.rotation.y = Math.PI / 2 - a; t.add(q); }
    for (const s of [-1, 1]) { // 分離帯の両端の黄色と黒の標識
      t.add(mesh(new THREE.BoxGeometry(0.5, 0.9, 0.08), yel, 0, 0.75, s * (L + 0.2)));
      for (const y of [0.5, 0.8, 1.1]) t.add(mesh(new THREE.BoxGeometry(0.52, 0.12, 0.1), blk, 0, y, s * (L + 0.2)));
    }
    t.position.set(x, R.y + c.cross(R.lat, R.i), z); t.rotation.y = c.yawAt(R.i); g.add(bake(t));
    // 坂の向きに合わせて傾ける
    const o = g.children[g.children.length - 1]; o.children.forEach((m) => { const p = m.geometry.attributes.position, sl = (c.py[R.i + 1] - c.py[R.i - 1]) / (c.s[R.i + 1] - c.s[R.i - 1]), y = c.yawAt(R.i), fx = -Math.sin(y), fz = -Math.cos(y); for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + ((p.getX(i) - x) * fx + (p.getZ(i) - z) * fz) * sl); m.geometry.computeVertexNormals(); });
  }
  // 団子屋：道に向いた軒先のひさし・のれん・縁台・「だんご」の看板とのぼり（店の名前や印は入れない）
  for (const [x, z, yaw, w, fx, fz] of D.dango || []) {
    const t = new THREE.Group(), wood = lam(0x6b4b34), red = lam(0xa8332c), y0 = c.terrainRaw(x, z);
    const txt = (s, bg, fg, W, H, vert) => { const cv = document.createElement('canvas'); cv.width = vert ? 128 : 512; cv.height = vert ? 512 : 128; const k = cv.getContext('2d'); k.fillStyle = bg; k.fillRect(0, 0, cv.width, cv.height); k.fillStyle = fg; k.font = 'bold 104px "Hiragino Mincho ProN", serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; [...s].forEach((ch, i) => (vert ? k.fillText(ch, 64, (i + 0.5) * 512 / s.length) : k.fillText(ch, (i + 0.5) * 512 / s.length, 68))); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshLambertMaterial({ map: tx, side: THREE.DoubleSide })); m.castShadow = true; return m; };
    t.add(mesh(new THREE.BoxGeometry(w, 0.12, 1.5), wood, 0, 2.75, -0.75), mesh(new THREE.BoxGeometry(w * 0.7, 2.4, 0.1), lam(0x8a6a48), 0, 1.2, -0.08), mesh(new THREE.BoxGeometry(2.4, 0.4, 0.6), wood, w * 0.25, 0.3, -1.1), mesh(new THREE.BoxGeometry(2.4, 0.06, 0.62), red, w * 0.25, 0.53, -1.1));
    const out = new THREE.Group(); out.add(bake(t));
    const board = txt('だんご', '#e9d9b4', '#3a2418', 3.6, 0.9); board.position.set(0, 3.4, -0.35); board.rotation.y = Math.PI; out.add(board);
    const nor = txt('だんご', '#7c2f2a', '#f4eee0', 3.2, 0.8); nor.position.set(-w * 0.12, 2.25, -0.2); nor.rotation.y = Math.PI; out.add(nor);
    out.position.set(x, y0, z); out.rotation.y = yaw; g.add(out);
    for (const s of [0, 1, 2]) { // 道ぎわののぼり
      const px = fx + Math.cos(yaw) * (s - 1) * 2.2, pz = fz - Math.sin(yaw) * (s - 1) * 2.2, q = new THREE.Group(), f = txt('だんご', '#b8372e', '#ffffff', 0.5, 1.9, true); f.position.set(0.28, 1.65, 0);
      q.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.7, 5), lam(0xe8e8e8), 0, 1.35, 0), f); q.position.set(px, c.terrainRaw(px, pz), pz); const R = c.nearestRoad(px, pz, null); q.rotation.y = R ? c.yawAt(R.i) : yaw; g.add(q);
    }
  }
  // 墓地（雲上殿の下の大きな墓地）：地面の色と、並んだ墓石
  if (D.graves) {
    const L = [];
    for (const w of D.graves) {
      const X = w.filter((_, i) => i % 2 === 0), Z = w.filter((_, i) => i % 2 === 1), ins = (x, z) => { let r = false; for (let i = 0, j = X.length - 1; i < X.length; j = i++) if ((Z[i] > z) !== (Z[j] > z) && x < (X[j] - X[i]) * (z - Z[i]) / (Z[j] - Z[i]) + X[i]) r = !r; return r; };
      for (let x = Math.min(...X), k = 0; x < Math.max(...X); x += 2.4, k++) for (let z = Math.min(...Z); z < Math.max(...Z); z += 3.2) if (k % 9 !== 4 && ins(x, z)) { const R = c.nearestRoad(x, z, null); if (!R || R.d > R.hw + 2.5) L.push([x, z]); }
    }
    const base = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.5, 1.7), lam(0x9c9b96), L.length), st = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 1.3, 0.55), lam(0x74777b), L.length), m4 = new THREE.Matrix4();
    L.forEach(([x, z], i) => { const y = c.terrainRaw(x, z); base.setMatrixAt(i, m4.makeTranslation(x, y + 0.15, z)); st.setMatrixAt(i, m4.makeTranslation(x, y + 1.0, z)); });
    base.receiveShadow = st.receiveShadow = st.castShadow = true; g.add(base, st);
  }
  // 白い仏塔（墓地の下の丸い塔）
  for (const [x, z] of D.stupa || []) {
    const t = new THREE.Group(), wh = lam(0xefeee8);
    t.add(mesh(new THREE.CylinderGeometry(3.2, 3.4, 1.4, 16), wh, 0, 0.6, 0), mesh(new THREE.SphereGeometry(2.6, 16, 8, 0, 6.2832, 0, 1.571), wh, 0, 1.3, 0), mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), wh, 0, 4.1, 0), mesh(new THREE.ConeGeometry(0.35, 2.4, 8), lam(0xc9a13c), 0, 5.6, 0));
    t.position.set(x, c.terrainRaw(x, z), z); g.add(bake(t));
  }
}

// 真田線 地蔵峠（tools/course/sanada/town.py）：信号・横断歩道・待避所・公衆トイレと小屋・車や丸太などの箱。形と大きさの多くは [推]
function buildSanada(c, D, g, lam, mesh) {
  const S0 = c.s[c.startIdx], mats = new Map(), M = (col) => { if (!mats.has(col)) mats.set(col, lam(col, { side: THREE.DoubleSide })); return mats.get(col); };
  const all = new THREE.Group();
  // 横長の信号機：運転する人から見て左から青・黄・赤。柱は道の左、腕が車線の上へのびる（data.signals = [x, z, 向かってくる車の進む向き, 腕の長さ, 色]）
  for (const [x, z, yaw, arm, col] of D.signals || []) {
    const t = new THREE.Group(), R = c.nearestRoad(x, z, null), gy = M(0xb9bcbd), blk = M(0x1c1e20);
    t.add(mesh(new THREE.CylinderGeometry(0.11, 0.14, 6.4, 8), gy, 0, 3.2, 0), mesh(new THREE.CylinderGeometry(0.06, 0.06, arm + 0.6, 6).rotateZ(Math.PI / 2), gy, arm / 2, 5.95, 0));
    t.add(mesh(new THREE.BoxGeometry(1.3, 0.42, 0.2), M(0xd6d8d8), arm, 5.5, 0));
    ['g', 'y', 'r'].forEach((k, i) => {
      const on = k === col, hue = { g: 0x1fd8a8, y: 0xe8b62a, r: 0xe8402c }[k];
      const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.15, 14), on ? new THREE.MeshBasicMaterial({ color: hue }) : blk); lamp.position.set(arm - 0.4 + i * 0.4, 5.5, 0.115);
      const hood = mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.26, 10, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), gy, arm - 0.4 + i * 0.4, 5.52, 0.22);
      t.add(lamp, hood);
    });
    t.position.set(x, R ? R.y - 0.1 : c.terrainRaw(x, z), z); t.rotation.y = yaw; g.add(t);
  }
  // 路面の白線：横断歩道（data.zebra = 測点）と停止線（[測点, 左 -1／右 1]）
  const paint = [], put = (s, lat, w, len) => {
    const q = [[s, lat - w / 2], [s, lat + w / 2], [s + len, lat + w / 2], [s + len, lat - w / 2]].map(([a, b]) => { const p = c.roadPoint(S0 + a, b).pos; return [p.x, p.y + 0.02, p.z]; });
    for (const k of [0, 1, 2, 0, 2, 3]) paint.push(...q[k]);
  };
  for (const s of D.zebra || []) { const h = c.hw[c.idxAtS(S0 + s)] - 0.5; for (let v = -h + 0.3; v < h; v += 0.9) put(s, v, 0.45, 3); }
  for (const [s, sd] of D.stops || []) { const h = c.hw[c.idxAtS(S0 + s)]; put(s, sd * h / 2, h - 0.6, 0.45); }
  // 待避所：道の左側の舗装。道の縁から外へ w m、地面にそわせる（data.lot = [始まり, 終わり, 幅]）
  for (const [a, b, w] of D.lot || []) {
    const pos = [], i0 = c.idxAtS(S0 + a), i1 = c.idxAtS(S0 + b), at = (i, off, up) => {
      const y = c.yawAt(i), rx = Math.cos(y), rz = -Math.sin(y), x = c.px[i] - rx * (c.hw[i] + off), z = c.pz[i] - rz * (c.hw[i] + off);
      return [x, off < 0.1 ? c.py[i] + c.cross(-c.hw[i], i) + up : Math.max(c.terrainRaw(x, z), off < 2.5 ? c.ground(x, z).h : -1e9) + 0.05 + up, z];
    };
    const fade = (i) => w * Math.min(1, (i - i0) / 5, (i1 - i) / 5);
    const strip = (out, i, u0, u1, up) => { const p = [at(i, u0(i), up), at(i, u1(i), up), at(i + 1, u1(i + 1), up), at(i + 1, u0(i + 1), up)]; for (const k of [0, 2, 1, 0, 3, 2]) out.push(...p[k]); };
    const N = 7; for (let i = i0; i < i1; i++) for (let k = 0; k < N; k++) strip(pos, i, (j) => fade(j) * k / N, (j) => fade(j) * (k + 1) / N, 0);
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.computeVertexNormals();
    const m = new THREE.Mesh(G, M(0x77787a)); m.receiveShadow = true; g.add(m);
    for (let i = i0 + 8; i < i1 - 8; i += 1) if ((i - i0) % 2 === 0) for (let k = 0; k < 4; k++) { // 駐車の区切り線（約 4m ごと、奥の側）
      const p0 = at(i, w * (0.58 + k * 0.1), 0.02), p1 = at(i, w * (0.58 + (k + 1) * 0.1), 0.02), y = c.yawAt(i), fx = -Math.sin(y) * 0.06, fz = -Math.cos(y) * 0.06;
      const q = [[p0[0] - fx, p0[1], p0[2] - fz], [p1[0] - fx, p1[1], p1[2] - fz], [p1[0] + fx, p1[1], p1[2] + fz], [p0[0] + fx, p0[1], p0[2] + fz]];
      for (const j of [0, 1, 2, 0, 2, 3]) paint.push(...q[j]);
    }
  }
  if (paint.length) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(paint, 3)); const N = new Float32Array(paint.length); for (let i = 1; i < N.length; i += 3) N[i] = 1; G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); const m = new THREE.Mesh(G, new THREE.MeshLambertMaterial({ color: 0xe9e9e4, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; g.add(m); }
  const board = (s, bg, fg, W, H) => {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * H / W); const k = cv.getContext('2d');
    k.fillStyle = bg; k.fillRect(0, 0, cv.width, cv.height); k.fillStyle = fg; k.textAlign = 'center'; k.textBaseline = 'middle';
    k.font = `bold ${Math.min(cv.height * 0.66, 470 / s.length)}px sans-serif`; k.fillText(s, 256, cv.height / 2 + 4);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    return new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshLambertMaterial({ map: tx }));
  };
  // 小屋：切妻屋根（棟は長い向き）。正面は -Z
  for (const [x, z, yaw, w, d, h, wc, rc, kind] of D.hut || []) {
    const t = new THREE.Group(), y = Math.min(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => c.terrainRaw(x + a * w / 2, z + b * d / 2))), top = Math.max(c.terrainRaw(x, z), y) - y;
    const along = w > d, L = Math.max(w, d) + 0.9, B = Math.min(w, d) / 2 + 0.5, rise = Math.min(w, d) * 0.22, H = h + top;
    t.add(mesh(new THREE.BoxGeometry(w, H, d), M(wc), 0, H / 2, 0));
    const sh = new THREE.Shape([new THREE.Vector2(-B, 0), new THREE.Vector2(B, 0), new THREE.Vector2(0, rise + 0.15)]), rf = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }).translate(0, 0, -L / 2);
    if (along) rf.rotateY(Math.PI / 2);
    t.add(mesh(rf, M(rc), 0, H, 0));
    const dark = M(0x3f4a52);
    if (kind === 1) { // 公衆トイレ：入口2つ
      for (const s of [-1, 1]) t.add(mesh(new THREE.BoxGeometry(1.1, 2.1, 0.08), dark, s * w * 0.25, top + 1.05, -d / 2 - 0.02));
      const b1 = board('公衆トイレ', '#2c6fa8', '#ffffff', 2.2, 0.5); b1.position.set(0, top + 2.5, -d / 2 - 0.05); b1.rotation.y = Math.PI; const o = new THREE.Group(); o.add(b1); o.position.set(x, y, z); o.rotation.y = yaw; g.add(o);
    } else for (const s of [-1, 1]) { t.add(mesh(new THREE.BoxGeometry(w * 0.7, 1.1, d + 0.06), dark, 0, top + 1.55, 0)); if (s > 0) t.add(mesh(new THREE.BoxGeometry(w + 0.06, 1.1, d * 0.6), dark, 0, top + 1.55, 0)); }
    if (kind === 2) { const b2 = board('食堂', '#f3efe2', '#a8332c', 3.6, 1.1); b2.position.set(w / 2 + 0.1, top + 3.3, d * 0.2); b2.rotation.y = Math.PI / 2; const o = new THREE.Group(); o.add(b2); o.position.set(x, y, z); o.rotation.y = yaw; g.add(o); }
    t.position.set(x, y, z); t.rotation.y = yaw; all.add(t);
  }
  for (const [col, x, z, w, h, d, yaw] of D.boxes || []) { const m = mesh(new THREE.BoxGeometry(w, h + 0.6, d), M(col), x, (c.apron ? Math.max(c.terrainRaw(x, z), c.heightAt(x, z, null).h) : c.terrainRaw(x, z)) + h / 2 - 0.05, z); m.rotation.y = yaw; all.add(m); }
  for (const [x, z, yaw] of D.bench || []) {
    const t = new THREE.Group(), wd = M(0x8a6a48);
    t.add(mesh(new THREE.BoxGeometry(1.8, 0.08, 0.45), wd, 0, 0.45, 0), mesh(new THREE.BoxGeometry(1.8, 0.4, 0.06), wd, 0, 0.8, 0.22));
    for (const s of [-0.7, 0.7]) t.add(mesh(new THREE.BoxGeometry(0.1, 0.6, 0.4), M(0x9c9a94), s, 0.15, 0));
    t.position.set(x, c.terrainRaw(x, z), z); t.rotation.y = yaw; all.add(t);
  }
  for (const [x, z, yaw, name = '新六文峠'] of D.passSign || []) { // 峠や高原の名前の看板
    const t = new THREE.Group(), y = c.terrainRaw(x, z), b = board(name, '#5b3f2a', '#f4ecd8', 3.4, 0.95); b.rotation.y = Math.PI; b.position.set(0, 1.9, -0.07);
    for (const s of [-1.4, 1.4]) all.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 7), M(0x4d3524), x + Math.cos(yaw) * s, y + 1.2, z - Math.sin(yaw) * s));
    t.add(mesh(new THREE.BoxGeometry(3.5, 1.05, 0.1), M(0x4d3524), 0, 1.9, 0), b); if (name !== '新六文峠') { const b2 = b.clone(); b2.rotation.set(0, 0, 0); b2.position.z = 0.07; t.add(b2); } t.position.set(x, y, z); t.rotation.y = yaw; g.add(t);
  }
  // ---- ビーナスライン（tools/course/venus/town.py）。形と大きさは [推] ----
  if (D.dome) { // 車山の頂上の気象レーダー：四角い塔の上に白い丸いドーム
    const [x, z] = D.dome, y = c.terrainRaw(x, z), t = new THREE.Group();
    t.add(mesh(new THREE.BoxGeometry(9, 9, 9), M(0xe4e3dd), 0, 4, 0), mesh(new THREE.BoxGeometry(10.2, 0.6, 10.2), M(0xc9c9c4), 0, 8.6, 0), mesh(new THREE.IcosahedronGeometry(4.2, 2), M(0xf6f7f7), 0, 12.2, 0), mesh(new THREE.BoxGeometry(7, 3.2, 6), M(0xdad8d0), -7, 1.4, 0));
    t.position.set(x, y, z); all.add(t);
  }
  for (const [x0, z0, x1, z1] of D.lift || []) { // リフト：柱（T字）と2本の索、いす
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / 55)), yaw = Math.atan2(-(x1 - x0), -(z1 - z0)), rx = Math.cos(yaw), rz = -Math.sin(yaw), gy = M(0x8d979c), top = [];
    for (let k = 0; k <= n; k++) {
      const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n, y = c.terrainRaw(x, z), a = mesh(new THREE.BoxGeometry(5, 0.3, 0.4), gy, x, y + 8, z); a.rotation.y = yaw;
      all.add(mesh(new THREE.CylinderGeometry(0.22, 0.32, 8.6, 7), gy, x, y + 4, z), a); top.push([x, y + 8.2, z]);
    }
    for (let k = 0; k < n; k++) for (const s of [-2.3, 2.3]) {
      const a = new THREE.Vector3(top[k][0] + rx * s, top[k][1], top[k][2] + rz * s), b = new THREE.Vector3(top[k + 1][0] + rx * s, top[k + 1][1], top[k + 1][2] + rz * s), len = a.distanceTo(b);
      const w = mesh(new THREE.BoxGeometry(0.06, 0.06, len), M(0x3b4043)); w.position.copy(a).add(b).multiplyScalar(0.5); w.lookAt(b); all.add(w);
      for (const u of [0.2, 0.5, 0.8]) { const p = a.clone().lerp(b, u), h = mesh(new THREE.BoxGeometry(1.9, 0.5, 0.5), M(0x3f6f9a), p.x, p.y - 2.6, p.z); h.rotation.y = yaw; all.add(h, mesh(new THREE.BoxGeometry(0.06, 2.4, 0.06), gy, p.x, p.y - 1.2, p.z)); }
    }
  }
  if (D.bell) { // 霧鐘塔：アーチ形の塔と鐘
    const [x, z, yaw] = D.bell, t = new THREE.Group(), st = M(0xb9b0a0);
    for (const s of [-1, 1]) t.add(mesh(new THREE.BoxGeometry(0.9, 4.6, 1.3), st, s * 1.5, 2, 0));
    t.add(mesh(new THREE.TorusGeometry(1.5, 0.5, 6, 12, Math.PI).scale(1, 1, 1.3), st, 0, 4.2, 0), mesh(new THREE.CylinderGeometry(0.2, 0.42, 0.7, 10), M(0x6d5a35), 0, 4.4, 0), mesh(new THREE.CylinderGeometry(3, 3.2, 0.5, 10), M(0x9d968a), 0, 0, 0));
    t.position.set(x, c.terrainRaw(x, z), z); t.rotation.y = yaw; all.add(t);
  }
  if (D.tower) { // 池の平ホテルの前の白い塔
    const [x, z] = D.tower, y = c.terrainRaw(x, z);
    all.add(mesh(new THREE.CylinderGeometry(4, 4.2, 0.7, 14), M(0x9aa58a), x, y + 0.2, z), mesh(new THREE.BoxGeometry(1.5, 9, 1.5), M(0xf1f0ea), x, y + 4.8, z), mesh(new THREE.BoxGeometry(1.8, 0.4, 1.8), M(0xd7d5cd), x, y + 7.2, z), mesh(new THREE.ConeGeometry(1.15, 1.8, 4).rotateY(Math.PI / 4), M(0xe6e4dc), x, y + 10.1, z));
  }
  if (all.children.length) g.add(bake(all));
}
