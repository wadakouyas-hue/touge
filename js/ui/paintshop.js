// ボディカラーを選ぶ画面（v0.143）。picker.js の選択画面を使い、右に、その色で塗った今の車の絵を出す（開放する前に見た目を確かめられる）
import * as THREE from '../../vendor/three.module.js';
import { buildCarModel } from '../car/model.js';
import { PAINTS, paintHex } from '../car/paints.js';
const css = (hex) => '#' + hex.toString(16).padStart(6, '0');

export class PaintShop {
  // redraw() = 絵を作った後に、ゲームの画面を描き直す（同じ画面を借りて描くため）
  constructor(renderer, spec, light, redraw) { Object.assign(this, { renderer, spec, light, redraw, ready: null }); }
  // 絵にする車は、初めて開いた時に1台だけ作る。kit = 今付けている羽など
  load() {
    return this.ready ||= (async () => {
      const sp = this.spec, scene = new THREE.Scene(), m = this.model = buildCarModel(sp, undefined, this.light); await m.glbReady;
      const a = sp.wheelbase * (1 - sp.frontWeight), b = sp.wheelbase - a, gy = -sp.cgHeight; for (const w of m.wheels) scene.add(w.steerG);
      for (const w of m.wheelSet) scene.add(w);
      const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(-4, 6, -5); scene.add(m.root, new THREE.HemisphereLight(0xdfe9f5, 0x4a4a48, 1.7), sun); scene.background = new THREE.Color(0x171a1c);
      this.scene = scene; this.cam = new THREE.PerspectiveCamera(15, 1.8, 0.1, 100); const mid = (b - a) / 2, k = 0.8 * Math.max(1, sp.length / 4.5, sp.height / 1.7); this.cam.position.set(-8.6 * k, gy + 0.75 + 2.6 * k, mid - 10.6 * k); this.cam.lookAt(0, gy + 0.75, mid);
    })();
  }
  // 今付けている羽・オーバーフェンダー・タイヤ・車高に合わせる（画面を開くたび）
  dress(kit) {
    const sp = this.spec, a = sp.wheelbase * (1 - sp.frontWeight); this.model.setKit(kit); this.fresh = false;
    this.model.wheels.forEach((w, i) => { const f = i < 2; w.steerG.position.set((i % 2 ? 1 : -1) * (f ? sp.trackF : sp.trackR) / 2, -sp.cgHeight + ((!f && sp.tireRadiusR) || sp.tireRadius), f ? -a : sp.wheelbase - a); });
  }
  // canvas に、id の色の車を描く
  async draw(canvas, id, kit) {
    await this.load(); if (!canvas.isConnected) return; // 読み込みを待つ間に、ほかの色へ移った
    if (this.fresh) this.dress(kit());
    this.model.setColor(paintHex(this.spec, id)); const r = this.renderer, S = r.getSize(new THREE.Vector2()), px = r.getPixelRatio(), old = r.getViewport(new THREE.Vector4());
    const w = Math.floor(Math.min(S.x, S.y * 1.8, 720 / px)), h = Math.floor(w / 1.8); canvas.width = w * px; canvas.height = h * px;
    r.setViewport(0, 0, w, h); r.render(this.scene, this.cam); canvas.getContext('2d').drawImage(r.domElement, 0, r.domElement.height - h * px, w * px, h * px, 0, 0, w * px, h * px);
    r.setViewport(old); this.redraw();
  }
  // picker.open に渡す物。o = { current, lock, kit, onPick }
  screen({ current, lock, kit, onPick }) {
    this.fresh = true; const L = [{ id: 'stock', name: '純正の色' }, ...PAINTS];
    return { title: 'ボディカラー', current, lock, okLabel: 'この色にする', onPick,
      items: L.map((p) => ({ id: p.id, card: `<i class="pkPaint" style="background:${css(paintHex(this.spec, p.id))}"></i><span class="pkName">${p.name}</span>`,
        detail: () => `<canvas class="pkBig" data-paint="${p.id}"></canvas><h3>${p.name}</h3><p class="pkText">${p.id === 'stock' ? 'この車の初めの色です。チケットなしで、いつでも戻せます。' : '1色につき、りんごチケット1枚です。開放した色は、この車でいつでも使えます。'}</p>` })),
      after: (el) => { const c = el.querySelector('[data-paint]'); this.draw(c, c.dataset.paint, kit).catch(console.warn); } };
  }
}
