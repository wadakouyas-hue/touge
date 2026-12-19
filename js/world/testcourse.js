// 試験用コース（実在の道のデータが入るまでの仮）。山道風に、ヘアピンや大きな回り込みを入れている。
function hash(i) { i = (i ^ 61) ^ (i >>> 16); i = i + (i << 3); i = i ^ (i >>> 4); i = Math.imul(i, 0x27d4eb2d); i = i ^ (i >>> 15); return (i & 0xffff) / 0xffff; }
function noise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const h = (a, b) => hash(a * 73856093 ^ b * 19349663);
  const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
  return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy - 0.5;
}

export function makeTestCourse() {
  // [長さ m, 曲がる角度 度（右が正）]
  const segs = [
    [160, 0], [120, 55], [90, 0], [95, -85], [70, 0], [60, 170], [110, 0], [58, -168], [140, 0],
    [70, 40], [70, -45], [90, 0], [220, 250], [180, 0], [140, -60], [120, 0], [50, 90], [60, -30], [200, 0],
  ];
  const step = 2;
  const pts = [];
  let x = 0, z = 0, yaw = 0; // yaw: 進行方向。0 = -Z
  let s = 0;
  const elev = (s) => 0.055 * s + 6 * Math.sin(s / 160) + 3 * Math.sin(s / 57);
  pts.push([x, z, elev(0)]);
  for (const [len, deg] of segs) {
    const n = Math.round(len / step);
    const dYaw = (-deg * Math.PI / 180) / n; // 右曲がり = yaw 減少
    for (let k = 0; k < n; k++) {
      yaw += dYaw;
      x += -Math.sin(yaw) * step; z += -Math.cos(yaw) * step;
      s += step;
      pts.push([x, z, elev(s)]);
    }
  }
  // 地形の範囲
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (const p of pts) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
  const margin = 400, cell = 8;
  const x0 = Math.floor((minX - margin) / cell) * cell, z0 = Math.floor((minZ - margin) / cell) * cell;
  const nx = Math.ceil((maxX - minX + 2 * margin) / cell) + 1, nz = Math.ceil((maxZ - minZ + 2 * margin) / cell) + 1;
  const h = new Float32Array(nx * nz);
  // 粗い近傍探索で、最寄りの道路の高さを基準に山を作る
  const sub = pts.filter((_, i) => i % 5 === 0);
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const px = x0 + ix * cell, pz = z0 + iz * cell;
    let bd = 1e18, by = 0;
    for (const p of sub) { const d = (p[0] - px) ** 2 + (p[1] - pz) ** 2; if (d < bd) { bd = d; by = p[2]; } }
    const d = Math.sqrt(bd);
    const n = noise2(px * 0.006, pz * 0.006) * 60 + noise2(px * 0.02, pz * 0.02) * 14 + noise2(px * 0.07, pz * 0.07) * 3;
    h[iz * nx + ix] = by + d * 0.08 + n * Math.min(1, d / 120);
  }
  const N = pts.length;
  return {
    name: '試験コース（仮）', width: 6.5, pts, startIdx: 25, finishIdx: N - 30,
    terrain: { x0, z0, cell, nx, nz, h },
    attribution: '',
  };
}
