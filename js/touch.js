// iPhone など画面で操作する時の入力（試す用）
// アクセル・ブレーキ：縦に長いペダル。指が下の方なら弱く、上に滑らせるほど強い（0〜1）
// ハンドル：「傾き」= 本体をハンドルのように左右に傾ける / 「なぞる」= 左下の場所を指で左右になぞる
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
      <div class="tpad" id="tSteer"><div class="tknob"></div><span>ハンドル</span></div>
      <div class="tped" id="tBrake"><div class="tfill"></div><span>ブレーキ</span></div>
      <div class="tped" id="tAccel"><div class="tfill"></div><span>アクセル</span></div>
      <div class="tbtns"><button id="tView">視点</button><button id="tReset">道に戻す</button><button id="tCenter">傾きの中央</button><button id="tFull">全画面</button></div>`;
    document.body.appendChild(this.root);
    this.el = { steer: this.root.querySelector('#tSteer'), brake: this.root.querySelector('#tBrake'), accel: this.root.querySelector('#tAccel') };
    this.touches = new Map(); // id → { kind, x0 }
    const opt = { passive: false };
    for (const [k, el] of Object.entries(this.el)) {
      el.addEventListener('touchstart', (e) => { e.preventDefault(); for (const t of e.changedTouches) { this.touches.set(t.identifier, { kind: k, x0: t.clientX }); this.move(t); } }, opt);
    }
    addEventListener('touchmove', (e) => { for (const t of e.changedTouches) if (this.touches.has(t.identifier)) { e.preventDefault(); this.move(t); } }, opt);
    const end = (e) => { for (const t of e.changedTouches) { const h = this.touches.get(t.identifier); if (!h) continue; this.touches.delete(t.identifier); if (h.kind === 'accel') this.throttle = 0; if (h.kind === 'brake') this.brake = 0; if (h.kind === 'steer') this.steer = 0; } this.draw(); };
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
    this.mode = m;
    this.root.className = m === 'swipe' ? 'swipe' : 'tilt';
    this.root.querySelector('#tCenter').style.display = m === 'tilt' ? '' : 'none';
  }
  show(on) { this.enabled = on; this.root.style.display = on ? 'block' : 'none'; }

  move(t) {
    const h = this.touches.get(t.identifier); if (!h) return;
    if (h.kind === 'steer') {
      // 指を置いた所から左右にどれだけ動かしたか（画面の幅の 14% で目いっぱい）
      this.steer = shape((t.clientX - h.x0) / (innerWidth * 0.14), 0.08, 1.5);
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
    this.el.steer.firstElementChild.style.transform = `translateX(${(this.steer * 60).toFixed(0)}px)`;
  }

  // 毎フレーム：ハンドルの値（-1〜1）を返す
  steerValue(dt) {
    if (this.mode === 'tilt') {
      let d = this.tiltRaw - this.tiltCenter; if (this.tiltFlip) d = -d;
      const target = shape(d / 28, 0.12, 1.6); // 28° 傾けて目いっぱい、中央の ±3.4° は遊び [推]
      this.steer += (target - this.steer) * Math.min(1, dt * 12); // 手ぶれを少しならす
      this.draw();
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
