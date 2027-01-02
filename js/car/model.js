// 車の簡素な3Dモデル（EP3 シビックタイプR の横からの形を元に作る）。
// 原点 = 重心。前方 = -Z。
import * as THREE from 'three';
import { lampMaterials, fitLights, splitRear } from './lights.js';
import { buildWheel } from './wheel.js';
import { shapeRim } from './paints.js';
import { buildKit } from './bodykit.js';
import { dropWing } from './aero.js';
import { buildDress, splitTone } from './dressup.js';
import { dressOf } from './dressparts.js';
import { rimRadius } from './wheelsize.js';
import { slimBody, Wheels } from './slim.js';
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

// light = iPhone：部品をまとめて、描く回数を減らす（slim.js）。見え方は同じ。'ghost' = 半透明の車（車輪は遠い順に描かないと透け方が変わるので、1つずつ）
export function buildCarModel(spec, color, light = false) {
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
  const lampM = lampMaterials(spec), lamp = lampM.front, tail = lampM.tail; // 灯の光り方は lights.js
  const clear = new THREE.MeshLambertMaterial({ color: 0x9fb4ba, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }); // 幌を開けた車の前窓
  const lamps = [];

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

  const g0d = GLASS[0][0]; // 前窓の根元（ボンネットの視点の位置を決める）

  // 車輪（物理の車輪中心に毎フレーム置く）
  const tw = (spec.tireWidth || 205) / 1000;
  const tireGeo = new THREE.CylinderGeometry(spec.tireRadius, spec.tireRadius, tw, 14);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(spec.tireRadius * 0.62, spec.tireRadius * 0.62, tw + 0.005, 7);
  rimGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1a, flatShading: true });
  const rimMat = new THREE.MeshLambertMaterial({ color: 0xb8bcc0, flatShading: true });
  let rimSet = null, tw0 = spec.tireWidth || 205; const look = { shape: null, rim: null, side: null, mud: false, width: tw0, inch: 0, rimw: 0 }; // look = ホイールの形・色・タイヤの横の飾り { kind, hex }・マッドテレーン（v0.185）
  const makeRims = () => {
    const own = spec.rim, K = spec.rimFrontK || 1, Ro = own.radius || spec.tireRadius * 0.7 / K, [RF, R0] = look.inch ? rimRadius(spec, look.inch) : [Ro * K, Ro], z = R0 / Ro, rim = look.shape ? shapeRim({ color: own.color, ...look.shape }, R0) : z === 1 ? own : { ...own, radius: R0, holes: own.holes?.map((v, i) => (i ? v * z : v)), gaps: own.gaps?.map((v) => v * z), width: (own.width || [0.05, 0.034]).map((v) => v * z), ...(own.double && { double: own.double * z }) }; // spec.rim の大きさは後輪の物。前のホイールの径が小さい車は K 倍に縮める
    tw0 = look.width; const S0 = { ...spec, rim, tireWidth: tw0, rimJ: look.rimw }, W = (s) => buildWheel(s, { side: look.side?.kind, mud: look.mud });
    tireMat.color.set(look.mud ? 0x222224 : 0x1a1a1a); // マッドテレーンは横と山を薄く、溝を黒く（yas）
    const mk = (geo, mat) => { const q = new THREE.Mesh(geo, mat); q.castShadow = mat === tireMat; return q; };
    const set = (g) => { const S = [mk(g.tire, tireMat), mk(g.rim, new THREE.MeshLambertMaterial({ color: look.rim ?? rim.color, flatShading: true })), mk(g.back, new THREE.MeshLambertMaterial({ color: 0x232428, flatShading: true, side: THREE.DoubleSide }))];
      if (g.lip) S.push(mk(g.lip, new THREE.MeshLambertMaterial({ color: rim.lip, flatShading: true })));
      if (g.lugs) S.push(mk(g.lugs, new THREE.MeshLambertMaterial({ color: 0x343436, flatShading: true })), mk(g.groove, new THREE.MeshLambertMaterial({ color: 0x050505, flatShading: true }))); if (g.side) S.push(mk(g.side, new THREE.MeshLambertMaterial({ color: look.side.hex, flatShading: true })));
      return S; };
    const f = set(W(K === 1 ? S0 : { ...S0, rim: { ...rim, radius: RF, holes: rim.holes?.map((v, i) => (i ? v * RF / R0 : v)) } }));
    // 後ろのタイヤの大きさが違う車は、後輪だけ別の形にする
    return [f, spec.tireStagger ? set(W({ ...S0, tireRadius: spec.tireRadiusR, tireWidth: tw0 + spec.tireStagger, rim: { ...rim, radius: R0 } })) : f];
  };
  if (spec.rim) rimSet = makeRims();
  const wheels = [];
  for (let i = 0; i < 4; i++) {
    const steerG = new THREE.Group();
    const spinG = new THREE.Group();
    const t = new THREE.Mesh(tireGeo, tireMat); t.castShadow = true;
    const r = new THREE.Mesh(rimGeo, rimMat);
    if (light); else if (rimSet) spinG.add(...rimSet[i < 2 ? 0 : 1].map((q) => q.clone())); else spinG.add(t, r);
    steerG.add(spinG);
    wheels.push({ steerG, spinG });
  }

  const simple = () => [new THREE.Mesh(tireGeo, tireMat), new THREE.Mesh(rimGeo, rimMat)];
  const wheelSet = !light ? [] : light === 'ghost' ? wheels.map((w, i) => new Wheels(rimSet ? rimSet[i < 2 ? 0 : 1] : simple(), [w])) : rimSet && rimSet[0] !== rimSet[1] ? [new Wheels(rimSet[0], wheels.slice(0, 2)), new Wheels(rimSet[1], wheels.slice(2))] : [new Wheels(rimSet ? rimSet[0] : simple(), wheels)];

  let kit = null, kitP = {}, body3d = null, slim = null, live = null, dressM = {}, glowG = null, tone = null, bare = null, rearLens = []; const copies = new Map(); // bare = 純正の羽を戻す関数、copies = 別に描く灯（元の部品 → 画面の部品） // dressM = 見た目のパーツの材質、glowG = 補助灯、tone = 塗り分けを元に戻す関数（dressup.js）
  const fitWidth = () => wheels.forEach((w, i) => { const d = i < 2 ? 0 : spec.tireStagger || 0; w.spinG.scale.x = ((spec.tireWidth || tw0) + d) / (tw0 + d); }); // 形を作った時と今の幅が違う時だけ、横に伸び縮みさせる
  const m = {
    root, body, wheels, lamps, lampM, wheelSet, // wheelSet は、車輪（steerG）と同じ親の、後ろに入れる
    lamp: { front: [spec.width / 2 - 0.3, groundY + 0.65, frontZ + 0.18], rear: [spec.width / 2 - 0.15, groundY + 0.8, frontZ + L - 0.05], pop: null }, // 灯の位置（車体座標、右側）
    // 視点の位置（車体座標）
    eyeBonnet: new THREE.Vector3(0, groundY + topAt(PROFILE, g0d - 0.2) + 0.12, frontZ + g0d - 0.21),
    // iPhone の羽などは、色を形に焼き込んであるので作り直す
    setColor(c) { paint.color.set(c); if (light && kit) m.setKit(); },
    // ホイールの色・タイヤの横の飾り・マッドテレーン。q = { shape: 形（null = 純正）, rim: 色（null = 純正）, side: { kind, hex }（null = なし）, mud, width: 前のタイヤの幅 mm, inch: 径の差, rimw: リムの幅の差 J }
    setWheels(q) {
      const n = { ...look, ...q }; if (!rimSet || JSON.stringify(n) === JSON.stringify(look)) return; Object.assign(look, n);
      const old = new Set(rimSet.flat()); rimSet = makeRims();
      if (light) wheelSet.forEach((w, i) => w.redo(rimSet[light === 'ghost' ? (i < 2 ? 0 : 1) : i])); else wheels.forEach((w, i) => { w.spinG.clear(); w.spinG.add(...rimSet[i < 2 ? 0 : 1].map((e) => e.clone())); });
      if (kitP.back === 'spare') m.setKit(); else fitWidth(); // 背面タイヤも同じホイールにする
      for (const e of old) e.geometry.dispose();
    },
    // 見た目のパーツ（オーバーフェンダー・エアロ・ドレスアップ）と、タイヤの幅を合わせる。p = { wide, と dressparts.js の種類 }
    setKit(p = kitP) {
      kitP = p; fitWidth();
      if (!body3d) return;
      if (kit) { body.remove(kit); kit.traverse((o) => o.geometry?.dispose()); kit = null; } if (glowG) { body.remove(glowG); for (const o of glowG.children) { live?.delete(o); const k = lamps.indexOf(o); if (k >= 0) lamps.splice(k, 1); o.geometry.dispose(); } glowG = null; } tone?.(); tone = null;
      bare?.(); bare = p.wing && p.wing !== 'stock' ? dropWing(body3d, spec) : null; for (const [o, q] of copies) q.geometry = o.geometry; // 純正の羽を外す・戻す
      if (p.wide === 'wide') { kit = buildKit(body3d, spec, p, { paint, dark }); }
      const dr = buildDress(body3d, spec, p, Object.assign(dressM, { paint, dark, lamp }), () => rimSet?.[1] || simple()); // ドレスアップ（v0.186）
      if (dr.children.length) { const G = dr.userData.glow; if (G.length) { glowG = new THREE.Group(); glowG.add(...G); glowG.position.copy(body3d.position); body.add(glowG); } (kit ||= new THREE.Group()).add(...dr.children); }
      if (kit) { kit.position.copy(body3d.position); if (!light) body.add(kit); }
      // 尾灯のレンズ。光り方は lights.js のまま、消えている時の色だけを変える
      const T = p.tail && dressOf('tail', p.tail), set = (q, c, k = 1) => q.color.set(c).multiplyScalar(k); set(tail, T ? T.hex : 0xb01818); set(lampM.lens, T ? T.hex : 0x8f1414, T ? 0.9 : 1); set(lampM.stop, T ? T.hex : 0x7a1010, T ? 0.8 : 1); for (const q of [tail, lampM.lens, lampM.stop]) q.userData.dark = T && T.id !== 'red'; for (const o of rearLens) o.material.color.set(T ? T.hex : o.userData.was);
      if (p.two && p.two !== 'stock') tone = splitTone(body3d, spec, p.two);
      if (light) { if (slim) { body.remove(slim); slim.traverse((o) => o.geometry?.dispose()); } slim = slimBody([body3d, kit], paint, live); body.add(slim); }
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
        o.userData.mat = name; o.castShadow = name === 'body' || name === 'dark'; o.receiveShadow = name === 'body';
        if (name === 'lamp_front') newLamps.push(o);
        if (name === 'red') o.userData.lampRed = true;
      });
      g.position.set(0, groundY, -a + spec.wheelbase / 2);
      const fl = fitLights(g, spec, lampM, paint); rearLens = splitRear(g);
      const sh = (q) => [q[0], q[1] + g.position.y, q[2] + g.position.z];
      m.lamp = { front: sh(fl.front), rear: sh(fl.rear), pop: fl.pop };
      outer.visible = false; body3d = g; lamps.length = 0;
      if (light) { // 光る物・透けた物・立ち上がる灯だけを別に描く。3Dモデルそのものは、形の元として持っておくだけ
        const moving = new THREE.Group(), glow = new Set([...Object.values(lampM), clear]), pop = m.lamp.pop; live = new Set(pop ? [pop] : []); moving.position.copy(g.position); body.remove(outer);
        g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), copy = (o) => { const q = o.clone(); if (o.isMesh) copies.set(o, q); inv.clone().multiply(o.matrixWorld).decompose(q.position, q.quaternion, q.scale); moving.add(q); return q; };
        g.traverse((o) => { if (o.isMesh && glow.has(o.material) && !(pop && (o.parent === pop || o.parent.parent === pop))) live.add(o); });
        for (const o of live) { const q = copy(o); if (o === pop) { m.lamp.pop = q; } else if (newLamps.includes(o)) lamps.push(q); }
        body.add(moving);
      } else { body.add(g); lamps.push(...newLamps); }
      m.setKit(); lamps.push(...(m.lamp.pop ? m.lamp.pop.children : []));
      resolve(g);
    }, undefined, () => resolve(null));  // 無い・読めない時は今までの形のまま
  });
  return m;
}
