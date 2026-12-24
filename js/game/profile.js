// 走行中の上の表示：コースの高低（左がスタート）と今の位置、測点
const W = 350, H = 58;
export class ProfileStrip {
  constructor(canvas, course) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr; this.g = canvas.getContext('2d'); this.g.scale(dpr, dpr);
    this.stations = true; this.loop = course.loop;
    const N = 200, a = course.lineStart, d = course.reverse ? -1 : 1, len = this.loop ? course.lapN : Math.abs(course.lineFinish - a);
    const y = []; for (let k = 0; k <= N; k++) { let i = a + d * Math.round(k / N * len); if (this.loop) i = ((i % len) + len) % len; y.push(course.py[i]); }
    const lo = Math.min(...y), r = Math.max(30, Math.max(...y) - lo); this.y = y.map((v) => (v - lo) / r);
  }
  // p = 進み具合 0〜1（周回は1周の中で）、m = 測点
  draw(p, m) {
    const now = performance.now(), k = `${Math.round(p * 220)},${m},${this.stations}`; if (k === this.was || now - (this.at || 0) < 90) return; // 変わった時だけ、1秒に約10回まで
    this.was = k; this.at = now;
    const g = this.g, x0 = 22, w = this.stations ? 220 : 304, Y = (v) => H - 9 - v * (H - 20), n = this.y.length - 1;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(13,15,18,0.86)'; g.beginPath(); g.moveTo(10, 0); g.lineTo(W, 0); g.lineTo(W - 10, H); g.lineTo(0, H); g.fill();
    const line = (to) => { g.beginPath(); for (let k = 0; k <= to; k++) g.lineTo(x0 + k / n * w, Y(this.y[k])); };
    line(n); g.lineTo(x0 + w, H - 5); g.lineTo(x0, H - 5); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fill();
    g.lineWidth = 2; g.lineJoin = 'round'; line(n); g.strokeStyle = 'rgba(255,255,255,0.75)'; g.stroke();
    const at = Math.max(0, Math.min(1, p)); line(Math.round(at * n)); g.strokeStyle = '#2fe07a'; g.stroke();
    if (!this.loop) { g.fillStyle = 'rgba(255,255,255,0.45)'; for (const f of [0.25, 0.5, 0.75]) g.fillRect(x0 + f * w, H - 11, 1, 6); } // 区間の境
    g.fillStyle = '#2fe07a'; g.beginPath(); g.arc(x0 + at * w, Y(this.y[Math.round(at * n)]), 4.5, 0, 7); g.fill();
    if (this.stations && m !== null) { g.textAlign = 'right'; g.fillStyle = '#fff'; g.font = 'italic 700 28px BC, sans-serif'; g.fillText(m + 'm', W - 18, 39); }
  }
}
