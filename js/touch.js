// iPhone など画面で操作する時の入力（試す用）
// アクセル・ブレーキ：縦に長いペダル。指が下の方なら弱く、上に滑らせるほど強い（0〜1）
// ハンドル：「傾き」= 本体をハンドルのように左右に傾ける / 「なぞる」= 左下の場所を指で左右になぞる
// 「回す」（v0.73）= 絵のハンドルを指で回す。中心のまわりに指が回った角度だけ絵が回り、離すと真ん中へ戻る
const WHEEL_SVG = `<svg viewBox="-100 -100 200 200"><path class="warc"/><g class="wrot"><circle r="76" class="wo"/><circle r="76" class="wr"/><path class="ws" d="M-68 -7H68V9C40 10 26 20 17 34L12 70H-12L-17 34C-26 20 -40 10 -68 9Z"/><circle r="19" class="wh"/><path class="wm" d="M-7 -86H7V-66H-7Z"/></g></svg>`;
export const TOUCH_NAMES = { tilt: '傾き', swipe: 'なぞる', wheel: '回す' };
export const isTouchDevice = () => matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;

export class TouchControls {
  constructor(mode = 'tilt') {
    this.enabled = false;
    this.mode = mode;
    this.steer = 0; this.throttle = 0; this.brake = 0;
    this.events = [];
    this.tiltRaw = 0; this.tiltCenter = 0; this.tiltFlip = false;
    this.root = document.createElement('div');
    this.root.id = 'touch';
    this.root.innerHTML = `
      <div class="tpad" id="tSteer"><div class="tsw"><i class="ttrk"></i><i class="tbar"></i><i class="tmid"></i><b class="tknob"></b></div>${WHEEL_SVG}<span>ハンドル</span></div>
      <div class="tped" id="tBrake"><div class="tfill"></div><span>ブレーキ</span></div>
      <div class="tped" id="tAccel"><div class="tfill"></div><span>アクセル</span></div>
      <div class="tbtns"><button id="tView">視点</button><button id="tReset">道に戻す</button><button id="tCenter">傾きの中央</button><button id="tFull">全画面</button></div>`;
    document.body.appendChild(this.root);
    this.el = { steer: this.root.querySelector('#tSteer'), brake: this.root.querySelector('#tBrake'), accel: this.root.querySelector('#tAccel') };
    this.knob = this.root.querySelector('.tknob'); this.bar = this.root.querySelector('.tbar'); this.rot = this.root.querySelector('.wrot'); this.arc = this.root.querySelector('.warc');
    this.ang = 0; this.turn = 120; // 絵のハンドルの角度と、目いっぱいになる角度（設定「ハンドルを回す量」）
    this.touches = new Map(); // id → { kind, x0 }
    const opt = { passive: false };
    for (const [k, el] of Object.entries(this.el)) {
      el.addEventListener('touchstart', (e) => { e.preventDefault(); for (const t of e.changedTouches) { this.touches.set(t.identifier, { kind: k, x0: t.clientX, x: t.clientX, y: t.clientY }); this.move(t); } }, opt);
    }
    addEventListener('touchmove', (e) => { for (const t of e.changedTouches) if (this.touches.has(t.identifier)) { e.preventDefault(); this.move(t); } }, opt);
    const end = (e) => { for (const t of e.changedTouches) { const h = this.touches.get(t.identifier); if (!h) continue; this.touches.delete(t.identifier); if (h.kind === 'accel') this.throttle = 0; if (h.kind === 'brake') this.brake = 0; if (h.kind === 'steer' && this.mode !== 'wheel') this.steer = 0; } this.draw(); };
    addEventListener('touchend', end); addEventListener('touchcancel', end);
    this.root.querySelector('#tView').onclick = () => this.events.push('camera');
    this.root.querySelector('#tReset').onclick = () => this.events.push('reset');
    this.root.querySelector('#tCenter').onclick = () => this.calibrate();
    this.root.querySelector('#tFull').onclick = () => toggleFullscreen();
    // 傾き：重力の向きのうち、画面の左右の向きの成分（m/s²）
    addEventListener('devicemotion', (e) => {
      const g = e.accelerationIncludingGravity; if (!g || g.x === null) return;
      const ang = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0;
      // 画面の右の向き（端末の座標）：縦 0° → +x、横 90° → -y、横 -90°(270°) → +y
      const a = ((ang % 360) + 360) % 360;
      const v = a === 90 ? -g.y : a === 270 ? g.y : a === 180 ? -g.x : g.x;
      this.tiltRaw = Math.asin(Math.max(-1, Math.min(1, v / 9.81))) * 180 / Math.PI;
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
  calibrate() { this.tiltCenter = this.tiltRaw; }

  setMode(m) {
    if (!TOUCH_NAMES[m]) m = 'swipe';
    this.mode = m; this.steer = this.ang = 0; this.touches.clear(); this.throttle = this.brake = 0;
    this.root.className = m === 'tilt' ? 'tilt' : 'pad ' + m;
    this.root.querySelector('#tCenter').style.display = m === 'tilt' ? '' : 'none';
  }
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
    } else {
      const r = this.el[h.kind].getBoundingClientRect();
      const v = Math.max(0, Math.min(1, (r.bottom - t.clientY) / r.height * 1.15)); // 一番上の少し手前で 100%
      if (h.kind === 'accel') this.throttle = v; else this.brake = v;
    }
    this.draw();
  }
  draw() {
    this.el.accel.firstElementChild.style.height = (this.throttle * 100).toFixed(0) + '%';
    this.el.brake.firstElementChild.style.height = (this.brake * 100).toFixed(0) + '%';
    if (this.mode === 'swipe') {
      this.knob.style.left = 50 + this.steer * 38 + '%';
      this.bar.style.left = 50 + Math.min(0, this.steer) * 38 + '%'; this.bar.style.width = Math.abs(this.steer) * 38 + '%';
    } else if (this.mode === 'wheel') {
      this.rot.style.transform = `rotate(${this.ang.toFixed(1)}deg)`;
      const a = this.ang * Math.PI / 180, q = (x) => `${(94 * Math.sin(x)).toFixed(1)} ${(-94 * Math.cos(x)).toFixed(1)}`; // 切った量の緑の弧
      this.arc.setAttribute('d', Math.abs(this.ang) < 1 ? '' : `M${q(0)}A94 94 0 ${Math.abs(this.ang) > 180 ? 1 : 0} ${a > 0 ? 1 : 0} ${q(a)}`);
    }
  }

  // 毎フレーム：ハンドルの値（-1〜1）を返す
  steerValue(dt) {
    if (this.mode === 'tilt') {
      let d = this.tiltRaw - this.tiltCenter; if (this.tiltFlip) d = -d;
      const target = shape(d / 28, 0.12, 1.6); // 28° 傾けて目いっぱい、中央の ±3.4° は遊び [推]
      this.steer += (target - this.steer) * Math.min(1, dt * 12); // 手ぶれを少しならす
      this.draw();
    } else if (this.mode === 'wheel' && this.ang && ![...this.touches.values()].some((h) => h.kind === 'steer')) {
      this.ang *= Math.exp(-dt * 9); if (Math.abs(this.ang) < 0.5) this.ang = 0; // 離すと約0.3秒で真ん中へ [推]
      this.steer = shape(this.ang / this.turn, 0.03, 1.4); this.draw();
    }
    return this.steer;
  }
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
  if (req && (d.fullscreenEnabled || d.webkitFullscreenEnabled)) { req.call(el).catch?.(() => howTo()); return; }
  howTo();
}
function howTo() {
  let box = document.getElementById('fsHelp');
  if (!box) {
    box = document.createElement('div'); box.id = 'fsHelp';
    box.innerHTML = '<p>iPhone の Safari では、このボタンで全画面にできません。</p><p>代わりに、Safari の <b>共有ボタン</b>（四角から矢印）→ <b>ホーム画面に追加</b> を選び、ホーム画面のアイコンから開くと、上と下のバーが消えた全画面で遊べます。</p><button>閉じる</button>';
    document.body.appendChild(box);
    box.querySelector('button').onclick = () => (box.style.display = 'none');
  }
  box.style.display = 'block';
}
