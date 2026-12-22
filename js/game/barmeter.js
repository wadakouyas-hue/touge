// 横棒の回転計・ギア・速度（A案、yas 2026-12-22）。次の段階で車ごとのデザインを足す予定
const W = 410, H = 132, N = 40;
export class BarMeter {
  constructor(canvas, spec) {
    this.g = canvas.getContext('2d'); this.spec = spec;
    const m = spec.meter || {};
    this.max = (m.tachMax || Math.ceil((spec.limiter + 600) / 1000)) * 1000; this.red = m.red || spec.redline;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr; this.g.scale(dpr, dpr); this.rpm = 0; this.spd = 0;
  }
  draw(car, dt) {
    const g = this.g; g.clearRect(0, 0, W, H);
    this.rpm += (car.rpm - this.rpm) * Math.min(1, dt / 0.04); this.spd += (car.speed * 3.6 - this.spd) * Math.min(1, dt / 0.1);
    const over = this.rpm > this.red - 300;
    g.fillStyle = 'rgba(13,15,18,0.86)'; g.beginPath(); g.moveTo(23, 0); g.lineTo(W, 0); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    // 回転の棒（赤い所 = レッドゾーン）
    const x0 = 38, w = (W - 24 - x0) / N;
    for (let k = 0; k < N; k++) {
      const v = (k + 0.5) / N * this.max, on = v <= this.rpm, red = v >= this.red, x = x0 + k * w;
      g.fillStyle = red ? (on ? '#ff4a2e' : 'rgba(255,74,46,0.38)') : on ? '#2fe07a' : 'rgba(255,255,255,0.18)';
      g.beginPath(); g.moveTo(x + 3.5, 12); g.lineTo(x + w + 0.5, 12); g.lineTo(x + w - 3, 32); g.lineTo(x, 32); g.fill();
    }
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    const f = (px) => { g.font = `italic 700 ${px}px BC, sans-serif`; };
    g.fillStyle = '#fff'; f(24); const t = (Math.round(this.rpm / 50) * 50).toLocaleString(); g.fillText(t, 34, 116);
    const tw = g.measureText(t).width; g.fillStyle = '#aeb4bb'; f(16); g.fillText('rpm', 39 + tw, 116);
    if (this.spec.turbo) { // 過給（ターボ車だけ）
      g.fillText('BOOST', 37, 66); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(36, 72, 84, 6); g.fillStyle = '#fff'; g.fillRect(36, 72, 84 * Math.min(1, car.boost || 0), 6);
    }
    g.textAlign = 'center'; g.fillStyle = over ? '#ff4a2e' : '#2fe07a'; f(92); g.fillText(car.gearLabel, 194, 116);
    g.textAlign = 'right'; g.fillStyle = '#fff'; g.fillText(String(Math.round(this.spd)), W - 66, 116);
    g.fillStyle = '#aeb4bb'; f(22); g.fillText('km/h', W - 20, 116);
  }
}
