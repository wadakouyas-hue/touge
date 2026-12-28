// 星3以上の生きもの・景色に出会った時の知らせ（v0.146、yas 2026-12-28「星3以上は遭遇したらエフェクトで分かるように」）
//   画面のふちの光・名前の帯・段階ごとの音・その場に立つ光の柱。初めてでなくても毎回出る。運転のじゃまにならないよう、画面の真ん中には何も出さない。点滅もしない
//   軽くするため：ふちの光は透明度だけを動かす。柱は板1枚で、出ている4秒の間だけ描く。長さ・明るさ・色は [推]
import * as THREE from 'three';
const LEN = 4.2;
export const levelOf = (s) => (!s || s.r < 3 ? 0 : s.r === 5 ? 3 : s.r > 3 ? 2 : 1);
export class RareFx {
  constructor(scene, edge) { this.scene = scene; this.edge = edge; this.t = LEN; this.m = null; this.timer = 0; }
  make() {
    const V = (v) => ({ value: v }), g = new THREE.PlaneGeometry(1, 1);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: V(0), lv: V(1), air: V(0) },
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float t; uniform float lv; uniform float air; varying vec2 u;
void main(){ float k = smoothstep(0.0, 0.35, t) * (1.0 - smoothstep(2.6, 4.2, t)); vec3 c = lv < 1.5 ? vec3(1.0, 0.62, 0.12) : lv < 2.5 ? vec3(1.0, 0.45, 0.70) : 0.5 + 0.5 * cos(6.283 * (u.y * 1.2 - t * 0.35 + vec3(0.0, 0.33, 0.67)));
  float x = abs(u.x - 0.5) * 2.0, a; if (air > 0.5) { float r = length(u - 0.5) * 2.0, R = 0.35 + 0.5 * fract(t * 0.5); a = exp(-pow((r - R) / 0.05, 2.0)) * (1.0 - smoothstep(0.6, 0.9, r)) + 0.25 * max(0.0, 1.0 - r); }
  else a = (0.75 * pow(max(0.0, 1.0 - x), 3.0) + 0.5 * exp(-x * x * 90.0)) * smoothstep(0.0, 0.04, u.y) * pow(1.0 - u.y, 1.3);
  gl_FragColor = vec4(c, a * k * 0.8); if (gl_FragColor.a < 0.004) discard;
#include <colorspace_fragment>
}` })); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 3; this.scene.add(this.m);
  }
  // lv 1 星3・2 極まれ・3 超激レア。where() = 今いる場所 {x,y,z,air}（景色は null）
  start(lv, where) {
    const e = this.edge; e.className = 'lv' + lv; void e.offsetWidth; e.classList.add('on'); clearTimeout(this.timer); this.timer = setTimeout(() => { e.className = ''; }, 4300);
    this.where = where || null; this.t = where ? 0 : LEN; if (where) { if (!this.m) this.make(); this.m.material.uniforms.lv.value = lv; }
  }
  hide() { this.t = LEN; if (this.m) this.m.visible = false; }
  update(dt, cam) {
    if (this.t >= LEN) return; this.t += dt; const p = this.t < LEN && this.where?.(), m = this.m; m.visible = !!p; if (!p) { if (this.t < LEN) this.t = LEN; return; }
    const d = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z), k = Math.max(1, d / 45), u = m.material.uniforms; u.t.value = this.t; u.air.value = p.air ? 1 : 0;
    m.scale.set((p.air ? 7 : 2.6) * k, (p.air ? 7 : 11) * k, 1); m.position.set(p.x, p.y + (p.air ? 0 : 5.5 * k), p.z); m.rotation.y = Math.atan2(cam.x - p.x, cam.z - p.z);
  }
}
