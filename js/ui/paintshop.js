// ボディカラー・ホイールカラー・タイヤの飾りを選ぶ画面（v0.143、後の2つは v0.185）。picker.js の選択画面を使い、右に、その色で塗った今の車の絵を出す（開放する前に見た目を確かめられる）
import * as THREE from '../../vendor/three.module.js';
import { buildCarModel } from '../car/model.js';
import { PAINTS, SHAPES, RIM_COLORS, SIDES, paintHex } from '../car/paints.js';
import { DRESSUP, dressFits, dressOf, dressName, dressText, liftOf, leanOf } from '../car/dressparts.js';
import { trackWith } from '../car/driveparts.js';
import { rimRadius } from '../car/wheelsize.js';
import { Neon } from '../car/neon.js';
import { rearSvg } from '../car/rearart.js';
import { GLYPH } from '../car/wheel.js';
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
      this.neon = new Neon(scene, sp); this.scene = scene; this.cam = new THREE.PerspectiveCamera(15, 1.8, 0.1, 100); 
    })();
  }
  // 今付けている羽・オーバーフェンダー・タイヤ・車高に合わせる（画面を開くたび）
  dress() {
    this.model.setKit(this.now().kit); this.fresh = false; this.stand();
  }
  size(k, id) { const p = dressOf(k, id); return (k === 'inch' ? p?.up : p?.j) || 0; } // ためしに付けるリムの大きさ
  // 車輪を置き、カメラを決める。id = ためしに付けている物
  stand(id) {
    const sp = this.spec, K0 = this.kind, lean = K0 === 'camber' ? dressOf('camber', id)?.deg || 0 : sp.camX || 0, a = sp.wheelbase * (1 - sp.frontWeight), cg = sp.cgHeight + (this.kind === 'lift' ? liftOf(id) - (sp.liftH || 0) : 0), T = trackWith(K0 === 'inch' || K0 === 'rimw' ? { ...sp, [K0 === 'inch' ? 'inchUp' : 'rimJ']: this.size(K0, id) } : sp, K0 === 'spacer' ? id : sp.spacer, lean, (sp.stockCgHeight ?? cg) - cg); // ツライチは、傾きと車高でも出す量が変わる
    this.model.wheels.forEach((w, i) => { const f = i < 2, R = (!f && sp.tireRadiusR) || sp.tireRadius, [ang, up] = leanOf(lean, i % 2 === 0, R, (sp.tireWidth + (f ? 0 : sp.tireStagger || 0)) / 1000); w.steerG.position.set((i % 2 ? 1 : -1) * T[f ? 0 : 1] / 2, -cg + R + up, f ? -a : sp.wheelbase - a); w.steerG.rotation.z = ang; });
    this.neon.set(K0 === 'neon' ? id : this.now().kit.neon); this.neon.update(this.model.root.position, this.model.root.quaternion, [-cg, -cg, -cg, -cg], 1, 2);
    const mid = (sp.wheelbase - 2 * a) / 2, gy = -cg, k = 0.8 * Math.max(1, sp.length / 4.5, sp.height / 1.7);
    if (this.kind === 'paint') { this.cam.position.set(-8.6 * k, gy + 0.75 + 2.6 * k, mid - 10.6 * k); this.cam.lookAt(0, gy + 0.75, mid); return; }
    if (K0 === 'camber' || K0 === 'spacer') { this.cam.position.set(-3.2 * k, gy + 0.9 * k, mid - 13.4 * k); this.cam.lookAt(0, gy + 0.62, mid); return; } // 正面の低い所から
    if (K0 === 'rimw') { const x = -T[0] / 2, y = gy + sp.tireRadius, d = sp.tireRadius / 0.3 * 4; this.cam.position.set(x - d * 0.62, y + d * 0.16, -a - d * 0.78); this.cam.lookAt(x, y + 0.06, -a); return; } // 前寄りから、ふちの深さを見る
    if (DRESSUP[this.kind] && K0 !== 'inch') { // 全体。後ろに付く物は後ろから、屋根に載せる物は少し引いて見る
      const K = this.kind, back = ['back', 'tail', 'rear', 'under', 'wing'].includes(K), tall = K === 'roof' ? 1.12 : 1, h = K === 'lip' || K === 'under' || K === 'skirt' ? 1.1 : K === 'two' || id?.startsWith('center') ? 4.6 : K === 'rear' ? 3.6 : id === 'apple' || id?.startsWith('side') ? 1.2 : 2.2, q = k * tall, y = gy + (K === 'roof' ? 0.98 : 0.78);
      const side = id === 'apple' || id?.startsWith('side') || K === 'lift' || K === 'flap' || K === 'skirt'; this.cam.position.set((side ? -12 : back ? 7 : -8) * q, y + h * q, mid + (side ? -6 : back ? 11.4 : -10.8) * q); this.cam.lookAt(0, y, mid); return; }
    // ホイールとタイヤは、左の前輪に寄る
    const x = -sp.trackF / 2 - 0.1, y = gy + sp.tireRadius, d = sp.tireRadius / 0.3 * (this.kind === 'side' ? 3.5 : 4.6); this.cam.position.set(x - d * 0.92, y + d * 0.13, -a - d * 0.36); this.cam.lookAt(x, y + 0.08, -a);
  }
  // canvas に、k（paint・shape・rim・side）を id にした車を描く
  async draw(canvas, id) {
    await this.load(); if (!canvas.isConnected) return; // 読み込みを待つ間に、ほかの色へ移った
    if (this.fresh) this.dress(); const n = this.now(), k = this.kind, W = { ...n.wheels };
    if (k === 'shape') W.shape = SHAPES.find((p) => p.id === id)?.rim ?? null;
    if (k === 'rim') W.rim = RIM_COLORS.find((p) => p.id === id)?.hex ?? null; if (k === 'side') W.side = SIDES.find((p) => p.id === id) ?? null;
    if (k === 'inch' || k === 'rimw') W[k] = this.size(k, id); this.model.setWheels(W); if (DRESSUP[k]) { this.model.setKit({ ...n.kit, [k]: id }); this.stand(id); } this.model.setColor(paintHex(this.spec, k === 'paint' ? id : n.paint)); const r = this.renderer, S = r.getSize(new THREE.Vector2()), px = r.getPixelRatio(), old = r.getViewport(new THREE.Vector4());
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
    // ドレスアップ：車の横向きの絵に、付く物だけを明るい線で重ねる
    const dress = (p) => { const hex = p.hex !== undefined && css(p.hex), A = '#96f0cd', W = (x) => `<circle cx="${x}" cy="40" r="5" fill="#1b1c1e"/>`; let g = p.g ? `<path d="${p.g}" stroke="${A}" stroke-width="1.800"/>` : '';
      if (kind === 'two' && p.hex !== undefined) g = p.hood ? `<path d="M8 32l14-4 4-3-3-1-14 5z" fill="${hex}" stroke="${A}" stroke-width=".800"/>` : `<path d="M30 20h23l5 1-3-2.500H32z" fill="${hex}" stroke="${A}" stroke-width=".800"/>`;
      if (kind === 'flap' && hex) g = [23, 60].map((x) => `<path d="M${x} 37h4v9h-4z" fill="${hex}" stroke="${A}" stroke-width=".800"/>`).join(''); if (kind === 'tail' && hex) g = `<path d="M61 27h5v7h-5z" fill="${hex}" stroke="${A}" stroke-width="1"/>`;
      if (kind === 'pin' && hex) g = `<circle cx="14" cy="29.500" r="2.600" fill="${hex}" stroke="${A}" stroke-width=".800"/>`; if (kind === 'hook' && hex) g = p.belt ? `<path d="M6 35v9h-3v-8" stroke="${hex}" stroke-width="2.400"/>` : [4.5, 69].map((x) => `<circle cx="${x}" cy="36" r="2.600" stroke="${hex}" stroke-width="1.800"/>`).join('');
      if (kind === 'neon' && hex) g = `<ellipse cx="36" cy="45.500" rx="34" ry="3.800" fill="${hex}" opacity=".550"/>${p.cycle ? '<ellipse cx="36" cy="45.500" rx="18" ry="2" fill="#ffd23a" opacity=".600"/>' : ''}`;
      if (kind === 'rear') return rearSvg(p.id, GLYPH); if (p.id === 'apple') g = '<circle cx="39" cy="34" r="4.500" fill="#d2303a"/><path d="M39 30l2-3" stroke="#7bd08a" stroke-width="1.500"/>';
      if (p.id?.startsWith('side')) g = `<path d="M27 37h28M27 34.500h28" stroke="${hex}" stroke-width="1.400"/><path d="M27 31.500h28" stroke="${A}" stroke-width=".500"/>`; if (p.id?.startsWith('center')) g = `<path d="M8 30l15-5M31 19h23M60 23h5" stroke="${A}" stroke-width="3.600"/><path d="M8 30l15-5M31 19h23M60 23h5" stroke="${hex}" stroke-width="2.400"/>`;
      return `<svg class="pkDress" viewBox="0 0 72 50"><path d="M8 40V32l3-3 13-3 7-6h23l8 6 3 2v12z" fill="#34383b" stroke="#a9b0b3" stroke-width="1"/><path d="M27 26l5-4h9v4zM43 22h10l5 4H43z" fill="#1b1c1e"/>${W(18)}${W(54)}${g}</svg>`; };
    // リムサイズ：横から見た円、リム幅：タイヤを上から切った形（下の線 = リムのふちの位置）
    const disc = (up) => { const r = 27 * rimRadius(sp, up)[0] / sp.tireRadius, c = css(rim0); return `<svg class="pkPaint pkTire" viewBox="0 0 60 60"><circle cx="30" cy="30" r="29" fill="#1b1c1e" stroke="#5c6265" stroke-width="1"/><circle cx="30" cy="30" r="${r.toFixed(1)}" fill="#2c2e31" stroke="${c}" stroke-width="2"/>${[0, 72, 144, 216, 288].map((t) => `<path d="M30 30V${(30 - r).toFixed(1)}" stroke="${c}" stroke-width="3.400" transform="rotate(${t} 30 30)"/>`).join('')}</svg>`; };
    const cross = (j) => { const w = 15 + j * 3.6, m = 16 + Math.max(0, j) * 2, c = css(rim0); return `<svg class="pkDress" viewBox="0 0 72 50"><path d="M22 7h28l2 3 ${(m - 16).toFixed(1)} 10 ${(w - m).toFixed(1)} 12H${(36 - w).toFixed(1)}l${(w - m).toFixed(1)}-12 ${(m - 16).toFixed(1)}-10z" fill="#26282a" stroke="#a9b0b3" stroke-width="1"/><path d="M${36 - w} 29v6h4l3 6h${(w * 2 - 14).toFixed(1)}l3-6h4v-6" fill="none" stroke="${c}" stroke-width="2.400"/></svg>`; };
    const rim0 = now().wheels.rim ?? sp.rim?.color ?? 0xb8bcc0; const D = DRESSUP[kind]; if (D) { const L = D.L.filter((p) => dressFits(sp, kind, p.id)); return { title: D.title, current, lock, okLabel: 'これにする', onPick,
      items: [{ id: 'stock' }, ...L].map((p) => ({ ...p, name: dressName(sp, kind, p.id) })).map((p) => ({ id: p.id, card: `${kind === 'inch' ? disc(p.up || 0) : kind === 'rimw' ? cross(p.j || 0) : dress(p)}<span class="pkName">${p.name}</span>`,
        detail: () => `<canvas class="pkBig" data-paint="${p.id}"></canvas><h3>${p.name}</h3><p class="pkText">${p.id === 'stock' ? '初めの状態です。チケットなしで、いつでも戻せます。' : dressText(sp, p)}</p>` })),
      after: (el) => { const c = el.querySelector('[data-paint]'); this.draw(c, c.dataset.paint).catch(console.warn); } }; }
    const K = {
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
