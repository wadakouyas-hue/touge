// 景色の一場面（v0.120、yas 2026-12-27「花火みたいな景色のギミックまた追加しよう」）。見た目だけで、走り・タイム・路面は変えない
//   走るたびの抽選 rollSights（climate.js から）で決まり、リプレイの空（rep.sky.show.sights = { k: [名前…], seed }）に残る。割合・大きさ・場所・速さは Claude が決めた値 [推]
//   軽くするため：画像なし。空の物は板1枚（模様は描く計算の中）、舞う物は点の集まり1つ。出る時に初めて作り、出ていない物は描く命令も計算も0
//   近くで見えたら（seen）図鑑に載る。前からある花火・ホタル・流れ星・雲海（moments.js）もここで判定する
import * as THREE from 'three';
import { MORE, RARE, CLOUDS, SKY2, HEAD2, MAKE2, UP2, PEAK, rollMore } from './sights2.js';
const h = (n) => { const x = Math.sin(n * 91.7 + 3.1) * 43758.5453; return x - Math.floor(x); }, D = Math.PI / 180;
const S = (id, name, r, at, t) => ({ id: 's_' + id, k: id, name, r, at, t, scene: true });
// 図鑑の一覧。id は記録のキーなので変えない
export const SIGHTS = [
  S('fire', '花火', 2, '夏の夕方から夜', '遠くの町で上がる打ち上げ花火。光が見えてから、少し遅れて音が届きます。'),
  S('fly', 'ホタル', 2, '夏の夜（街の外・標高1300mまで）', '水辺や田のそばで、ゆっくりと明滅しながら飛びます。'),
  S('star', '流れ星', 2, '晴れた夜（冬に多い）', '宇宙の小さなちりが空気にぶつかって光る、1秒ほどの光の筋です。'),
  S('sea', '雲海', 3, '秋の朝（標高1000mを超えるコース）', '盆地にたまった霧を、高い所から見下ろした景色です。'),
  S('rainbow', '虹', 2, '雨の日の昼、まれに晴れやくもりの昼', '太陽を背にした空に出ます。外側が赤、内側が紫です。'),
  S('halo', '日暈（ひがさ）', 1, '春から秋の晴れた昼', '薄い雲の氷の粒で光が曲がり、太陽のまわりに輪ができます。'),
  S('contrail', '飛行機雲', 1, '晴れた昼', '高い空を飛ぶ飛行機の後ろにできる、細長い雲です。'),
  S('ladder', '天使のはしご', 2, 'くもりの日の朝や夕方', '雲のすき間から、光の筋が地上へ差す景色です。'),
  S('milky', '天の川', 2, '夏の晴れた夜', '銀河系を内側から見た、星の集まりです。南の空が明るく見えます。'),
  S('iss', '宇宙ステーション', 2, '晴れた日の明け方や夕暮れ', '明るい点が、点滅せずに数分で空を横切ります。'),
  S('bolt', '遠くの稲光', 2, '夏の夕方から夜', '遠くの積乱雲が光っています。音はかなり遅れて届きます。'),
  S('pillar', '太陽柱', 3, '冬の晴れた日の出・日の入り', '空気中の氷の粒が光を返し、太陽の上に光の柱が立ちます。'),
  S('balloon', '熱気球', 2, '春から秋の晴れやくもりの朝', '風の弱い朝に飛びます。長野県では佐久の気球の大会が知られています。'),
  S('para', 'パラグライダー', 1, '春から秋の晴れた昼', '山の斜面を上る風に乗って、ゆっくり回りながら飛びます。'),
  S('sakura', '桜吹雪', 1, '春の昼（標高1200mまで）', '満開を過ぎた桜の花びらが、風に舞います。'),
  S('leaf', '舞い散る落ち葉', 1, '秋の昼', '色づいた葉が、風に乗って落ちてきます。'),
  S('kaza', '風花（かざはな）', 2, '冬の晴れやくもりの昼', '晴れた空から、風に運ばれた雪がちらちらと舞います。'),
  S('dust', 'ダイヤモンドダスト', 3, '冬の晴れた朝（標高1000m以上）', '空気中の水分が凍った細かい氷が、日の光できらめきます。'),
  S('koi', '鯉のぼり', 1, '春の昼', '道ばたの広い所に立つ鯉のぼり。長野県には、ひと月遅れで飾る地域もあります。'),
  S('dondo', 'どんど焼き', 2, '冬の夕方から夜（標高1200mまで）', '正月飾りやだるまを燃やして、一年の無事を願う小正月の行事です。'),
  ...MORE.map((a) => S(...a)), ...RARE.map(([k, n, at, t]) => ({ ...S(k, n, 5, at, t), odd: 'myth' })),
];
export const sightById = Object.fromEntries(SIGHTS.map((s) => [s.id, s]));

// 走るたびの抽選。el = 始まりの太陽の高さ（度）、spots = 道ばたの空き地の数。空の物は雲も入れて2つまで、地面の近くの物（陽炎など）はほかに1つ。超激レアは先に決める（sights2.js）
const LOW = new Set(['kagero', 'nigemizu', 'tsumuji']);
export function rollSights(o) {
  const { season, w, time, el, sr, ss, lo, hi, spots } = o;
  const P = [], day = el > 4, clear = w === 'clear', calm = clear || w === 'cloudy', warm = season !== 'winter', noon = (sr + ss) / 2, late = time > ss - 0.9 || time < sr - 1.6, add = (k, p) => { if (Math.random() < p) P.push([Math.random(), k]); };
  if (day && el < 38) add('rainbow', w === 'rain' ? 0.75 : warm && calm ? 0.05 : 0);
  if (clear && warm && el > 12 && el < 42) add('halo', 0.22);
  if (clear && day) add('contrail', 0.24);
  if (w === 'cloudy' && el > 6 && el < 36) add('ladder', 0.45);
  if (clear && season === 'summer' && (time > ss + 0.7 || time < sr - 1.6)) add('milky', hi > 700 ? 0.95 : 0.6);
  if (clear && el > -16 && el < (time > noon ? 7 : -3)) add('iss', 0.3); // 夕方は、走っている間に暗くなる分も見て決める
  if (season === 'summer' && calm && late) add('bolt', clear ? 0.12 : 0.45);
  if (clear && !warm && el > -3 && el < (time > noon ? 9 : 3)) add('pillar', 0.45);
  if (calm && warm && time > sr + 0.2 && time < sr + 2.4) add('balloon', 0.35);
  if (clear && warm && time > sr + 2.2 && time < ss - 1.5) add('para', 0.25);
  if (calm && season === 'spring' && day && lo < 1200) add('sakura', 0.45);
  if (calm && season === 'autumn' && day) add('leaf', 0.45);
  if (calm && !warm && el > 8) add('kaza', 0.25);
  if (clear && !warm && time < noon - 2 && el > -1 && hi > 1000) add('dust', 0.6);
  if (spots && season === 'spring' && w !== 'rain' && day) add('koi', 0.4);
  if (spots && !warm && calm && time > ss - 0.9 && time < 20.5 && lo < 1200) add('dondo', 0.5);
  const M = rollMore(o); P.push(...M.P); if (M.cloud) P.push([Math.random() * 0.7, M.cloud]); P.sort((a, b) => a[0] - b[0]); const names = P.map((p) => p[1]), low = names.filter((k) => LOW.has(k)).slice(0, 1);
  const k = [...(M.ur ? [M.ur] : []), ...names.filter((q) => !LOW.has(q))].slice(0, 2).concat(low);
  return k.length ? { k, seed: 1 + Math.floor(Math.random() * 9999) } : null;
}

// ---- 空の板：カメラを中心に、向き（方位 az と高さ el、ラジアン）で場所を決める。az は 0 = 南、正 = 東
const PATCH = { // [方位の幅の半分, 下の高さ, 上の高さ]
  rainbow: [1.05, -0.05, 0.98], halo: [1.0, -0.05, 1.4], ladder: [0.75, -0.05, 0.7], pillar: [0.12, -0.06, 0.45], milky: [1.5, 0.02, 1.45], contrail: [1.15, 0.08, 0.6], iss: [1.2, 0.1, 0.5], bolt: [0.7, -0.03, 0.62] };
const skyV = `uniform float az; uniform float ey; uniform float R; uniform float far; varying vec3 vD; varying vec2 vP;
void main(){ float a = az + position.x, e = position.y + ey; vD = vec3(sin(a) * cos(e), sin(e), cos(a) * cos(e)); vP = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + vD * R, 1.0); if (far > 0.5) gl_Position.z = gl_Position.w; }`;
const skyF = {
  rainbow: `float a = degrees(acos(clamp(dot(d, -sun), -1.0, 1.0))), x = (a - 40.0) / 2.5, y = (53.6 - a) / 3.4;
    vec3 c1 = clamp(1.25 - abs(vec3(x) - vec3(0.86, 0.52, 0.2)) * 3.0, 0.0, 1.0), c2 = clamp(1.25 - abs(vec3(y) - vec3(0.86, 0.52, 0.2)) * 3.0, 0.0, 1.0);
    float b1 = smoothstep(-0.12, 0.15, x) * (1.0 - smoothstep(0.85, 1.12, x)), b2 = smoothstep(-0.12, 0.15, y) * (1.0 - smoothstep(0.85, 1.12, y));
    c = b1 > b2 ? c1 + 0.12 : c2 + 0.12; al = max(max(b1 * 0.5, b2 * 0.13), a < 40.2 ? 0.05 : 0.0); if (al < 0.051 && b1 < 0.05) c = vec3(1.0); al *= smoothstep(-0.05, 0.06, vP.y);`,
  halo: `float a = degrees(acos(clamp(dot(d, sun), -1.0, 1.0))); c = mix(vec3(1.0, 0.72, 0.5), vec3(0.96, 0.98, 1.0), smoothstep(21.6, 23.2, a)); al = smoothstep(21.2, 22.3, a) * (1.0 - smoothstep(22.6, 26.5, a)) * 0.5 + 0.10 * (1.0 - smoothstep(22.0, 40.0, a)) * step(22.0, a);`,
  ladder: `vec2 q = vec2(vP.x, vP.y - sunEl); float r = length(q), th = atan(q.x, -q.y); float n = n1(th * 9.0 + seed + t * 0.01) * 0.65 + n1(th * 23.0 - seed) * 0.35;
    c = vec3(1.0, 0.93, 0.76); al = smoothstep(0.42, 0.72, n) * smoothstep(0.04, 0.12, r) * (1.0 - smoothstep(0.25, 0.7, r)) * (1.0 - smoothstep(0.75, 1.25, abs(th))) * 0.42 + 0.5 * exp(-r * r * 900.0);`,
  pillar: `float y = vP.y - sunEl; float w = 0.010 + 0.012 * max(y, 0.0); c = mix(vec3(1.0, 0.62, 0.28), vec3(1.0, 0.86, 0.62), exp(-y * 9.0)); al = exp(-vP.x * vP.x / (w * w)) * exp(-max(y, 0.0) * 6.5) * smoothstep(-0.03, 0.0, y) * 0.85;`,
  milky: `float s = dot(d, normalize(vec3(1.0, -0.573, -0.10))), u = atan(d.y, d.z); float n = n2(vec2(u * 7.0, s * 16.0) + seed) * 0.55 + n2(vec2(u * 19.0, s * 40.0)) * 0.45, core = exp(-pow((u - 0.35) / 0.4, 2.0));
    float band = exp(-pow(s / (0.13 + 0.06 * core), 2.0)), dark = exp(-pow((s + 0.03 * sin(u * 5.0)) / 0.035, 2.0)) * smoothstep(0.35, 0.7, n2(vec2(u * 11.0, s * 9.0) + 7.0));
    c = mix(vec3(0.62, 0.70, 0.95), vec3(1.0, 0.86, 0.70), core * 0.7); al = band * (0.35 + 0.9 * n) * (0.26 + 0.30 * core) * (1.0 - 0.75 * dark) * smoothstep(0.03, 0.3, vP.y);`,
  contrail: `float q = mod(t, 330.0), a0 = 0.33 + 0.05 * sin(seed), sl = 0.12 * cos(seed * 2.3), dir = step(0.5, fract(seed * 0.37)) * 2.0 - 1.0; vec2 p = vec2(vP.x * dir, (vP.y - a0 - sl * vP.x)); float tip = -0.75 + q * 0.0095, age = (tip - p.x) / 0.0095;
    float w = 0.0022 + 0.00006 * max(age, 0.0), n = n2(vec2(p.x * 46.0, p.y * 60.0) + seed), y = p.y + (n - 0.5) * w * 1.6 * smoothstep(20.0, 90.0, age); c = mix(vec3(1.0), vec3(1.0, 0.72, 0.52), low);
    al = step(1.0, age) * exp(-y * y / (w * w)) * exp(-max(age, 0.0) / 130.0) * (0.75 + 0.35 * n) * 0.85; vec2 e = vec2(p.x - tip, p.y); float pl = 1.0 - smoothstep(0.0010, 0.0022, length(e * vec2(0.55, 1.0))); al = max(al, pl); al *= 1.0 - smoothstep(0.95, 1.1, abs(vP.x));`,
  iss: `float q = mod(t + 8.0, 260.0), dir = step(0.5, fract(seed * 0.37)) * 2.0 - 1.0, x = -1.0 + q * 0.0115; vec2 p = vec2((vP.x * dir - x) * cos(vP.y), vP.y - 0.2 - 0.16 * cos(x * 1.4)); float r = length(p);
    c = vec3(1.0, 0.98, 0.9); al = ((1.0 - smoothstep(0.0022, 0.0040, r)) + 0.5 * exp(-r * r * 9000.0)) * (1.0 - smoothstep(0.85, 1.05, x)) * smoothstep(-1.0, -0.9, x);`,
  bolt: `float n = floor(t / 13.0), q = fract(t / 13.0) * 13.0, on = max(exp(-q * 9.0), step(0.22, q) * exp(-(q - 0.22) * 5.0) * 0.9), x0 = (h1(n + seed) - 0.5) * 0.7; vec2 p = vP - vec2(x0, 0.0);
    float path = (n1(vP.y * 34.0 + n * 7.0) - 0.5) * 0.07 + (n1(vP.y * 110.0 + n) - 0.5) * 0.018, b = exp(-pow((p.x - path) / 0.0022, 2.0)) * (1.0 - smoothstep(0.36, 0.42, vP.y)), b2 = exp(-pow((p.x - path - (0.3 - vP.y) * 0.5 - (n1(vP.y * 80.0 + n * 3.0) - 0.5) * 0.02) / 0.0016, 2.0)) * step(vP.y, 0.3) * 0.6;
    float g = exp(-(p.x * p.x / 0.05 + pow(vP.y - 0.30, 2.0) / 0.022)) * (0.5 + 0.7 * n2(vP * 14.0 + n)); c = vec3(0.80, 0.82, 1.0); al = on * min(1.0, g * 0.55 + (h1(n * 3.0 + seed) > 0.25 ? max(b, b2) : 0.0));`,
};
const skyHead = `uniform vec3 sun; uniform float sunEl; uniform float t; uniform float seed; uniform float amp; uniform float low; varying vec3 vD; varying vec2 vP;
float h1(float x){ return fract(sin(x * 91.7 + 3.1) * 43758.5453); } float n1(float x){ float i = floor(x), f = fract(x); return mix(h1(i), h1(i + 1.0), f * f * (3.0 - 2.0 * f)); }
float h2(vec2 p){ p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
void main(){ vec3 d = normalize(vD); vec3 c = vec3(1.0); float al = 0.0; `;
const skyTail = ` al *= amp; if (al < 0.004) discard; gl_FragColor = vec4(c, al);
  #include <colorspace_fragment>
}`;

// ---- 舞う物：カメラのまわりの箱の中に並べ、はみ出した粒は反対側へ回す（雨・雪と同じ考え方）
const DRIFT = { sakura: { n: 2000, box: 24, size: 0.075, fall: 0.75, sway: 0.9 }, leaf: { n: 900, box: 26, size: 0.17, fall: 1.1, sway: 1.3 }, kaza: { n: 1900, box: 24, size: 0.036, fall: 0.8, sway: 0.7 }, dust: { n: 2400, box: 18, size: 0.045, fall: 0.12, sway: 0.25 } };
const PARTV = (b) => `attribute float id; uniform vec3 cam; uniform vec3 car; uniform float t; uniform float fall; uniform float sway; uniform float size; uniform float px; varying float vA; varying float vI; varying float vR;
void main(){ vec3 o = vec3(0.7 * t + sin(t * (0.6 + id) + id * 40.0) * sway, -fall * (0.7 + 0.6 * id) * t, 0.35 * t + cos(t * (0.8 + id * 0.7) + id * 70.0) * sway);
  vec3 p = mod(position + o - cam, ${b}.0) - ${b / 2}.0 + cam; vec4 mv = viewMatrix * vec4(p, 1.0); vA = 1.0 - smoothstep(${(b * 0.3).toFixed(1)}, ${(b * 0.5).toFixed(1)}, length(p - cam));
  if (length((p - car).xz) < 2.7 && p.y < car.y + 1.7) vA = 0.0; vI = id; vR = t * (1.5 + 3.0 * id) + id * 60.0; gl_Position = vA > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = clamp(size * px / max(-mv.z, 0.3), 1.5, 26.0); }`;
const PARTF = (k) => `uniform float light; uniform vec3 tint; varying float vA; varying float vI; varying float vR;
void main(){ vec2 q = gl_PointCoord - 0.5; float s = sin(vR), c = cos(vR), a = vA; q = vec2(q.x * c - q.y * s, q.x * s + q.y * c); vec3 col;
${k === 'sakura' ? 'q.y /= 0.45 + 0.4 * abs(sin(vR * 0.7)); if (length(q) > 0.46 || (q.x > 0.3 && abs(q.y) < (q.x - 0.3) * 0.8)) discard; col = mix(vec3(0.95, 0.62, 0.70), vec3(1.0, 0.84, 0.87), vI);'
    : k === 'leaf' ? 'q.y /= 0.3 + 0.6 * abs(sin(vR * 0.8)); if (abs(q.y) > 0.30 * (1.0 - 4.0 * q.x * q.x)) discard; col = vI < 0.35 ? vec3(0.55, 0.08, 0.03) : vI < 0.7 ? vec3(0.72, 0.26, 0.04) : vec3(0.75, 0.48, 0.07); if (abs(q.y) < 0.03) col *= 0.7;'
      : k === 'kaza' ? 'a *= 1.0 - smoothstep(0.2, 0.5, length(q)); col = vec3(0.96, 0.98, 1.0);'
        : 'float g = pow(max(0.0, sin(vR * 2.2)), 7.0); a *= g * (1.0 - smoothstep(0.05, 0.5, length(q))); col = mix(vec3(1.0, 0.95, 0.8), tint, 0.4) * 2.0;'}
  gl_FragColor = vec4(col * light, a);
  #include <colorspace_fragment>
}`;

// 動かない形を1つにまとめる
class Bag {
  constructor() { this.p = []; this.c = []; }
  add(geo, hex, M, up = null) { const g = geo.index ? geo.toNonIndexed() : geo; if (M) g.applyMatrix4(M); const a = g.attributes.position.array, C = new THREE.Color(); for (let i = 0; i < a.length; i += 9) { C.set(typeof hex === 'function' ? hex((a[i] + a[i + 3] + a[i + 6]) / 3, (a[i + 1] + a[i + 4] + a[i + 7]) / 3, (a[i + 2] + a[i + 5] + a[i + 8]) / 3) : hex); for (let j = 0; j < 9; j++) this.p.push(a[i + j]); for (let j = 0; j < 3; j++) this.c.push(C.r, C.g, C.b); } g.dispose(); return this; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); return g; }
}
const T = (x, y, z, s = 1) => new THREE.Matrix4().makeScale(s, s, s).setPosition(x, y, z);
const AIR = [[0xd8322a, 0xf3efe2], [0x2a62b8, 0xf0c22a], [0xe87a1c, 0x2f8f4a], [0x7a3fa0, 0xf0a0b8], [0xf0c22a, 0xd8322a]];

export class Sights {
  constructor(course, scene, px = 1) { this.c = course; this.scene = scene; this.px = px; this.on = {}; this.t = 0; this.key = ''; this.v = new THREE.Vector3(); this.reset(); }
  // 新しい走行：図鑑の判定をやり直す
  reset() { this.met = new Set(); this.hold = {}; }
  set(show) {
    const key = show ? show.k.join() + show.seed : ''; this.reset(); if (key === this.key) return; this.key = key;
    for (const o of Object.values(this.on)) { this.scene.remove(o.g); o.g.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); }); } this.on = {}; if (!show) return;
    this.seed = show.seed; this.az0 = this.roadAz() + (h(show.seed) - 0.5) * 0.7; for (const k of show.k) { const o = PATCH[k] || SKY2[k] ? this.patch(k) : DRIFT[k] ? this.drift(k) : MAKE2[k] ? this.odd(k) : this[k]?.(); if (o) { o.g.visible = false; this.scene.add(o.g); this.on[k] = o; } }
  }
  patch(k) {
    const N = SKY2[k], [w, e0, e1] = N ? N.p : PATCH[k], g = new THREE.PlaneGeometry(w * 2, e1 - e0, 28, 18).translate(0, (e0 + e1) / 2, 0), V = (v) => ({ value: v });
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: skyV, fragmentShader: N ? skyHead.replace('void main', HEAD2 + 'void main') + N.f + skyTail : skyHead + skyF[k] + skyTail, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: N?.plus || ['milky', 'iss', 'bolt', 'pillar'].includes(k) ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { az: V(0), ey: V(0), R: V(20000), far: V(k === 'rainbow' || N?.near ? 0 : 1), sun: V(new THREE.Vector3(0, 1, 0)), sunEl: V(0), t: V(0), seed: V(this.seed % 97), amp: V(1), low: V(0) } }));
    m.frustumCulled = false; m.renderOrder = -0.5; return { g: m, sky: k, N };
  }
  odd(k) { const o = MAKE2[k](this, Bag); if (o) o.odd = k; return o; }
  // 今いる道の番号と、その先 d m の道の上の点（陽炎・逃げ水）
  here(p) { const r = this.c.nearestRoad(p.x, p.z, this.hint ||= {}, p.y); return r ? r.i : 0; }
  // まっすぐ見通せる道の先（d m まで）。曲がった先だと、道の外の草の上に出てしまう
  ahead(p, i, dir, d) {
    const c = this.c; for (let n = Math.round(d / 2); n > 20; n -= 4) { const j = i + dir * n; if (j < 1 || j > c.n - 2) continue; const X = c.px[j] - p.x, Z = c.pz[j] - p.z, L = Math.hypot(X, Z) || 1; let ok = true; for (const f of [0.3, 0.55, 0.8]) { const k = i + dir * Math.round(n * f); if (Math.abs((c.px[k] - p.x) * Z - (c.pz[k] - p.z) * X) / L > 3.2) { ok = false; break; } } if (ok) return j; }
    return Math.max(1, Math.min(c.n - 2, i));
  }
  // 道にそって 600m ごとの決まった場所（狐火・人魂・つむじ風）。橋・トンネルは避ける。場所は走行ごとに変わるが、リプレイでは同じ
  roadside(o, p) {
    const c = this.c, G = 300, i = this.here(p), off = Math.floor(h(this.seed) * G); let j = Math.round((i - off) / G) * G + off; j = Math.max(12, Math.min(c.n - 20, j)); for (let q = 0; q < 60 && (c.kind[j] || c.shed?.[j]); q++) j = j + 4 < c.n - 20 ? j + 4 : j - 200 > 12 ? j - 200 : j;
    if (o.j === j) return; o.j = j; const s = h(j + this.seed) > 0.5 ? 1 : -1, y = c.yawAt(j), d = (c.hw[j] + (o.off || 0)) * s; if (o.seat) o.seat({ i: j, s, dir: 1 }); else { const x = c.px[j] + Math.cos(y) * d, z = c.pz[j] - Math.sin(y) * d; o.g.position.set(x, Math.max(this.ground(x, z, c.py[j]), c.py[j] - 4), z); }
  }
  // 追加の空の板：向き・見える強さ・図鑑の判定点
  sky2(k, o, x, sun, az, el, st) {
    const N = o.N, u = o.g.material.uniforms, up = x.sky.sunElev, p = x.cam.position, amp = N.amp(up, x.sky.darkness, st); o.g.visible = amp > 0.02 && !x.roofed; if (!o.g.visible) return null;
    let a0 = this.az0, ey = 0, R = 20000;
    if (N.az === 'sun') a0 = az; else if (N.az === 'anti') a0 = az + Math.PI; else if (typeof N.az === 'number') a0 = N.az;
    else if (N.az === 'mina') { const dx = PEAK[0] - p.x, dz = PEAK[1] - p.z; a0 = Math.atan2(dx, dz); ey = Math.atan2(659 - p.y, Math.hypot(dx, dz)); }
    else if (N.az === 'ahead') { const c = this.c, i = this.here(p), y = c.yawAt(i), dir = -Math.sin(y) * this.v.x - Math.cos(y) * this.v.z >= 0 ? 1 : -1, j = this.ahead(p, i, dir, N.d), dx = c.px[j] - p.x, dz = c.pz[j] - p.z, L = Math.hypot(dx, dz) || 1, A = Math.atan2(dx, dz), E = Math.atan2(c.py[j] - p.y, L), da = Math.atan2(Math.sin(A - (o.a ?? A)), Math.cos(A - (o.a ?? A)));
      if (o.a === undefined || Math.abs(da) > 0.5) { o.a = A; o.e = E; } else { o.a += da * 0.15; o.e += (E - o.e) * 0.15; } a0 = o.a; ey = o.e; R = L * 0.55; o.pt = new THREE.Vector3(c.px[j], c.py[j] + 0.5, c.pz[j]); if (L < 45 || c.kind[j] || c.shed?.[j] || Math.abs(E) > 0.12) { o.g.visible = false; return null; } }
    if (N.ey === 'anti') ey = -el; if (N.near === 'fog') R = 7; else if (typeof N.near === 'number') R = N.near;
    u.az.value = a0; u.ey.value = ey; u.R.value = R; u.sun.value.copy(sun); u.sunEl.value = el; u.t.value = x.sec; u.amp.value = amp; u.low.value = st(12, 1, up); if (amp < 0.4) return null;
    if (N.az === 'ahead') return [k, o.pt]; if (N.ey === 'anti') return [k, new THREE.Vector3(Math.sin(a0) * Math.cos(ey), Math.sin(ey), Math.cos(a0) * Math.cos(ey)).multiplyScalar(6).add(p)];
    const w = 0.384 / Math.max(Math.cos(el), 0.4), L = typeof N.aims === 'function' ? N.aims(x.sec, this.seed % 97) : N.aims;
    return [k, ...L.map(([q, e]) => (q === 'sun' ? [a0, el + e] : q === 'dogL' ? [a0 - w, el] : q === 'dogR' ? [a0 + w, el] : q === 'bow' ? [a0, e * D - el] : q === 'mina' ? [a0, ey + e] : [a0 + q, e]))];
  }
  drift(k) {
    const q = DRIFT[k], p = new Float32Array(q.n * 3), id = new Float32Array(q.n); for (let i = 0; i < q.n; i++) { p.set([h(i) * q.box, h(i + 0.3) * q.box, h(i + 0.6) * q.box], i * 3); id[i] = h(i + 0.8); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('id', new THREE.BufferAttribute(id, 1)); const V = (v) => ({ value: v });
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: PARTV(q.box), fragmentShader: PARTF(k), transparent: true, depthWrite: false, blending: k === 'dust' ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { cam: V(new THREE.Vector3()), car: V(new THREE.Vector3()), t: V(0), fall: V(q.fall), sway: V(q.sway), size: V(q.size), px: V(600), light: V(1), tint: V(new THREE.Color(1, 1, 1)) } }));
    m.frustumCulled = false; const G = new THREE.Group(); G.add(m); if (k === 'sakura') { const t = this.cherry(); if (t) G.add(t); } return { g: G, part: k, m };
  }
  ground(x, z, y) { const g = this.c.heightAt(x, z, null, y); return g ? g.h : -1e3; }
  // 道ばたの空き地（工事現場と同じ候補。木は無い）。o = 道の端から外へ
  spots(o) { const c = this.c; return (c.workSpots || []).map(([i, sd]) => { const j = Math.min(c.n - 3, i + 9), y = c.yawAt(j), s = sd ? 1 : -1, d = (c.hw[j] + o) * s, x = c.px[j] + Math.cos(y) * d, z = c.pz[j] - Math.sin(y) * d; return { x, y: this.ground(x, z, c.py[j]), z, yaw: y, s, i: j }; }); }
  // 桜の木：空き地に2本ずつ
  cherry() {
    const B = new Bag(), L = this.spots(5.6); if (!L.length) return null;
    L.forEach((p, n) => { for (const u of [-7, 7]) { const x = p.x - Math.sin(p.yaw) * u, z = p.z - Math.cos(p.yaw) * u, y = this.ground(x, z, p.y), k = 0.85 + 0.35 * h(n * 3 + u); B.add(new THREE.CylinderGeometry(0.13 * k, 0.24 * k, 2.6 * k, 6), 0x4a3a34, T(x, y + 1.2 * k, z));
      for (let q = 0; q < 7; q++) { const a = q * 1.05 + n, r = q ? 1.5 : 0; B.add(new THREE.IcosahedronGeometry((q ? 1.25 : 1.6) * k, 1), (X, Y, Z) => [0xf6c3cf, 0xf0aebf, 0xfad7de][Math.floor(h(X * 3.1 + Y * 5.3 + Z * 7.7) * 3)], T(x + Math.cos(a) * r * k, y + (3.5 + (q ? 0.5 * h(q + n) : 0.9)) * k, z + Math.sin(a) * r * k)); } } });
    const m = new THREE.Mesh(B.geo(), new THREE.MeshLambertMaterial({ vertexColors: true })); m.castShadow = true; m.frustumCulled = false; return m;
  }
  balloon() {
    const B = new Bag(), prof = [[0, 12.4], [2.6, 12.1], [5.2, 10.9], [7.3, 8.6], [8.2, 5.6], [7.8, 2.6], [6.0, -1.6], [3.6, -5.4], [1.7, -8.2]].map(([r, y]) => new THREE.Vector2(r, y));
    this.pos = Array.from({ length: 5 }, (_, n) => { const a = n * 1.26 + h(n + this.seed) * 0.8, r = n ? 90 + 130 * h(n * 2 + this.seed) : 0, x = Math.cos(a) * r, z = Math.sin(a) * r, y = (h(n * 5 + this.seed) - 0.4) * 90, [c1, c2] = AIR[n];
      B.add(new THREE.LatheGeometry(prof, 16), (X, Y, Z) => (Math.floor((Math.atan2(Z - z, X - x) + 6.2832) / 6.2832 * 16) % 2 && Y - y < 11 && Y - y > -5.5 ? c2 : c1), T(x, y, z)); B.add(new THREE.BoxGeometry(1.5, 1.2, 1.5), 0x7a5230, T(x, y - 12.2, z)); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.add(new THREE.CylinderGeometry(0.05, 0.05, 3.6, 3), 0x3a3a3a, T(x + i * 0.9, y - 10, z + j * 0.9)); return [x, y, z]; });
    const m = new THREE.Mesh(B.geo(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); return { g: m, far: 1 };
  }
  para() {
    const G = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    for (let n = 0; n < 3; n++) { const B = new Bag(), [c1, c2] = AIR[(n + this.seed) % 5], N = 12, P = (k, z) => { const a = (k / N - 0.5) * 1.9; return [Math.sin(a) * 6.2, 6.6 + Math.cos(a) * 3.4, z * (1 - 0.35 * Math.abs(k / N - 0.5) * 2)]; };
      for (let k = 0; k < N; k++) { const g = new THREE.BufferGeometry(), a = P(k, -1.3), b = P(k + 1, -1.3), c = P(k + 1, 1.3), d = P(k, 1.3); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); B.add(g, k < 3 || k > 8 ? c1 : c2); }
      for (const s of [-1, 1]) for (const q of [1, 3.2, 5.4]) { const g = new THREE.BufferGeometry(), y = 6.6 + 3.4 * Math.sqrt(1 - (q / 6.6) ** 2) - 0.1; g.setAttribute('position', new THREE.Float32BufferAttribute([0.2 * s, 1.2, 0, s * q, y, 0, s * q + 0.07, y, 0], 3)); B.add(g, 0x30343a); }
      B.add(new THREE.SphereGeometry(0.3, 6, 5), 0xf0f0ea, T(0, 1.35, 0)); B.add(new THREE.BoxGeometry(0.6, 0.9, 1.3), 0x2b3a55, T(0, 0.6, -0.2)); G.add(new THREE.Mesh(B.geo(), mat)); }
    return { g: G, far: 1 };
  }
  // 鯉のぼり：吹き流しと鯉3匹。いちばん近い空き地の1か所に立て、布だけを毎コマ波打たせる
  koi() {
    const L = this.spots(4.6); if (!L.length) return null; const G = new THREE.Group(), B = new Bag(); B.add(new THREE.CylinderGeometry(0.05, 0.09, 10.5, 7), 0xd8d4c8, T(0, 5.25, 0)); B.add(new THREE.SphereGeometry(0.17, 8, 6), 0xe0b030, T(0, 10.6, 0));
    for (let k = 0; k < 8; k++) B.add(new THREE.BoxGeometry(0.05, 0.62, 0.05).rotateX(k * Math.PI / 8 * 2), k % 2 ? 0xd8322a : 0xe8b830, T(0.12, 10.15, 0)); const lam = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), pole = new THREE.Mesh(B.geo(), lam); pole.castShadow = true;
    const p = [], c = [], base = [], C = new THREE.Color(), RING = 8, SEG = 12, prof = [0.72, 1, 1.02, 0.95, 0.84, 0.7, 0.55, 0.42, 0.34, 0.3, 0.55, 0.95, 1.05];
    [[9.5, 2.6, 0.26, null], [8.3, 3.6, 0.36, 0x23262e], [7.1, 3.0, 0.31, 0xc8281e], [6.05, 2.5, 0.26, 0x2458b0]].forEach(([y, len, r, hex], n) => {
      const pt = (s, a) => { const f = s / SEG, tail = hex && s > 9, w = r * (hex ? prof[s] : 1 - 0.25 * f); return [0.15 + f * len, y + Math.cos(a) * w, Math.sin(a) * w * (tail ? 0.25 : 1)]; };
      for (let s = 0; s < SEG; s++) for (let k = 0; k < RING; k++) { const a = k / RING * 6.2832, b = (k + 1) / RING * 6.2832; if (!hex && s > 4 && k % 2) continue; // 吹き流しは先が帯に分かれる
        const q = [pt(s, a), pt(s + 1, a), pt(s + 1, b), pt(s, a), pt(s + 1, b), pt(s, b)], col = !hex ? [0xd8322a, 0xf0c22a, 0x2f8f4a, 0x2458b0][(k >> 1) % 4] : s === 0 ? 0xf4f2ea : s === 1 && (k === 1 || k === 6 || k === 2 || k === 5) ? 0xf4f2ea : k === 3 || k === 4 ? 0xe8e2d4 : (s + k) % 2 && s < 10 ? new THREE.Color(hex).lerp(new THREE.Color(0xffffff), 0.28) : hex;
        C.set(col); for (const v of q) { base.push(...v, n); p.push(...v); c.push(C.r, C.g, C.b); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); const cloth = new THREE.Mesh(g, lam); cloth.castShadow = true; cloth.frustumCulled = false; G.add(pole, cloth); return { g: G, L, cloth, base, near: 260 };
  }
  // どんど焼き：竹とわらの塔が燃える。炎・火の粉・煙は点の集まり1つ。まわりに見守る人
  dondo() {
    const L = this.spots(5.2); if (!L.length) return null; const G = new THREE.Group(), B = new Bag();
    for (let k = 0; k < 13; k++) { const a = k / 13 * 6.2832, M = new THREE.Matrix4().makeRotationY(-a).multiply(new THREE.Matrix4().makeRotationZ(0.36)).setPosition(Math.cos(a) * 0.72, 1.95, Math.sin(a) * 0.72); B.add(new THREE.CylinderGeometry(0.035, 0.05, 4.2, 4), k % 3 ? 0x6a5a2c : 0x3a2c1c, M); } B.add(new THREE.ConeGeometry(1.15, 2.6, 9), (x, y, z) => (h(x * 9 + y * 5 + z) > 0.5 ? 0x4a3418 : 0x7a5a28), T(0, 1.3, 0));
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.3; B.add(new THREE.SphereGeometry(0.19, 7, 6), (x, y) => (y > 0.3 ? 0xe8e0d0 : 0xb02018), T(Math.cos(a) * 1.3, 0.2, Math.sin(a) * 1.3)); }
    for (let k = 0; k < 7; k++) { const a = 0.5 + k * 0.72, r = 3.1 + 0.5 * h(k), x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8, s = k % 3 === 1 ? 0.7 : 0.92 + 0.12 * h(k + 3), col = [0x39465e, 0x6a3a3a, 0x3f5a44, 0x55555c, 0x7a6a3a, 0x33404a, 0x5a3f66][k]; B.add(new THREE.BoxGeometry(0.3, 0.78, 0.2), 0x23262c, T(x, 0.39 * s, z, s)); B.add(new THREE.BoxGeometry(0.46, 0.66, 0.28), col, T(x, 1.08 * s, z, s)); B.add(new THREE.SphereGeometry(0.13, 7, 6), 0xc89a7c, T(x, 1.56 * s, z, s)); B.add(new THREE.SphereGeometry(0.145, 7, 4, 0, 6.2832, 0, 1.6), col, T(x, 1.59 * s, z, s)); }
    const m = new THREE.Mesh(B.geo(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x4a1c06 })), N = 190, id = Float32Array.from({ length: N }, (_, i) => h(i + 0.2)), kind = Float32Array.from({ length: N }, (_, i) => (i < 46 ? 0 : i < 156 ? 1 : 2)), g = new THREE.BufferGeometry(); // 0 煙・1 炎・2 火の粉（煙を先に描く）
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('id', new THREE.BufferAttribute(id, 1)); g.setAttribute('kind', new THREE.BufferAttribute(kind, 1));
    const f = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, px: { value: 600 }, light: { value: 0.2 } }, vertexShader: `attribute float id; attribute float kind; uniform float t; uniform float px; varying vec4 vC; varying float vK;
void main(){ float a = id * 251.0, q; vec3 p; float s; if (kind < 0.5) { q = fract(t * 0.07 + id * 7.0); p = vec3(q * q * 9.0 + sin(a) * (0.5 + q * 1.6), 3.6 + q * 15.0, cos(a) * (0.5 + q * 1.6)); s = 1.6 + q * 5.0; vC = vec4(vec3(0.5), 0.30 * (1.0 - q) * smoothstep(0.0, 0.15, q)); }
  else if (kind < 1.5) { q = fract(t * (0.7 + 0.5 * id) + id * 9.0); float r = (1.0 - q) * (0.35 + 0.85 * fract(id * 17.0)); p = vec3(sin(a) * r + 0.2 * sin(t * 5.0 + a) * q, 0.4 + q * (3.2 + 2.2 * fract(id * 31.0)), cos(a) * r); s = 1.35 * (1.0 - 0.7 * q); vC = vec4(mix(vec3(1.0, 0.62, 0.16), vec3(0.95, 0.12, 0.01), q), 0.62 * (1.0 - q * q) * smoothstep(0.0, 0.1, q)); }
  else { q = fract(t * (0.25 + 0.2 * id) + id * 5.0); p = vec3(sin(a + t) * (0.5 + 1.6 * q) + q * 2.0, 2.0 + q * 9.0, cos(a * 1.3 + t) * (0.5 + 1.6 * q)); s = 0.09; vC = vec4(1.0, 0.5, 0.12, 1.0 - q); }
  vK = kind; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(s * px / max(-mv.z, 0.5), 1.5, 220.0); }`,
      fragmentShader: `uniform float light; varying vec4 vC; varying float vK; void main(){ float d = length(gl_PointCoord - 0.5); float a = vC.a * (1.0 - smoothstep(0.12, 0.5, d)); gl_FragColor = vec4(vK < 0.5 ? vC.rgb * light : vC.rgb, a);
  #include <colorspace_fragment>
}` }));
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float k; varying vec2 u; void main(){ float d = length(u) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.36, 0.07) * k * 0.34 * pow(max(0.0, 1.0 - d), 2.0), 1.0); }' }));
    glow.position.y = 0.12; f.frustumCulled = false; G.add(m, glow, f); return { g: G, L, f, glow, near: 700 };
  }
  // いちばん近い空き地へ移す。2つとも空き地を使う時（鯉のぼりと工事現場など）は、使っている所を避ける
  nearSpot(o, cam, taken) { let b = null, bd = o.near; for (const q of o.L) { if (taken !== undefined && this.c.workSpots.length > 1 && o.L.indexOf(q) === taken) continue; const d = Math.hypot(q.x - cam.x, q.z - cam.z); if (d < bd) { bd = d; b = q; } } if (b && b !== o.at) { o.at = b; o.g.position.set(b.x, b.y, b.z); o.g.rotation.y = b.yaw + (b.s > 0 ? 0 : Math.PI); } return !!b; }
  // 遠くの物：進む先の、山に隠れにくい向きへ。1.8km以上離れたら置き直す
  farSpot(o, cam, look, d0, up0) {
    if (!o.site || Math.hypot(o.site.x - cam.x, o.site.z - cam.z) > 1800) { const az = Math.atan2(look.x, look.z); let best = null;
      for (let q = 0; q < 9; q++) { const a = az + (q - 4) * 0.14, d = d0 * (0.8 + 0.5 * h(q + this.seed)), x = cam.x + Math.sin(a) * d, z = cam.z + Math.cos(a) * d; let up = -9; for (let m = 0.1; m < 1.01; m += 0.1) up = Math.max(up, (this.ground(cam.x + (x - cam.x) * m, cam.z + (z - cam.z) * m, cam.y) - cam.y) / (d * m)); if (!best || up < best.up) best = { x, z, up, d }; }
      o.site = { ...best, y: cam.y + best.d * Math.max(up0, best.up + 0.1) }; }
    return o.site;
  }
  // ctx = { dt, sec（走り始めてからの秒。リプレイでも同じ空になる）, sky, cam, car, roofed, work（使っている空き地）, H（画面の高さの半分 px）, boom, ex（moments：花火など）, meet(id) }
  update(x) {
    const { dt, sky, cam, roofed } = x, p = cam.position, el = sky.sunElev * D, sun = sky.sunDir, az = Math.atan2(sun.x, sun.z), dark = sky.darkness; this.t += dt; cam.getWorldDirection(this.v); const look = this.v, foc = x.H / Math.tan(cam.fov * Math.PI / 360), st = (a, b, q) => Math.min(1, Math.max(0, (q - a) / (b - a)));
    const lit = 0.12 + 0.88 * st(-6, 8, sky.sunElev), aims = [];
    for (const [k, o] of Object.entries(this.on)) {
      if (o.N) { const A = this.sky2(k, o, x, sun, az, el, st); if (A && A.length > 1) aims.push(A); }
      else if (o.odd) {
        if (o.L) { o.g.visible = !roofed && this.nearSpot(o, p, x.work); if (!o.g.visible) continue; } else if (o.ahead) { this.roadside(o, p); o.g.visible = !roofed; }
        if (o.g.visible || o.odd === 'pyramid') for (const q of o.step({ st, dark, lit, foc, roofed })) if (!o.see || q.distanceTo(p) < o.see) aims.push([k, q]);
      } else if (o.sky) {
        const up = sky.sunElev, amp = { rainbow: st(1, 4, up) * st(42, 36, up), halo: st(8, 13, up), ladder: st(3, 7, up) * st(42, 36, up), pillar: st(-5, -2, up) * st(8, 4, up), milky: st(0.55, 0.95, dark), contrail: st(-4, 2, up), iss: st(0.05, 0.3, dark), bolt: st(12, 0, up) }[k];
        o.g.visible = amp > 0.02 && !roofed; if (!o.g.visible) continue; const u = o.g.material.uniforms, a0 = k === 'rainbow' ? az + Math.PI : k === 'halo' || k === 'ladder' || k === 'pillar' ? az : k === 'milky' ? 0.3 : this.az0;
        u.az.value = a0; u.R.value = k === 'rainbow' ? (sky.weather === 'rain' ? 900 : 2600) : 20000; u.sun.value.copy(sun); u.sunEl.value = el; u.t.value = x.sec; u.amp.value = amp; u.low.value = st(12, 1, up);
        if (k === 'bolt') { const n = Math.floor(x.sec / 13); if (n !== o.n) { if (o.n !== undefined && x.sec > 0) x.boom?.(6 + 5 * h(n), 0.35); o.n = n; } }
        const T0 = x.sec, sd = this.seed % 97, dir = (sd * 0.37) % 1 >= 0.5 ? 1 : -1; if (amp > 0.4) aims.push([k, ...({ rainbow: [[a0, 41 * D - el], [a0 - 0.5, 28 * D - el * 0.8], [a0 + 0.5, 28 * D - el * 0.8]], halo: [[a0, el - 22 * D], [a0, el + 22 * D], [a0 - 24 * D / Math.cos(el), el], [a0 + 24 * D / Math.cos(el), el]], ladder: [[a0, el - 0.2]], pillar: [[a0, el + 0.12]], milky: [[0.12, 0.16], [0.24, 0.3], [0.36, 0.44]],
          contrail: (() => { const q = T0 % 330, tip = -0.75 + q * 0.0095; return q > 12 ? [0.12, 0.35].map((b) => { const X = Math.max(-0.75, Math.min(0.9, tip - b)) * dir; return [a0 + X, 0.33 + 0.05 * Math.sin(sd) + 0.12 * Math.cos(sd * 2.3) * X]; }) : []; })(), iss: (() => { const X = -1 + ((T0 + 8) % 260) * 0.0115; return X < 0.9 ? [[a0 + X * dir, 0.2 + 0.16 * Math.cos(X * 1.4)]] : []; })(), bolt: T0 % 13 < 1 ? [[a0, 0.3]] : [] }[k])]);
      } else if (o.part) {
        o.g.visible = true; o.m.visible = !roofed; const u = o.m.material.uniforms; u.cam.value.copy(p); u.car.value.copy(x.car); u.t.value = this.t; u.px.value = foc; u.light.value = k === 'dust' ? st(-1, 6, sky.sunElev) : lit; if (!roofed) aims.push([k, null]);
      } else if (o.far) {
        const s = k === 'balloon' ? this.farSpot(o, p, look, 520, 0.16) : this.farSpot(o, p, look, 230, 0.2); o.g.visible = !roofed;
        if (k === 'balloon') o.g.position.set(s.x + this.t * 0.5, s.y + 8 * Math.sin(this.t * 0.03), s.z + this.t * 0.25); else o.g.children.forEach((m, n) => { const w = this.t * (0.11 + 0.02 * n) * (n % 2 ? 1 : -1) + n * 2, r = 38 + 16 * n; m.position.set(s.x + Math.cos(w) * r + (n - 1) * 60, s.y + (n - 1) * 22 + 10 * Math.sin(this.t * 0.05 + n), s.z + Math.sin(w) * r); m.rotation.set(0, -w + (n % 2 ? 0 : Math.PI), n % 2 ? 0.3 : -0.3); });
        if (o.g.visible) { const q = k === 'balloon' ? o.g.position : o.g.children[1].position; aims.push([k, q]); }
      } else if (o.L) {
        o.g.visible = this.nearSpot(o, p, x.work); if (!o.g.visible) continue; const d = o.g.position.distanceTo(p); if (d < (k === 'koi' ? 110 : 160)) aims.push([k, o.g.position.clone().setY(o.g.position.y + (k === 'koi' ? 8 : 2.5))]);
        if (k === 'koi' && dt > 0) { const a = o.cloth.geometry.attributes.position, A = a.array, b = o.base, t = this.t; for (let i = 0, j = 0; i < b.length; i += 4, j += 3) { const f = b[i] - 0.15, w = t * 3.2 - f * 2 + b[i + 3] * 1.7; A[j] = b[i] - 0.03 * f * f; A[j + 1] = b[i + 1] + 0.09 * f * Math.sin(w) - 0.05 * f * f * (0.8 + 0.4 * Math.sin(t * 0.5 + b[i + 3])); A[j + 2] = b[i + 2] + 0.12 * f * Math.sin(w * 0.8 + 1); } a.needsUpdate = true; }
        if (k === 'dondo') { o.f.material.uniforms.t.value = this.t; o.f.material.uniforms.px.value = foc; o.f.material.uniforms.light.value = 0.1 + lit * 0.7; o.glow.material.uniforms.k.value = (0.85 + 0.15 * Math.sin(this.t * 9) * Math.sin(this.t * 5.3)) * st(20, 0, sky.sunElev); }
      }
    }
    if (!x.meet || dt <= 0) return;
    const M = x.ex; if (M) { if (M.fire.visible && M.at.some((a) => a.w > 0 && a.w < 2)) aims.push(['fire', new THREE.Vector3(M.site.x, M.site.y, M.site.z)]); if (M.fly.visible && M.spot && Math.hypot(this.c.px[M.spot[0]] - p.x, this.c.pz[M.spot[0]] - p.z) < 65) aims.push(['fly', new THREE.Vector3().fromArray(M.flyP.array)]); if (M.star.visible) aims.push(['star', M.a.clone().add(p)]); }
    if (sky.mist?.sea && p.y > sky.mist.y0 + 18 && !roofed) aims.push(['sea', null]);
    for (const [k, q, ...more] of aims) if (!this.met.has(k)) { // 画面の中に見えている時間を足す。舞う物・雲海は場面の中にいる時間
      const need = { star: 0.12, bolt: 0.12, sakura: 4, leaf: 4, kaza: 4, dust: 4, sea: 4 }[k] ?? 1.2; let ok = q === null; if (!ok && Array.isArray(q)) ok = [q, ...more].some(([a, e]) => this.inView(cam, new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(9000).add(p), 3000)); else if (q) ok = this.inView(cam, q, 3000);
      if (ok && (this.hold[k] = (this.hold[k] || 0) + dt) >= need) { this.met.add(k); x.meet('s_' + k); }
    }
  }
  // コースのおおまかな向き（始点→終点）。周回は南
  roadAz() { const c = this.c, a = c.startIdx || 0, b = Math.min(c.n - 1, a + Math.floor((c.n - a) * 0.4)); return Math.atan2(c.px[b] - c.px[a], c.pz[b] - c.pz[a]); }
  // 画面の中にあり、手前の山に隠れていないか
  inView(cam, w, far) {
    const v = w.clone().project(cam); if (v.z > 1 || Math.abs(v.x) > 0.94 || Math.abs(v.y) > 0.94) return false; const p = cam.position, d = w.clone().sub(p), L = Math.min(far, d.length()), u = d.normalize();
    for (let m = 40; m < L * 0.96; m *= 1.35) if (this.ground(p.x + u.x * m, p.z + u.z * m, p.y) > p.y + u.y * m) return false; return true;
  }
}
