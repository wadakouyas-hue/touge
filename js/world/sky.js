// 空・光・時刻・天気。見た目の変化はすべてここで決める。
import * as THREE from 'three';

const LAT = 36.65 * Math.PI / 180; // 長野市付近の緯度

const skyVert = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`;
const skyFrag = `uniform vec3 top; uniform vec3 horizon; uniform vec3 ground; uniform vec3 sunDir; uniform vec3 sunColor; uniform float sunSize; varying vec3 vDir;
void main(){ vec3 d = normalize(vDir); float h = d.y;
  vec3 c = h > 0.0 ? mix(horizon, top, pow(clamp(h,0.0,1.0), 0.55)) : mix(horizon, ground, clamp(-h*6.0,0.0,1.0));
  float s = max(dot(d, sunDir), 0.0);
  c += sunColor * (pow(s, 600.0/sunSize) * 2.5 + pow(s, 8.0) * 0.25);
  gl_FragColor = vec4(c, 1.0); }`;

const C = (h) => new THREE.Color(h);
// 太陽の高さ（度）ごとの色
const KEYS = [
  { el: -18, top: C(0x02040c), hor: C(0x060a16), sun: C(0x000000), amb: 0.05, dir: 0.0 },
  { el: -6, top: C(0x0b1430), hor: C(0x2a2f4a), sun: C(0x000000), amb: 0.12, dir: 0.0 },
  { el: -1, top: C(0x243866), hor: C(0xd2785a), sun: C(0xff7a3a), amb: 0.3, dir: 0.15 },
  { el: 5, top: C(0x3a5f9c), hor: C(0xf0a868), sun: C(0xffa860), amb: 0.5, dir: 0.75 },
  { el: 15, top: C(0x3f73bb), hor: C(0xbcd2e6), sun: C(0xfff0d8), amb: 0.7, dir: 1.15 },
  { el: 40, top: C(0x2f6dc2), hor: C(0xb7d3ec), sun: C(0xfffaf0), amb: 0.8, dir: 1.35 },
];

export const WEATHERS = {
  clear: { label: '晴れ', gray: 0, light: 1, fogFar: 16000, fogNear: 300, wet: 0, snow: 0, rain: 0 },
  cloudy: { label: 'くもり', gray: 0.65, light: 0.5, fogFar: 6000, fogNear: 100, wet: 0, snow: 0, rain: 0 },
  rain: { label: '雨', gray: 0.8, light: 0.35, fogFar: 600, fogNear: 20, wet: 1, snow: 0, rain: 1 },
  fog: { label: '霧', gray: 0.75, light: 0.45, fogFar: 140, fogNear: 5, wet: 0.4, snow: 0, rain: 0 },
  snow: { label: '雪', gray: 0.7, light: 0.55, fogFar: 450, fogNear: 10, wet: 0.2, snow: 1, rain: 0 },
};

export class Sky {
  constructor(scene, renderer) {
    this.scene = scene;
    this.time = 16.5;        // 時（0〜24）
    this.timeSpeed = 0;      // 1秒あたり何分進むか（0 = 止める）
    this.weather = 'clear';
    this.dayOfYear = dayOfYear(new Date());

    const geo = new THREE.SphereGeometry(28000, 32, 16);
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, ground: { value: new THREE.Color(0x30352a) },
        sunDir: { value: new THREE.Vector3() }, sunColor: { value: new THREE.Color() }, sunSize: { value: 1 } },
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
    const N = 4000;
    const rp = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) {
      const x = (Math.random() - 0.5) * 60, y = Math.random() * 60, z = (Math.random() - 0.5) * 60;
      rp.set([x, y, z, x, y - 0.5, z], i * 6);
    }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    this.rainMat = new THREE.LineBasicMaterial({ color: 0xaab4c0, transparent: true, opacity: 0.45 });
    this.rain = new THREE.LineSegments(rg, this.rainMat);
    this.rain.frustumCulled = false;
    scene.add(this.rain);
    const snp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) snp.set([(Math.random() - 0.5) * 60, Math.random() * 60, (Math.random() - 0.5) * 60], i * 3);
    const sng = new THREE.BufferGeometry(); sng.setAttribute('position', new THREE.BufferAttribute(snp, 3));
    this.snowMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.12, transparent: true, opacity: 0.9 });
    this.snow = new THREE.Points(sng, this.snowMat);
    this.snow.frustumCulled = false;
    scene.add(this.snow);
    this.precipOffset = 0;

    this.sunDir = new THREE.Vector3();
    this.darkness = 0;
  }

  sunDirection(hour) {
    const decl = -23.44 * Math.PI / 180 * Math.cos(2 * Math.PI * (this.dayOfYear + 10) / 365);
    const H = (hour - 12) * 15 * Math.PI / 180;
    const up = Math.sin(LAT) * Math.sin(decl) + Math.cos(LAT) * Math.cos(decl) * Math.cos(H);
    const east = -Math.cos(decl) * Math.sin(H);
    const north = Math.cos(LAT) * Math.sin(decl) - Math.sin(LAT) * Math.cos(decl) * Math.cos(H);
    return new THREE.Vector3(east, up, -north).normalize();
  }

  update(dt, focus, course) {
    if (this.timeSpeed) this.time = (this.time + dt * this.timeSpeed / 60) % 24;
    const W = WEATHERS[this.weather];
    const d = this.sunDirection(this.time);
    this.sunDir.copy(d);
    const el = Math.asin(d.y) * 180 / Math.PI; this.sunElev = el;
    // 色を補間
    let k0 = KEYS[0], k1 = KEYS[KEYS.length - 1], t = 0;
    if (el <= KEYS[0].el) { k1 = k0; }
    else if (el >= k1.el) { k0 = k1; }
    else for (let i = 0; i < KEYS.length - 1; i++) if (el >= KEYS[i].el && el < KEYS[i + 1].el) { k0 = KEYS[i]; k1 = KEYS[i + 1]; t = (el - k0.el) / (k1.el - k0.el); break; }
    const top = k0.top.clone().lerp(k1.top, t), hor = k0.hor.clone().lerp(k1.hor, t), sunC = k0.sun.clone().lerp(k1.sun, t);
    let amb = k0.amb + (k1.amb - k0.amb) * t, dir = k0.dir + (k1.dir - k0.dir) * t;
    // 天気で灰色に寄せる
    const lum = (c) => 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;
    const grayT = new THREE.Color().setScalar(lum(top) * 1.1), grayH = new THREE.Color().setScalar(lum(hor) * 1.05);
    top.lerp(grayT, W.gray); hor.lerp(grayH, W.gray);
    dir *= W.light;
    amb *= 0.75 + 0.25 * W.light;
    this.skyMat.uniforms.top.value.copy(top);
    this.skyMat.uniforms.horizon.value.copy(hor);
    this.skyMat.uniforms.sunDir.value.copy(d);
    this.skyMat.uniforms.sunColor.value.copy(sunC).multiplyScalar(W.light * W.light);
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

    this.fog.color.copy(hor);
    this.fog.near = W.fogNear; this.fog.far = W.fogFar;
    this.starMat.opacity = night * (1 - W.gray);

    if (focus) {
      this.skyMesh.position.copy(focus);
      this.stars.position.copy(focus);
      this.sun.position.copy(focus).addScaledVector(lightDir, 300);
      this.sun.target.position.copy(focus);
      // 雨・雪
      this.precipOffset += dt;
      this.rain.visible = W.rain > 0;
      this.snow.visible = W.snow > 0;
      if (this.rain.visible) {
        // 粒は高さ 0〜60m に並べてあり、30m 下がったら元に戻す（つなぎ目が見えない）
        this.rain.position.set(focus.x, focus.y - 25 - ((this.precipOffset * 14) % 30), focus.z);
      }
      if (this.snow.visible) {
        this.snow.position.set(focus.x + Math.sin(this.precipOffset * 0.5) * 1.5, focus.y - 25 - ((this.precipOffset * 1.6) % 30), focus.z);
      }
    }

    if (course) {
      // 路面の濡れ、雪の積もり
      if (course.roadMat) {
        for (const [m, hex] of [[course.roadMat, 0x6a6d71], [course.concMat, 0xcbc6ba]]) {
          if (!m) continue;
          const base = new THREE.Color(hex);
          if (W.wet) base.multiplyScalar(1 - 0.35 * W.wet);
          if (W.snow) base.lerp(new THREE.Color(0xd8dde2), 0.55);
          m.color.copy(base);
        }
      }
      if (course.snowRoofMat) course.snowRoofMat.color.setScalar((1 - 0.93 * night) * (W.snow ? 0.8 : 1)); // スノーシェッドの屋根を通る空の明るさ
      if (course.data.rings && course.concMat) course.concMat.emissive.setHex(0x2e2c28).multiplyScalar(1 - night); // 屋根を通ったやわらかい光
      if (course.farMat) course.farMat.emissive.setScalar(W.snow ? 0.42 * (0.4 + 0.6 * (1 - night)) : 0);
      if (course.terrainMat) course.terrainMat.emissive.setScalar(W.snow ? 0.42 * (0.4 + 0.6 * (1 - night)) : 0);
      if (course.treeMat) course.treeMat.emissive.setScalar(W.snow ? 0.12 : 0);
      if (course.shoulderMat) course.shoulderMat.emissive.setScalar(W.snow ? 0.35 : 0);
    }
  }
}

function dayOfYear(d) { return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000); }
