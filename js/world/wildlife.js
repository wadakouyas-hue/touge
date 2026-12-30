// 動物（v0.101、yas 2026-12-26。v0.102 で54種類、v0.105 で130種類あまりに増やした）。何が・いつ・どこに出るかの決まりは zoo.js、形は critters.js・critters2.js・critters3.js
//   ・見た目だけ：車の動き・計測・路面は変えない。鹿と狸に当たった時も、音と案内だけ
//   ・1回の出現 = 1つの記録 e。姿は「記録と時刻」だけの式で決まる（パイロンと同じ考え方）ので、リプレイで前後に動かしても同じになる
//   ・全部の動物を1つの形にまとめて毎コマ書く。描く命令は種類の数に関係なく1回（影のある PC は2回）、いない時は 0回
//   距離・速さはすべて Claude が決めた値 [推]
import * as THREE from 'three';
import { KIND, shapeOf } from './critters.js';
import { ZOO, byId, HIGH, starPick, urOf } from './zoo.js';
import { inGas } from './flora.js';
export { HIGH };
export const TOWN = 12;          // 市街地：まわり 180m 角の建物の数（木を減らす所と同じ境）
const GAP = [170, 470];          // 次に出るまでに走る距離 m
const DASH = 0.2;                // 鹿・狸が出た時に、飛び出す割合
const NAMES = { [KIND.tanuki]: '狸', [KIND.stag]: '鹿', [KIND.doe]: '鹿' };
const MODE = { ground: 0, dash: 1, flock: 2, pass: 3, soar: 4, glide: 5, flit: 6, graze: 7, chase: 8 };
const FLEE = new Set(ZOO.filter((s) => s.m === 'flee').map((s) => s.k)); // ぶつかる前に必ず逃げる物
const SEE = { soar: 170, graze: 120, pass: 75, glide: 80, flit: 28, flock: 48, chase: 16 }; // 図鑑に載る（出会ったことになる）距離 m。ほかの地上の動物は 45m
const stopD = (v) => v * 0.9 + v * v / 12 + 12; // 飛び出しに気づいてすぐブレーキを踏めば、手前で止まれる距離（0.9秒の空走＋減速 6m/s²＋余裕 12m）
const BUG = 2.7;                 // 虫は形の大きさ（実物の約3倍）からさらに大きく描く。走りながらでは、実物に近い大きさだと見えないため
const RARE = { flit: 40, flock: 80, ground: 80 }; // 星3以上は少し遠くから気づく（v0.146）
const S2 = new Set(['pheasant', 'pheasantF', 'egret', 'heron', 'x_flamingo']); // 道の上には降りない鳥
const QUIET = new Set(['owl', 'hawkowl', 'bat', 'shoryo', 'tonosama', 'inago', 'kirigirisu', 'suzumushi', 'koorogi']); // 羽音を鳴らさない物
const MAXV = 6000, MAXI = 30000;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), hash = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const turn = (a, b, k) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };
const inPoly = (P, o, x, z) => { let c = false; for (let i = o, j = P.length - 2; i + 1 < P.length; j = i, i += 2) if ((P[i + 1] > z) !== (P[j + 1] > z) && x < (P[j] - P[i]) * (z - P[i + 1]) / (P[j + 1] - P[i + 1]) + P[i]) c = !c; return c; };
// 走り出してから tau 秒で進む距離（0.25秒で速さがのる）
const ran = (tau, v) => (tau <= 0 ? 0 : v * (tau - 0.25 * (1 - Math.exp(-tau / 0.25))));

const fold = (J) => { J[7][1] = 1.45; J[8][1] = -1.45; J[9][1] = -2.8; J[10][1] = 2.8; J[7][2] = 0.35; J[8][2] = -0.35; }; // 大きめの鳥：翼を背中へたたむ

export class Wildlife {
  constructor(course, scene) {
    this.c = course;
    const g = this.geo = new THREE.BufferGeometry(), dyn = (n, k) => new THREE.BufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', dyn(MAXV, 3)); g.setAttribute('color', dyn(MAXV, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(MAXI), 1).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.castShadow = !course.lowDetail; this.mesh.visible = false; scene.add(this.mesh);
    this.reset();
  }
  reset() { this.t = 0; this.t0 = null; this.list = []; this.old = []; this.left = rnd(120, 420) * (this.c.pads ? 0.3 : 1); this.want = null; this.mesh.visible = false; }

  // ---- 場所 ----
  // 道の点 i から横へ o（右が正）の場所
  at(i, o) { const y = this.c.yawAt(i); return [this.c.px[i] + Math.cos(y) * o, this.c.pz[i] - Math.sin(y) * o]; }
  inBuilding(x, z) { for (const b of this.c.data.bld || []) if (Math.abs(b[2] - x) < 80 && Math.abs(b[3] - z) < 80 && inPoly(b, 2, x, z)) return true; return false; }
  // 道の端から外へ、歩いて行ける幅 m（ガードレール・擁壁・塀・急な斜面・建物・水で止まる）
  room(i, side) {
    const c = this.c, sg = side ? 1 : -1, hw = c.hw[i];
    if (c.rail?.[side][i]) return 0.3;
    if (c.wallH?.[side][i] > 0 || c.fence?.[side][i] || c.works?.[side][i]) return 0.8;
    let y0 = c.py[i], o = 0.8;
    for (; o < 16; o += 1.2) {
      const [x, z] = this.at(i, sg * (hw + o)), y = c.heightAt(x, z, null, c.py[i]).h, r = c.nearestRoad(x, z, null, c.py[i]);
      if (Math.abs(y - y0) > 0.75 || !r || Math.abs(r.i - i) > 14 || r.d < (hw + o) * 0.85 || this.inBuilding(x, z)) break;
      if (c.data.water && (Array.isArray(c.data.water[0]) ? c.data.water : [c.data.water]).some((w) => y < w[0] + 0.1 && inPoly(w, 1, x, z))) break;
      y0 = y;
    }
    return Math.max(0.8, o - 1.4);
  }
  // 今の場所から道に沿って m 先の点の番号（橋・トンネル・洞門は不可で -1）
  ahead(r, m, any) {
    const c = this.c; let s = r.s + (c.reverse ? -m : m);
    if (c.pads) return clamp(c.idxAtS(clamp(s, c.s[3], c.s[c.n - 4])), 3, c.n - 4); // 練習場は短いので、端で止める
    if (c.loop) s = ((s % c.lapLen) + c.lapLen) % c.lapLen; else if (s < c.s[2] || s > c.s[c.n - 3]) return -1;
    const i = clamp(c.idxAtS(s), 3, c.n - 4); if (any) return i;
    if (inGas(c, i)) return -1;
    for (let k = -7; k <= 7; k++) if (c.kind[clamp(i + k, 0, c.n - 1)] !== 0 || c.shed?.[clamp(i + k, 0, c.n - 1)]) return -1;
    return i;
  }
  // その場所の様子（zoo.js の決まりが見る）
  env(i, night, sky) {
    const c = this.c, y = c.py[i], pads = !!c.pads, town = !pads && c.townAt(c.px[i], c.pz[i]) >= TOWN, wild = !town && !pads;
    const V = wild ? [-22, 22].map((o) => c.vegAt(...this.at(i, o))) : [], meadow = wild && !!c.data.meadow && V.includes(4) && !(c.cover && y > 2300), season = sky.season || 'summer';
    return { night, town, pads, wild, y, high: y >= HIGH, season, warm: season !== 'winter', calm: sky.calm !== false, rain: !!sky.rain, meadow, field: V.includes(3), forest: wild && !c.circuit && !meadow && V.some((v) => v < 3) || wild && !!c.circuit, water: !!c.data.water || !!c.data.river };
  }
  place(road, night, sky) {
    const c = this.c, m = night ? rnd(85, 140) : rnd(100, 160), i0 = this.ahead(road, m, true); if (i0 < 0) return false;
    const E = this.env(i0, night, sky), L = ZOO.map((s) => [s, +s.w(E) || 0]).filter((q) => q[1] > 0); if (!L.length) return true;
    const w = this.want && L.find((q) => q[0] === this.want.s) && this.want.n++ < 12 ? this.want.s : null, s = w || starPick(L, this.has, Math.random, urOf(c)); if (!s) return true;
    const ok = this.make(s.id, road, night, s.m === 'soar' ? {} : { m }, m > stopD(this.v || 0) + 15); this.want = ok || s.r !== 5 ? null : w ? this.want : { s, n: 0 }; return ok; // 超激レアは、狭くて置けなければ先の場所でもう一度 // 市街地・標高・林を調べた、その場所に出す
  }
  // far = 飛び出してもよい（出す場所が、今の速さで止まれる距離より十分に先）
  make(id, road, night, o = {}, far = true) {
    const sp = byId[id], c = this.c, v = Math.floor(Math.random() * 80) * 12 + sp.v, T = this.t, many = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), N = sp.n ? many(...sp.n) : 0;
    const add = (e) => { this.list.push({ t0: T, sp: id, k: sp.k, v, n: 1, w: 0, wl: 0, F: 0, D1: 0, D: 0, V: 0, t1: null, th: null, te: null, night: night ? 1 : 0, ...e }); return true; };
    const mode = sp.m === 'both' ? (Math.random() < 0.6 ? 'flock' : 'pass') : sp.m;
    if (mode === 'soar') {
      const i = this.ahead(road, o.m ?? rnd(230, 330), true); if (i < 0) return false;
      const [x, z] = this.at(i, (Math.random() < 0.5 ? -1 : 1) * rnd(4, 28)); return add({ m: MODE.soar, x, z, y: Math.max(c.py[i], c.heightAt(x, z, null, c.py[i]).h) + rnd(13, 23), a: rnd(0, 6.28), dx: rnd(17, 28), dz: Math.random() < 0.5 ? 1 : -1, V: rnd(7.5, 9.5) });
    }
    if (mode === 'chase') { // 車の後ろから走ってきて、反対側の車線の端を追い抜いていく
      const v0 = this.v || 0; if (c.loop || v0 < 6 || this.ahead(road, 260, true) < 0 || this.ahead(road, -45, true) < 0) return false;
      const dir = c.reverse ? -1 : 1, i = this.ahead(road, -40, true); return add({ m: MODE.chase, x: c.px[i], z: c.pz[i], y: c.py[i], s0: road.s - dir * 40, dir, V: Math.min(38, v0 * 1.12 + 3.5), D: c.hw[i] * 0.62 });
    }
    if (mode === 'pass') { // 道の上を横切って飛ぶ
      const i = this.ahead(road, o.m ?? rnd(90, 150), true); if (i < 0) return false;
      const sg = Math.random() < 0.5 ? 1 : -1, a = c.yawAt(i) + (c.reverse ? Math.PI : 0) + sg * rnd(0.9, 1.5), [x, z] = this.at(i, 0), dx = -Math.sin(a), dz = -Math.cos(a), V = (sp.V || 10.5) * rnd(0.9, 1.1), back = Math.min(45, V * 3.5);
      return add({ m: MODE.pass, n: N || many(2, 6), x: x - dx * back, z: z - dz * back, y: c.py[i] + rnd(...(sp.h || [9, 17])), a, dx, dz, V, D: sp.vee ? 1 : sp.wob ? 2 : 0 });
    }
    const i = this.ahead(road, o.m ?? (night ? rnd(85, 140) : rnd(100, 160))); if (i < 0) return false;
    const R = [this.room(i, 0), this.room(i, 1)], hw = c.hw[i], y = c.py[i], road0 = c.yawAt(i);
    let side = R[1] > R[0] ? 1 : 0; if (Math.min(...R) > 4 && Math.random() < 0.5) side = 1 - side;
    const sg = () => (side ? 1 : -1), out = (s, da = 0) => { const a = road0 - s * (Math.PI / 2) + da; return { a, dx: -Math.sin(a), dz: -Math.cos(a) }; }; // 道の外へ向かう向き
    const along = road0 + (Math.random() < 0.5 ? Math.PI : 0) + rnd(-0.2, 0.2);
    if (mode === 'glide') { // 道の片側の高い所から、反対側の低い所へ滑空する
      const lat = hw + rnd(7, 11), [x, z] = this.at(i, sg() * lat), d = out(-sg(), rnd(-0.3, 0.3)); return add({ m: MODE.glide, x, z, y: y + rnd(9, 12), a: d.a, dx: d.dx, dz: d.dz, V: 9, D: lat * 2, F: rnd(0.3, 0.38) });
    }
    if (mode === 'flit') { const lat = rnd(-hw * 0.6, hw + 2), [x, z] = this.at(i, sg() * lat); return add({ m: MODE.flit, n: N, x, z, y, a: rnd(0, 6.28), V: sp.V ?? (sp.id === 'dragonfly' ? 1.6 : 1), D: rnd(1.1, 1.7) }); }
    if (mode === 'graze') { // 草原の離れた所。急な斜面・建物・ほかの道の近くは避ける
      for (let q = 0; q < 6; q++) {
        const lat = (Math.random() < 0.5 ? -1 : 1) * (hw + rnd(15, 34)), [x, z] = this.at(i, lat), h = (dx, dz) => c.heightAt(x + dx, z + dz, null, y).h, y0 = h(0, 0), r = c.nearestRoad(x, z, null, y);
        if (c.vegAt(x, z) !== 4 || Math.abs(h(4, 0) - h(-4, 0)) > 2.6 || Math.abs(h(0, 4) - h(0, -4)) > 2.6 || Math.abs(y0 - y) > 9 || !r || r.d < hw + 15 /* 群れは最大14.6m 広がる */ || this.inBuilding(x, z)) continue;
        const d = out(lat > 0 ? 1 : -1); return add({ m: MODE.graze, n: N, x, z, y: y0, a: rnd(0, 6.28), dx: d.dx, dz: d.dz, w: 0.25, wl: rnd(0, 4) });
      }
      return false;
    }
    if (mode === 'flock') {
      const lone = N === 1 || S2.has(id), lat = !lone && Math.random() < 0.4 ? rnd(-hw * 0.5, hw * 0.5) : sg() * (hw + rnd(0.1, Math.min(2.5, R[side]))), [x, z] = this.at(i, lat), d = out(lat < 0 ? -1 : 1, rnd(-0.7, 0.7));
      return add({ m: MODE.flock, n: N || many(2, 6), x, z, y, a: along, dx: d.dx, dz: d.dz, F: d.a, V: (sp.V || 9) * rnd(0.9, 1.1) });
    }
    if (mode === 'dash') {
      const deer = id !== 'tanuki', V = deer ? 7.5 : 4.2;
      if ((o.dash ?? (Math.random() < DASH && far)) && R[side] > 2 && R[1 - side] > 2.5) {
        const from = side, lat = (from ? 1 : -1) * (hw + Math.min(R[from], deer ? 2.6 : 1.4)), [x, z] = this.at(i, lat), d = out(from ? -1 : 1), stop = rnd(-0.25, 0.25) * hw;
        return add({ m: MODE.dash, x, z, y, a: d.a + rnd(-0.6, 0.6), dx: d.dx, dz: d.dz, D1: Math.abs(lat - stop), F: deer ? rnd(1.1, 1.8) : rnd(1.5, 2.4), D: Math.abs(stop - (from ? -1 : 1) * (hw + Math.min(R[1 - from], 11))), V });
      }
      if (R[side] < 2.2) return false;
      const lat = hw + Math.min(R[side], deer ? rnd(2.2, 8) : rnd(0.6, 4)), [x, z] = this.at(i, sg() * lat), d = out(sg(), rnd(-0.5, 0.5));
      return add({ m: MODE.ground, n: id === 'doe' && R[side] > 5 ? 1 + v % 3 : 1, x, z, y, a: Math.random() < 0.5 ? along : d.a + rnd(-1, 1), dx: d.dx, dz: d.dz, D: Math.max(0, hw + R[side] - lat), w: deer ? 0.35 : 0.5, wl: rnd(0, 3), V });
    }
    if (mode === 'wander') { // 道の外にいて、車が近づくと奥へ去る。道には出ない
      const [a, b] = sp.off; if (R[side] < a + 1) return false;
      const off = rnd(a, Math.min(b, R[side] - 0.8)), lat = hw + off, [x, z] = this.at(i, sg() * lat), d = out(sg(), rnd(-0.4, 0.4)), room = R[side] - off;
      return add({ m: MODE.ground, n: N ? Math.min(N, 1 + Math.floor(room / 0.9)) : 1, k2: sp.k2, x, z, y, a: sp.stare ? along + rnd(-0.6, 0.6) : Math.random() < 0.5 ? along : d.a + rnd(-1, 1), dx: d.dx, dz: d.dz, D: Math.max(0, room), w: sp.stare ? 0 : sp.V < 2 ? 0.12 : 0.45, wl: sp.stare ? 0 : sp.V < 2 ? 0.3 : rnd(0, 2.5), V: sp.V });
    }
    // 逃げる物（猫・狐・ウサギなど）：路上か路肩。車が来ると、広い側へ逃げる
    const V = sp.V || { cat: 7.5, calico: 7.5, fox: 8.5, rabbit: 9 }[id.replace(/\d/, '')], onRoad = o.road ?? (R[side] < 3.5 || Math.random() < 0.45); if (!onRoad) { if (R[side] < 2.5) return false; }
    const lat = onRoad ? rnd(-0.15, 0.6) * hw : hw + rnd(0.3, 1.2), [x, z] = this.at(i, sg() * lat), da = R[side] > 5 ? rnd(-0.35, 0.35) : 0, d = out(sg(), da);
    return add({ m: MODE.ground, x, z, y, a: along, dx: d.dx, dz: d.dz, D: Math.max(0.2, (hw + Math.min(R[side], 12) - lat)), w: onRoad ? 0.6 : 0.4, wl: Math.random() < 0.5 ? 0 : rnd(0.5, 2), V });
  }

  // ---- 時間を進める ----
  // sky = { season, calm 晴れか曇り, rain }。onMeet(id) = 近くで出会った（図鑑）。1つの記録につき1回
  // running = 計測中の時刻（計測していない時は null）。戻り値 = 当たった動物の名前（無ければ null）
  update(dt, car, road, taTime, night, sky = {}) {
    this.t += dt; if (taTime !== null) this.t0 = this.t - taTime;
    const v = this.v = car.speed; this.left -= v * dt; let hit = null;
    if (this.left < 0 && road && v > 3) this.left = this.list.length < 4 && this.place(road, night, sky) ? rnd(...GAP) * (this.c.pads ? 0.4 : 1) : 40; // 置けない場所なら 40m 先でもう一度
    const fx = v > 1 ? car.vel.x / v : 0, fz = v > 1 ? car.vel.z / v : 0;
    for (const e of this.list) {
      const at = e.m === MODE.chase ? this.runner(e, this.t - e.t0) : e, dx = at.x - car.pos.x, dz = at.z - car.pos.z, d = Math.hypot(dx, dz), near = dx * fx + dz * fz > 0 || d < 12;
      if (e.t1 === null && Math.abs(e.y - car.pos.y) < 25 && (near && v > 1.5 || d < 7)) {
        const reach = e.m === MODE.dash ? stopD(v) : e.m === MODE.flock ? Math.max(15, v * 1.5) : e.m !== MODE.ground ? -1 : FLEE.has(e.k) ? Math.max(16, v * 2.1) : byId[e.sp]?.early ? Math.max(35, v * 2.6) : Math.max(11, v * (0.8 + hash(e.v) * 1.1));
        if (d < reach) e.t1 = this.t;
      }
      if (NAMES[e.k] && e.th === null && d < 30 && this.touch(e, car)) { e.th = this.t; if (v > 2) hit = NAMES[e.k]; }
      const S = byId[e.sp]; if (!e.met && S && d < Math.max(S.m === 'flock' && shapeOf(e.k, e.v).bug ? 30 : SEE[S.m] || SEE[Object.keys(MODE)[e.m]] || 45, S.r > 2 ? RARE[Object.keys(MODE)[e.m]] || 0 : 0) && (near && v > 1 || d < 12)) { e.met = 1; this.onMeet?.(e.sp, () => this.where(e)); if (S.also) this.onMeet?.(S.also); }
      const far = e.m === MODE.soar ? 380 : 230;
      if (d > far && !(near && d < 420) || (e.m === MODE.pass || e.m === MODE.glide) && this.t - e.t0 > 12 || e.m === MODE.chase && (this.t - e.t0 > 60 || d > 170) || (!near && e.m !== MODE.chase && d > (e.m === MODE.soar ? 260 : 110))) e.te = this.t;
    }
    if (this.list.some((e) => e.te !== null)) { this.old.push(...this.list.filter((e) => e.te !== null)); this.list = this.list.filter((e) => e.te === null); }
    return hit;
  }
  // 道に沿って走る物の場所。記録と時刻だけで決まる
  runner(e, tau) { const c = this.c, s = clamp(e.s0 + e.dir * e.V * Math.max(0, tau), c.s[3], c.s[c.n - 4]), i = clamp(c.idxAtS(s), 3, c.n - 5), j = i + 1, f = clamp((s - c.s[i]) / ((c.s[j] - c.s[i]) || 1), 0, 1), o = e.D * e.dir, A = this.at(i, o), B = this.at(j, o); return { x: A[0] + (B[0] - A[0]) * f, z: A[1] + (B[1] - A[1]) * f, y: c.py[i], a: c.yawAt(i) + (e.dir < 0 ? Math.PI : 0), dist: e.V * tau, end: s <= c.s[3] || s >= c.s[c.n - 4] }; }
  // 出会った物の、今の場所（光の柱を立てる所）
  where(e) {
    const tau = this.t - e.t0; if (e.te !== null) return null;
    if (e.m === MODE.pass) return { x: e.x + e.dx * e.V * tau, y: e.y, z: e.z + e.dz * e.V * tau, air: 1 };
    if (e.m === MODE.soar) { const a = e.a + e.dz * e.V / e.dx * tau; return { x: e.x + Math.cos(a) * e.dx, y: e.y, z: e.z + Math.sin(a) * e.dx, air: 1 }; }
    if (e.m === MODE.glide) return { x: e.x, y: e.y, z: e.z, air: 1 };
    const p = e.m === MODE.chase ? this.runner(e, tau) : e.m === MODE.flock || e.m === MODE.flit ? e : this.ground(e, 0, tau); return { x: p.x, y: e.m === MODE.chase ? p.y : this.c.heightAt(p.x, p.z, null, e.y + 1).h, z: p.z };
  }
  touch(e, car) {
    if (!this.box) { const X = car.hullPts.map((h) => h.x), Z = car.hullPts.map((h) => h.z); this.box = [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)]; this.iq = new THREE.Quaternion(); this.pv = new THREE.Vector3(); }
    const [x0, x1, z0, z1] = this.box, r = shapeOf(e.k, e.v).r * 0.8; this.iq.copy(car.quat).invert();
    for (let i = 0; i < e.n; i++) { const g = this.ground(e, i, this.t - e.t0), p = this.pv.set(g.x - car.pos.x, 0, g.z - car.pos.z).applyQuaternion(this.iq); if (Math.hypot(p.x - clamp(p.x, x0, x1), p.z - clamp(p.z, z0, z1)) < r) return true; }
    return false;
  }

  // 音に使う様子（js/audio/ambience.js）：鳥かどうか・大きな鳥か・横切って飛ぶか。いない物（超激レア）と羽音を立てないフクロウは鳴らさない
  hear(e) { const S = byId[e.sp]; if (!S || S.r === 5) return null; const F = shapeOf(e.k, e.v), pass = e.m === MODE.pass; return { id: e.sp, bird: !!F.fly && !F.bug && (pass || e.m === MODE.flock) && !QUIET.has(e.sp), big: !!F.big, pass }; }

  // ---- 姿 ----
  // 地上の動物：場所・向き・足の動き（tau = 出てからの秒）
  ground(e, i, tau) {
    const t1 = e.t1 === null ? 1e9 : e.t1 - e.t0, h = hash(e.v + i * 7), pre = Math.min(tau, t1), G = e.m === MODE.graze ? 3.2 : e.k2 ? 0.55 : 1, off = i ? [(i % 2 ? 1 : -1) * (1.3 + h + (i > 2 ? 1.2 : 0)) * G, (0.8 + i * 0.7) * G] : [0, 0];
    // 群れの2頭目からは、道から遠い側へずらす
    const bx = e.x + e.dx * off[1] - e.dz * off[0], bz = e.z + e.dz * off[1] + e.dx * off[0], a0 = e.a + (i ? (h - 0.5) * 2.5 : 0);
    const wk = Math.min(e.wl, e.w * pre), o = { x: bx - Math.sin(a0) * wk, z: bz - Math.cos(a0) * wk, a: a0, dist: wk, run: 0, still: wk >= e.wl, idle: pre };
    const T = tau - t1 - i * 0.15; if (T <= 0) return o;
    let d, v = e.V;
    if (e.m === MODE.dash) {
      d = Math.min(e.D1, ran(T, v)); const T1 = e.D1 / v + 0.25, go = Math.min(T1 + e.F, e.th === null ? 1e9 : e.th - e.t0 - t1); // 道の中ほどで立ちすくみ、また走る。当たった時はその場からすぐ走り去る
      if (T > go) d = Math.min(e.D, d + ran(T - go, v)); o.still = T >= T1 && T < go || d >= e.D;
    } else { const D = Math.max(0, e.D - off[1]); d = Math.min(D, ran(T, v)); o.still = d >= D; }
    const a1 = Math.atan2(-e.dx, -e.dz); o.x += e.dx * d; o.z += e.dz * d; o.a = turn(a0, a1, clamp(T / 0.22, 0, 1)); o.dist = d; o.run = o.still ? 0 : 1; o.idle = T; return o;
  }
  // 記録 L を時刻 t の姿で描く。cam = カメラの場所
  draw(L, t, cam) {
    this.nv = 0; this.ni = 0; const O = this.mesh.position.set(Math.round(cam.x / 64) * 64, Math.round(cam.y / 64) * 64, Math.round(cam.z / 64) * 64); this.org = O;
    for (const e of L) {
      const tau = t - e.t0; if (tau < 0 || e.te !== null && t > e.te) continue;
      const at = e.m === MODE.chase ? this.runner(e, tau) : e, d = Math.hypot(at.x - cam.x, at.z - cam.z); if (at.end || d > (e.m === MODE.soar ? 420 : shapeOf(e.k, e.v).far > 260 ? 300 : e.m === MODE.graze || e.k === KIND.stag || e.k === KIND.doe ? 230 : e.m === MODE.flit || shapeOf(e.k, e.v, this.winter).bug ? 60 : 170)) continue;
      for (let i = 0; i < e.n; i++) { const S = shapeOf(i && e.k2 || e.k, e.v, this.winter); this[S.fly ? 'bird' : 'beast'](S, e, i, tau); }
    }
    this.mesh.visible = this.ni > 0; if (!this.ni) return;
    const g = this.geo; g.setDrawRange(0, this.ni);
    for (const [a, n] of [[g.attributes.position, this.nv * 3], [g.attributes.color, this.nv * 3], [g.index, this.ni]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n); a.needsUpdate = true; }
  }
  beast(S, e, i, tau) {
    const c = this.c, o = e.m === MODE.chase ? { ...this.runner(e, tau), run: 1, still: false, idle: tau } : this.ground(e, i, tau), k = S.scale, fx = -Math.sin(o.a), fz = -Math.cos(o.a), H = (q) => c.heightAt(o.x + fx * q, o.z + fz * q, null, e.y + 1).h, l = S.len * k * 0.6, yf = H(l), yb = H(-l);
    const J = Array.from({ length: 11 }, () => [0, 0, 0]); let y = 0, pit = clamp(Math.atan2(yf - yb, 2 * l), -0.6, 0.6); // J = [前後に振る, 横に向ける, 上下にあおる]
    const h = hash(e.v + i * 13), deer = S.kg > 20 && !(e.k >= 8 && S.gait === 'bound'), hoof = deer && S.gait === 'bound', cat = S.cat;
    if (o.run) {
      const st = S.kg > 20 ? 2.6 : S.kg > 3 ? 1.25 : 1.5, p = o.dist / st * Math.PI * 2;
      if (S.gait === 'trot') { const q = Math.sin(p * 1.6) * 0.65; J[2][0] = J[5][0] = q; J[3][0] = J[4][0] = -q; y = Math.abs(q) * 0.02; }
      else { // 前足と後ろ足をそろえて、はねるように走る
        J[2][0] = Math.sin(p) * 0.95; J[3][0] = Math.sin(p - 0.35) * 0.95; J[4][0] = Math.sin(p + 2.5) * 0.95; J[5][0] = Math.sin(p + 2.2) * 0.95; y = Math.max(0, Math.sin(p + 1.1)) * (S.hop ?? (hoof ? 0.32 : 0.12)) * k; pit += Math.cos(p + 1.1) * 0.12;
      }
      J[1][0] = deer ? 0.05 : -0.12; J[6][0] = hoof ? -1.4 : deer ? 0 : 0.35;
    } else {
      if (!o.still) { const q = Math.sin(o.dist / (0.5 * S.len + 0.1) * 3) * 0.32; J[2][0] = J[5][0] = q; J[3][0] = J[4][0] = -q; }
      // 立っている時：頭を下げて草を食べる／上げてあたりを見る、を繰り返す。走った後と路上では上げたまま
      const ph = (o.idle * 0.16 + h) % 1, graze = o.run || e.t1 !== null || cat ? 0 : clamp(Math.sin(ph * 6.283) * 3, 0, 1);
      J[1][0] = -graze * (hoof || e.m === MODE.graze ? (e.k === KIND.cow ? 1.0 : 1.5) : deer ? 0.45 : 0.75); J[1][1] = (1 - graze) * Math.sin(o.idle * 0.7 + h * 9) * 0.55 * (S.wave ? 0 : 1); J[6][1] = Math.sin(o.idle * 1.7 + h * 5) * (cat ? 0.5 : 0.2);
    }
    if (S.front) pit = o.run ? -0.12 : 0; // 立って歩く物は、坂でも体をまっすぐに
    if (S.hover) y += S.hover + Math.sin(tau * 1.6 + h * 6) * 0.10;
    this.put(S, o.x, (yf + yb) / 2 + y - 0.015, o.z, o.a, pit, S.sway ? Math.sin(tau * 5) * 0.10 : 0, k, J, e.night, S.wave ? o.dist * 9 + 1 : S.sway ? tau * 7 : null);
  }
  bird(S, e, i, tau) {
    const J = Array.from({ length: 11 }, () => [0, 0, 0]), h = hash(e.v + i * 7.3), h2 = hash(e.v + i * 3.1 + 5), k = S.scale * (S.bug ? BUG : 1), wing = (a, b) => { J[7][2] = a; J[8][2] = -a; J[9][2] = b; J[10][2] = -b; };
    if (e.m === MODE.soar) { // 輪を描いて飛ぶ。時々だけ、はばたく
      const w = e.V / e.dx, a = e.a + e.dz * w * tau, x = e.x + Math.cos(a) * e.dx, z = e.z + Math.sin(a) * e.dx, beat = Math.max(0, Math.sin(tau * 0.45 + h * 6) - 0.88) * 8;
      wing(-0.10 + Math.sin(tau * 13) * 0.4 * beat, -0.06 + Math.sin(tau * 13 - 0.7) * 0.4 * beat); return this.put(S, x, e.y + Math.sin(tau * 0.25 + h) * 2.5, z, Math.atan2(Math.sin(a) * e.dz, -Math.cos(a) * e.dz), 0, -e.dz * 0.32, k, J, 0);
    }
    if (e.m === MODE.flit) { // その場をひらひら。輪と細かい揺れを重ねる
      const q = tau * e.V * 0.7 + h * 40, f = (u) => [Math.sin(u) * 1.6 + Math.sin(u * 2.3 + h2 * 6) * 0.7, Math.cos(u * 0.8 + h * 5) * 1.6 + Math.sin(u * 1.9) * 0.6], [px, pz] = f(q), [nx, nz] = f(q + 0.05), sx = e.x + (h - 0.5) * 3.6 + px, sz = e.z + (h2 - 0.5) * 3.6 + pz, fl = Math.sin(tau * S.flap + h * 6); J[7][2] = 0.35 + fl * (S.stiff ? 0.2 : 0.95); J[8][2] = -J[7][2];
      return this.put(S, sx, this.c.heightAt(sx, sz, null, e.y + 1).h + (e.night ? 0.25 : 0) + e.D * (e.night ? 0.3 : 0.75) + Math.sin(q * 1.7 + h * 9) * (e.night ? 0.15 : 0.3) + (h2 - 0.4) * (e.night ? 0.2 : 0.7), sz, Math.atan2(-(nx - px), -(nz - pz)), 0.4, Math.sin(q * 1.3 + h2 * 6) * 0.75, k, J, 0); // 傾けて、羽の面が見えるようにする
    }
    if (e.m === MODE.glide) { const s = Math.min(e.D, e.V * Math.max(0, tau - 2.2)); if (s <= 0 || s >= e.D) return; return this.put(S, e.x + e.dx * s, e.y - e.F * s + Math.max(0, s - e.D + 4) * 0.35, e.z + e.dz * s, e.a, -0.22 + Math.max(0, s - e.D + 4) * 0.12, Math.sin(tau * 2) * 0.12, k, J, e.night); }
    const G = S.big ? S.gap || 1 : 1; let x = e.x + (h - 0.5) * 3.6 * G, z = e.z + (h2 - 0.5) * 3.6 * G, y, a, T;
    if (e.m === MODE.pass) { T = tau; let s = (h - 0.5) * 5;
      if (e.D === 1) { const r = Math.ceil(i / 2), g = i % 2 ? 1 : -1; x = e.x - e.dx * r * 2; z = e.z - e.dz * r * 2; s = g * r * 1.8; } // V字
      if (e.D === 2) { s += Math.sin(T * 3.1 + h * 9) * 1.4; } x += e.dx * e.V * T - e.dz * s; z += e.dz * e.V * T + e.dx * s; y = e.y + (e.D === 1 ? 0 : (h2 - 0.5) * (e.y0 || 1.6)) + Math.sin(T * (e.D === 2 ? 5 : 2.2) + h * 6) * (e.D === 1 ? 0.12 : 0.6); a = e.a; }
    else {
      T = e.t1 === null ? -1 : tau - (e.t1 - e.t0) - h * 0.28; const b = this.c.heightAt(x, z, null, e.y + 1).h; a = e.a + (h - 0.5) * 5;
      if (T <= 0) { // 地面でついばむ、時々はねる
        const q = tau * (0.7 + h2) + h * 9, hop = q % 3 < 0.5 ? Math.sin((q % 3) * Math.PI * 2) * 0.05 : 0; if (S.big) fold(J); else { wing(1.25, 0.2); J[7][1] = 0.9; J[8][1] = -0.9; } return this.put(S, x, b + (S.climb < 1 ? 0 : Math.max(0, hop)), z, a + Math.floor(q / 3) * 1.3, q % 2 > 1.4 ? -(S.peck ?? 0.6) : 0, 0, k, J, 0);
      }
      if (T > 9) return; const s = e.V * (T - 0.3 * (1 - Math.exp(-T / 0.3))) * (0.85 + h2 * 0.3), da = (h - 0.5) * 0.7, f = e.F + da; x -= Math.sin(f) * s; z -= Math.cos(f) * s; y = b + Math.min(26, (4.2 * T + 3 * (1 - Math.exp(-T * 2))) * (S.climb ?? 1)); a = turn(a, f, clamp(T * 4, 0, 1));
    }
    const p = T * (S.flap || 62) + h * 6, rest = Math.sin(T * (S.big && S.flap < 40 ? 1.7 : 5) + h * 6) > 0.75 && T > 1.5; if (rest && S.flap < 40) wing(-0.12, -0.05); else if (rest && !e.D) { wing(1.2, 0.3); J[7][1] = 0.8; J[8][1] = -0.8; } else wing(Math.sin(p) * 0.85, Math.sin(p - 0.8) * 0.5);
    this.put(S, x, y, z, a, 0.12, 0, k, J, S.glow ? e.night : 0, S.ripple ? T * 8 : null);
  }
  // 形を、向き a・前後の傾き pit・左右の傾き rol・大きさ k で書きこむ
  put(S, x, y, z, a, pit, rol, k, J, night, wave = null) {
    const n = S.n, v0 = this.nv; if (v0 + n > MAXV || this.ni + S.idx.length > MAXI) return;
    const P = this.geo.attributes.position.array, Q = this.geo.attributes.color.array, I = this.geo.index.array, p = S.p, X = x - this.org.x, Y = y - this.org.y, Z = z - this.org.z;
    const ca = Math.cos(a), sa = Math.sin(a), cp = Math.cos(pit), sp = Math.sin(pit), cr = Math.cos(rol), sr = Math.sin(rol), M = J.map((q) => q.map((w) => [Math.cos(w), Math.sin(w)]));
    const rot = (q, j) => { const o = S.piv[j]; if (!o) return; const [[c0, s0], [c1, s1], [c2, s2]] = M[j]; let u = q[0] - o[0], v = q[1] - o[1], w = q[2] - o[2], t;
      t = v * c0 - w * s0; w = v * s0 + w * c0; v = t; t = u * c1 + w * s1; w = -u * s1 + w * c1; u = t; t = u * c2 - v * s2; v = u * s2 + v * c2; u = t; q[0] = u + o[0]; q[1] = v + o[1]; q[2] = w + o[2]; }, q = [0, 0, 0];
    for (let m = 0; m < n; m++) {
      q[0] = p[m * 3]; q[1] = p[m * 3 + 1]; q[2] = p[m * 3 + 2]; const j = S.j[m]; if (wave !== null) { if (S.ripple) q[1] += Math.sin(q[2] * S.ripple[0] + wave) * S.ripple[1]; else if (S.sway) q[0] += Math.sin(q[1] * 4.5 + wave) * 0.16 * Math.min(1, q[1]); else q[0] += Math.sin(q[2] * 11 + wave) * 0.09; } if (j) { rot(q, j); if (j > 8) rot(q, j - 2); }
      let u = q[0] * k, v = q[1] * k, w = q[2] * k, t; t = u * cr - v * sr; v = u * sr + v * cr; u = t; t = v * cp - w * sp; w = v * sp + w * cp; v = t;
      const o = (v0 + m) * 3; P[o] = X + u * ca + w * sa; P[o + 1] = Y + v; P[o + 2] = Z - u * sa + w * ca;
    }
    Q.set(S.c, v0 * 3); if (night) for (let m = v0 * 3; m < (v0 + n) * 3; m++) Q[m] *= S.glow ?? 0.42; // 近くで前照灯を浴びた時に、白く飛ばないように
    if (night) for (const m of S.eyes) { const o = (v0 + m) * 3; Q[o] = 9; Q[o + 1] = 10; Q[o + 2] = 6; } // 夜は、前照灯が当たると目が光る
    for (let m = 0; m < S.idx.length; m++) I[this.ni + m] = v0 + S.idx[m];
    this.nv += n; this.ni += S.idx.length;
  }

  // ---- リプレイ ----
  // 時刻は計測の始まりからの秒に直して残す
  log() { const b = this.t0 || 0, f = (v) => (v === null ? null : +(v - b).toFixed(3)); return [...this.old, ...this.list].map((e) => { const o = {}; for (const [k, v] of Object.entries(e)) if (v !== undefined && k !== 'met') o[k] = typeof v === 'number' ? +v.toFixed(3) : v; for (const k of ['t0', 't1', 'th', 'te']) o[k] = f(e[k]); return o; }); }
}
