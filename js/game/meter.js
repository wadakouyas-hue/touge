// 車ごとのメーター（canvas に描く）。spec.meter の設定で見た目を変える。
//  tachMax: 回転計の最大（×1000rpm）、red: レッドゾーン rpm、sweep: 針の振れ角（度）
//  speed: 'needle'（針の速度計を左に）| 'digital'（回転計の中に数字）、speedMax: 速度計の最大 km/h
//  face / num / needle / light: 文字盤・数字・針・照明の色、italic: 数字を斜体に、boost: ブースト計を出す
import { HEV } from '../car/gearless.js';
const DEF = { tachMax: 9, red: 7000, sweep: 240, speed: 'digital', speedMax: 180, face: '#111214', num: '#f2f2f2', needle: '#e8352b', light: '#ffffff', italic: false, boost: false };

export class Meter {
  constructor(canvas, spec) {
    this.cv = canvas; this.g = canvas.getContext('2d');
    this.spec = spec; this.setRange();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = 400; this.H = 230; canvas.width = this.W * dpr; canvas.height = this.H * dpr; this.g.scale(dpr, dpr);
    this.rpmS = 0; this.spdS = 0;
  }
  // 高回転化などで回転の上限が変わったら呼ぶ（barmeter.js と同じ決まり）
  setRange() {
    const s = this.spec, S = s.stockEngine || s; this.m = Object.assign({}, DEF, { red: S.redline, tachMax: Math.ceil((S.limiter + 600) / 1000) }, s.meter || {});
    this.m.red += s.redline - S.redline; this.m.tachMax = Math.max(this.m.tachMax, Math.ceil((s.limiter + 200) / 1000));
  }
  dial(cx, cy, R, max, step, labelDiv, value, redFrom, label, labelEvery = step) {
    const g = this.g, m = this.m, a0 = Math.PI / 2 + (360 - m.sweep) / 2 * Math.PI / 180, span = m.sweep * Math.PI / 180;
    const ang = (v) => a0 + span * Math.min(1, Math.max(0, v / max));
    g.fillStyle = m.face; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#3a3c40'; g.lineWidth = 3; g.stroke();
    if (redFrom !== null) { g.strokeStyle = '#d42a20'; g.lineWidth = R * 0.08; g.beginPath(); g.arc(cx, cy, R * 0.86, ang(redFrom), ang(max)); g.stroke(); }
    g.fillStyle = m.num; g.strokeStyle = m.num; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${m.italic ? 'italic ' : ''}600 ${Math.round(Math.max(13, R * 0.17))}px system-ui, sans-serif`;
    for (let v = 0; v <= max + 1e-6; v += step / 2) {
      const a = ang(v), major = Math.abs(v / step - Math.round(v / step)) < 1e-6, r1 = R * (major ? 0.78 : 0.84);
      g.lineWidth = major ? 2.5 : 1.2; g.beginPath(); g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.lineTo(cx + Math.cos(a) * R * 0.92, cy + Math.sin(a) * R * 0.92); g.stroke();
      if (major && Math.abs(v / labelEvery - Math.round(v / labelEvery)) < 1e-6) g.fillText(String(Math.round(v / labelDiv)), cx + Math.cos(a) * R * 0.63, cy + Math.sin(a) * R * 0.63);
    }
    g.font = `500 ${Math.round(R * 0.1)}px system-ui, sans-serif`; g.globalAlpha = 0.7; g.fillText(label, cx, cy + R * 0.38); g.globalAlpha = 1;
    const a = ang(value);
    g.strokeStyle = m.needle; g.lineWidth = 3.5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx - Math.cos(a) * R * 0.12, cy - Math.sin(a) * R * 0.12); g.lineTo(cx + Math.cos(a) * R * 0.88, cy + Math.sin(a) * R * 0.88); g.stroke();
    g.fillStyle = '#222'; g.beginPath(); g.arc(cx, cy, R * 0.07, 0, Math.PI * 2); g.fill();
  }
  draw(car, dt) {
    const g = this.g, m = this.m, W = this.W, H = this.H;
    g.clearRect(0, 0, W, H);
    this.rpmS += (car.rpm - this.rpmS) * Math.min(1, dt / 0.04);
    const kmh = car.speed * 3.6; this.spdS += (kmh - this.spdS) * Math.min(1, dt / 0.1);
    const R = 104, cx = W - R - 6, cy = H / 2 + 4;
    this.dial(cx, cy, R, m.tachMax * 1000, 1000, 1000, this.rpmS, m.red, '×1000 r/min');
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = m.light;
    if (m.speed === 'digital') {
      g.font = `${m.italic ? 'italic ' : ''}600 34px system-ui, sans-serif`; g.fillText(String(Math.round(this.spdS)), cx, cy + R * 0.62);
      g.font = '500 11px system-ui, sans-serif'; g.fillText('km/h', cx + 40, cy + R * 0.66);
    } else {
      this.dial(cx - R - 72, cy + 20, 76, m.speedMax, 20, 1, this.spdS, null, 'km/h', 40);
    }
    // ギア（回転計の中央の上）
    g.fillStyle = !car.range && car.rpm > m.red - 300 ? '#ff4a3a' : m.light;
    g.font = `${m.italic ? 'italic ' : ''}700 30px system-ui, sans-serif`; g.fillText(car.gearLabel, cx, cy - R * 0.36);
    if (this.spec.hybrid && car.soc > 0) { // ハイブリッド：電池の残りと動き方
      g.fillStyle = m.light; g.font = '600 11px system-ui, sans-serif'; g.fillText(HEV[car.hevMode] || '', cx, cy + R * 0.22);
      g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(cx - 28, cy + R * 0.3, 56, 5); g.fillStyle = '#2fe07a'; g.fillRect(cx - 28, cy + R * 0.3, 56 * car.soc, 5);
    }
    // ブースト計（ターボ車）
    if (m.boost && this.spec.turbo) {
      const bx = m.speed === 'digital' ? cx - R - 50 : cx - R - 72, by = 36;
      g.fillStyle = m.face; g.beginPath(); g.arc(bx, by, 28, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#3a3c40'; g.lineWidth = 2; g.stroke();
      const b = car.boost || 0, a = Math.PI * 0.75 + Math.PI * 1.5 * b;
      g.strokeStyle = m.needle; g.lineWidth = 2.5; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a) * 23, by + Math.sin(a) * 23); g.stroke();
      g.fillStyle = m.num; g.font = '500 9px system-ui, sans-serif'; g.fillText('BOOST', bx, by + 14);
    }
  }
}
