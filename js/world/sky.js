// 空・光・時刻・天気。見た目の変化はすべてここで決める。
import * as THREE from 'three';
import { MIST } from './mist.js';
import { SEASONS, setSeason } from './season.js';

const LAT = 36.65 * Math.PI / 180; // 長野市付近の緯度

const skyVert = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`;
// 空：上と地平の色 + 太陽の方向の明るみ + 雲（計算で作る模様）+ 霧
const skyFrag = `uniform vec3 top; uniform vec3 horizon; uniform vec3 ground; uniform vec3 sunDir; uniform vec3 sunColor; uniform vec3 glow; uniform vec3 mistCol; uniform float mist;
uniform float cover; uniform float drift; uniform vec3 cloudLit; uniform vec3 cloudDark; varying vec3 vDir;
float h2(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return n2(p)*0.5 + n2(p*2.03+7.1)*0.27 + n2(p*4.1+3.7)*0.15 + n2(p*8.3+1.3)*0.08; }
void main(){ vec3 d = normalize(vDir); float h = d.y;
  vec3 c = h > 0.0 ? mix(horizon, top, pow(clamp(h,0.0,1.0), 0.55)) : mix(horizon, ground, clamp(-h*6.0,0.0,1.0));
  float s = max(dot(d, sunDir), 0.0), low = 1.0 - smoothstep(0.0, 0.6, h);
  c += glow * s*s*s*s * (0.35 + 0.65*low);
  float cl = 0.0;
  if (h > 0.01) {
    vec2 q = d.xz / (h + 0.18) * vec2(1.1, 1.7) + drift;
    float f = fbm(q);
    cl = smoothstep(1.0 - cover, 1.32 - cover, f) * smoothstep(0.01, 0.16, h);
    vec3 cc = mix(cloudLit, cloudDark, clamp((f - 1.0 + cover) * 1.7, 0.0, 1.0)) + glow * s*s*s * 0.6;
    c = mix(c, cc, cl * 0.9);
  }
  c += sunColor * (pow(s, 600.0) * 2.5 + pow(s, 24.0) * 0.12) * (1.0 - cl * 0.85);
  if (mist > 0.0) c = mix(c, mistCol + glow * s*s*s*s, 1.0 - exp(-mist / max(h, 0.015)));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

const C = (h) => new THREE.Color(h);
// 太陽の高さ（度）ごとの色
// glow = 太陽の方向の明るみ（朝焼け・夕焼け）
const KEYS = [
  { el: -18, top: C(0x060a18), hor: C(0x0c1226), sun: C(0x000000), glow: C(0x000000), amb: 0.05, dir: 0.0 },
  { el: -6, top: C(0x1a2748), hor: C(0x3a4468), sun: C(0x000000), glow: C(0x3a2418), amb: 0.2, dir: 0.0 },
  { el: -1.5, top: C(0x34507f), hor: C(0xa98a94), sun: C(0xff6a30), glow: C(0xc85a28), amb: 0.66, dir: 0.16 },
  { el: 2, top: C(0x4a6fa6), hor: C(0xe0b096), sun: C(0xff8c48), glow: C(0xd06a28), amb: 0.74, dir: 0.6 },
  { el: 7, top: C(0x4f7fbc), hor: C(0xe2cdb4), sun: C(0xffbe80), glow: C(0x8a5420), amb: 0.74, dir: 1.0 },
  { el: 15, top: C(0x4a80c4), hor: C(0xc6d8e8), sun: C(0xfff0d8), glow: C(0x1c140a), amb: 0.74, dir: 1.2 },
  { el: 40, top: C(0x3a78c8), hor: C(0xbfd8ee), sun: C(0xfffaf0), glow: C(0x000000), amb: 0.8, dir: 1.35 },
];

// 見た目だけの天気（路面の滑りやすさは変えない）。fogFar は、先の道が読みにくくならない遠さにしてある
export const WEATHERS = {
  clear: { label: '晴れ', gray: 0, light: 1, cover: 0.42, fogFar: 16000, fogNear: 300, wet: 0, snow: 0, rain: 0 },
  cloudy: { label: 'くもり', gray: 0.62, light: 0.5, cover: 0.82, fogFar: 7000, fogNear: 100, wet: 0, snow: 0, rain: 0 },
  rain: { label: '雨', gray: 0.75, light: 0.32, cover: 0.95, fogFar: 1500, fogNear: 40, wet: 1, snow: 0, rain: 1 },
  fog: { label: '霧', gray: 0.7, light: 0.5, cover: 0.9, fogFar: 1500, fogNear: 60, wet: 0, snow: 0, rain: 0 },
  snow: { label: '雪', gray: 0.68, light: 0.55, cover: 0.95, fogFar: 1100, fogNear: 40, wet: 0, snow: 1, rain: 0 },
};

// 雨・雪の粒：カメラのまわりの箱（幅 BOX m）の中に並べ、はみ出した粒は反対側へ回す。車のまわりは出さない
const BOX = 30, N = 6500;
const precipVert = `attribute float tip; uniform vec3 cam; uniform vec3 ofs; uniform vec3 streak; uniform vec3 car; uniform float size; varying float vA;
void main(){ vec3 p = mod(position + ofs - cam, ${BOX}.0) - ${BOX / 2}.0 + cam + streak * tip;
  vA = 1.0 - smoothstep(${BOX * 0.3}.0, ${BOX * 0.5}.0, length(p - cam));
  if (length((p - car).xz) < 2.7 && p.y < car.y + 1.7) vA = 0.0;
  vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = vA > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = clamp(size / max(-mv.z, 0.3), 1.0, 9.0); }`.replace(/(\d+\.\d+)\.0/g, '$1');
const precipFrag = `uniform vec3 color; uniform float opacity; uniform float round_; varying float vA;
void main(){ float a = opacity * vA; if (round_ > 0.5) a *= 1.0 - smoothstep(0.25, 0.5, length(gl_PointCoord - 0.5));
  gl_FragColor = vec4(color, a);
  #include <colorspace_fragment>
}`;

export class Sky {
  constructor(scene, renderer) {
    this.scene = scene;
    this.time = 16.5;        // 時（0〜24）
    this.mist = null;        // 霧の層（climate.js が決める）
    this.weather = 'clear';
    this.dayOfYear = dayOfYear(new Date());

    const geo = new THREE.SphereGeometry(28000, 32, 16);
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, ground: { value: new THREE.Color(0x30352a) },
        sunDir: { value: new THREE.Vector3() }, sunColor: { value: new THREE.Color() }, glow: { value: new THREE.Color() },
        mistCol: { value: new THREE.Color() }, mist: { value: 0 }, cover: { value: 0 }, drift: { value: Math.random() * 50 }, cloudLit: { value: new THREE.Color() }, cloudDark: { value: new THREE.Color() } },
    });
    this.skyMesh = new THREE.Mesh(geo, this.skyMat);
    this.skyMesh.renderOrder = -1;
    this.skyMesh.frustumCulled = false;
    scene.add(this.skyMesh);

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x404030, 0.6);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 1);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 600;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    scene.add(this.sun, this.sun.target);
    this.fog = new THREE.Fog(0xffffff, 200, 3000);
    scene.fog = this.fog;

    // 星
    const sp = [];
    for (let i = 0; i < 1500; i++) {
      const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      if (u < 0.05) continue;
      sp.push(r * Math.cos(th) * 26000, u * 26000, r * Math.sin(th) * 26000);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false });
    this.stars = new THREE.Points(sg, this.starMat);
    scene.add(this.stars);

    // 雨・雪の粒
    const mk = (pts, size) => {
      const pos = new Float32Array(N * 3 * (pts ? 1 : 2)), tip = new Float32Array(N * (pts ? 1 : 2));
      for (let i = 0; i < N; i++) {
        const p = [Math.random() * BOX, Math.random() * BOX, Math.random() * BOX];
        if (pts) pos.set(p, i * 3); else { pos.set([...p, ...p], i * 6); tip[i * 2 + 1] = 1; }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('tip', new THREE.BufferAttribute(tip, 1));
      const m = new THREE.ShaderMaterial({ vertexShader: precipVert, fragmentShader: precipFrag, transparent: true, depthWrite: false, uniforms: {
        cam: { value: new THREE.Vector3() }, ofs: { value: new THREE.Vector3() }, streak: { value: new THREE.Vector3() }, car: { value: new THREE.Vector3() },
        size: { value: size }, color: { value: new THREE.Color() }, opacity: { value: 1 }, round_: { value: pts ? 1 : 0 } } });
      const o = pts ? new THREE.Points(g, m) : new THREE.LineSegments(g, m);
      o.frustumCulled = false; o.visible = false; scene.add(o); return o;
    };
    this.rain = mk(false, 0); this.rain.geometry.setDrawRange(0, 2 * Math.round(N * 0.6)); // 雨の筋は6割に（yas 2026-12-31）
    this.snow = mk(true, 34);
    this.precipOffset = 0;

    this.sunDir = new THREE.Vector3();
    this.darkness = 0;
  }

  sunDirection(hour) {
    const decl = -23.44 * Math.PI / 180 * Math.cos(2 * Math.PI * (this.dayOfYear + 10) / 365);
    const B = 2 * Math.PI * (this.dayOfYear - 81) / 364, eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B); // 均時差（分）
    const H = (hour - 12 + (138.2 - 135) / 15 + eot / 60) * 15 * Math.PI / 180; // 日本時間 → 長野の太陽の時刻
    const up = Math.sin(LAT) * Math.sin(decl) + Math.cos(LAT) * Math.cos(decl) * Math.cos(H);
    const east = -Math.cos(decl) * Math.sin(H);
    const north = Math.cos(LAT) * Math.sin(decl) - Math.sin(LAT) * Math.cos(decl) * Math.cos(H);
    return new THREE.Vector3(east, up, -north).normalize();
  }

  // 季節：景色の色と、太陽の通り道（日の出・日の入り）
  setSeason(k) { this.season = SEASONS[k] ? k : 'summer'; setSeason(this.season); this.dayOfYear = SEASONS[k] ? SEASONS[k].day : dayOfYear(new Date()); this._st = {}; }

  // 太陽が高さ el 度を通る時刻（日の出・日の入り）
  sunTimes(el = 0) {
    this._st ??= {};
    return this._st[el] ??= (() => {
      const y = Math.sin(el * Math.PI / 180), up = (h) => this.sunDirection(h).y > y;
      let sr = 12, ss = 12;
      while (sr > 2 && up(sr)) sr -= 0.01;
      while (ss < 22 && up(ss)) ss += 0.01;
      return { sr, ss };
    })();
  }

  // focus = 車の位置、cam = カメラの位置、vel = 車の速さ（雨の筋の傾き）、roofed = トンネルなど屋根の下
  update(dt, focus, course, cam = focus, vel = null, roofed = false) {
    const W = WEATHERS[this.weather];
    const d = this.sunDirection(this.time);
    this.sunDir.copy(d);
    const el = Math.asin(d.y) * 180 / Math.PI; this.sunElev = el;
    // 色を補間
    let k0 = KEYS[0], k1 = KEYS[KEYS.length - 1], t = 0;
    if (el <= KEYS[0].el) { k1 = k0; }
    else if (el >= k1.el) { k0 = k1; }
    else for (let i = 0; i < KEYS.length - 1; i++) if (el >= KEYS[i].el && el < KEYS[i + 1].el) { k0 = KEYS[i]; k1 = KEYS[i + 1]; t = (el - k0.el) / (k1.el - k0.el); break; }
    const top = k0.top.clone().lerp(k1.top, t), hor = k0.hor.clone().lerp(k1.hor, t), sunC = k0.sun.clone().lerp(k1.sun, t), glow = k0.glow.clone().lerp(k1.glow, t);
    let amb = k0.amb + (k1.amb - k0.amb) * t, dir = k0.dir + (k1.dir - k0.dir) * t;
    // 天気で灰色に寄せる
    const lum = (c) => 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;
    const grayT = new THREE.Color().setScalar(lum(top) * 1.1), grayH = new THREE.Color().setScalar(lum(hor) * 1.05);
    top.lerp(grayT, W.gray); hor.lerp(grayH, W.gray);
    dir *= W.light;
    amb *= (0.75 + 0.25 * W.light) * (1 + 0.35 * W.gray); // 曇りや雨の日は影が弱く、まわり全体が明るい
    glow.multiplyScalar(0.25 + 0.75 * W.light * W.light);
    const U = this.skyMat.uniforms;
    U.glow.value.copy(glow);
    // 雲：低い太陽では染まり、曇りの日は灰色
    U.cover.value = W.cover; U.drift.value += dt * 0.004;
    U.cloudLit.value.copy(hor).lerp(new THREE.Color(1, 1, 1), 0.45 * Math.min(1, amb * 1.3)).lerp(sunC, 0.25 * Math.min(1, dir)).multiplyScalar(1 - W.gray * 0.12);
    U.cloudDark.value.copy(hor).lerp(top, 0.45).multiplyScalar(0.92 - W.gray * 0.22);
    this.skyMat.uniforms.top.value.copy(top);
    this.skyMat.uniforms.horizon.value.copy(hor);
    this.skyMat.uniforms.sunDir.value.copy(d);
    this.skyMat.uniforms.sunColor.value.copy(sunC).multiplyScalar(W.light < 1 ? 0 : 1);
    this.skyMat.uniforms.ground.value.copy(hor).multiplyScalar(0.45);

    // 夜は月明かり（青っぽく弱い）
    const night = Math.min(1, Math.max(0, (-el - 2) / 10));
    this.darkness = night;
    const lightDir = el > -2 ? d : new THREE.Vector3(-d.x, Math.max(0.4, -d.y), -d.z).normalize();
    const lightCol = el > -2 ? sunC.clone() : new THREE.Color(0x8fa6d8);
    const lightInt = el > -2 ? dir : 0.12 * W.light;
    this.sun.color.copy(lightCol);
    this.sun.intensity = lightInt * 2.2;
    this.hemi.color.copy(top).lerp(new THREE.Color(1, 1, 1), 0.35);
    this.hemi.groundColor.copy(hor).multiplyScalar(0.4);
    this.hemi.intensity = amb * 1.6 + 0.04;
    this.sun.castShadow = lightInt > 0.05;
    this.sun.shadow.intensity = 1 - W.gray * 0.6;

    // 標高で濃さの変わる霧（mist.js）。朝もやは日が高くなると薄れる
    const M = this.mist, P = MIST.mistP.value;
    const mc = hor.clone().lerp(new THREE.Color().setScalar(lum(hor) * (M?.sea ? 1.35 : 1.2) + 0.03), M?.sea ? 0.75 : 0.5);
    P.x = M ? M.d * (M.kind === 'morning' && !M.sea ? 1 - Math.min(1, Math.max(0, (el - 9) / 12)) : 1) : 0;
    P.w = M?.w || 0; if (M) { P.y = M.y0; P.z = M.k; }
    Object.assign(MIST.mistC.value, { x: mc.r, y: mc.g, z: mc.b });
    Object.assign(MIST.glowD.value, { x: d.x, y: d.y, z: d.z });
    Object.assign(MIST.glowC.value, { x: glow.r, y: glow.g, z: glow.b });
    U.mistCol.value.copy(mc);
    if (P.x > 0 && cam) { // 空の方へ見た時の霧の厚み
      const a = (cam.y - M.y0) * M.k; // 正 = 霧の外側
      U.mist.value = M.k > 0 ? P.x * (a > 0 ? Math.exp(-a) / M.k : 1 / M.k + (M.y0 - cam.y)) * 0.6 : P.x * 90 * Math.exp(-Math.max(0, a) * 0.6);
    } else U.mist.value = 0;

    this.fog.color.copy(hor);
    this.fog.near = W.fogNear; this.fog.far = W.fogFar;
    this.starMat.opacity = night * (1 - W.gray);

    if (focus) {
      this.skyMesh.position.copy(focus);
      this.stars.position.copy(focus);
      this.sun.position.copy(focus).addScaledVector(lightDir, 300);
      this.sun.target.position.copy(focus);
      // 雨・雪：落ちる向きに、車から見た流れの分だけ筋を傾ける。粒の明るさは空に合わせる
      this.precipOffset += dt;
      this.rain.visible = W.rain > 0 && !roofed;
      this.snow.visible = W.snow > 0 && !roofed;
      const T = this.precipOffset, lit = lum(hor);
      for (const [o, fall, wind, len] of [[this.rain, 9, 0.2 + 2.4 * (this.wind ?? 0.4), 0.028], [this.snow, 1.7, 0.2 + 1.2 * (this.wind ?? 0.4), 0]]) {
        if (!o.visible) continue;
        const u = o.material.uniforms;
        u.cam.value.copy(cam); u.car.value.copy(focus);
        u.ofs.value.set((wind * T + (len ? 0 : Math.sin(T * 0.7) * 0.8)) % BOX, -(fall * T) % BOX, (len ? 0 : Math.cos(T * 0.5) * 0.8));
        if (len) u.streak.value.set(wind, -fall, 0).multiplyScalar(-len * 1.6).addScaledVector(vel || u.car.value.clone().setScalar(0), len);
        u.color.value.setScalar(Math.min(1, len ? 0.12 + lit * 1.05 : 0.2 + lit * 1.5));
        u.opacity.value = len ? 0.55 : 0.95;
      }
    }

    if (course) {
      // 路面の濡れ（見た目だけ。雪は降るだけで積もらせない）
      if (course.roadMat) {
        for (const [m, hex] of [[course.roadMat, course.data.hi ? 0xa2a2a3 : 0x6a6d71], [course.concMat, 0xcbc6ba]]) {
          if (!m) continue;
          const base = new THREE.Color(hex);
          if (W.wet) base.multiplyScalar(1 - 0.35 * W.wet);
          m.color.copy(base);
        }
      }
      if (course.snowRoofMat) course.snowRoofMat.color.setScalar((1 - 0.93 * night)); // スノーシェッドの屋根を通る空の明るさ
      if (course.data.rings && course.concMat) course.concMat.emissive.setHex(0x2e2c28).multiplyScalar(1 - night); // 屋根を通ったやわらかい光
    }
  }
}

function dayOfYear(d) { return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000); }
