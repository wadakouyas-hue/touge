// 走り方のレクチャー（v0.61、yas 2026-12-24）：黒い CR-X の走りをリプレイで見せ、スロー・一時停止で走るコツを説明する
//   教材 = data/lesson/gunsai_b.bin（tools/ai/lesson.mjs、群サイB 順走 86.86秒、リプレイと同じ並び）。閉鎖された練習コースだけを使う
//   開き方：開始画面 → ?lesson=1 で読み直す（main.js の LESSON）。この間は設定・開放・記録・走行距離を保存しない
//   1場面 = a（見る所：再生）→ b（なぜ：止めて説明）→ c（コツ：続きを再生して終わりで止まる）
//   文の中の数値は教材の記録から読んだ物。check = その数値の検算（tools/test_lesson.mjs）。教材を作り直したら必ず走らせる
import * as THREE from '../../vendor/three.module.js';

export const LESSON_COURSE = 'gunsai_b';
export const CAMS = { chase: '後ろ', side: '真横', above: '上', bonnet: 'ボンネット' };
// from・stop・to = 記録の時刻（秒）、speed = 再生の速さ、hl = 説明で枠を付ける所（car 車とタイヤ、pedal ペダル、trace ペダルの動き、speed 速さ）
export const SCENES = [
  { title: 'タイヤにかかる重さ', from: -4.3, stop: -4.3, to: -4.3, speed: 1, cam: 'chase', hl: 'car', still: true, tag: '図の見方',
    b: '右の図は、車を真上から見たものです。丸の大きさはタイヤにかかる重さ、数字と色はグリップの使い具合です。白は余裕あり、黄は限界の近く、赤は限界を越えています。この車は、止まっている時は重さの約6割が前輪にかかります。走ると、この重さが前後左右に動きます。',
    c: '4本のタイヤのどこに重さがあるかを考えることが、すべての基本です。' },
  { title: '加速すると、重さは後ろへ動く', from: -4.3, stop: -1.0, to: 1.0, speed: 0.6, cam: 'side', hl: 'car',
    a: '前輪の丸が、少し小さくなる所を見てください。',
    b: '加速で重さが後ろへ動き、前輪の割合は約6割から5割強まで減りました。この車は前輪で進むため、踏むほど前輪が軽くなり、空転しやすくなります。',
    c: 'アクセルは一気に踏み込まず、前輪が空転しない所まで素早くなめらかに踏みます。',
    check: [['front', -1.6, -0.4, 0.50, 0.56]] },
  { title: 'ブレーキは、まっすぐな所で強く', from: 6.6, stop: 7.5, to: 8.0, speed: 0.3, cam: 'side', hl: 'car',
    a: '時速124kmからのブレーキです。車が前に沈み、前輪の丸が大きくなります。',
    b: '重さの約7割が前輪に移りました。ペダルは約6割で、減速は約1Gです。これより深く踏むと、後輪、前輪の順に限界を越え、ABSが働きます。後輪は軽くなるため、ハンドルを切りながらの強いブレーキは後ろが滑る原因になります。',
    c: '強いブレーキは、まっすぐな所で。最初の一瞬はじわっと踏み、重さが前に移ってから強めます。速さが2倍なら、止まる距離は約4倍です。',
    check: [['front', 7.3, 7.9, 0.68, 0.76], ['vmax', 6.6, 7.2, 123, 125], ['brake', 7.3, 7.7, 0.5, 0.65], ['decel', 7.35, 7.65, 0.9, 1.1]] },
  { title: '外から内へ、また外へ', from: 13.6, stop: 16.1, to: 18.3, speed: 0.6, cam: 'above',
    a: '路面の線は走った跡です。緑はアクセル、赤はブレーキ、白はどちらも弱い所です。右カーブへ、道の左端から入ります。',
    b: 'カーブの内側に寄った所です。左端から入り、内側に寄り、出口でまた左端へ戻ります。曲がり方がゆるくなるので、同じグリップでも速く、余裕を持って曲がれます。',
    c: '目線は先へ。入口では内側に寄る点を、寄ったら出口を見ます。道幅いっぱいに走れるのは、閉鎖されたコースだからです。公道では、必ず自分の車線の中を走ります。',
    check: [['lat', 13.6, 13.9, -2.8, -2.0], ['lat', 16.0, 16.2, 2.2, 2.8], ['lat', 18.0, 18.3, -3.0, -2.5]] },
  { title: '道がうねると、グリップが消える', from: 32.8, stop: 33.54, to: 34.4, speed: 0.3, cam: 'side', hl: 'car', win: 0.01,
    a: '時速約150kmの急な下りです。路面の山を越える所を見てください。',
    b: '4本の丸が消えました。車が浮き、タイヤに重さがかかっていません。この間は、ハンドルもブレーキも効きません。着地の瞬間には、逆に大きな重さがかかります。',
    c: '山を越える前に、ハンドルをまっすぐにします。ブレーキは、車が落ち着いてから踏みます。',
    check: [['load', 33.5, 33.56, 0, 30], ['vmax', 32.8, 33.6, 144, 152]] },
  { title: 'ブレーキは、戻しながら曲がる', from: 39.95, stop: 41.2, to: 42.5, speed: 0.4, cam: 'chase', hl: 'trace',
    a: '左カーブの入口です。下のグラフで、赤（ブレーキ）が少しずつ減っていく所を見てください。',
    b: 'ブレーキを急に離すと、前輪から重さが抜けて曲がりにくくなります。少し残しておくと前輪に重さが残り、よく曲がります。止まる力と曲がる力は、同じグリップを分け合っています。ハンドルを切った分だけ、ブレーキを戻します。',
    c: 'ブレーキは踏むより戻す方が大切です。内側に寄る点に着くころ、ちょうど戻し終わるようにします。',
    check: [['brake', 40.0, 40.7, 0.2, 0.45], ['brake', 41.6, 42.4, 0, 0.08]] },
  { title: '後輪が滑ったら', from: 47.2, stop: 48.08, to: 48.9, speed: 0.25, cam: 'chase', hl: 'car', win: 0.06,
    a: '下りの右カーブです。ハンドルを切り始めた所で、ブレーキも踏んでいます。後輪の色に注目してください。',
    b: '後輪が赤くなり、滑り出しました。下りとブレーキで後輪が軽くなったためです。右カーブですが、ハンドルは左へ約140度切っています。滑った側へ切るこの操作で、車の回りすぎを止めます。',
    c: '①ブレーキをゆるめる　②行きたい方を見て、滑った側へハンドルを切る　③グリップが戻ったら、すぐにハンドルも戻す。戻しが遅れると、反対側へ振られます。',
    check: [['steer', 48.0, 48.12, -145, -125], ['rear', 48.0, 48.12, 1.6, 2.0]] },
  { title: '曲がる力と進む力は、分け合い', from: 49.0, stop: 51.5, to: 53.2, speed: 0.6, cam: 'above', hl: 'car',
    a: '長い右カーブです。左の前輪の丸が大きいまま、アクセルは弱く保っています。',
    b: '車の重さの半分近くを、外側の前輪1本で支えています。グリップは9割ほど使い、残りはわずかです。ここでアクセルを踏み足すと、前輪が外へ逃げ、ハンドルを切り足しても曲がりません。内側の前輪が赤いのは、かかる重さが少なく、先に限界を越えるためです。',
    c: '前輪が外へ逃げたら、アクセルを少し戻し、ハンドルも少し戻します。低くこすれる音とハンドルの細かい震えが、限界の手前の合図です。',
    check: [['fl', 49.0, 53.0, 0.44, 0.52], ['scfl', 49.0, 53.0, 0.85, 0.97], ['thr', 49.0, 53.0, 0.1, 0.5]] },
  { title: '下りは早めに、ギアは減速の間に', from: 59.95, stop: 61.45, to: 62.0, speed: 0.4, cam: 'side', hl: 'speed',
    a: '約10%の下り坂で、急な右カーブに向けて減速します。',
    b: '10%の下りでは、減速する力が約0.1G分減ります。同じ踏み方でも止まる距離がのびるため、早めに踏み始めます。減速の終わりに、2速から、時速60kmくらいまで使える1速へ落としました。',
    c: 'ギアは十分に速度が落ちてから、曲がり始める前に落とします。回転を合わせると、前輪が急に引っぱられません。',
    check: [['slope', 60.0, 61.4, -13, -9], ['gear', 61.55, 61.95, 1, 1], ['gear', 60.0, 61.2, 2, 2]] },
  { title: 'ゆっくり入って、早く踏む', from: 61.9, stop: 63.55, to: 66.0, speed: 0.6, cam: 'above', hl: 'trace',
    a: 'このコースでいちばん小さなカーブです。速度がいちばん落ちる所を見てください。',
    b: '時速41km。ここまでしっかり落としたので、すぐに出口へ向きを変えられます。入口で速すぎると、外へふくらみ、アクセルを踏むのが遅れます。',
    c: 'ハンドルを戻した分だけ、アクセルを踏み足します。ハンドルを戻しながら、アクセルを全開にしました。早く踏めると、次の直線がずっと速くなります。',
    check: [['vmin', 63.0, 64.0, 40, 42], ['thrmax', 64.0, 64.6, 0.99, 1]] },
  { title: 'タイヤの温度と、まとめ', from: 84.9, stop: 86.8, to: 86.8, speed: 0.6, cam: 'chase', hl: 'car',
    a: 'ゴールです。1分26秒86でした。',
    b: 'このタイヤは75℃くらいで一番よく効きます。50℃で走り出しましたが、終わりは前輪が約42℃、後輪が約33℃です。冷えたタイヤは滑りやすく、特に後輪は温まりにくいので、走り始めは控えめに走ります。',
    c: '①まっすぐで強く減速　②戻しながら曲がる　③ゆっくり入り、早く踏む　④急な操作をしない。まずは7〜8割の力で、毎回同じ所で同じ操作ができるように練習してみてください。',
    check: [['tempF', 86, 86.8, 40, 45], ['tempR', 86, 86.8, 31, 35]] },
];

export async function loadLesson() {
  const [m, b] = await Promise.all([fetch('data/lesson/gunsai_b.json', { cache: 'no-cache' }).then((r) => r.json()), fetch('data/lesson/gunsai_b.bin', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('教材が読めません'); return r.arrayBuffer(); })]);
  return { ...m, data: new Float32Array(b) };
}

// 自動運転はペダルを細かく踏み直すので、図と線では前後 0.2 秒をならして見せる（車の動きと音は記録のまま）
const smooth = (rep) => rep.smooth ||= (() => {
  const { data: d, stride: S, n } = rep, go = (k) => Float32Array.from({ length: n }, (_, i) => { let q = 0, m = 0; for (let j = Math.max(0, i - 5); j <= Math.min(n - 1, i + 5); j++) { const w = 6 - Math.abs(i - j); q += d[j * S + k] * w; m += w; } return q / m; });
  return { thr: go(16), brk: go(17) };
})();

// 走った跡の線。緑 = アクセル、赤 = ブレーキ、白 = どちらも弱い
export function buildLine(rep, course) {
  const d = rep.data, S = rep.stride, sm = smooth(rep), pos = [], col = [], idx = [], hint = {}, W = 0.17; let px, pz, n = 0;
  const C = [[0.18, 0.88, 0.48], [1, 0.3, 0.22], [0.95, 0.95, 0.95]];
  for (let i = 0; i < rep.n; i++) {
    const o = i * S, x = d[o + 1], z = d[o + 3]; if (d[o] < 0) continue;
    if (px === undefined) { px = x; pz = z; continue; }
    const dx = x - px, dz = z - pz, L = Math.hypot(dx, dz); if (L < 0.6) continue;
    const r = course.nearestRoad(x, z, hint, d[o + 2]); px = x; pz = z; if (!r) continue;
    const c = C[sm.brk[i] > 0.06 ? 1 : sm.thr[i] > 0.3 ? 0 : 2];
    for (const s of [-1, 1]) { const X = x - dz / L * W * s, Z = z + dx / L * W * s; pos.push(X, course.heightAt(X, Z, null, d[o + 2]).h + 0.05, Z); col.push(...c); }
    if (n) idx.push(2 * n - 2, 2 * n - 1, 2 * n, 2 * n, 2 * n - 1, 2 * n + 1);
    n++;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  m.renderOrder = 2; return m;
}

// 場面の進み方。player は replay.js の Player
export class LessonRun {
  constructor(player, onChange) { this.p = player; this.change = onChange; this.i = 0; this.go(0); }
  get s() { return SCENES[this.i]; }
  get last() { return this.i === SCENES.length - 1; }
  go(i) { this.i = Math.max(0, Math.min(SCENES.length - 1, i)); const s = this.s; this.p.seek(s.from); this.p.lastI = this.p.idx(this.p.t); this.jumped = true; this.cam = s.cam; this.set(s.stop > s.from ? 'a' : 'b'); }
  set(ph) { this.ph = ph; this.p.speed = this.s.speed; this.p.playing = ph === 'a' || (ph === 'c' && this.p.t < this.s.to); this.change(); }
  next() {
    const s = this.s;
    if (this.ph === 'a') { this.p.seek(s.stop); this.jumped = true; this.set('b'); } else if (this.ph === 'b') this.set('c'); else if (this.last) return false; else this.go(this.i + 1);
    return true;
  }
  again() { this.go(this.i); }
  prev() { this.go(this.ph === 'a' || this.i === 0 && this.ph === 'b' ? this.i - 1 : this.i); }
  update() { // 毎コマ、Player.step の後に呼ぶ
    const s = this.s, end = this.ph === 'a' ? s.stop : s.to;
    if (this.ph !== 'b' && this.p.playing && this.p.t >= end) { this.p.seek(end); this.p.playing = false; if (this.ph === 'a') this.set('b'); else this.change(); }
  }
  get text() { return this.s[this.ph]; }
}

// 真横と上のカメラ。side は道の広い側（車の線と逆側）から
const F = new THREE.Vector3(), R = new THREE.Vector3(), look = new THREE.Vector3();
export function lessonCamera(cam, name, car, course, roadInfo) {
  F.set(0, 0, -1).applyQuaternion(car.quat); F.y = 0; F.normalize(); R.set(-F.z, 0, F.x);
  const i = roadInfo ? roadInfo.i : 0, off = roadInfo ? (course.px[i] - car.pos.x) * R.x + (course.pz[i] - car.pos.z) * R.z : 0; // 道の中央が、車から見て右へ何 m か
  if (name === 'side') {
    const s = off >= 0 ? 1 : -1;
    cam.position.copy(car.pos).addScaledVector(R, 5 * s).addScaledVector(F, 1.2); cam.position.y += 0.75; look.copy(car.pos); look.y += 0.05; cam.fov = 58;
  } else {
    cam.position.copy(car.pos).addScaledVector(F, -7.5).addScaledVector(R, off * 0.8); cam.position.y += 6.5; look.copy(car.pos).addScaledVector(F, 6).addScaledVector(R, off * 0.5); cam.fov = 62;
  }
  const h = course.heightAt(cam.position.x, cam.position.z, null, car.pos.y).h; if (cam.position.y < h + 0.5) cam.position.y = h + 0.5;
  cam.up.set(0, 1, 0); cam.lookAt(look); cam.updateProjectionMatrix();
}

// 説明の図：車とタイヤ4本（重さ・グリップ）、ペダル、速さとギア、ペダルの動きのグラフ
const COL = { white: '#f2f4f2', y: '#ffdc8c', r: '#ff8a78', ac: '#96f0cd', sub: 'rgba(255,255,255,0.62)' };
export class LessonPanel {
  constructor(cv, spec) {
    this.cv = cv; this.c = cv.getContext('2d'); this.W = 320; this.H = 330; this.spec = spec; const k = Math.min(2, devicePixelRatio || 1) * 1.25;
    cv.width = this.W * k; cv.height = this.H * k; this.c.scale(k, k);
  }
  // 前後 win 秒の平均（路面の細かい揺れをならす）。[重さ×4, グリップ×4]
  wheels(p, win) {
    const v = new Array(8).fill(0), a = p.idx(p.t - win), z = Math.max(a, p.idx(p.t + win)); let sc = [0, 0, 0, 0];
    for (let i = a; i <= z; i++) for (let k = 0; k < 4; k++) { const o = i * p.S + 24 + k * 12, L = p.d[o + 6] > 0.5 ? p.d[o + 7] : 0; v[k] += L / (z - a + 1); v[4 + k] += L * p.d[o + 8]; sc[k] += L; }
    for (let k = 0; k < 4; k++) v[4 + k] = sc[k] > 0 ? v[4 + k] / sc[k] : 0;
    return v;
  }
  draw(car, player, s, hl, slope) {
    const c = this.c, W = this.W, H = this.H, fw = this.spec.frontWeight, half = this.spec.mass * 9.81 / 2, sm = smooth(player.rep), at = player.idx(player.t);
    const v = s.still ? [half * fw, half * fw, half * (1 - fw), half * (1 - fw), 0, 0, 0, 0] : this.wheels(player, s.win ?? 0.16), brk = s.still ? 0 : sm.brk[at], thr = s.still ? 0 : sm.thr[at];
    c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(24,24,24,0.66)'; c.beginPath(); c.roundRect(0, 0, W, H, 16); c.fill();
    const T = (t, x, y, f, col = '#fff', al = 'left') => { c.font = f; c.fillStyle = col; c.textAlign = al; c.fillText(t, x, y); }, J = (n) => `300 ${n}px MN, LL, NL, NJ, sans-serif`, B = (n) => `300 ${n * 0.86}px MN, LL, NL, sans-serif`;
    // 車とタイヤ
    const cx = 108, cy = 112, sum = v[0] + v[1] + v[2] + v[3], fz = this.spec.mass * 9.81 / 4;
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.beginPath(); c.roundRect(cx - 25, cy - 74, 50, 148, 14); c.fill(); c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(cx - 19, cy - 26, 38, 15); c.fillRect(cx - 17, cy + 42, 34, 10);
    for (let i = 0; i < 4; i++) {
      const x = cx + (i % 2 ? 40 : -40), y = cy + (i < 2 ? -44 : 44), r = 17 * Math.sqrt(Math.max(0, Math.min(3.2, v[i] / fz))), u = v[4 + i], col = u > 1.15 ? COL.r : u > 0.9 ? COL.y : COL.white;
      c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, 17, 0, 7); c.stroke();
      if (r > 1.5) { c.globalAlpha = 0.85; c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.globalAlpha = 1; }
      c.save(); c.translate(x, y); if (i < 2) c.rotate(car.wheels[i].steer); c.fillStyle = '#07090b'; c.fillRect(-4, -11, 8, 22); c.restore();
      T(r > 1.5 ? Math.round(Math.min(2, u) * 100) + '%' : '浮き', x + (i % 2 ? 30 : -30), y + 5, r > 1.5 ? B(15) : J(12), col, i % 2 ? 'left' : 'right');
    }
    const fr = sum > 200 ? Math.round((v[0] + v[1]) / sum * 100) : null;
    T(fr === null ? '重さがかかっていません' : `重さ  前 ${fr}%・後 ${100 - fr}%`, cx, 212, J(13), '#fff', 'center');
    // ペダル（棒）
    [['ブレーキ', brk, COL.r, 230], ['アクセル', thr, COL.ac, 280]].forEach(([n, a, col, x]) => { c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(x, 100, 22, 92); c.fillStyle = col; c.fillRect(x, 192 - 92 * a, 22, 92 * a); T(n, x + 11, 208, J(10), COL.sub, 'center'); });
    // 速さ・ギア
    T(String(s.still ? 0 : Math.round(car.speed * 3.6)), 278, 48, B(42), '#fff', 'right'); T('km/h', 282, 48, B(13), COL.sub); T(car.gear > 1 ? `${car.gear - 1}速` : car.gear === 1 ? 'N' : 'R', 226, 74, J(14), '#fff');
    if (slope !== null) T(Math.abs(slope) < 1 ? '平ら' : `${slope > 0 ? '上り' : '下り'} ${Math.abs(slope).toFixed(0)}%`, 310, 74, J(12), COL.sub, 'right');
    // ペダルの動き：3秒前から1.5秒先まで
    const gx = 14, gw = W - 28, gy = 232, gh = 66, d = player.d, S = player.S, t = player.t, a = player.idx(t - 3), z = player.idx(t + 1.5) + 1, X = (q) => gx + (q - t + 3) / 4.5 * gw;
    c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(gx, gy, gw, gh);
    for (const [A, col] of [[sm.thr, COL.ac], [sm.brk, COL.r]]) { c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); let on = false; for (let i = a; i <= z && i < player.n; i++) { const x = X(d[i * S]); if (x < gx || x > gx + gw) continue; const y = gy + gh - 2 - (gh - 4) * A[i]; on ? c.lineTo(x, y) : c.moveTo(x, y); on = true; } c.stroke(); }
    c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X(t), gy - 3); c.lineTo(X(t), gy + gh + 3); c.stroke();
    T('3秒前', gx, 314, J(10), COL.sub); T('今', X(t), 314, J(10), '#fff', 'center'); T('この先', gx + gw, 314, J(10), COL.sub, 'right');
    if (hl) { const [x, y, w, h] = { car: [4, 20, 208, 200], speed: [216, 8, 100, 74], trace: [6, 224, W - 12, 98] }[hl]; c.strokeStyle = COL.ac; c.lineWidth = 2; c.strokeRect(x, y, w, h); }
  }
}
