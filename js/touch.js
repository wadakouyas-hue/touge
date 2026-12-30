// iPhone など画面で操作する時の入力（試す用）
// アクセル・ブレーキ：縦に長いペダル。指が下の方なら弱く、上に滑らせるほど強い（0〜1）
// ハンドル：「傾き」= 本体をハンドルのように左右に回す。回した角度でハンドルの回転量（度）が決まる（v0.86、速さでは変わらない。前は車の切れ角を決めていた） / 「なぞる」= 左下の場所を指で左右になぞる
// 「回す」（v0.73）= 絵のハンドルを指で回す。中心のまわりに指が回った角度だけ絵が回り、離すと真ん中へ戻る
import { icon } from './ui/ridge.js';
const WHEEL_SVG = `<svg viewBox="-100 -100 200 200"><path class="warc"/><g class="wrot"><circle r="77" class="wo"/><circle r="87" class="wr"/><circle r="67" class="wr"/><path class="ws" d="M-65 -14C-40 -8 -28 -6 -18 -6M65 -14C40 -8 28 -6 18 -6M-65 14C-44 16 -26 24 -17 38L-14 65M65 14C44 16 26 24 17 38L14 65"/><circle r="17" class="wh"/><path class="wm" d="M-9 -86.500A87 87 0 0 1 9 -86.500L7 -66.600A67 67 0 0 0 -7 -66.600Z"/></g></svg>`;
const PEDAL = (d) => `<svg viewBox="0 0 48 48" aria-hidden="true">${d}</svg>`, BRAKE_SVG = PEDAL('<rect x="5" y="13" width="38" height="22" rx="6"/><path d="M13 20h22M13 24h22M13 28h22"/>'), ACCEL_SVG = PEDAL('<rect x="14" y="4" width="20" height="40" rx="6"/><path d="M20 12h8M20 18h8M20 24h8M20 30h8M20 36h8"/>');
export const TOUCH_NAMES = { tilt: '傾き', swipe: 'なぞる', wheel: '回す' };
export const isTouchDevice = () => matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;

// 画面のボタン。スマホの「クリック」は、ほかの指が画面に触れている間は出ない（1本指で叩いた時だけ）。
// 運転中はペダルやハンドルに指があるので、クリックを待たず、指が触れた瞬間に動かす（v0.97）。マウス・ハンコンからは今まで通りクリック
//   up = true は指を離した時に動かす（全画面は、離した時でないと端末が許可しない）
export function press(el, fn, up = false) {
  el.onclick = (e) => { fn(e); el.blur(); };
  el.addEventListener('touchstart', (e) => { // targetTouches = このボタンに触れている指。2本目の指では動かさない
    e.preventDefault(); el.classList.add('down');
    if (!up && e.targetTouches.length === e.changedTouches.length) fn(e);
  }, { passive: false });
  el.addEventListener('touchend', (e) => {
    e.preventDefault(); if (e.targetTouches.length) return;
    el.classList.remove('down');
    const t = e.changedTouches[0], r = el.getBoundingClientRect(), m = 24; // 指がボタンの近くで離れた時だけ
    if (up && t.clientX > r.left - m && t.clientX < r.right + m && t.clientY > r.top - m && t.clientY < r.bottom + m) fn(e);
  }, { passive: false });
  el.addEventListener('touchcancel', () => el.classList.remove('down'));
}

export class TouchControls {
  constructor(mode = 'tilt') {
    this.enabled = false;
    this.mode = mode;
    this.steer = 0; this.throttle = 0; this.brake = 0; this.handbrake = 0; // サイドブレーキは押している間だけ 1（v0.125）
    this.events = [];
    this.tiltRaw = 0; this.tiltCenter = 0; this.flat = false; this.tiltGain = 1; this.lock = 470; this.tiltFlip = false;
    this.root = document.createElement('div');
    this.root.id = 'touch';
    this.root.innerHTML = `
      <div class="tpad" id="tSteer" aria-label="ハンドル"><div class="tsw"><i class="ttrk"></i><i class="tbar"></i><i class="tmid"></i><b class="tknob"></b></div>${WHEEL_SVG}</div>
      <div class="tped" id="tBrake" aria-label="ブレーキ"><div class="tfill"></div>${BRAKE_SVG}</div>
      <div class="tped" id="tAccel" aria-label="アクセル"><div class="tfill"></div>${ACCEL_SVG}</div>
      <div class="thand" id="tHand" aria-label="サイドブレーキ"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6.500"/><path d="M10.500 15.200V8.800h2.200a1.900 1.900 0 0 1 0 3.800h-2.200M4.800 5.500a9.500 9.500 0 0 0 0 13M19.200 5.500a9.500 9.500 0 0 1 0 13"/></svg></div>
      <div class="tbtns">${[['tView', 'view', '視点'], ['tReset', 'road', '道に戻す'], ['tCenter', 'level', '傾きの中央'], ['tFull', 'full', '全画面']].map(([id, k, t]) => `<button id="${id}" title="${t}" aria-label="${t}">${icon(k)}</button>`).join('')}</div>`;
    document.body.appendChild(this.root);
    this.el = { steer: this.root.querySelector('#tSteer'), brake: this.root.querySelector('#tBrake'), accel: this.root.querySelector('#tAccel'), hand: this.root.querySelector('#tHand') };
    this.knob = this.root.querySelector('.tknob'); this.bar = this.root.querySelector('.tbar'); this.rot = this.root.querySelector('.wrot'); this.arc = this.root.querySelector('.warc');
    this.ang = 0; this.turn = 120; // 絵のハンドルの角度と、目いっぱいになる角度（設定「ハンドルを回す量」）
    this.touches = new Map(); // id → { kind, x0 }
    const opt = { passive: false };
    for (const [k, el] of Object.entries(this.el)) {
      el.addEventListener('touchstart', (e) => { e.preventDefault(); for (const t of e.changedTouches) { this.touches.set(t.identifier, { kind: k, x0: t.clientX, x: t.clientX, y: t.clientY }); this.move(t); } }, opt);
    }
    addEventListener('touchmove', (e) => { for (const t of e.changedTouches) if (this.touches.has(t.identifier)) { e.preventDefault(); this.move(t); } }, opt);
    const end = (e) => { for (const t of e.changedTouches) { const h = this.touches.get(t.identifier); if (!h) continue; this.touches.delete(t.identifier); if (h.kind === 'accel') this.throttle = 0; if (h.kind === 'brake') this.brake = 0; if (h.kind === 'hand') this.handbrake = [...this.touches.values()].some((o) => o.kind === 'hand') ? 1 : 0; if (h.kind === 'steer' && this.mode !== 'wheel') this.steer = 0; } this.draw(); };
    addEventListener('touchend', end); addEventListener('touchcancel', end);
    const btn = (id) => this.root.querySelector(id);
    press(btn('#tView'), () => this.events.push('camera'));
    press(btn('#tReset'), () => this.events.push('reset'));
    press(btn('#tCenter'), () => this.calibrate());
    press(btn('#tFull'), () => toggleFullscreen(), true);
    // 傾き：重力の向きのうち、画面の左右の向きの成分（m/s²）
    addEventListener('devicemotion', (e) => {
      const g = e.accelerationIncludingGravity; if (!g || g.x === null) return;
      const ang = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0;
      // 画面の右の向き（端末の座標）：縦 0° → +x、横 90° → -y、横 -90°(270°) → +y
      const a = ((ang % 360) + 360) % 360;
      const v = a === 90 ? -g.y : a === 270 ? g.y : a === 180 ? -g.x : g.x;
      // 画面の上下の向きの成分。立てて持っている時は、2つの比から本体が回った角度そのものが出る（寝かせ気味でも小さく出ない）
      this.up = Math.abs(a === 90 || a === 270 ? g.x : g.y) / 9.81;
      this.tiltRaw = (this.flat ? Math.asin(Math.max(-1, Math.min(1, v / 9.81))) : Math.atan2(v, Math.max(0.05, this.up) * 9.81)) * 180 / Math.PI;
      if (this.recenter) { this.recenter = false; this.tiltCenter = this.tiltRaw; }
    });
    this.setMode(mode);
  }

  // iOS は傾きを使う前に許可が要る（画面を触った時に呼ぶ）
  async requestTilt() {
    try {
      if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission();
    } catch (e) { console.warn('傾きが使えません', e); }
    setTimeout(() => this.calibrate(), 400);
  }
  // 今の持ち方を真ん中にする。画面がほぼ上を向く持ち方（水平から約20°以内）の時だけ、左右の傾きで測る
  calibrate() { const flat = this.up !== undefined && this.up < 0.35; this.recenter = flat !== this.flat; this.flat = flat; this.tiltCenter = this.tiltRaw; }

  setMode(m) {
    if (!TOUCH_NAMES[m]) m = 'swipe';
    this.mode = m; this.steer = this.ang = 0; this.touches.clear(); this.throttle = this.brake = this.handbrake = 0;
    this.root.className = m === 'tilt' ? 'tilt' : 'pad ' + m;
    this.root.querySelector('#tCenter').style.display = m === 'tilt' ? '' : 'none';
  }
  // 指を全部離したことにする（別のアプリへ移った時。離した知らせが来ず、踏んだままになるのを防ぐ）
  release() { this.touches.clear(); this.throttle = this.brake = this.handbrake = 0; if (this.mode !== 'tilt') this.steer = this.ang = 0; this.draw(); }
  show(on) { this.enabled = on; this.root.style.display = on ? 'block' : 'none'; }

  move(t) {
    const h = this.touches.get(t.identifier); if (!h) return;
    if (h.kind === 'steer') {
      const r = this.el.steer.getBoundingClientRect();
      if (this.mode === 'wheel') {
        // 中心のまわりに回した角度。中心に近い所では急に回りすぎないように、半径の45%の所と同じ動きにする
        const px = h.x - r.left - r.width / 2, py = h.y - r.top - r.height / 2, dx = t.clientX - h.x, dy = t.clientY - h.y;
        const m = Math.max(Math.hypot(px, py), r.width / 2 * 0.45);
        this.ang = Math.max(-this.turn, Math.min(this.turn, this.ang + (px * dy - py * dx) / (m * m) * 180 / Math.PI));
        h.x = t.clientX; h.y = t.clientY; this.steer = shape(this.ang / this.turn, 0.03, 1.4);
      // 指を置いた所から左右にどれだけ動かしたか（場所の幅の 48% ＝ 元の大きさで画面の幅の 14% で目いっぱい）
      } else this.steer = shape((t.clientX - h.x0) / (r.width * 0.483), 0.08, 1.5);
    } else if (h.kind === 'hand') this.handbrake = 1; // 指がボタンの外へずれても、離すまで効く
    else {
      const r = this.el[h.kind].getBoundingClientRect();
      const v = Math.max(0, Math.min(1, (r.bottom - t.clientY) / r.height * 1.15)); // 一番上の少し手前で 100%
      if (h.kind === 'accel') this.throttle = v; else this.brake = v;
    }
    this.draw();
  }
  draw() {
    this.el.accel.firstElementChild.style.height = (this.throttle * 100).toFixed(0) + '%';
    this.el.brake.firstElementChild.style.height = (this.brake * 100).toFixed(0) + '%';
    this.el.hand.classList.toggle('on', !!this.handbrake);
    if (this.mode === 'swipe') {
      this.knob.style.left = 50 + this.steer * 38 + '%';
      this.bar.style.left = 50 + Math.min(0, this.steer) * 38 + '%'; this.bar.style.width = Math.abs(this.steer) * 38 + '%';
    } else {
      this.rot.style.transform = `rotate(${this.ang.toFixed(1)}deg)`;
      const c = Math.max(-359, Math.min(359, this.ang)), a = c * Math.PI / 180, q = (x) => `${(94 * Math.sin(x)).toFixed(1)} ${(-94 * Math.cos(x)).toFixed(1)}`; // 切った量の緑の弧
      this.arc.setAttribute('d', Math.abs(this.ang) < 1 ? '' : `M${q(0)}A94 94 0 ${Math.abs(this.ang) > 180 ? 1 : 0} ${a > 0 ? 1 : 0} ${q(a)}`);
    }
  }

  // 毎フレーム：ハンドルの値（-1〜1）を返す
  steerValue(dt) {
    if (this.mode === 'tilt') {
      let d = this.tiltRaw - this.tiltCenter; if (this.tiltFlip) d = -d;
      const target = Math.max(-this.lock, Math.min(this.lock, tiltToWheel(d) * this.tiltGain));
      this.ang += (target - this.ang) * Math.min(1, dt * 14); // 手ぶれを少しならす
      this.steer = this.ang / this.lock;
      this.draw();
    } else if (this.mode === 'wheel' && this.ang && ![...this.touches.values()].some((h) => h.kind === 'steer')) {
      this.ang *= Math.exp(-dt * 9); if (Math.abs(this.ang) < 0.5) this.ang = 0; // 離すと約0.3秒で真ん中へ [推]
      this.steer = shape(this.ang / this.turn, 0.03, 1.4); this.draw();
    }
    return this.steer;
  }
}

// 本体の傾き（度）→ ハンドルの回転量（度）。真ん中の近くはゆっくり、大きく傾けるほど多く回る（標準：10°で33°、20°で105°、30°で209°、45°で433°）[推]
export function tiltToWheel(d) {
  const a = Math.max(0, Math.abs(d) - 1.5); // ±1.5° は手ぶれの遊び
  return Math.sign(d) * a * (2.5 + 0.17 * a);
}

// 中央の遊び（dz）と、中央付近をゆるやかにする曲がり方（p）。x は -1〜1
function shape(x, dz, p) {
  const a = Math.min(1, Math.abs(x));
  if (a <= dz) return 0;
  return Math.sign(x) * ((a - dz) / (1 - dz)) ** p;
}

// 全画面：使える端末（Mac の Chrome・Android）は全画面に。iPhone は Safari が対応していないので、ホーム画面に追加する方法を出す
export function toggleFullscreen() {
  const d = document, el = d.documentElement;
  if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (req && (d.fullscreenEnabled || d.webkitFullscreenEnabled)) { req.call(el)?.catch?.(() => howTo(true)); return; }
  howTo(false);
}
// もう全画面で開いているか（ホーム画面のアイコンから開いた時も）
export const isStandalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
// can = 全画面にできる端末だが、今の操作では許可されなかった（ハンコンやコントローラーのボタンで選んだ時など）
function howTo(can) {
  let box = document.getElementById('fsHelp');
  if (!box) {
    box = document.createElement('div'); box.id = 'fsHelp';
    box.innerHTML = '<div></div><button>閉じる</button>';
    document.body.appendChild(box);
    box.querySelector('button').onclick = () => (box.style.display = 'none');
  }
  box.firstChild.innerHTML = isStandalone() ? '<p>ホーム画面のアイコンから開いているので、もう全画面になっています。</p>' : can ? '<p>全画面にできませんでした。マウスかキーボードで、もう一度押してください。</p>' : '<p>iPhone の Safari では、このボタンで全画面にできません。</p><p>代わりに、Safari の <b>共有ボタン</b>（四角から矢印）→ <b>ホーム画面に追加</b> を選び、ホーム画面のアイコンから開くと、上と下のバーが消えた全画面で遊べます。</p>';
  box.style.display = 'block'; clearTimeout(howTo.t);
  if (can) howTo.t = setTimeout(() => (box.style.display = 'none'), 5000); // ハンコンだけで操作している時も、5秒で消える
}
