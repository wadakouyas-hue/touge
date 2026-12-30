// 浅川ループライン（v0.159、yas の写真12枚 2026-12-30、data.asa・data.walk・data.island）：欄干、縁石つきの歩道、街路灯、門形の橋脚と桁、道の上を渡る橋、登坂車線、標識
// 見た目だけで、当たり判定はなし（歩道の外の柵だけは course.js barrier）。寸法と、写真に無い所の範囲は [推]
import * as THREE from 'three';
import { Bag, tint } from './usui.js';
import { retro } from './headbeam.js';

const DS = { side: THREE.DoubleSide }, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), SILVER = 0xb4b9ba, BROWN = 0x4c3b32, CONC = 0xaaa69c;
export function buildAsakawa(c, g) {
  const A = c.data.asa, S0 = c.s[c.startIdx], low = c.lowDetail, bag = new Bag(), thin = new Bag(), idx = (m) => c.idxAtS(S0 + m), at = (m, o, h = 0, flat) => { // 測点 m・中心から右へ o・路面から h の位置
    const s = S0 + m, i = c.idxAtS(s), y = c.yawAt(i), t = s - c.s[i], j = Math.min(c.n - 1, i + 1), k = clamp(t / 2, 0, 1), w = c.hw[i]; return [c.px[i] + Math.cos(y) * o - Math.sin(y) * t, c.py[i] + (c.py[j] - c.py[i]) * k + (flat ? 0 : c.cross(clamp(o, -w, w), i, k)) + h, c.pz[i] - Math.sin(y) * o - Math.cos(y) * t]; };
  const bar = (B, a, b, w, col, h = w) => { // 2点をつなぐ角材
    const k = tint(col, 1), d = tint(col, 0.8), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dz), v = l < 0.05 * Math.abs(dy), nx = v ? 1 : -dz / l, nz = v ? 0 : dx / l, uz = v ? 1 : 0, uy = v ? 0 : 1;
    const C = (p, s, t) => [p[0] + nx * s * w, p[1] + uy * t * h, p[2] + nz * s * w + uz * t * h];
    for (const [s0, t0, s1, t1, q] of [[-1, 1, 1, 1, k], [-1, -1, -1, 1, d], [1, 1, 1, -1, d], [1, -1, -1, -1, d]]) B.quad(C(a, s0, t0), C(b, s0, t0), C(b, s1, t1), C(a, s1, t1), q);
    for (const p of [a, b]) B.quad(C(p, -1, -1), C(p, 1, -1), C(p, 1, 1), C(p, -1, 1), d);
  };
  const post = (B, p, h, w, col, d = w) => bar(B, p, [p[0], p[1] + h, p[2]], w, col, d), W = (m) => c.hw[idx(m)];
  // ---- 橋の欄干（写真 06・09・10）と、歩道の外の柵（写真 03） ----
  const rails = (a, b, o, kind) => {
    const step = kind === 1 ? 2 : 2, col = kind === 2 ? BROWN : SILVER; let last = null;
    for (let k = 0, N = Math.round((b - a) / step); k <= N; k++) {
      const m = a + (b - a) * k / N, sg = Math.sign(o(m)), q = (h, out = 0) => at(m, o(m) + sg * out, h);
      if (kind === 1) { // 低い壁の上に、外へ曲がった銀の支柱・横棒・うすい板
        bar(thin, q(0.88, 0.05), q(1.12, 0.05), 0.05, col); bar(thin, q(1.12, 0.05), q(1.36, -0.06), 0.045, col);
        if (last) { bar(thin, last(1.36, -0.06), q(1.36, -0.06), 0.045, 0xc6caca, 0.035); const n = [last(0.92, 0.07), q(0.92, 0.07), q(1.28, 0), last(1.28, 0)]; thin.quad(...n, tint(0x8f979a, 1)); }
      } else {
        post(thin, q(0.05), 1.0, 0.055, col); if (last) for (const h of kind === 2 ? [0.35, 0.6, 0.85, 1.05] : low ? [0.4, 0.7, 1.0] : [0.32, 0.55, 0.78, 1.03]) bar(thin, last(h, -0.05), q(h, -0.05), h > 1 ? 0.05 : 0.03, col, h > 1 ? 0.04 : 0.032);
      }
      const f = m; last = (h, out) => at(f, o(f) + Math.sign(o(f)) * out, h);
    }
  };
  for (const [a, b, k] of A.bar) for (const s of [-1, 1]) rails(a, b, (m) => s * (W(m) + 0.28), k);
  for (const [a, b, sd, w] of A.fence) rails(a, b, (m) => (sd ? 1 : -1) * (W(m) + w), 0);
  // ---- 縁石と歩道（写真 02〜04）：明るい灰色の帯と、道との境の縁石 ----
  for (const [a, b, sd, w] of c.data.walk || []) { const s = sd ? 1 : -1; for (let m = a + 4; m < b - 5; m += 2) {
    const n = m + 2, e = (q, o, h) => at(q, s * (W(q) + o), h); bag.quad(e(m, 0.12, 0.05), e(n, 0.12, 0.05), e(n, w, 0.05), e(m, w, 0.05), tint(0x9d9c96, 1));
    bag.quad(e(m, 0.0, 0), e(n, 0.0, 0), e(n, 0.0, 0.13), e(m, 0.0, 0.13), tint(0xb6b2a6, 0.9)); bag.quad(e(m, 0.0, 0.13), e(n, 0.0, 0.13), e(n, 0.16, 0.13), e(m, 0.16, 0.13), tint(0xc2beb2, 1)); bag.quad(e(m, 0.16, 0.13), e(n, 0.16, 0.13), e(n, 0.16, 0.04), e(m, 0.16, 0.04), tint(0xb6b2a6, 0.8));
  } }
  // 橋の上の縁石
  for (const [a, b, k] of A.bar) if (k < 2 && b - a > 60) for (const s of [-1, 1]) for (let m = a; m < b - 1; m += 2) { const e = (q, o, h) => at(q, s * (W(q) + o), h); bag.quad(e(m, 0.02, 0), e(m + 2, 0.02, 0), e(m + 2, 0.02, 0.14), e(m, 0.02, 0.14), tint(0xb0aca0, 0.95)); }
  // ---- 待避所の中の草の島（写真 05） ----
  for (const [a, b, off, w] of A.isle || []) { const N = 14, P = (k, r, h) => { const t = k / N * Math.PI * 2; return at((a + b) / 2 + Math.cos(t) * (b - a) / 2 * r, off + Math.sign(off) * 0 + Math.sin(t) * w * r, h); }; for (let k = 0; k < N; k++) { bag.quad(P(k, 1.06, 0), P(k + 1, 1.06, 0), P(k + 1, 1, 0.18), P(k, 1, 0.18), tint(0xb9b5a9, 1)); bag.quad(P(k, 1, 0.18), P(k + 1, 1, 0.18), P(k + 1, 0.4, 0.42), P(k, 0.4, 0.42), tint(k % 2 ? 0x6f8a48 : 0x66803f, 1)); bag.tri(P(k, 0.4, 0.42), P(k + 1, 0.4, 0.42), P(0, 0, 0.5), tint(0x72904b, 1)); } }
  // ---- 橋の継ぎ目（写真 07）：鋼の帯 ----
  for (const s of A.joint) for (const [d, w, col] of [[-0.35, 0.16, 0xa7a7a2], [0, 0.17, 0x6b5a4c], [0.35, 0.16, 0xa7a7a2]]) { const h = W(s); for (let k = 0; k < 4; k++) { const o0 = -h + h * k / 2, o1 = o0 + h / 2; bag.quad(at(s + d - w, o0, 0.022), at(s + d - w, o1, 0.022), at(s + d + w, o1, 0.022), at(s + d + w, o0, 0.022), tint(col, 1)); } }
  // ---- 桁と、門形の橋脚（写真 06・07） ----
  for (const [a, b] of A.girder) for (let m = a; m < b - 1; m += 4) { const n = Math.min(b, m + 4), o = (q, s) => s * (W(q) - 0.9); for (const s of [-1, 1]) bag.quad(at(m, o(m, s), -1.2, 1), at(n, o(n, s), -1.2, 1), at(n, o(n, s) * 0.86, -2.7, 1), at(m, o(m, s) * 0.86, -2.7, 1), tint(0x9a9a92, 1)); bag.quad(at(m, -o(m, 1) * 0.86, -2.7, 1), at(n, -o(n, 1) * 0.86, -2.7, 1), at(n, o(n, 1) * 0.86, -2.7, 1), at(m, o(m, 1) * 0.86, -2.7, 1), tint(0x8b8b83, 1)); }
  for (const [lo, up] of A.portal) {
    const w = W(lo) + 1.9, top = c.py[idx(up)] - 2.7, y0 = c.py[idx(lo)]; let L = -w, R = w; { const i = idx(lo), y = c.yawAt(i), x = c.px[idx(up)] - c.px[i], z = c.pz[idx(up)] - c.pz[i], o = x * Math.cos(y) - z * Math.sin(y); L = Math.min(L, o - 4.5); R = Math.max(R, o + 4.5); }
    for (const o of [L, R]) { const p = at(lo, o, 0, 1), gy = Math.min(p[1], c.terrainRaw(p[0], p[2])) - 1; bar(bag, [p[0], gy, p[2]], [p[0], top - 1.7, p[2]], 0.95, CONC, 0.95); }
    const a = at(lo, L - 1.3, top - 0.95 - y0, 1), b = at(lo, R + 1.3, top - 0.95 - y0, 1); a[1] = b[1] = top - 0.9; bar(bag, a, b, 1.0, CONC, 0.9);
  }
  // ---- 街路灯（写真 04〜06・10）：灰色の柱と、道の上へのびる腕。夜は灯る ----
  const glow = [];
  for (const [a, b, sd, step] of A.lamp) for (let m = a; m <= b; m += step) { const s = sd ? 1 : -1, w = c.data.walk?.find(([p, q, k]) => k === sd && m >= p && m <= q), o = s * (W(m) + (w ? w[3] + 0.3 : 0.75) + Math.max(0, !w && c.apron?.[sd][idx(m)] || 0)), p = at(m, o, 0), y = Math.min(p[1], c.kind[idx(m)] === 1 ? p[1] : c.terrainRaw(p[0], p[2])) - 0.3; bar(thin, [p[0], y, p[2]], at(m, o, 8.2), 0.075, 0x9da3a4); bar(thin, at(m, o, 8.2), at(m, o - s * 2.0, 8.9), 0.045, 0x9da3a4); bar(thin, at(m, o - s * 1.9, 8.86), at(m, o - s * 2.6, 8.95), 0.13, 0x8f9596, 0.06); glow.push([...at(m, o - s * 2.25, 8.8), at(m, 0, 0)[1]]); }
  // ---- 道の上を渡るほかの橋：桁・低い壁・両側の橋台（写真 10 に近い形） ----
  for (const [m, w, H, L, R] of A.over) { const h = W(m), E = (d, o, y) => at(m + d, o, y, 1), hw = w / 2, a = -h - L, b = h + R;
    bar(bag, E(0, a, H + 0.45), E(0, b, H + 0.45), hw, CONC, 0.45); for (const d of [-hw + 0.1, hw - 0.1]) { bar(bag, E(d, a, H + 1.15), E(d, b, H + 1.15), 0.1, 0xb6b2a7, 0.25); for (let o = a; o < b; o += 2) post(thin, E(d, o, H + 1.3), 0.6, 0.03, SILVER); bar(thin, E(d, a, H + 1.9), E(d, b, H + 1.9), 0.035, SILVER); }
    for (const o of [-h - 2.6, h + 2.6]) bar(bag, E(-hw + 0.2, o, H / 2 - 0.5), E(hw - 0.2, o, H / 2 - 0.5), 0.55, 0x9f9b90, H / 2 + 0.5);
    for (const [o, e] of [[a, a - 5], [b, b + 5]]) { const p = E(0, e, 0), gy = c.terrainRaw(p[0], p[2]); bar(bag, E(0, o, H + 0.3), [p[0], Math.max(gy, c.py[idx(m)] + H * 0.6), p[2]], hw, 0x8b8f86, 0.5); } }
  // ---- 線：登坂車線（左に破線、中央線は右寄り、写真 11）と、右折の島 ----
  const lm = retro(new THREE.MeshBasicMaterial({ color: 0xf2f2ee, ...DS })), [ca, cb] = A.climb, m0 = (i) => c.s[i] - S0, k = (i) => clamp(Math.min(m0(i) - ca, cb - m0(i)) / 40, 0, 1), on = (i) => m0(i) >= ca && m0(i) <= cb;
  const line = (off, f) => c.ribbon((hw) => off(hw) - 0.075, (hw) => off(hw) + 0.075, 0.03, f); g.add(new THREE.Mesh(line((hw) => clamp((hw - 3.9) / 1.6, 0, 1) * 1.8, on), lm), new THREE.Mesh(line((hw) => -hw + 0.5 + clamp((hw - 3.9) / 1.6, 0, 1) * 3.2, (i) => on(i) && k(i) > 0.35 && Math.floor(c.s[i] / 4) % 3 !== 0), lm));
  if (A.hatch) { const [a, b] = A.hatch; for (let m = a + 8; m < b - 30; m += 3) { const w = 0.75 * Math.min(1, (m - a) / 25, (b - 24 - m) / 12); if (w > 0.1) bag.quad(at(m, -w, 0.03), at(m + 0.35, -w, 0.03), at(m + 1.35, w, 0.03), at(m + 1.0, w, 0.03), tint(0xe8e8e2, 1)); } }
  // ---- 標識 ----
  const sign = (w, h, draw, p, yaw, back = 0x9aa0a2, turn = 0) => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = Math.round(256 * h / w); draw(cv.getContext('2d'), cv.width, cv.height); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const e = new THREE.Mesh(new THREE.PlaneGeometry(w, h), retro(new THREE.MeshBasicMaterial({ map: t, color: 0xd8d8d8 }), 3)); e.position.set(p[0] + Math.sin(yaw) * 0.07, p[1], p[2] + Math.cos(yaw) * 0.07); e.rotation.set(0, yaw, turn, 'YXZ'); g.add(e); const cs = Math.cos(yaw), sn = Math.sin(yaw), ct = Math.cos(turn), st = Math.sin(turn), B = (a, b) => { const u = a * ct - b * st, v = a * st + b * ct; return [p[0] + cs * u, p[1] + v, p[2] - sn * u]; }; thin.quad(B(-w / 2, -h / 2), B(w / 2, -h / 2), B(w / 2, h / 2), B(-w / 2, h / 2), tint(back, 1)); };
  for (const [m, sd, t1, t2] of A.guide) { const s = sd ? 1 : -1, i = idx(m), o = s * (W(m) + 1.3), p = at(m, o, 0), y = c.yawAt(i), gy = Math.min(p[1], c.terrainRaw(p[0], p[2])) - 0.4; const big = !!t2, col = big ? 0x9aa0a2 : 0x57473b; bar(thin, [p[0], gy, p[2]], at(m, o, 6.2), 0.1, col); for (const h of big ? [5.2, 6.0] : [5.7]) bar(thin, at(m, o, h), at(m, o - s * 3.4, h), 0.05, col);
    sign(big ? 2.7 : 2.2, big ? 1.6 : 0.7, (q, w, h) => { q.fillStyle = big ? '#1d4f9c' : '#1b3f86'; q.fillRect(0, 0, w, h); q.strokeStyle = q.fillStyle = '#f4f5f6'; q.lineWidth = 4; q.strokeRect(5, 5, w - 10, h - 10); q.textAlign = 'center'; q.textBaseline = 'middle'; if (big) { q.font = 'bold 40px sans-serif'; q.fillText(t1, w * 0.6, h * 0.3); q.fillText(t2, w * 0.6, h * 0.72); q.lineWidth = 9; q.beginPath(); q.moveTo(w * 0.16, h * 0.84); q.lineTo(w * 0.16, h * 0.3); q.stroke(); q.beginPath(); q.moveTo(w * 0.16, h * 0.12); q.lineTo(w * 0.09, h * 0.34); q.lineTo(w * 0.23, h * 0.34); q.fill(); } else { q.font = 'bold 50px sans-serif'; q.fillText(t1, w / 2, h / 2 + 2); } }, at(m, o - s * 2.2, big ? 5.6 : 5.7), y, 0x9aa0a2); }
  for (const [m, sd, kind] of A.warn) { const s = sd ? 1 : -1, o = s * (W(m) + 1.2), p = at(m, o, 0); post(thin, [p[0], p[1] - 0.6, p[2]], 3.5, 0.035, 0xa4a9aa); const r = c.curv ? 0 : 0; sign(0.72, 0.72, (q, w, h) => { q.fillStyle = '#f2b51d'; q.fillRect(0, 0, w, h); q.strokeStyle = '#15161a'; q.lineWidth = 9; q.strokeRect(12, 12, w - 24, h - 24); q.translate(w / 2, h / 2); q.rotate(-Math.PI / 4); q.lineWidth = 22; q.lineCap = 'butt'; q.beginPath(); if (kind === 'tee') { q.moveTo(0, 74); q.lineTo(0, -26); q.moveTo(-66, -26); q.lineTo(66, -26); } else { q.moveTo(24, 74); q.bezierCurveTo(24, 10, 16, -24, -40, -44); } q.stroke(); }, at(m, o, 2.75), c.yawAt(idx(m)), 0x9aa0a2, Math.PI / 4); }
  // ---- カーブミラー（写真 08） ----
  for (const [m, sd] of A.mirror) { const s = sd ? 1 : -1, o = s * (W(m) + 1.0), p = at(m, o, 0), y = c.yawAt(idx(m)); post(thin, [p[0], p[1] - 0.6, p[2]], 3.6, 0.045, 0xd8772c); const q = at(m, o, 2.7), ring = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.09, 18).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xd8772c })), f = new THREE.Mesh(new THREE.CircleGeometry(0.38, 18), new THREE.MeshLambertMaterial({ color: 0xb9cad4 })); for (const [e, d] of [[ring, 0], [f, 0.055]]) { e.position.set(q[0] + Math.sin(y) * d, q[1], q[2] + Math.cos(y) * d); e.rotation.y = y; g.add(e); } }
  for (const [b, r] of [[bag, true], [thin, !low]]) if (b.p.length) { const m = b.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, ...DS })); m.receiveShadow = r; g.add(m); }
  c.hwyGlow = glow; // 夜の明かりは highway.js NightLights
}
