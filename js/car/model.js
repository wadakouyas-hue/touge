// 車の簡素な3Dモデル（EP3 シビックタイプR の横からの形を元に作る）。
// 原点 = 重心。前方 = -Z。
import * as THREE from 'three';
import { buildWheel } from './wheel.js';
import { buildKit } from './bodykit.js';
import { GLTFLoader } from '../../vendor/addons/loaders/GLTFLoader.js';

// EP3 の横から見た輪郭 [前端からの距離 m, 地面からの高さ m]（[推] 公式三面図の比率から作った近似）
const EP3_PROFILE = [
  [0.00, 0.36], [0.02, 0.56], [0.12, 0.68], [0.45, 0.78], [0.95, 0.90], [1.22, 0.96],
  [1.95, 1.38], [2.15, 1.42], [3.40, 1.43], [3.78, 1.40], [3.95, 1.36], [4.02, 1.20],
  [4.10, 0.98], [4.135, 0.70], [4.12, 0.36],
];
const EP3_GLASS = [
  [1.26, 0.97], [1.97, 1.36], [3.40, 1.385], [3.80, 1.355], [3.98, 1.02], [3.96, 0.99], [1.30, 0.95],
];

// 車体の原点 = 重心。停車時に地面から spec.cgHeight の高さにある（vehicle.js の setHardpoints）。
// v0.29 までの記録（リプレイ・ゴースト、h が無い物）は原点の高さが違うので、その差だけ持ち上げて再生する
export const recordLift = (spec, rec) => spec.cgHeight - (rec.h ?? spec.tireRadius + spec.suspF.rest - 0.146);

function extrudeProfile(profile, width, frontZ, groundY, bevel = 0.06) {
  const shape = new THREE.Shape();
  profile.forEach(([d, h], i) => (i ? shape.lineTo(d, h) : shape.moveTo(d, h)));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 1, curveSegments: 1,
  });
  // shape の x = 前からの距離 → z、y = 高さ、押し出し方向 z → x（幅）
  geo.translate(0, 0, -(width - bevel * 2) / 2);
  geo.rotateY(-Math.PI / 2);  // (x,y,z) → (-z, y, x)：前からの距離が +Z 方向へ
  geo.translate(0, groundY, frontZ);
  return geo;
}

// 横の輪郭の高さを、前からの距離 d で読む（上側の線）
function topAt(profile, d) {
  let best = 0;
  for (let i = 0; i < profile.length - 1; i++) {
    const [d0, h0] = profile[i], [d1, h1] = profile[i + 1];
    if ((d - d0) * (d - d1) <= 0 && d0 !== d1) best = Math.max(best, h0 + (h1 - h0) * (d - d0) / (d1 - d0));
  }
  return best;
}

export function buildCarModel(spec, color) {
  color = color ?? spec.color ?? 0xf2f2ee;
  const PROFILE = spec.profile || EP3_PROFILE, GLASS = spec.glass || EP3_GLASS;
  const L = spec.length;
  const a = spec.wheelbase * (1 - spec.frontWeight);
  const frontOverhang = spec.frontOverhang ?? 0.86; // [推]
  const frontZ = -(a + frontOverhang);
  const groundY = -(spec.stockCgHeight ?? spec.cgHeight); // 車高を下げた時は、純正の形のまま車体だけが下がる
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const outer = new THREE.Group();   // 外形（glb が読めたら差し替える）
  body.add(outer);

  const paint = new THREE.MeshLambertMaterial({ color, flatShading: true });
  const glass = new THREE.MeshLambertMaterial({ color: 0x1d242c, flatShading: true });
  const dark = new THREE.MeshLambertMaterial({ color: 0x18191b, flatShading: true });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff6dd });
  const clear = new THREE.MeshLambertMaterial({ color: 0x9fb4ba, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }); // 幌を開けた車の前窓
  const lamps = [];
  const tail = new THREE.MeshBasicMaterial({ color: 0xb01818 });

  const shell = new THREE.Mesh(extrudeProfile(PROFILE, spec.width, frontZ, groundY), paint);
  shell.castShadow = true; shell.receiveShadow = true;
  outer.add(shell);
  const win = new THREE.Mesh(extrudeProfile(GLASS, spec.width + 0.014, frontZ, groundY + 0.004, 0.05), glass);  // 横に少しはみ出させて窓を見せる
  outer.add(win);
  // 下まわり（黒）
  const under = new THREE.Mesh(new THREE.BoxGeometry(spec.width - 0.1, 0.18, L - 0.24), dark);
  under.position.set(0, groundY + 0.27, frontZ + L / 2);
  outer.add(under);
  // ライト
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.05), lamp);
    hl.position.set(s * (spec.width / 2 - 0.30), groundY + topAt(PROFILE, 0.18) + 0.04, frontZ + 0.18); hl.rotation.x = -0.6;
    outer.add(hl); lamps.push(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.05), tail);
    tl.position.set(s * (spec.width / 2 - 0.11), groundY + topAt(PROFILE, L - 0.12) - 0.15, frontZ + L - 0.055); tl.rotation.x = 0.25;
    outer.add(tl);
  }
  // リアスポイラー（ルーフ後端）
  // spec.spoiler = [前からの距離, 高さ, 幅]（無い車は null）
  const sp = spec.spoiler === undefined ? [3.85, 1.42, 1.2] : spec.spoiler;
  if (sp) {
    const spo = new THREE.Mesh(new THREE.BoxGeometry(sp[2], 0.04, 0.32), paint);
    spo.position.set(0, groundY + sp[1], frontZ + sp[0]); spo.rotation.x = 0.12;
    outer.add(spo);
  }
  // グリル
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.04), dark);
  grille.position.set(0, groundY + 0.52, frontZ + 0.03);
  outer.add(grille);

  // 室内（運転席視点用）：ダッシュボード、ハンドル、メーター
  const interior = new THREE.Group();
  const inMat = new THREE.MeshLambertMaterial({ color: 0x2c2e32, emissive: 0x16171a, flatShading: true });
  // 位置は窓の下端（前窓の根元 g0）と屋根（g1）から決める（EP3: g0 = 1.26,0.97）
  const [g0d, g0h] = GLASS[0], [g1d, g1h] = GLASS[1];
  // 運転台の短い車（トラック）は、目とハンドルを前へ寄せて後ろの壁を越えないようにする
  let kd = Math.min(1, (Math.max(...GLASS.map((q) => q[0])) - 0.17 - g0d) / 1.16);
  if (spec.open) kd = Math.min(kd, 0.68); // 前窓が前寄りの2人乗り：座席に合わせて目を前へ
  const roofH = topAt(PROFILE, (g1d + GLASS[2][0]) / 2);
  const dash = new THREE.Mesh(new THREE.BoxGeometry(spec.width - 0.2, 0.2, 0.5), inMat);
  dash.position.set(0, groundY + g0h - 0.11, frontZ + g0d + 0.32 * kd);
  interior.add(dash);
  const wheelGroup = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.018, 6, 20), inMat);
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.02), inMat);
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.025), new THREE.MeshBasicMaterial({ color: 0xd03030 }));
  mark.position.y = 0.18;
  wheelGroup.add(rim, spoke, mark);
  const driverX = 0.37; // 右ハンドル
  wheelGroup.position.set(driverX, groundY + g0h - 0.13, frontZ + g0d + 0.67 * kd);
  wheelGroup.rotation.x = -0.35;
  interior.add(wheelGroup);
  // シフトノブ
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshLambertMaterial({ color: 0xaaaaaa }));
  knob.position.set(0.02, groundY + g0h - 0.25, frontZ + g0d + 0.74 * kd);
  interior.add(knob);
  // Aピラーとルーフの内側（視界の枠）
  const pillarMat = inMat;
  // Aピラー：窓の下端 (前から1.22m, 高さ0.96m) から屋根 (1.95m, 1.38m) へ
  const pl = Math.hypot(g1d - g0d, g1h - g0h);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, pl, 0.05), pillarMat);
    p.position.set(s * (spec.width / 2 - 0.06), groundY + (g0h + g1h) / 2 + 0.02, frontZ + (g0d + g1d) / 2 - 0.03);
    p.rotation.x = Math.atan2(g1d - g0d, g1h - g0h);
    interior.add(p);
  }
  const roofIn = new THREE.Mesh(new THREE.BoxGeometry(spec.width - 0.12, 0.03, 1.6), pillarMat);
  roofIn.position.set(0, groundY + roofH - 0.06, frontZ + g1d + 0.85);
  if (spec.open) { roofIn.scale.z = 0.05; roofIn.position.z = frontZ + g1d + 0.04; } // 幌を開けた車は、前窓の上の枠だけ残す
  interior.add(roofIn);
  interior.visible = false;
  root.add(interior);

  // 車輪（物理の車輪中心に毎フレーム置く）
  const tw = (spec.tireWidth || 205) / 1000;
  const tireGeo = new THREE.CylinderGeometry(spec.tireRadius, spec.tireRadius, tw, 14);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(spec.tireRadius * 0.62, spec.tireRadius * 0.62, tw + 0.005, 7);
  rimGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1a, flatShading: true });
  const rimMat = new THREE.MeshLambertMaterial({ color: 0xb8bcc0, flatShading: true });
  let rimSet = null;
  if (spec.rim) {
    const g = buildWheel(spec), mk = (geo, mat) => { const q = new THREE.Mesh(geo, mat); q.castShadow = mat === tireMat; return q; };
    rimSet = [mk(g.tire, tireMat), mk(g.rim, new THREE.MeshLambertMaterial({ color: spec.rim.color, flatShading: true })), mk(g.back, new THREE.MeshLambertMaterial({ color: 0x232428, flatShading: true, side: THREE.DoubleSide }))];
    if (g.lip) rimSet.push(mk(g.lip, new THREE.MeshLambertMaterial({ color: spec.rim.lip, flatShading: true })));
  }
  const wheels = [];
  for (let i = 0; i < 4; i++) {
    const steerG = new THREE.Group();
    const spinG = new THREE.Group();
    const t = new THREE.Mesh(tireGeo, tireMat); t.castShadow = true;
    const r = new THREE.Mesh(rimGeo, rimMat);
    if (rimSet) spinG.add(...rimSet.map((q) => q.clone())); else spinG.add(t, r);
    steerG.add(spinG);
    wheels.push({ steerG, spinG });
  }

  const tw0 = spec.tireWidth || 205; let kit = null, kitP = {}, body3d = null; const cabin = [];
  const m = {
    root, body, interior, wheels, steeringWheel: wheelGroup, lamps,
    // 視点の位置（車体座標）
    eyeCockpit: new THREE.Vector3(driverX, groundY + g0h + 0.18, frontZ + g0d + 1.16 * kd),
    eyeBonnet: new THREE.Vector3(0, groundY + topAt(PROFILE, g0d - 0.2) + 0.12, frontZ + g0d - 0.21),
    setInside(v) { interior.visible = v; for (const o of cabin) o.visible = !v; }, // 運転席の視点では、glb の座席・ハンドル（材質名 in_〜）を隠して interior を出す
    setColor(c) { paint.color.set(c); },
    // 見た目のパーツ（羽・オーバーフェンダー）と、タイヤの幅を合わせる。p = { aero, wide }
    setKit(p = kitP) {
      kitP = p; for (const w of wheels) w.spinG.scale.x = (spec.tireWidth || tw0) / tw0;
      if (!body3d) return;
      if (kit) { body.remove(kit); kit.traverse((o) => o.geometry?.dispose()); kit = null; }
      if (p.wide === 'wide' || (p.aero && p.aero !== 'stock')) { kit = buildKit(body3d, spec, p, { paint, dark }); kit.position.copy(body3d.position); body.add(kit); }
    },
  };
  // 3Dモデル（models/<id>.glb）があれば外形を差し替える。glb の原点 = ホイールベース中央の地面、前 = -Z
  m.glbReady = new Promise((resolve) => {
    if (spec.glb === false) return resolve(null);
    new GLTFLoader().load(`models/${spec.id}.glb`, (gltf) => {
      const g = gltf.scene;
      const mats = {
        body: paint, glass, dark,
        lamp_front: lamp, lamp_rear: tail, clear,
      };
      const newLamps = [];
      g.traverse((o) => {
        if (!o.isMesh) return;
        const name = o.material && o.material.name;
        o.material = mats[name] || new THREE.MeshLambertMaterial({ color: o.material.color, flatShading: true });
        o.castShadow = name === 'body' || name === 'dark'; o.receiveShadow = name === 'body';
        if (name === 'lamp_front') newLamps.push(o);
        if (name?.startsWith('in_')) { cabin.push(o); o.visible = !interior.visible; }
      });
      g.position.set(0, groundY, -a + spec.wheelbase / 2);
      outer.visible = false;
      body.add(g); body3d = g; m.setKit();
      lamps.length = 0; lamps.push(...newLamps);
      resolve(g);
    }, undefined, () => resolve(null));  // 無い・読めない時は今までの形のまま
  });
  return m;
}
