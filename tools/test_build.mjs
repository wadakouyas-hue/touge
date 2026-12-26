// 3つのコースの見た目を作る時間と、木・建物の数（node で three を使って組み立てるだけ）
import fs from 'fs';
import * as THREE from 'three';
const { Course } = await import('../js/world/course.js');
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: (t, k) => (k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : typeof k === 'string' ? (t[k] ?? (() => ({ addColorStop() {} }))) : undefined), set: (t, k, v) => ((t[k] = v), true) }), width: 0, height: 0 }) };
for (const f of ['course', 'togakushi', 'kinasa', 'usui', 'azusa', 'shibu', 'zenkoji']) {
  const d = JSON.parse(fs.readFileSync(`data/${f}.json`)); d.terrain.h = Float32Array.from(d.terrain.h); d.isReal = true;
  const c = new Course(d); const t0 = Date.now();
  try { c.buildMeshes(new THREE.Scene()); } catch (e) { console.log('err', e.message); }
  console.log(f, 'build ms', Date.now() - t0, 'trees', c.treeCount, 'bld', (d.bld || []).length, 'side', (d.side || []).length, 'loop', c.loop);
}
