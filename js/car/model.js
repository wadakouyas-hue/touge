// 車の簡素な3Dモデル（EP3 シビックタイプR の横からの形を元に作る）。
// 原点 = 重心。前方 = -Z。
import * as THREE from 'three';

// EP3 の横から見た輪郭 [前端からの距離 m, 地面からの高さ m]（[推] 公式三面図の比率から作った近似）
const EP3_PROFILE = [
  [0.00, 0.36], [0.02, 0.56], [0.12, 0.68], [0.45, 0.78], [0.95, 0.90], [1.22, 0.96],
  [1.95, 1.38], [2.15, 1.42], [3.40, 1.43], [3.78, 1.40], [3.95, 1.36], [4.02, 1.20],
  [4.10, 0.98], [4.135, 0.70], [4.12, 0.36],
];
const EP3_GLASS = [
  [1.26, 0.97], [1.97, 1.36], [3.40, 1.385], [3.80, 1.355], [3.98, 1.02], [3.96, 0.99], [1.30, 0.95],
];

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

export function buildCarModel(spec, color = 0xf2f2ee) {
  const a = spec.wheelbase * (1 - spec.frontWeight);
  const frontOverhang = 0.86; // [推]
  const frontZ = -(a + frontOverhang);
  const groundY = -0.46;      // 重心から地面まで（停車時）
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const paint = new THREE.MeshLambertMaterial({ color, flatShading: true });
  const glass = new THREE.MeshLambertMaterial({ color: 0x1d242c, flatShading: true });
  const dark = new THREE.MeshLambertMaterial({ color: 0x18191b, flatShading: true });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff6dd });
  const lamps = [];
  const tail = new THREE.MeshBasicMaterial({ color: 0xb01818 });

  const shell = new THREE.Mesh(extrudeProfile(EP3_PROFILE, spec.width, frontZ, groundY), paint);
  shell.castShadow = true; shell.receiveShadow = true;
  body.add(shell);
  const win = new THREE.Mesh(extrudeProfile(EP3_GLASS, spec.width - 0.04, frontZ, groundY + 0.004, 0.05), glass);
  win.scale.set(1.012, 1, 1);
  body.add(win);
  // 下まわり（黒）
  const under = new THREE.Mesh(new THREE.BoxGeometry(spec.width - 0.1, 0.18, 3.9), dark);
  under.position.set(0, groundY + 0.27, frontZ + 2.07);
  body.add(under);
  // ライト
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.05), lamp);
    hl.position.set(s * 0.55, groundY + 0.72, frontZ + 0.18); hl.rotation.x = -0.6;
    body.add(hl); lamps.push(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.05), tail);
    tl.position.set(s * 0.74, groundY + 1.05, frontZ + 4.08); tl.rotation.x = 0.25;
    body.add(tl);
  }
  // リアスポイラー（ルーフ後端）
  const spo = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.32), paint);
  spo.position.set(0, groundY + 1.42, frontZ + 3.85); spo.rotation.x = 0.12;
  body.add(spo);
  // グリル
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.04), dark);
  grille.position.set(0, groundY + 0.52, frontZ + 0.03);
  body.add(grille);

  // 室内（運転席視点用）：ダッシュボード、ハンドル、メーター
  const interior = new THREE.Group();
  const inMat = new THREE.MeshLambertMaterial({ color: 0x2c2e32, emissive: 0x16171a, flatShading: true });
  const dash = new THREE.Mesh(new THREE.BoxGeometry(spec.width - 0.2, 0.2, 0.5), inMat);
  dash.position.set(0, groundY + 0.86, frontZ + 1.58);
  interior.add(dash);
  const wheelGroup = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.018, 6, 20), inMat);
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.02), inMat);
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.025), new THREE.MeshBasicMaterial({ color: 0xd03030 }));
  mark.position.y = 0.18;
  wheelGroup.add(rim, spoke, mark);
  const driverX = 0.37; // 右ハンドル
  wheelGroup.position.set(driverX, groundY + 0.84, frontZ + 1.93);
  wheelGroup.rotation.x = -0.35;
  interior.add(wheelGroup);
  // シフトノブ
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshLambertMaterial({ color: 0xaaaaaa }));
  knob.position.set(0.02, groundY + 0.72, frontZ + 2.0);
  interior.add(knob);
  // Aピラーとルーフの内側（視界の枠）
  const pillarMat = inMat;
  // Aピラー：窓の下端 (前から1.22m, 高さ0.96m) から屋根 (1.95m, 1.38m) へ
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.86, 0.05), pillarMat);
    p.position.set(s * 0.79, groundY + 1.17, frontZ + 1.585);
    p.rotation.x = 1.05;
    interior.add(p);
  }
  const roofIn = new THREE.Mesh(new THREE.BoxGeometry(spec.width - 0.12, 0.03, 1.6), pillarMat);
  roofIn.position.set(0, groundY + 1.36, frontZ + 2.8);
  interior.add(roofIn);
  interior.visible = false;
  root.add(interior);

  // 車輪（物理の車輪中心に毎フレーム置く）
  const tireGeo = new THREE.CylinderGeometry(spec.tireRadius, spec.tireRadius, 0.205, 14);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(spec.tireRadius * 0.62, spec.tireRadius * 0.62, 0.21, 7);
  rimGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1a, flatShading: true });
  const rimMat = new THREE.MeshLambertMaterial({ color: 0xb8bcc0, flatShading: true });
  const wheels = [];
  for (let i = 0; i < 4; i++) {
    const steerG = new THREE.Group();
    const spinG = new THREE.Group();
    const t = new THREE.Mesh(tireGeo, tireMat); t.castShadow = true;
    const r = new THREE.Mesh(rimGeo, rimMat);
    spinG.add(t, r);
    steerG.add(spinG);
    wheels.push({ steerG, spinG });
  }

  return {
    root, body, interior, wheels, steeringWheel: wheelGroup, lamps,
    // 視点の位置（車体座標）
    eyeCockpit: new THREE.Vector3(driverX, groundY + 1.15, frontZ + 2.42),
    eyeBonnet: new THREE.Vector3(0, groundY + 1.08, frontZ + 1.05),
    setColor(c) { paint.color.set(c); },
  };
}
