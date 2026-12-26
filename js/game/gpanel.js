// G センサー（前後・左右の加速度）とタイヤ4本（グリップの使い具合・温度・荷重）を描く小さな表示
import * as THREE from '../../vendor/three.module.js';

const G = 9.81;
export class GPanel {
  // half = iPhone：計算は毎回、絵は2回に1回（1秒に約15回）
  constructor(canvas, spec, half = false) {
    this.half = half; this.n = 0;
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.spec = spec;
    this.W = 250; this.H = 118;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = this.W * dpr; canvas.height = this.H * dpr; this.ctx.scale(dpr, dpr);
    this.gx = 0; this.gy = 0; this.trail = []; this.peak = 0; this.peakT = 0;
    this.q = new THREE.Quaternion(); this.v = new THREE.Vector3();
  }
  draw(car, dt) {
    // 重力以外の加速度を車の向きに直す（右 = +x、前 = -z）
    this.q.copy(car.quat).invert();
    this.v.copy(car.accNG).applyQuaternion(this.q);
    const k = 1 - Math.exp(-dt / 0.08); // 少しならす
    this.gx += (this.v.x / G - this.gx) * k;           // 左右の加速度（右が正）
    this.gy += (-this.v.z / G - this.gy) * k;          // 前後（加速が正）
    this.trail.push([this.gx, this.gy]); if (this.trail.length > 40) this.trail.shift();
    const tot = Math.hypot(this.gx, this.gy);
    if (tot > this.peak || this.peakT > 3) { this.peak = tot; this.peakT = 0; } else this.peakT += dt;
    if (this.half && (this.n ^= 1)) return;

    const c = this.ctx, H = this.H;
    c.clearRect(0, 0, this.W, H);
    c.fillStyle = 'rgba(13,15,18,0.86)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(this.W, 0); c.lineTo(this.W - 21, H); c.lineTo(0, H); c.fill();
    // --- G の円 ---
    const cx = 58, cy = 58, R = 46, S = R / 1.25; // 1.25G で円の端
    c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 1;
    for (const g of [0.5, 1.0]) { c.beginPath(); c.arc(cx, cy, g * S, 0, Math.PI * 2); c.stroke(); }
    c.beginPath(); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.moveTo(cx, cy - R); c.lineTo(cx, cy + R); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.5)'; c.font = 'italic 600 11px BC, NJ, sans-serif'; c.textAlign = 'left';
    c.fillText('1G', cx + S + 2, cy - 2);
    // 点の動き＝体や荷重が押される向き（yas 2026-12-23）。ブレーキ＝上（前へ）、加速＝下（後ろへ）、右旋回＝左
    const P = ([x, y]) => [cx - Math.max(-1.25, Math.min(1.25, x)) * S, cy + Math.max(-1.25, Math.min(1.25, y)) * S];
    c.strokeStyle = 'rgba(47,224,122,0.6)'; c.beginPath();
    this.trail.forEach((p, i) => { const [x, y] = P(p); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke();
    const [dx, dy] = P([this.gx, this.gy]);
    c.fillStyle = '#2fe07a'; c.beginPath(); c.arc(dx, dy, 4.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.font = 'italic 700 15px BC, sans-serif'; c.textAlign = 'center';
    c.fillText(tot.toFixed(2) + 'G', cx, H - 2);
    c.fillStyle = 'rgba(255,255,255,0.55)'; c.font = 'italic 600 11px BC, NJ, sans-serif';
    c.fillText('最大 ' + this.peak.toFixed(2), cx, 9);

    // --- タイヤ4本 ---
    // 枠の中の棒 = グリップをどれだけ使っているか（100% で限界、赤は限界を越えて滑っている）
    // 枠の色 = 温度、幅 = 荷重（重さがかかるほど太く）
    const opt = this.spec.tire.tempOpt, fz0 = (this.spec.stockMass ?? this.spec.mass) * G / 4;
    const x0 = 132, gap = 50;
    for (let i = 0; i < 4; i++) {
      const w = car.wheels[i];
      const col = i % 2, row = i >> 1;
      const bx = x0 + col * gap, by = 6 + row * 56, bh = 44;
      const load = w.contact ? w.load / fz0 : 0;
      const bw = 12 + 10 * Math.max(0, Math.min(1.6, load)) / 1.6;
      const xL = bx + (26 - bw) / 2;
      const use = w.contact ? w.sc : 0;
      c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(xL, by, bw, bh);
      const u = Math.min(1, use);
      c.fillStyle = use > 1.15 ? '#e8443a' : use > 0.9 ? '#f0b030' : '#f2f4f2';
      c.fillRect(xL, by + bh * (1 - u), bw, bh * u);
      const d = w.temp - opt;
      c.strokeStyle = d < -15 ? '#4a86ff' : d > 20 ? '#ff5040' : d > 10 ? '#ffb030' : '#60d080';
      c.lineWidth = 2; c.strokeRect(xL, by, bw, bh);
      c.fillStyle = '#fff'; c.font = 'italic 600 13px BC, sans-serif'; c.textAlign = col ? 'left' : 'right';
      const tx = col ? xL + bw + 4 : xL - 4;
      c.fillText(Math.round(w.temp) + '℃', tx, by + 12);
      c.fillStyle = 'rgba(255,255,255,0.75)';
      c.fillText(Math.round(Math.min(1.5, use) * 100) + '%', tx, by + 26);
    }
  }
}
