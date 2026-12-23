// 道ばたの物：ガードレール、視線誘導標、標識、トンネル照明、擁壁、電柱と電線、路面の模様
// スピード感を出すための見た目。物理（車の動き）は変えない。ただしガードレールと擁壁には当たる（course.barrier）。
// 置き方はすべてコースの形と元の地形から自動で決める（同じコースなら毎回同じ）。
import * as THREE from 'three';

const LEFT = 0, RIGHT = 1;
function h32(i) { i = (i ^ 61) ^ (i >>> 16); i = i + (i << 3); i = i ^ (i >>> 4); i = Math.imul(i, 0x27d4eb2d); i = i ^ (i >>> 15); return (i >>> 0) / 4294967295; }

// ---------- どこに何を置くか ----------
export function planRoadside(c) {
  const n = c.n;
  c.rail = [new Uint8Array(n), new Uint8Array(n)];
  c.wallH = [new Float32Array(n), new Float32Array(n)];
  c.fence = [new Uint8Array(n), new Uint8Array(n)]; // 群サイの金網フェンス
  const rawRail = [new Uint8Array(n), new Uint8Array(n)], rawWall = [new Float32Array(n), new Float32Array(n)];
  for (let i = 1; i < n - 1; i++) {
    if (c.kind[i] !== 0 || c.shed[i]) continue;
    const dx = c.px[i + 1] - c.px[i - 1], dz = c.pz[i + 1] - c.pz[i - 1], L = Math.hypot(dx, dz) || 1;
    const rx = -dz / L, rz = dx / L;
    const k = c.curv ? c.curv[i] : 0, R = 1 / Math.max(1e-4, Math.abs(k));
    for (const side of [LEFT, RIGHT]) {
      const sg = side === LEFT ? -1 : 1;
      const e = c.hw[i] + c.shoulder;
      const h3 = c.terrainRawFrom(c.T0, c.px[i] + rx * sg * (e + 3), c.pz[i] + rz * sg * (e + 3));
      const h8 = c.terrainRawFrom(c.T0, c.px[i] + rx * sg * (e + 8), c.pz[i] + rz * sg * (e + 8));
      const rise = Math.max(h3, h8) - c.py[i], drop = c.py[i] - Math.min(h3, h8);
      const outside = (k > 0 && side === LEFT) || (k < 0 && side === RIGHT);
      if (c.circuit) { if (drop > 4 || (outside && R < 60 && drop > 1.5)) rawRail[side][i] = 1; else if (drop > 1.2 || (outside && R < 80)) c.fence[side][i] = 1; } // 群サイ：谷側とカーブの外側に金網 [推]、ガードレールは少なめ、山側は擁壁でなく草の斜面
      else if (drop > 2.2 || (outside && R < 90 && drop > 0.3)) rawRail[side][i] = 1;
      else if (rise > 2.5) rawWall[side][i] = Math.max(1.2, Math.min(5, rise * 0.6));
    }
  }
  // 石段・参道の入口（data.steps と data.clear の始まり）は、擁壁やガードレールでふさがない
  const gate = [...(c.data.steps || []), ...(c.data.clear || [])].map((q) => [q[0], q[1]]);
  const atGate = (i) => gate.some(([x, z]) => Math.hypot(c.px[i] - x, c.pz[i] - z) < c.hw[i] + 6);
  // 短い切れ端をなくす（20m 未満は消し、12m 未満のすき間は埋める）
  for (const side of [LEFT, RIGHT]) {
    const r = rawRail[side];
    cleanRuns(r, 10, 6);
    c.rail[side].set(r);
    cleanRuns(c.fence[side], 8, 8);
    for (let i = 0; i < n; i++) if (r[i] || c.kind[i] !== 0) c.fence[side][i] = 0;
    const w = new Uint8Array(n); for (let i = 0; i < n; i++) w[i] = rawWall[side][i] > 0 ? 1 : 0;
    cleanRuns(w, 10, 6);
    // 高さはなめらかに
    for (let i = 0; i < n; i++) {
      if (!w[i] || c.rail[side][i]) continue;
      let s = 0, m = 0;
      for (let j = Math.max(0, i - 6); j <= Math.min(n - 1, i + 6); j++) { s += rawWall[side][j] || 1.2; m++; }
      c.wallH[side][i] = s / m;
    }
    for (let i = 0; i < n; i++) if (c.shed[i]) { c.rail[side][i] = c.shed[i] === 3 ? 1 : 0; c.wallH[side][i] = 0; } // 洞門は自分の壁と柱がある
    for (const [a, b] of c.data.noWall || []) for (let i = 0; i < n; i++) if (c.s[i] - c.s[c.startIdx] >= a && c.s[i] - c.s[c.startIdx] < b) c.wallH[side][i] = 0; // 草の斜面のままの区間（擁壁なし）
    for (const [a, b, sd] of c.data.noRail || []) if (sd === side) for (let i = 0; i < n; i++) if (c.s[i] - c.s[c.startIdx] >= a && c.s[i] - c.s[c.startIdx] < b) { c.wallH[side][i] = 0; c.rail[side][i] = 0; } // 交差点・待避所の出入口
    if (gate.length) for (let i = 0; i < n; i++) if (atGate(i)) { c.wallH[side][i] = 0; c.rail[side][i] = 0; }
  }
}
function cleanRuns(a, minRun, maxGap) {
  const n = a.length;
  // すき間を埋める
  for (let i = 0; i < n;) {
    if (a[i]) { i++; continue; }
    let j = i; while (j < n && !a[j]) j++;
    if (i > 0 && j < n && j - i < maxGap) for (let k = i; k < j; k++) a[k] = 1;
    i = j;
  }
  // 短いものを消す
  for (let i = 0; i < n;) {
    if (!a[i]) { i++; continue; }
    let j = i; while (j < n && a[j]) j++;
    if (j - i < minRun) for (let k = i; k < j; k++) a[k] = 0;
    i = j;
  }
}

// ---------- 模様（画像を作る）----------
function canvasTex(w, h, draw, repeat = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// アスファルト：細かい骨材の粒と、うっすらしたむら
export function asphaltTexture(anis) {
  const t = canvasTex(256, 256, (g, w, h) => {
    const img = g.createImageData(w, h);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < w * h; i++) {
      const x = i % w, y = (i / w) | 0;
      const blot = 0.5 + 0.5 * Math.sin(x * 0.05 + Math.sin(y * 0.03) * 2) * Math.sin(y * 0.045 + 1.3);
      let v = 205 + (rnd() - 0.5) * 70 + blot * 18;
      if (rnd() < 0.05) v += 45; // 白っぽい石
      if (rnd() < 0.04) v -= 60; // 黒いすき間
      v = Math.max(90, Math.min(255, v));
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
  t.anisotropy = anis; return t;
}
// コンクリート：明るい灰色に、道を横切る細いほうき目
export function concreteTexture(anis) {
  const t = canvasTex(256, 256, (g, w, h) => {
    const img = g.createImageData(w, h); let seed = 19;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let line = 0;
    for (let i = 0; i < w * h; i++) {
      if (i % w === 0) line = (rnd() - 0.5) * 26;
      const x = i % w, y = (i / w) | 0, blot = Math.sin(x * 0.0491 + Math.sin(y * 0.0491) * 1.7) * Math.sin(y * 0.0737 + 1.1);
      const v = Math.max(120, Math.min(255, 224 + line + blot * 9 + (rnd() - 0.5) * 26));
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
  t.anisotropy = anis; return t;
}
// 七曲りのコンクリート舗装：丸い溝（滑り止め）がすき間なく並び、六角の網のように見える（yas の写真 2026-12-23）。1.5m ごとにくり返す。溝の直径 約15cm [推]
export function ringTexture(anis) {
  const t = canvasTex(1024, 1024, (g, w, h) => {
    const img = g.createImageData(w, h); let seed = 23;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < w * h; i++) {
      const x = i % w, y = (i / w) | 0, blot = Math.sin(x * 0.01227 + Math.sin(y * 0.01227) * 1.7) * Math.sin(y * 0.01841 + 1.1);
      const v = Math.max(110, Math.min(255, 214 + blot * 16 + (rnd() - 0.5) * 44));
      img.data[i * 4] = v; img.data[i * 4 + 1] = v * 0.975; img.data[i * 4 + 2] = v * 0.93; img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const n = 10, m = 12, dx = w / n, dy = h / m; // 横10・縦12の千鳥
    for (let r = 0; r <= m; r++) for (let c = -1; c <= n; c++) {
      const wear = 0.45 + 0.45 * Math.abs(Math.sin(((r % m) * 7 + ((c + n) % n) * 3) * 1.3)); // すり減り方のむら
      g.lineWidth = 9; g.strokeStyle = `rgba(74,66,56,${wear})`; g.beginPath(); g.arc((c + 0.5 + (r % 2) * 0.5) * dx, r * dy, dx * 0.5, 0, 6.2832); g.stroke();
    }
  });
  t.repeat.set(2, 2); t.anisotropy = anis; return t;
}
// スノーシェッドの屋根：光を通す白っぽい波板。ところどころ落ち葉で黒い
export function snowRoofTexture(anis) {
  const t = canvasTex(512, 512, (g, w, h) => {
    let seed = 31; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < h; y++) { const v = 168 + 34 * Math.sin(y * 6.2832 / 8); g.fillStyle = `rgb(${v | 0},${v + 3 | 0},${v - 4 | 0})`; g.fillRect(0, y, w, 1); }
    for (let k = 0; k < 5; k++) { const cx = rnd() * w, cy = 90 + rnd() * (h - 180); for (let j = 0; j < 260; j++) { const a = rnd() * 6.28, r = rnd() * rnd() * 80; g.fillStyle = `rgba(52,42,30,${0.2 + rnd() * 0.4})`; g.fillRect(cx + Math.cos(a) * r * 1.4, cy + Math.sin(a) * r, 4 + rnd() * 9, 3 + rnd() * 5); } }
  });
  t.anisotropy = anis; return t;
}
// スノーシェッドの入口の看板（茶色い三角の板）。[高い方が右, 高い方が左]
export function snowSignTexture() {
  return [1, 0].map((right) => canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#4b3429'; g.fillRect(0, 0, w, h); g.fillStyle = '#e4efe6'; g.textAlign = 'center';
    const x = right ? 735 : 289; g.font = 'bold 84px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'; g.fillText('七 曲 り', x, 172);
    g.font = 'bold 38px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'; g.fillText('市道 大座法師池西高線', x, 230);
  }, false));
}
export function gravelTexture(anis) {
  const t = canvasTex(128, 128, (g, w, h) => {
    const img = g.createImageData(w, h); let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < w * h; i++) { const v = Math.max(80, Math.min(255, 200 + (rnd() - 0.5) * 110)); img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
    g.putImageData(img, 0, 0);
  });
  t.anisotropy = anis; return t;
}
// 間知（けんち）ブロック積み：ひし形に並んだブロック
function blockTexture(anis) {
  const t = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#9d9a92'; g.fillRect(0, 0, w, h);
    let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const s = 64;
    for (let y = -s; y < h + s; y += s / 2) for (let x = -s; x < w + s; x += s) {
      const ox = ((y / (s / 2)) % 2) * (s / 2);
      const v = 150 + rnd() * 30 | 0;
      g.fillStyle = `rgb(${v},${v - 2},${v - 8})`;
      g.beginPath(); g.moveTo(x + ox, y - s / 2 + 3); g.lineTo(x + ox + s / 2 - 3, y); g.lineTo(x + ox, y + s / 2 - 3); g.lineTo(x + ox - s / 2 + 3, y); g.closePath(); g.fill();
    }
  });
  t.anisotropy = anis; return t;
}
function signTexture(kind) {
  return canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    if (kind === 'limit') {
      g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill();
      g.strokeStyle = '#d0202a'; g.lineWidth = 14; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke();
      g.fillStyle = '#1a3a9a'; g.font = 'bold 58px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('40', 64, 68);
      return;
    }
    // 黄色のひし形の警戒標識（カーブの向きの矢印）
    g.save(); g.translate(64, 64); g.rotate(Math.PI / 4);
    g.fillStyle = '#f2c21a'; g.fillRect(-42, -42, 84, 84);
    g.strokeStyle = '#111'; g.lineWidth = 5; g.strokeRect(-38, -38, 76, 76);
    g.restore();
    g.strokeStyle = '#111'; g.lineWidth = 9; g.lineCap = 'round';
    const d = kind === 'right' ? 1 : -1;
    g.beginPath(); g.moveTo(64 - d * 8, 96); g.lineTo(64 - d * 8, 62); g.quadraticCurveTo(64 - d * 8, 40, 64 + d * 18, 40); g.stroke();
    g.fillStyle = '#111'; g.beginPath(); g.moveTo(64 + d * 30, 40); g.lineTo(64 + d * 14, 28); g.lineTo(64 + d * 14, 52); g.closePath(); g.fill();
  }, false);
}

// ---------- 見た目を作る ----------
export function buildRoadside(c, anis) {
  const g = new THREE.Group();
  const n = c.n;
  const frame = (i) => {
    const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1);
    const dx = c.px[i1] - c.px[i0], dz = c.pz[i1] - c.pz[i0], L = Math.hypot(dx, dz) || 1;
    return { rx: -dz / L, rz: dx / L, yaw: Math.atan2(-dx, -dz) };
  };
  const edgeY = (i, sg) => c.py[i] + c.crossProfile(sg * c.hw[i], c.hw[i], c.bank[i]);
  const at = (i, off) => { const f = frame(i); return [c.px[i] + f.rx * off, c.pz[i] + f.rz * off]; };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const inst = (geo, mat, list, shadow = true) => {
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    list.forEach((t, k) => { p.set(t[0], t[1], t[2]); q.setFromAxisAngle(Y, t[3] || 0); sc.set(1, t[4] || 1, 1); m4.compose(p, q, sc); im.setMatrixAt(k, m4); });
    im.count = list.length; im.castShadow = shadow; im.receiveShadow = true;
    g.add(im); return im;
  };

  // ガードレール（白い鋼板の帯 + 4m ごとの支柱、3本に1本の支柱に反射板）
  const railMat = new THREE.MeshLambertMaterial({ color: 0xe9e9e4, side: THREE.DoubleSide });
  const posts = [], refl = [];
  for (const side of [LEFT, RIGHT]) {
    const sg = side === LEFT ? -1 : 1;
    const on = (i) => c.rail[side][i] && c.rail[side][i - 1];
    g.add(c.wall((hw) => sg * (hw + 0.55), 0.5, 0.82, on, railMat));
    let cnt = 0;
    for (let i = 0; i < n; i += 2) {
      if (!c.rail[side][i]) continue;
      const [x, z] = at(i, sg * (c.hw[i] + 0.62)), y = edgeY(i, sg);
      posts.push([x, y + 0.4, z, 0]);
      if (cnt++ % 3 === 0) refl.push([x, y + 0.86, z, frame(i).yaw]);
    }
  }
  inst(new THREE.BoxGeometry(0.1, 0.8, 0.1), railMat, posts);
  const reflMat = new THREE.MeshBasicMaterial({ color: 0xffa630 });
  inst(new THREE.BoxGeometry(0.1, 0.08, 0.02), reflMat, refl, false);

  // 視線誘導標（カーブの外側、ガードレールの無い所に白いポール）
  const delin = [], delinTop = [];
  for (let i = 0; i < n && !c.circuit; i += 5) {
    if (c.kind[i] !== 0 || c.shed[i]) continue;
    const k = c.curv[i]; if (Math.abs(k) < 1 / 160) continue;
    const side = k > 0 ? LEFT : RIGHT, sg = side === LEFT ? -1 : 1;
    if (c.rail[side][i] || c.wallH[side][i] > 0) continue;
    const [x, z] = at(i, sg * (c.hw[i] + c.shoulder - 0.15)), y = edgeY(i, sg);
    delin.push([x, y + 0.55, z, 0]); delinTop.push([x, y + 1.0, z, frame(i).yaw]);
  }
  const white = new THREE.MeshLambertMaterial({ color: 0xf4f4f0 });
  inst(new THREE.CylinderGeometry(0.045, 0.05, 1.1, 6), white, delin);
  inst(new THREE.BoxGeometry(0.09, 0.09, 0.03), reflMat, delinTop, false);

  // 擁壁（ブロック積み）。高さは場所ごと
  const blockMat = new THREE.MeshLambertMaterial({ map: blockTexture(anis), color: 0xffffff, side: THREE.DoubleSide });
  for (const side of [LEFT, RIGHT]) {
    const sg = side === LEFT ? -1 : 1;
    const pos = [], uv = [], idx = []; let vi = 0, prev = false;
    for (let i = 0; i < n; i++) {
      const h = c.wallH[side][i];
      const on = h > 0;
      const off = sg * (c.hw[i] + c.shoulder + 0.05);
      const [x, z] = at(i, off), y = edgeY(i, sg) - 0.3;
      pos.push(x, y, z, x - frame(i).rx * sg * 0.25 * h * 0.0, y + (on ? h + 0.3 : 0), z); // ほぼ垂直
      uv.push(c.s[i] / 1.5, 0, c.s[i] / 1.5, (on ? h + 0.3 : 0) / 1.5);
      if (i > 0 && on && prev) idx.push(vi - 2, vi - 1, vi, vi - 1, vi + 1, vi);
      prev = on; vi += 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, blockMat); m.receiveShadow = true; m.castShadow = true; g.add(m);
    // 擁壁の上の笠（コンクリート）
  }

  // トンネルの照明（両側の壁の上、8m ごと。オレンジのナトリウム灯）
  const lamps = [];
  for (let i = 0; i < n; i += 4) {
    if (c.kind[i] !== 2) continue;
    for (const sg of [-1, 1]) { const [x, z] = at(i, sg * (c.hw[i] + 0.72)); lamps.push([x, c.py[i] + 4.3, z, frame(i).yaw]); }
  }
  inst(new THREE.BoxGeometry(0.18, 0.14, 1.1), new THREE.MeshBasicMaterial({ color: 0xffb35a }), lamps, false);

  if (c.circuit) { buildFence(c, g, at, edgeY, inst, anis); buildLeafBand(c, g, at, edgeY, anis); buildLitter(c, g, at, edgeY); }

  // 標識：急なカーブの約 60m 手前（左側）に警戒標識、2km ごとに速度制限
  const signL = [], signR = [], limit = [], signPole = [];
  const circuit = !!c.data.circuit; // サーキット（施設の中）：標識・電柱・電線は置かない
  // 両方の向きに立てる（dir = 1 は道のデータの向き、-1 は逆向き。どちらも進む向きの左側）
  for (const dir of [1, -1]) {
    const face = dir === 1 ? 0 : Math.PI;
    const put = (list, j) => {
      // 擁壁のある所は、壁に埋まらないよう少し道の側に立てる
      const wall = c.wallH[dir === 1 ? LEFT : RIGHT][j] > 0;
      const [x, z] = at(j, -dir * (c.hw[j] + c.shoulder + (wall ? -0.5 : 0.3))), y = edgeY(j, -dir);
      list.push([x, y + 2.0, z, frame(j).yaw + face]); signPole.push([x, y + 1.0, z, 0]);
    };
    for (let k0 = 30; k0 < n - 30 && !circuit; k0++) {
      const i = dir === 1 ? k0 : n - 1 - k0, k = c.curv[i];
      if (Math.abs(k) < 1 / 55 || Math.abs(c.curv[i - dir]) >= 1 / 55) continue; // 急なカーブの始まり
      const j = i - 30 * dir; if (j < 5 || j > n - 6 || c.kind[j] !== 0 || c.shed[j]) continue;
      put(k * dir > 0 ? signR : signL, j);
      k0 += 40;
    }
    for (let s0 = 150; s0 < c.length - 100 && !circuit; s0 += 2000) {
      const j = c.idxAtS(dir === 1 ? s0 : c.length - s0); if (j < n - 2 && c.kind[j] === 0 && !c.shed[j]) put(limit, j);
    }
  }
  const board = new THREE.PlaneGeometry(0.85, 0.85);
  const signMat = (k) => new THREE.MeshLambertMaterial({ map: signTexture(k), transparent: true, alphaTest: 0.5 });
  // 裏側は灰色の板
  inst(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshLambertMaterial({ color: 0x9a9a9a, side: THREE.BackSide }), [...signL, ...signR, ...limit]);
  inst(board, signMat('left'), signL); inst(board, signMat('right'), signR); inst(board, signMat('limit'), limit);
  const grey = new THREE.MeshLambertMaterial({ color: 0x9a9a9a });
  inst(new THREE.CylinderGeometry(0.035, 0.035, 2.0, 6), grey, signPole);

  // 電柱と電線（400m ごとに、谷側でない方を選ぶ。36m 間隔）
  const poles = [], arms = [], wire = [];
  let last = null;
  for (let i = 10; i < n - 10 && !circuit; i += 18) {
    if ((c.data.noPole || []).some(([a, b]) => c.s[i] - c.s[c.startIdx] >= a && c.s[i] - c.s[c.startIdx] < b)) { last = null; continue; } // 無電柱化した町並み（戸隠）
    const block = Math.floor(c.s[i] / 400);
    let side = h32(block * 9 + 1) < 0.5 ? LEFT : RIGHT;
    if (c.rail[side][i]) side = 1 - side;
    if (c.shed[i] || c.shed[Math.min(n - 1, i + 15)] || c.shed[Math.max(0, i - 15)] || c.kind[i] !== 0 || c.kind[Math.min(n - 1, i + 15)] !== 0 || c.kind[Math.max(0, i - 15)] !== 0 || c.rail[side][i]) { last = null; continue; }
    const sg = side === LEFT ? -1 : 1;
    const off = sg * (c.hw[i] + c.shoulder + (c.wallH[side][i] > 0 ? -0.35 : 0.7));
    const [x, z] = at(i, off);
    const base = c.wallH[side][i] > 0 ? edgeY(i, sg) : c.terrainRaw(x, z);
    const yaw = frame(i).yaw;
    poles.push([x, base + 5.5, z, 0]);
    arms.push([x, base + 10.2, z, yaw]);
    // 電線の取付点：腕木の両端と柱の頂上
    const f = frame(i);
    const tops = [[x + f.rx * 0.75, base + 10.25, z + f.rz * 0.75], [x - f.rx * 0.75, base + 10.25, z - f.rz * 0.75], [x, base + 11.0, z]];
    if (last && last.side === side && i - last.i <= 18) {
      for (let w = 0; w < 3; w++) {
        const A = last.tops[w], B = tops[w];
        const span = Math.hypot(B[0] - A[0], B[2] - A[2]), sag = 0.012 * span;
        let pa = A;
        for (let k = 1; k <= 6; k++) {
          const t = k / 6, pb = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - sag * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t];
          wire.push(...pa, ...pb); pa = pb;
        }
      }
    }
    last = { i, side, tops };
  }
  const poleMat = new THREE.MeshLambertMaterial({ color: 0xa8a49a });
  inst(new THREE.CylinderGeometry(0.11, 0.15, 11, 7), poleMat, poles);
  inst(new THREE.BoxGeometry(0.1, 0.1, 1.7).rotateY(Math.PI / 2), poleMat, arms);
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
  g.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x2a2a2a })));

  c.roadsideCounts = { rail: posts.length, delineator: delin.length, signs: signL.length + signR.length + limit.length, tunnelLamps: lamps.length, poles: poles.length };
  return g;
}

// 群サイ：道の端にたまった落ち葉と小枝（見た目だけ）。端ほど多く、林の深い所ほど多い [推]
function buildLitter(c, g, at, edgeY) {
  const COL = [0x7a5a34, 0x94703c, 0x5f4a2e, 0xa5823f, 0x6b6a3a];
  const leaves = [], twigs = [];
  let k = 1;
  const rnd = () => h32(k++ * 7 + 13);
  const per = c.lowDetail ? 5 : 20; // 2m ごとの枚数（片側）
  for (let i = 2; i < c.n - 2; i++) {
    if (c.kind[i] !== 0) continue;
    for (const sg of [-1, 1]) {
      const d = 0.25 + 0.75 * h32(Math.floor(i / 12) * 2 + (sg > 0 ? 1 : 0)); // 24m ごとに量を変える
      for (let j = 0; j < per * d; j++) {
        const lat = sg * (c.hw[i] + c.shoulder * 0.8 - rnd() * rnd() * 3.2);
        const t = rnd(), a = at(i, lat), b = at(i + 1, lat), on = Math.abs(lat) < c.hw[i];
        const y0 = on ? c.py[i] + c.crossProfile(lat, c.hw[i], c.bank[i]) : edgeY(i, sg), y1 = on ? c.py[i + 1] + c.crossProfile(lat, c.hw[i + 1], c.bank[i + 1]) : edgeY(i + 1, sg);
        const q = [a[0] + (b[0] - a[0]) * t, y0 + (y1 - y0) * t + 0.03, a[1] + (b[1] - a[1]) * t, rnd() * 6.28, 0.7 + rnd() * 0.9];
        (rnd() < 0.03 ? twigs : leaves).push(q);
      }
    }
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  const add = (geo, list, cols) => {
    const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), Math.max(1, list.length));
    list.forEach((t, n) => { m4.compose(p.set(t[0], t[1], t[2]), q.setFromAxisAngle(Y, t[3]), sc.setScalar(t[4])); im.setMatrixAt(n, m4); im.setColorAt(n, col.setHex(cols[n % cols.length])); });
    im.count = list.length; im.receiveShadow = true; g.add(im);
  };
  add(new THREE.PlaneGeometry(0.13, 0.09).rotateX(-Math.PI / 2), leaves, COL);
  add(new THREE.BoxGeometry(0.5, 0.025, 0.025), twigs, [0x4a3826]);
  c.litterCount = leaves.length + twigs.length;
}

// 群サイ：金網フェンス（高さ 1.5m、支柱 2m ごと）。種類と位置は実物の資料が無く [推]
function buildFence(c, g, at, edgeY, inst, anis) {
  const tex = canvasTex(64, 64, (x) => {
    x.clearRect(0, 0, 64, 64); x.strokeStyle = 'rgba(214,220,216,0.95)'; x.lineWidth = 5;
    for (const o of [-64, 0, 64]) { x.beginPath(); x.moveTo(o, 0); x.lineTo(o + 64, 64); x.moveTo(o + 64, 0); x.lineTo(o, 64); x.stroke(); }
  });
  tex.anisotropy = anis;
  const mat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const metal = new THREE.MeshLambertMaterial({ color: 0x8d9a92, side: THREE.DoubleSide });
  const posts = []; let len = 0;
  for (const side of [LEFT, RIGHT]) {
    const sg = side === LEFT ? -1 : 1, f = c.fence[side], off = (hw) => sg * (hw + c.shoulder + 0.25), on = (i) => f[i] && f[i - 1];
    const pos = [], uv = [], idx = [];
    for (let i = 0; i < c.n; i++) {
      const [x, z] = at(i, off(c.hw[i])), y = edgeY(i, sg);
      pos.push(x, y + 0.02, z, x, y + 1.5, z); uv.push(c.s[i] / 0.16, 0, c.s[i] / 0.16, 1.48 / 0.16);
      if (i > 0 && on(i)) { idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); len += 2; }
      if (f[i]) posts.push([x, y + 0.75, z, 0]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, mat), c.wall(off, 1.47, 1.53, on, metal)); // 金網と上の横棒
  }
  inst(new THREE.CylinderGeometry(0.03, 0.03, 1.56, 6), metal, posts);
  c.fenceLen = len;
}
// 群サイ：路肩にたまった落ち葉の帯。幅は course.leafWidth（滑りやすさの判定と同じ）、内側ほどまばら
function buildLeafBand(c, g, at, edgeY, anis) {
  const tex = canvasTex(256, 128, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const cols = ['#7a5a34', '#94703c', '#5f4a2e', '#a5823f', '#6b5a34', '#86602f'];
    for (let k = 0; k < 2600; k++) {
      const v = Math.pow(rnd(), 1.7); // 0 = 外側（濃い）、1 = 内側（まばら）
      const px = rnd() * w, py = h - v * h, r = 2 + rnd() * 2.5;
      x.fillStyle = cols[(rnd() * cols.length) | 0];
      for (const ox of [-w, 0, w]) { x.save(); x.translate(px + ox, py); x.rotate(rnd() * 6.28); x.fillRect(-r, -r * 0.55, r * 2, r * 1.1); x.restore(); }
    }
  });
  tex.wrapT = THREE.ClampToEdgeWrapping; tex.anisotropy = anis;
  const mat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  for (const side of [LEFT, RIGHT]) {
    const sg = side === LEFT ? -1 : 1, pos = [], uv = [], idx = [];
    for (let i = 0; i < c.n; i++) {
      const hw = c.hw[i], W = c.leafWidth(c.s[i], side), out = c.shoulder * 0.95, u = c.s[i] / 3;
      const a = at(i, sg * (hw + out)), b = at(i, sg * hw), d = at(i, sg * (hw - W)), ye = edgeY(i, sg);
      pos.push(a[0], ye + 0.012, a[1], b[0], ye + 0.02, b[1], d[0], c.py[i] + c.crossProfile(sg * (hw - W), hw, c.bank[i]) + 0.02, d[1]);
      const ve = out / (out + W) * 0.999; uv.push(u, 0, u, ve, u, 0.999);
      if (i > 0 && c.kind[i] === 0 && c.kind[i - 1] === 0) for (const k of [0, 1]) { const p = i * 3 + k, q = p - 3; idx.push(q, q + 1, p, q + 1, p + 1, p); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const nrm = geo.attributes.normal; for (let k = 0; k < nrm.count; k++) nrm.setXYZ(k, 0, 1, 0); // 片側だけ暗くならないよう上向きにそろえる
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; g.add(m);
  }
}

// 測点の札：100m ごとに、順走で進む向きの左側に立てる（両面とも読める）。番号は1枚の画像にまとめて描く
export function buildStations(c) {
  const g = new THREE.Group(), cnt = Math.floor((c.ptMax - (c.loop ? 20 : 0)) / 100) + 1, CW = 160, CH = 56, cols = 12, rows = Math.ceil(cnt / cols);
  const cv = document.createElement('canvas'); cv.width = CW * cols; cv.height = CH * rows;
  const x = cv.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
  const pos = [], uv = [], nor = [], pp = [], pi = [];
  const quad = (a, b, y0, y1, n, u0, u1, v0, v1) => {
    for (const [p, y, u, v] of [[a, y0, u0, v0], [b, y0, u1, v0], [b, y1, u1, v1], [a, y0, u0, v0], [b, y1, u1, v1], [a, y1, u0, v1]]) { pos.push(p[0], y, p[1]); uv.push(u, v); nor.push(n[0], 0, n[1]); }
  };
  for (let k = 0; k < cnt; k++) {
    const cx = (k % cols) * CW, cy = Math.floor(k / cols) * CH, km = k % 10 === 0;
    x.fillStyle = km ? '#1f5fae' : '#f4f4ee'; x.fillRect(cx, cy, CW, CH);
    x.strokeStyle = km ? '#ffffff' : '#1f5fae'; x.lineWidth = 4; x.strokeRect(cx + 3, cy + 3, CW - 6, CH - 6);
    x.fillStyle = km ? '#ffffff' : '#16324f'; x.font = 'bold 34px sans-serif'; x.fillText(k * 100 + 'm', cx + CW / 2, cy + CH / 2 + 2, CW - 14);
    const i = Math.max(1, Math.min(c.n - 2, c.idxAtS(c.sOfPt(k * 100)))), dx = c.px[i + 1] - c.px[i - 1], dz = c.pz[i + 1] - c.pz[i - 1], L = Math.hypot(dx, dz) || 1;
    const f = c.ptFlip ? -1 : 1, fx = dx / L * f, fz = dz / L * f; // 順走で進む向き。左 = (fz, -fx)
    const tun = c.kind[i] === 2 || c.shed[i], off = c.hw[i] + (tun ? 0.15 : 0.95), hw = c.hw[i];
    const mx = c.px[i] + fz * off, mz = c.pz[i] - fx * off, y = c.py[i] + c.crossProfile(-f * hw, hw, c.bank[i]) + 1.2, w = 0.5;
    const l = [mx + fz * w, mz - fx * w], r = [mx - fz * w, mz + fx * w];
    const u0 = cx / cv.width + 0.0005, u1 = (cx + CW) / cv.width - 0.0005, v1 = 1 - cy / cv.height, v0 = 1 - (cy + CH) / cv.height;
    quad(l, r, y, y + 0.35, [-fx, -fz], u0, u1, v0, v1); // 順走で来る車から見える面
    quad(r, l, y, y + 0.35, [fx, fz], u0, u1, v0, v1);   // 逆走で来る車から見える面
    pp.push([mx, y - 0.6, mz]); pi.push(i);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = c.anisotropy || 8;
  g.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex })));
  const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 6), new THREE.MeshLambertMaterial({ color: 0xb8bcbc }), cnt), m = new THREE.Matrix4();
  pp.forEach((p, k) => post.setMatrixAt(k, m.makeTranslation(p[0], p[1], p[2])));
  g.add(post);
  c.stationIdx = pi;
  return g;
}
