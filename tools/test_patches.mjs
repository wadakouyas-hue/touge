// 補修跡・目地が路面に沿っているか：各三角形の重心から真下の路面までのすき間を測る（mm、マイナスは埋まっている）
// 使い方: node tools/test_patches.mjs gunsai_b
import fs from 'fs';
import * as THREE from 'three';
const { Course } = await import('../js/world/course.js');
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: (t, k) => (k === 'createImageData' || k === 'getImageData' ? (...a) => ({ data: new Uint8ClampedArray(a.at(-1) * a.at(-2) * 4) }) : typeof k === 'string' ? (t[k] ?? (() => ({ addColorStop() {} }))) : undefined), set: (t, k, v) => ((t[k] = v), true) }), width: 0, height: 0 }) };
for (const f of process.argv.slice(2)) {
  const d = JSON.parse(fs.readFileSync(`data/${f}.json`)); d.terrain.h = Float32Array.from(d.terrain.h);
  const c = new Course(d); const g = c.withLap(() => c.buildRoadMesh());
  const roads = g.children.filter((m) => m.material === c.roadMat || (c.concMat && m.material === c.concMat));
  // 路面の三角形を 10m のマスに分けておく
  const G = new Map(), key = (x, z) => Math.floor(x / 10) * 100003 + Math.floor(z / 10);
  for (const m of roads) {
    const P = m.geometry.attributes.position, I = m.geometry.index;
    for (let i = 0; i < I.count; i += 3) {
      const t = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(P, I.getX(i + k)));
      const ks = new Set(); for (let x = Math.min(...t.map((v) => v.x)) - 0.1; ; x += 5) { const mx = Math.max(...t.map((v) => v.x)) + 0.1; for (let z = Math.min(...t.map((v) => v.z)) - 0.1; ; z += 5) { const mz = Math.max(...t.map((v) => v.z)) + 0.1; ks.add(key(Math.min(x, mx), Math.min(z, mz))); if (z >= mz) break; } if (x >= mx) break; }
      for (const k of ks) { if (!G.has(k)) G.set(k, []); G.get(k).push(t); }
    }
  }
  const P = c.patchMesh.geometry.attributes.position, I = c.patchMesh.geometry.index, gap = []; let miss = 0;
  const v = [0, 1, 2].map(() => new THREE.Vector3());
  for (let i = 0; i < I.count; i += 3) {
    v.forEach((q, k) => q.fromBufferAttribute(P, I.getX(i + k)));
    const x = (v[0].x + v[1].x + v[2].x) / 3, y = (v[0].y + v[1].y + v[2].y) / 3, z = (v[0].z + v[1].z + v[2].z) / 3;
    let best = null;
    for (const [a, b, e] of G.get(key(x, z)) || []) {
      const D = (b.z - e.z) * (a.x - e.x) + (e.x - b.x) * (a.z - e.z); if (Math.abs(D) < 1e-9) continue;
      const w1 = ((b.z - e.z) * (x - e.x) + (e.x - b.x) * (z - e.z)) / D, w2 = ((e.z - a.z) * (x - e.x) + (a.x - e.x) * (z - e.z)) / D, w3 = 1 - w1 - w2;
      if (w1 < -1e-4 || w2 < -1e-4 || w3 < -1e-4) continue;
      const g = (y - (w1 * a.y + w2 * b.y + w3 * e.y)) * 1000; if (best === null || Math.abs(g) < Math.abs(best)) best = g;
    }
    if (best === null) miss++; else gap.push(best);
  }
  gap.sort((a, b) => a - b);
  console.log(f, '三角形', gap.length, '最小', gap[0].toFixed(1), '中央', gap[gap.length >> 1].toFixed(1), '最大', gap.at(-1).toFixed(1), 'mm  埋まり', gap.filter((g) => g < 0).length, '路面が見つからない', miss);
}
