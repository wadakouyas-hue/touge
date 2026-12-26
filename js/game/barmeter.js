// 横棒の回転計・ギア・速度（A案、yas 2026-12-22）。次の段階で車ごとのデザインを足す予定
import { HEV } from '../car/gearless.js';
const W = 410, H = 132, N = 40;
export class BarMeter {
  constructor(canvas, spec) {
    this.g = canvas.getContext('2d'); this.spec = spec;
    this.setRange();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr; this.g.scale(dpr, dpr); this.rpm = 0; this.spd = 0;
  }
  // 目盛りの最大と赤い所。高回転化などで回転の上限が変わったら呼ぶ（赤い所も同じだけ動く）
  setRange() {
    const s = this.spec, m = s.meter || {}, S = s.stockEngine || s, up = s.redline - S.redline;
    this.max = Math.max(m.tachMax || Math.ceil((S.limiter + 600) / 1000), Math.ceil((s.limiter + 200) / 1000)) * 1000; this.red = (m.red || S.redline) + up; this.was = null;
  }
  draw(car, dt) {
    this.rpm += (car.rpm - this.rpm) * Math.min(1, dt / 0.04); this.spd += (car.speed * 3.6 - this.spd) * Math.min(1, dt / 0.1);
    const over = !car.range && this.rpm > this.red - 300, // 段の無い車は、全開の間ずっと高い回転なので、変速の合図は出さない
      turbo = this.spec.turbo ? Math.min(1, car.boost || 0) : 0;
    let lit = 0; while (lit < N && (lit + 0.5) / N * this.max <= this.rpm) lit++;
    // 見た目が変わらない時は描き直さない（v0.96、iPhone の発熱対策。書き直すたびに電気がいる）
    const key = [lit, Math.round(this.rpm / 50), car.gearLabel, Math.round(this.spd), over, Math.round(turbo * 168), car.hevMode, Math.round((car.soc || 0) * 84), document.fonts?.status].join(); if (key === this.was) return; this.was = key;
    const g = this.g; g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(13,15,18,0.86)'; g.beginPath(); g.moveTo(23, 0); g.lineTo(W, 0); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    // 回転の棒（赤い所 = レッドゾーン）
    const x0 = 38, w = (W - 24 - x0) / N;
    for (const [red, on, col] of [[true, true, '#ff4a2e'], [true, false, 'rgba(255,74,46,0.38)'], [false, true, '#2fe07a'], [false, false, 'rgba(255,255,255,0.18)']]) { // 同じ色の目盛りは、まとめて1回で塗る
      g.fillStyle = col; g.beginPath();
      for (let k = 0; k < N; k++) {
        const v = (k + 0.5) / N * this.max, x = x0 + k * w; if (k < lit !== on || v >= this.red !== red) continue;
        g.moveTo(x + 3.5, 12); g.lineTo(x + w + 0.5, 12); g.lineTo(x + w - 3, 32); g.lineTo(x, 32); g.closePath();
      }
      g.fill();
    }
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    const f = (px) => { g.font = `italic 700 ${px}px BC, sans-serif`; };
    g.fillStyle = '#fff'; f(24); const t = (Math.round(this.rpm / 50) * 50).toLocaleString(); g.fillText(t, 34, 116);
    const tw = g.measureText(t).width; g.fillStyle = '#aeb4bb'; f(16); g.fillText('rpm', 39 + tw, 116);
    if (this.spec.turbo) { // 過給（ターボ車だけ）
      g.fillText('BOOST', 37, 66); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(36, 72, 84, 6); g.fillStyle = '#fff'; g.fillRect(36, 72, 84 * turbo, 6);
    }
    if (this.spec.hybrid && car.soc > 0) { // ハイブリッド：電池の残りと、今の動き方（EV = モーターだけ・HYBRID = エンジンで発電・ENGINE = エンジン直結）
      g.fillStyle = car.hevMode ? '#aeb4bb' : '#2fe07a'; g.fillText(HEV[car.hevMode] || '', 37, 66); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(36, 72, 84, 6); g.fillStyle = car.soc < 0.25 ? '#ff4a2e' : '#2fe07a'; g.fillRect(36, 72, 84 * car.soc, 6);
    }
    g.textAlign = 'center'; g.fillStyle = over ? '#ff4a2e' : '#2fe07a'; f(92); g.fillText(car.gearLabel, 194, 116);
    g.textAlign = 'right'; g.fillStyle = '#fff'; g.fillText(String(Math.round(this.spd)), W - 66, 116);
    g.fillStyle = '#aeb4bb'; f(22); g.fillText('km/h', W - 20, 116);
  }
}
