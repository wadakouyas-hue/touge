// 入力：G29 ハンコン、PS4 コントローラー、キーボード
// G29 は機種や設定で軸の番号が違うことがあるので、「割り当て」画面で実際に動かして覚えさせる。

const LS_KEY = 'touge.wheelMap.v1';

export class Input {
  constructor() {
    this.keys = new Set();
    addEventListener('keydown', (e) => { this.keys.add(e.code); this.onKey && this.onKey(e.code, true); });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); });
    // 画面の外に操作が移ると、離したキーやトリガーが届かず「押しっぱなし」になるので消す
    addEventListener('blur', () => this.keys.clear());
    this.wheelMap = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
    this.wheelRange = Number(localStorage.getItem('touge.wheelRange') || 900);
    this.prevButtons = {};
    this.state = { steer: 0, throttle: 0, brake: 0, clutch: 0, handbrake: 0, device: 'keyboard', deviceName: 'キーボード' };
    this.kbSteer = 0;
    this.events = []; // 'shiftUp' 'shiftDown' 'camera' 'reset' 'menu' 'restart'
  }

  saveWheelMap(m) { this.wheelMap = m; localStorage.setItem(LS_KEY, JSON.stringify(m)); }
  setWheelRange(v) { this.wheelRange = v; localStorage.setItem('touge.wheelRange', String(v)); }

  // つながっているものだけ（切れた後に残る古い記録は、値が止まったままなので使わない）
  pads() { return [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((p) => p && p.connected); }
  isWheel(p) { return /G29|G920|G923|Driving Force|Wheel|046d.*c24f|046d.*c260|046d.*c266|046d.*c267/i.test(p.id); }

  edge(padIdx, btnIdx, pressed) {
    const k = padIdx + ':' + btnIdx;
    const was = this.prevButtons[k];
    this.prevButtons[k] = pressed;
    return pressed && !was;
  }

  axisValue(p, a) {
    if (!a) return 0;
    const v = p.axes[a.axis];
    if (v === undefined) return 0;
    return Math.max(0, Math.min(1, (v - a.rest) / (a.full - a.rest)));
  }

  poll(dt, speed, steerLockDeg) {
    const s = this.state;
    const pads = this.pads();
    const wheel = pads.find((p) => this.isWheel(p));
    // コントローラーが2つ見える時（Bluetooth のつなぎ直しなど）は、一番新しく値が届いた方を使う
    const pad = pads.filter((p) => !this.isWheel(p) && p.mapping === 'standard').sort((a, b) => b.timestamp - a.timestamp)[0];
    this.events.length = 0;

    if (wheel) {
      s.device = 'wheel'; s.deviceName = wheel.id.split('(')[0].trim() || 'ハンコン';
      const m = this.wheelMap;
      if (m) {
        const raw = wheel.axes[m.steer.axis] * m.steer.sign;
        // ハンコンの角度 → 実車のハンドル角度（1:1）
        const wheelDeg = raw * this.wheelRange / 2;
        s.steer = Math.max(-1, Math.min(1, wheelDeg / steerLockDeg));
        s.steerWheelDeg = wheelDeg;
        s.throttle = this.axisValue(wheel, m.throttle);
        s.brake = this.axisValue(wheel, m.brake);
        s.clutch = this.axisValue(wheel, m.clutch);
        // Hパターンのシフター：どのギアのボタンが押されているか（どれも押されていなければニュートラル）
        s.hGear = undefined;
        if (m.shifter) {
          s.hGear = 1; // N
          for (const [g, b] of Object.entries(m.shifter)) if (b !== null && wheel.buttons[b]?.pressed) s.hGear = g === 'R' ? 0 : Number(g) + 1;
        }
        for (const [name, ev] of [['up', 'shiftUp'], ['down', 'shiftDown'], ['camera', 'camera'], ['reset', 'reset'], ['menu', 'menu'], ['restart', 'restart']]) {
          const b = m.buttons?.[name];
          if (b !== undefined && b !== null && wheel.buttons[b] && this.edge('w', b, wheel.buttons[b].pressed)) this.events.push(ev);
        }
      } else {
        // 割り当て前の仮の値
        s.steer = wheel.axes[0] * this.wheelRange / 2 / steerLockDeg;
        s.steerWheelDeg = wheel.axes[0] * this.wheelRange / 2;
        s.throttle = 0; s.brake = 0; s.clutch = 0;
        s.needsMapping = true;
      }
      s.handbrake = 0;
      this.pollKeysEvents();
      return s;
    }

    if (pad) {
      s.device = 'pad'; s.deviceName = 'コントローラー';
      // スティックの遊び
      let x = pad.axes[0];
      const dz = 0.06;
      x = Math.abs(x) < dz ? 0 : Math.sign(x) * (Math.abs(x) - dz) / (1 - dz);
      // 速度が上がると切れ角を抑える（ゲームパッドでは細かい操作が難しいため）
      const lim = 1 / (1 + speed / 22);
      const target = Math.sign(x) * Math.pow(Math.abs(x), 1.6) * lim;
      // ハンドルを回す速さの上限
      const rate = 2.6 * dt;
      s.steer += Math.max(-rate, Math.min(rate, target - s.steer));
      s.steerWheelDeg = s.steer * steerLockDeg;
      s.throttle = pad.buttons[7]?.value || 0;
      s.brake = pad.buttons[6]?.value || 0;
      s.handbrake = pad.buttons[0]?.pressed ? 1 : 0; // ×
      s.clutch = 0;
      // 道に戻す: R3（右スティック押し込み）。SHARE も使えるが Mac ではスクリーンショットに取られることがある
      const map = [[5, 'shiftUp'], [4, 'shiftDown'], [3, 'camera'], [11, 'reset'], [8, 'reset'], [9, 'menu'], [1, 'restart']];
      for (const [b, ev] of map) if (pad.buttons[b] && this.edge('p', b, pad.buttons[b].pressed)) this.events.push(ev);
      this.pollKeysEvents();
      return s;
    }

    // 画面の操作（iPhone など、試す用）
    if (this.touch && this.touch.enabled) {
      const T = this.touch;
      s.device = 'touch'; s.deviceName = '画面（' + (T.mode === 'tilt' ? '傾き' : 'なぞる') + '）';
      const lim = 1 / (1 + speed / 25); // 速い時は切れ角を小さく（指や傾きは細かく操作しにくいため）[推]
      s.steer = T.steerValue(dt) * lim; s.steerWheelDeg = s.steer * steerLockDeg;
      s.throttle = T.throttle; s.brake = T.brake; s.handbrake = 0; s.clutch = 0;
      this.pollKeysEvents();
      this.events.push(...T.events); T.events.length = 0;
      return s;
    }

    // キーボード
    s.device = 'keyboard'; s.deviceName = 'キーボード';
    const k = this.keys;
    const left = k.has('ArrowLeft') || k.has('KeyA'), right = k.has('ArrowRight') || k.has('KeyD');
    const lim = 1 / (1 + speed / 18);
    const target = (right ? 1 : 0) - (left ? 1 : 0);
    const rate = (target === 0 ? 3.0 : 1.8) * dt;
    this.kbSteer += Math.max(-rate, Math.min(rate, target * lim - this.kbSteer));
    s.steer = this.kbSteer;
    s.steerWheelDeg = s.steer * steerLockDeg;
    const up = k.has('ArrowUp') || k.has('KeyW'), dn = k.has('ArrowDown') || k.has('KeyS');
    s.throttle += ((up ? 1 : 0) - s.throttle) * Math.min(1, dt * 8);
    s.brake += ((dn ? 1 : 0) - s.brake) * Math.min(1, dt * 10);
    s.handbrake = k.has('Space') ? 1 : 0;
    s.clutch = 0;
    this.pollKeysEvents();
    return s;
  }

  pollKeysEvents() {
    const k = this.keys;
    for (const [code, ev] of [['KeyE', 'shiftUp'], ['KeyQ', 'shiftDown'], ['KeyC', 'camera'], ['KeyR', 'reset'], ['Escape', 'menu'], ['KeyT', 'restart']]) {
      if (this.edge('k', code, k.has(code))) this.events.push(ev);
    }
  }
}

// ---- ハンコンの割り当て（画面の案内に合わせて1段ずつ進める）----
export class WheelMapper {
  constructor(input) { this.input = input; this.step = 0; this.map = { buttons: {} }; this.rest = null; }
  wheel() { return this.input.pads().find((p) => this.input.isWheel(p)) || this.input.pads()[0]; }
  static STEPS = [
    { id: 'rest', text: 'ハンドルをまっすぐにして、ペダルから足を離してください。できたら「次へ」。' },
    { id: 'throttle', text: 'アクセルをいっぱいに踏んだまま「次へ」を押してください（マウスで）。' },
    { id: 'brake', text: 'ブレーキをいっぱいに踏んだまま「次へ」。' },
    { id: 'clutch', text: 'クラッチをいっぱいに踏んだまま「次へ」（使わないなら「とばす」）。', optional: true },
    { id: 'steer', text: 'ハンドルを右へ 90° くらい回したまま「次へ」。' },
    { id: 'up', text: 'シフトアップに使うボタン（右パドル）を押してください。', button: true },
    { id: 'down', text: 'シフトダウンに使うボタン（左パドル）を押してください。', button: true },
    { id: 'g1', text: 'シフター（Hパターン）を 1速 に入れてください。シフターを使わないなら「とばす」。', button: true, optional: true, gear: '1' },
    { id: 'g2', text: 'シフターを 2速 に入れてください。', button: true, optional: true, gear: '2' },
    { id: 'g3', text: 'シフターを 3速 に入れてください。', button: true, optional: true, gear: '3' },
    { id: 'g4', text: 'シフターを 4速 に入れてください。', button: true, optional: true, gear: '4' },
    { id: 'g5', text: 'シフターを 5速 に入れてください。', button: true, optional: true, gear: '5' },
    { id: 'g6', text: 'シフターを 6速 に入れてください。', button: true, optional: true, gear: '6' },
    { id: 'gR', text: 'シフターを リバース に入れてください（G29 は押し込んで 6速 の位置）。', button: true, optional: true, gear: 'R' },
    { id: 'camera', text: '視点切り替えに使うボタンを押してください。', button: true, optional: true },
    { id: 'reset', text: '「道に戻す」に使うボタンを押してください。', button: true, optional: true },
    { id: 'restart', text: '「スタートからやり直す」に使うボタンを押してください。', button: true, optional: true },
    { id: 'menu', text: 'メニューを開くボタンを押してください。', button: true, optional: true },
  ];
  current() { return WheelMapper.STEPS[this.step]; }
  // 次へ（軸の段）
  next(skip = false) {
    const st = this.current(); const w = this.wheel();
    if (!w) return 'ハンコンが見つかりません。ボタンを何か押してから、もう一度。';
    if (st.id === 'rest') this.rest = [...w.axes];
    else if (!skip && ['throttle', 'brake', 'clutch', 'steer'].includes(st.id)) {
      let bi = -1, bd = 0;
      w.axes.forEach((v, i) => { const d = Math.abs(v - this.rest[i]); if (d > bd) { bd = d; bi = i; } });
      if (bd < 0.3) return '動きが小さくて分かりませんでした。もう一度しっかり動かしてください。';
      if (st.id === 'steer') this.map.steer = { axis: bi, sign: w.axes[bi] > this.rest[bi] ? 1 : -1 };
      else this.map[st.id] = { axis: bi, rest: this.rest[bi], full: w.axes[bi] };
    }
    if (skip && st.button) {
      if (st.gear) {
        // シフターを使わない：残りのギアの段もとばす
        if (st.gear === '1') { delete this.map.shifter; while (this.current()?.gear) this.step++; this.pressedAtStart = w.buttons.map((b) => b.pressed); return null; }
        if (this.map.shifter) this.map.shifter[st.gear] = null;
      } else this.map.buttons[st.id] = null;
    }
    this.step++;
    this.pressedAtStart = w.buttons.map((b) => b.pressed);
    return null;
  }
  // ボタンの段：押されたボタンを探す（毎フレーム呼ぶ）
  pollButton() {
    const st = this.current(); const w = this.wheel();
    if (!st || !st.button || !w) return false;
    const idx = w.buttons.findIndex((b, i) => b.pressed && !(this.pressedAtStart && this.pressedAtStart[i]));
    if (idx >= 0) {
      if (st.gear) (this.map.shifter || (this.map.shifter = {}))[st.gear] = idx;
      else this.map.buttons[st.id] = idx;
      this.step++;
      this.pressedAtStart = w.buttons.map((b) => b.pressed);
      return true;
    }
    if (this.pressedAtStart) this.pressedAtStart = this.pressedAtStart.map((p, i) => p && w.buttons[i].pressed);
    return false;
  }
  done() { return this.step >= WheelMapper.STEPS.length; }
}
