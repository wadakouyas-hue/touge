// 車の灯（v0.94）：前照灯の位置・種類（色温度）、尾灯・制動灯の光り方、まぶしさの光の玉
import * as THREE from '../../vendor/three.module.js';

// 灯の種類：k 色温度、power 明るさ、sharp 照らす境のぼけ（tan）。値は一般的な目安から [推]
export const LAMPS = {
  halogen: { k: 3200, power: 1, sharp: 0.013 },
  hid: { k: 4300, power: 1.5, sharp: 0.005 },
  led: { k: 5700, power: 1.45, sharp: 0.004 },
};
// 純正の種類。EP3・ER34（キセノンは注文品）とセンチュリー（前期は装備なし）はカタログで確認、ほかは年式・グレードから [推]
const HID = ['silvia_s15', 'ferrari_550', 'ferrari_360', 'forester_sh5', 'evo7_ct9a', 'cayman_987', 'elysion_rr5', 'sg9', 'giulia', 'roadster_ncec', 'legacy_bpe', 'alto_ha36s', 'kizashi_re91s', 's2000_ap1', 'accord_cl1', 'alfa_8c', 'brera_939', 'alfa156_gta', 'evo6_tme', 'rx7_fd3s', 'fortis_cx4a', 'cx7_er3p', 'lancaster_bhe', 'altezza_sxe10', 'aristo_jzs161', 'celsior_ucf31', 'beetle_rline', 'alfa156_sw'];
const LED = ['spacia_base', 'none_rs_jg3', 'voxy_zrr80', 'ferrari_roma', 'fit_rs_gk5', 'mini_jcw_f56', 'zn8', 'supra_db02', 'a45_amg', 'cx5_kf', 'vezel_rv5', 'alphard_agh40w', 'cx60_kh3p', 'yaris_mxpa10', 'skyline_rv37', 'prelude_bf1', 'crosstrek_tb', 'jimny_jb64', 'arteon_3h', 'zrv_rz4', 'crz_zf2', 'atenza_gj', 'levorg_vmg'];
export const lampKind = (id) => (LED.includes(id) ? 'led' : HID.includes(id) ? 'hid' : 'halogen');

// 色温度 → 色。目は夜に電球色へ慣れるので、4900K を白とみなして大半を差し引く [推]
export function kelvin(K) {
  const bb = (T) => { const t = T / 100; // 黒体の色の近似式（sRGB）
    return new THREE.Color().setRGB(t <= 66 ? 1 : 1.2929 * (t - 60) ** -0.1332, Math.min(1, t <= 66 ? 0.39008 * Math.log(t) - 0.63184 : 1.12989 * (t - 60) ** -0.07551), t >= 66 ? 1 : 0.5432 * Math.log(t - 10) - 1.19625, THREE.SRGBColorSpace); };
  const c = bb(K), w = bb(4900), q = (a, b) => a / b ** 0.85;
  c.setRGB(q(c.r, w.r), q(c.g, w.g), q(c.b, w.b)); return c.multiplyScalar(1 / Math.max(c.r, c.g, c.b));
}

// 3Dモデルの前照灯の印（lamp_front）が前照灯の場所に無い車 [右への距離, 高さ, 前後]（glb の座標 m）
const FRONT = { ferrari_f355: [0.62, 0.60, -1.95], ae86_trueno: [0.505, 0.775, -2.10], ferrari_f40: [0.64, 0.68, -1.90], nsx_na1: [0.555, 0.71, -1.80], beat_pp1: [0.6, 0.58, -1.5], roadster_na6: [0.50, 0.745, -1.60] };
// 高い所の制動灯の高さの範囲（red の面のうち車の中央の物）
const HIGH = { hijet_s321: [1.70, 1.76], spacia_base: [1.625, 1.66], silvia_s15: [1.00, 1.04], ferrari_f355: [0.81, 0.833], ferrari_550: [1.045, 1.072], ferrari_f40: [0.82, 0.87], ferrari_360: [0.85, 0.89], peugeot_106: [1.26, 1.34], z32_300zx: [0.98, 1.03], forester_sh5: [1.58, 1.61], none_rs_jg3: [1.475, 1.5], roadster_na6: [0.74, 0.84], evo7_ct9a: [1.15, 1.25], z3m_coupe: [1.15, 1.25], lc76_grj: [1.82, 1.88], voxy_zrr80: [1.765, 1.8], impreza_22b: [1.005, 1.035], legend_ka7: [1.07, 1.1], fj_cruiser: [1.65, 1.7], fit_rs_gk5: [1.45, 1.475], elysion_rr5: [1.68, 1.76], mini_jcw_f56: [1.29, 1.36], sequoia_xk60: [1.84, 1.9], beetle_rline: [1.02, 1.06], alfa156_sw: [1.29, 1.34], mark2_jzx100: [1.01, 1.05], altezza_sxe10: [1.14, 1.2], aristo_jzs161: [1.08, 1.15], evo6_tme: [1.3, 1.4], jimny_jb64: [1.55, 1.63], accord_cl1: [1, 1.2], brera_939: [1.1, 1.3], crosstrek_tb: [1.35, 1.5], ep3: [1.3, 1.4], er34: [0.9, 0.95], gtv_916: [1, 1.1], kizashi_re91s: [1.1, 1.2], primera_p10: [1, 1.1], roadster_ncec: [0.8, 0.83], s2000_ap1: [0.87, 0.91], svx_cxw: [0.95, 1] };

const dot = () => { // ふちのぼけた光の玉
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [t, a] of [[0, 1], [0.12, 0.75], [0.3, 0.22], [0.6, 0.05], [1, 0]]) g.addColorStop(t, `rgba(255,255,255,${a})`);
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
};
let dotTex = null;

// mesh の面のうち pick(中心) が真の物を抜き出して、別の材質の mesh にする
function split(mesh, pick, mat) {
  const P = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry, p = P.attributes.position, keep = [], out = [], c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) { c.set(0, 0, 0); for (let k = 0; k < 3; k++) c.add(v.fromBufferAttribute(p, i + k)); (pick(c.multiplyScalar(1 / 3)) ? out : keep).push(i); }
  if (!out.length) return;
  const geo = (L) => { const a = new Float32Array(L.length * 9); L.forEach((i, n) => a.set(p.array.subarray(i * 3, i * 3 + 9), n * 9)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.computeVertexNormals(); return g; };
  const o = new THREE.Mesh(geo(out), mat); o.userData.mat = mesh.userData.mat; o.position.copy(mesh.position); o.quaternion.copy(mesh.quaternion); o.scale.copy(mesh.scale); mesh.parent.add(o); mesh.geometry = geo(keep); return o;
}
// 後ろの方向指示灯・後退灯（橙・透明の部品）を、前の物と分けておく。テールランプの色を変える時に使う（dressup.js）
export function splitRear(g) { const L = [], R = []; g.traverse((o) => { if (o.isMesh && ['amber', 'lens', 'pale', 'smoke'].includes(o.userData.mat)) L.push(o); }); for (const o of L) { const q = split(o, (c) => c.z > 1.2 && Math.abs(c.x) > 0.25 && c.y > 0.5, o.material.clone()); if (q) { q.userData.was = o.material.color.getHex(); R.push(q); } } return R; }

// 灯の材質。昼に消えている時は、ただのレンズの色
export function lampMaterials(spec) {
  const L = LAMPS[lampKind(spec.id)], m = (color, name) => { const q = new THREE.MeshLambertMaterial({ color, flatShading: true }); q.userData.lamp = name; return q; };
  const M = { front: m(0xe9ebe8, 'front'), tail: m(0xb01818, 'tail'), lens: m(0x8f1414, 'lens'), stop: m(0x7a1010, 'stop') };
  M.front.emissive.copy(kelvin(L.k)).lerp(new THREE.Color(1, 1, 1), 0.45); M.front.emissiveIntensity = 0;
  for (const k of ['tail', 'lens', 'stop']) { M[k].emissive.setRGB(1, 0.035, 0.02); M[k].emissiveIntensity = 0; }
  return M;
}
// 材質を光らせる。on = 灯の点き具合 0〜1、stop = 制動灯 0〜1、day = 昼の明るさ 0〜1
//   黒・透明のテールランプ（userData.dark）は、昼に灯が点くと（雪・雨・もや）レンズ全体が赤く見えて純正と区別がつかなかった → 昼は尾灯の光を弱くする（v0.192.1）
export function lightMats(mats, on0, stop, day = 0) {
  for (const m of mats) { const k = m.userData.lamp; if (!k) continue; const on = m.userData.dark ? on0 * (1 - 0.94 * day) : on0;
    m.emissiveIntensity = k === 'front' ? on * 1.2 : k === 'stop' ? stop * 1.3 : k === 'tail' ? Math.max(on * 0.17, stop * 1.5) : Math.max(on * 0.07, stop * 0.6); }
}

// glb の面から灯の位置を調べ、尾灯のまわり・高い所の制動灯を分ける。g = glb、body = 車体の色の材質
export function fitLights(g, spec, M, body) {
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), T = { front: [], tail: [] }, reds = [];
  g.traverse((o) => {
    if (!o.isMesh) return; const k = o.material === M.front ? 'front' : o.material === M.tail ? 'tail' : null; if (o.userData.lampRed) reds.push(o); if (!k) return;
    const m = inv.clone().multiply(o.matrixWorld), p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, at = (v, i) => v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m);
    for (let i = 0; i < n; i += 3) { at(a, i); at(b, i + 1); at(c, i + 2); const x = (a.x + b.x + c.x) / 3; if (x < 0.05) continue;
      T[k].push([x, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3, b.clone().sub(a).cross(c.clone().sub(a)).length() / 2]); }
  });
  const mean = (L) => { const s = L.reduce((q, t) => { for (let i = 0; i < 3; i++) q[i] += t[i] * t[3]; q[3] += t[3]; return q; }, [0, 0, 0, 0]); return s[3] ? s.slice(0, 3).map((v) => v / s[3]) : null; };
  const top = Math.max(...T.front.map((t) => t[1])), F = FRONT[spec.id] || mean(T.front.filter((t) => t[1] > top - 0.2)) || [0.6, 0.65, -1.95]; // 低い所の補助灯は除く
  const R = mean(T.tail) || [0.6, 0.8, 1.9];
  if (T.tail.length && reds.length) {
    const y0 = Math.min(...T.tail.map((t) => t[1])) - 0.08, y1 = Math.max(...T.tail.map((t) => t[1])) + 0.08, H = HIGH[spec.id];
    for (const o of reds) { if (H) split(o, (q) => q.z > 0 && Math.abs(q.x) < 0.3 && q.y > H[0] && q.y < H[1], M.stop); split(o, (q) => q.z > 1.2 && Math.abs(q.x) > 0.25 && q.y > y0 && q.y < y1, M.lens); }
  }
  let pop = null;
  if (['nsx_na1', 'roadster_na6', 'ae86_trueno', 'ferrari_f40', 'ferrari_f355'].includes(spec.id)) { // 格納式の前照灯：点けると立ち上がる。大きさは [推]
    pop = new THREE.Group();
    for (const s of [-1, 1]) {
      const h = new THREE.Group(), na = spec.id === 'roadster_na6', lid = new THREE.Mesh(na ? new THREE.BoxGeometry(0.25, 0.19, 0.26) : new THREE.BoxGeometry(0.36, 0.13, 0.28), body), eye = new THREE.Mesh(na ? new THREE.CylinderGeometry(0.082, 0.082, 0.02, 20).rotateX(Math.PI / 2) : new THREE.BoxGeometry(0.29, 0.085, 0.02), M.front);
      eye.position.z = -0.141; h.add(lid, eye); if (na) { const rim = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.165, 0.01), new THREE.MeshLambertMaterial({ color: 0x1a1c1f })); rim.position.z = -0.131; h.add(rim); } h.position.set(s * F[0], F[1] - 0.02, F[2] + 0.16); pop.add(h);
    }
    pop.visible = false; g.add(pop);
  }
  return { front: F, rear: R, pop };
}

// 光の玉（前2・後ろ2）。見る向きで強さが変わる。描くのは4枚だけ
export class Flares {
  constructor(root) {
    dotTex ||= dot(); const mk = () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: true })); s.visible = false; root.add(s); return s; };
    this.f = [mk(), mk()]; this.r = [mk(), mk()]; this.v = new THREE.Vector3();
    for (const s of this.r) s.material.color.setRGB(1, 0.05, 0.03);
  }
  // F・R = root の座標での灯の位置（右側）、color = 前照灯の色、front・rear = 強さ 0〜1
  update(root, cam, F, R, color, front, rear) {
    const v = this.v.copy(cam); root.worldToLocal(v); const cx = v.x, cy = v.y, cz = v.z;
    const put = (s, P, sx, dir, k, size) => {
      const dx = cx - sx * P[0], dy = cy - P[1], dz = cz - P[2], d = Math.hypot(dx, dy, dz) || 1, c = Math.max(0, dir * dz / d); // c = 灯の正面から見ている度合い
      const a = k * c ** 3; s.visible = a > 0.01; if (!s.visible) return;
      s.position.set(sx * P[0], P[1], P[2]).add(this.v.set(dx, dy, dz).multiplyScalar(0.12 / d)); // 車体に埋まらないよう少し手前
      s.scale.setScalar(size * (1 + d * 0.018)); s.material.opacity = Math.min(1, a);
    };
    this.f.forEach((s, i) => { s.material.color.copy(color); put(s, F, i ? 1 : -1, -1, front, 1.5); });
    this.r.forEach((s, i) => put(s, R, i ? 1 : -1, 1, rear, 0.95));
  }
}
