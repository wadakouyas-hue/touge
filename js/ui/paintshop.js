// ボディカラー・ホイールカラー・タイヤの飾りを選ぶ画面（v0.143、後の2つは v0.185）。picker.js の選択画面を使い、右に、その色で塗った今の車の絵を出す（開放する前に見た目を確かめられる）
import * as THREE from '../../vendor/three.module.js';
import { buildCarModel } from '../car/model.js';
import { PAINTS, SHAPES, RIM_COLORS, SIDES, paintHex } from '../car/paints.js';
const css = (hex) => '#' + hex.toString(16).padStart(6, '0');

export class PaintShop {
  // redraw() = 絵を作った後に、ゲームの画面を描き直す（同じ画面を借りて描くため）
  constructor(renderer, spec, light, redraw) { Object.assign(this, { renderer, spec, light, redraw, ready: null }); }
  // 絵にする車は、初めて開いた時に1台だけ作る
  load() {
    return this.ready ||= (async () => {
      const sp = this.spec, scene = new THREE.Scene(), m = this.model = buildCarModel(sp, undefined, this.light); await m.glbReady;
      for (const w of m.wheels) scene.add(w.steerG);
      for (const w of m.wheelSet) scene.add(w);
      const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(-4, 6, -5); scene.add(m.root, new THREE.HemisphereLight(0xdfe9f5, 0x4a4a48, 1.7), sun); scene.background = new THREE.Color(0x171a1c);
      this.scene = scene; this.cam = new THREE.PerspectiveCamera(15, 1.8, 0.1, 100); 
    })();
  }
  // 今付けている羽・オーバーフェンダー・タイヤ・車高に合わせる（画面を開くたび）
  dress() {
    const sp = this.spec, a = sp.wheelbase * (1 - sp.frontWeight); this.model.setKit(this.now().kit); this.fresh = false;
    this.model.wheels.forEach((w, i) => { const f = i < 2; w.steerG.position.set((i % 2 ? 1 : -1) * (f ? sp.trackF : sp.trackR) / 2, -sp.cgHeight + ((!f && sp.tireRadiusR) || sp.tireRadius), f ? -a : sp.wheelbase - a); });
    const mid = (sp.wheelbase - 2 * a) / 2, gy = -sp.cgHeight, k = 0.8 * Math.max(1, sp.length / 4.5, sp.height / 1.7);
    if (this.kind === 'paint') { this.cam.position.set(-8.6 * k, gy + 0.75 + 2.6 * k, mid - 10.6 * k); this.cam.lookAt(0, gy + 0.75, mid); return; }
    // ホイールとタイヤは、左の前輪に寄る
    const x = -sp.trackF / 2 - 0.1, y = gy + sp.tireRadius, d = sp.tireRadius / 0.3 * (this.kind === 'side' ? 3.5 : 4.6); this.cam.position.set(x - d * 0.92, y + d * 0.13, -a - d * 0.36); this.cam.lookAt(x, y + 0.08, -a);
  }
  // canvas に、k（paint・shape・rim・side）を id にした車を描く
  async draw(canvas, id) {
    await this.load(); if (!canvas.isConnected) return; // 読み込みを待つ間に、ほかの色へ移った
    if (this.fresh) this.dress(); const n = this.now(), k = this.kind, W = { ...n.wheels };
    if (k === 'shape') W.shape = SHAPES.find((p) => p.id === id)?.rim ?? null;
    if (k === 'rim') W.rim = RIM_COLORS.find((p) => p.id === id)?.hex ?? null; if (k === 'side') W.side = SIDES.find((p) => p.id === id) ?? null;
    this.model.setWheels(W); this.model.setColor(paintHex(this.spec, k === 'paint' ? id : n.paint)); const r = this.renderer, S = r.getSize(new THREE.Vector2()), px = r.getPixelRatio(), old = r.getViewport(new THREE.Vector4());
    const w = Math.floor(Math.min(S.x, S.y * 1.8, 720 / px)), h = Math.floor(w / 1.8); canvas.width = w * px; canvas.height = h * px;
    r.setViewport(0, 0, w, h); r.render(this.scene, this.cam); canvas.getContext('2d').drawImage(r.domElement, 0, r.domElement.height - h * px, w * px, h * px, 0, 0, w * px, h * px);
    r.setViewport(old); this.redraw();
  }
  // picker.open に渡す物。kind = paint・shape・rim・side、o = { current, lock, now() = 今の見た目, onPick }
  screen(kind, { current, lock, now, onPick }) {
    this.fresh = true; this.kind = kind; this.now = now; const sp = this.spec;
    // 形の絵：スポークの本数・穴の並びを、そのまま小さく描く
    const shape = (R, c) => { const at = (r, a) => `${(30 + r * Math.sin(a)).toFixed(1)} ${(30 - r * Math.cos(a)).toFixed(1)}`, A = (i, n) => i / n * 2 * Math.PI; let g = '';
      if (R.holes) { const [n, r, d] = R.holes, z = 25 / (R.radius || sp.rim.radius || 0.2); g = `<circle cx="30" cy="30" r="25" fill="${c}"/>`; for (let i = 0; i < n; i++) { const [x, y] = at(d * z, A(i, n)).split(' '); g += `<circle cx="${x}" cy="${y}" r="${(r * z).toFixed(1)}" fill="#1b1c1e"/>`; } }
      else for (let i = 0; i < R.spokes; i++) for (const q of R.double ? [-1, 1] : [0]) { const a = A(i, R.spokes), e = q * (R.double || 0) / 0.2; g += `<path d="M${at(4, a + e * (R.root ?? 0.25) * 2)}L${at(25, a + e)}" stroke="${c}" stroke-width="${Math.max(1.3, (R.width?.[1] || 0.034) * 125).toFixed(1)}"/>`; }
      return `<svg class="pkPaint pkTire" viewBox="0 0 60 60"><circle cx="30" cy="30" r="29.500" fill="#1b1c1e"/>${g}<circle cx="30" cy="30" r="25" fill="none" stroke="${R.lip ? css(R.lip) : c}" stroke-width="2"/><circle cx="30" cy="30" r="${R.cap ? 6 : 4.5}" fill="${R.cap ? '#1b1c1e' : c}"/></svg>`; };
    const wheel = (rim, s) => `<svg class="pkPaint pkTire" viewBox="0 0 60 60"><circle cx="30" cy="30" r="29" fill="#1b1c1e"/><circle cx="30" cy="30" r="18.500" fill="#2c2e31"/><g fill="none" stroke="${css(rim)}" stroke-width="3.400"><circle cx="30" cy="30" r="17"/><path d="M30 30V13M30 30l16.200-5.300M30 30l10 13.800M30 30L20 43.800M30 30l-16.200-5.300"/></g><circle cx="30" cy="30" r="4" fill="${css(rim)}"/>${!s ? '' : `<circle cx="30" cy="30" r="23.500" fill="none" stroke="${css(s.hex)}" ${{ letter: 'stroke-width="5" stroke-dasharray="3.700 1.600 3.700 1.600 3.700 1.600 3.700 1.600 3.700 11.910"', ribbon: 'stroke-width="6"', line: 'stroke-width="1.600"' }[s.kind]}/>`}</svg>`;
    const rim0 = now().wheels.rim ?? sp.rim?.color ?? 0xb8bcc0, K = {
      paint: { title: 'ボディカラー', L: [{ id: 'stock', name: '純正の色' }, ...PAINTS], ok: 'この色にする', card: (p) => `<i class="pkPaint" style="background:${css(paintHex(sp, p.id))}"></i>`, none: 'この車の初めの色です。チケットなしで、いつでも戻せます。' },
      shape: { title: 'ホイールの形', L: [{ id: 'stock', name: '純正の形' }, ...SHAPES], ok: 'この形にする', card: (p) => shape(p.rim ?? sp.rim, css(rim0)), none: 'この車の初めの形です。チケットなしで、いつでも戻せます。' },
      rim: { title: 'ホイールカラー', L: [{ id: 'stock', name: '純正の色' }, ...RIM_COLORS], ok: 'この色にする', card: (p) => wheel(p.hex ?? sp.rim?.color ?? 0xb8bcc0), none: 'この車の初めの色です。チケットなしで、いつでも戻せます。' },
      side: { title: 'タイヤの飾り', L: [{ id: 'stock', name: 'なし' }, ...SIDES], ok: 'これにする', card: (p) => wheel(rim0, p.kind && p), none: '飾りのない、黒いタイヤです。チケットなしで、いつでも戻せます。' },
    }[kind], own = kind === 'side' || kind === 'shape' ? '1つにつき、りんごチケット1枚です。開放した物は、この車でいつでも使えます。走りは変わりません。' : '1色につき、りんごチケット1枚です。開放した色は、この車でいつでも使えます。';
    return { title: K.title, current, lock, okLabel: K.ok, onPick,
      items: K.L.map((p) => ({ id: p.id, card: `${K.card(p)}<span class="pkName">${p.name}</span>`,
        detail: () => `<canvas class="pkBig" data-paint="${p.id}"></canvas><h3>${p.name}</h3><p class="pkText">${p.id === 'stock' ? K.none : (p.text || '') + own}</p>` })),
      after: (el) => { const c = el.querySelector('[data-paint]'); this.draw(c, c.dataset.paint).catch(console.warn); } };
  }
}
