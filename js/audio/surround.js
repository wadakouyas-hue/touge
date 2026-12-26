// 音の反響：車のまわりの様子を調べて、響きの強さ・長さと、左右の壁からの返りを決める（v0.56、数値はすべて [推]）
//   hall = 響きの強さ、T = 響きが消えるまでの秒数、L / R = 左右の壁からの返り { g: 強さ, d: 壁までの m }
const clamp01 = (x) => Math.max(0, Math.min(1, x));

// r = course.nearestRoad の結果、fx, fz = 車の前の向き（地面の上）
export function surround(course, r, x, z, fx, fz) {
  const E = { hall: 0, T: 0.6, L: { g: 0, d: 8 }, R: { g: 0, d: 8 } };
  if (!r || course.pads) return E; // 広い舗装面（エムウェーブ）は返る物が無い
  const i = r.i, j = Math.min(course.n - 1, i + 1);
  const dx = course.px[j] - course.px[i], dz = course.pz[j] - course.pz[i];
  const S = [{ g: 0, d: 8 }, { g: 0, d: 8 }]; // 0 = データの向きで左、1 = 右
  const near = (side, extra) => Math.max(1.5, r.hw + extra + (side ? -r.lat : r.lat));
  const shed = course.shed ? course.shed[i] : 0;
  if (course.kind[i] === 2) {
    E.hall = 0.5; E.T = 2.2;
    for (const s of [0, 1]) S[s] = { g: 0.3, d: near(s, 0.8) };
  } else if (shed) {
    // 洞門（1・2）は片側が柱だけで音が抜ける。スノーシェッド（3）は板の屋根で短く響く
    E.hall = shed === 3 ? 0.28 : 0.34; E.T = shed === 3 ? 0.7 : 1.1;
    for (const s of [0, 1]) S[s] = { g: shed === 3 ? 0.14 : s === shed - 1 ? 0.32 : 0.08, d: near(s, 1) };
  } else {
    const town = clamp01((course.townAt(x, z) - 6) / 30);
    const veg = course.kind[i] === 1 ? 0 : course.vegAt(x, z), wood = veg === 1 || veg === 2 ? 1 : 0;
    E.hall = Math.max(town * 0.1, wood * 0.05); E.T = wood && !town ? 0.9 : 0.5;
    const L = Math.hypot(dx, dz) || 1;
    for (const s of [0, 1]) {
      const h = course.wallH ? course.wallH[s][i] : 0, fence = course.town && course.fence && course.fence[s][i];
      if (h > 0.6) S[s] = { g: 0.1 + 0.16 * clamp01(h / 4), d: near(s, course.shoulder) };
      else if (fence) S[s] = { g: 0.13, d: near(s, course.shoulder) };
      else if (town) S[s] = { g: 0.13 * town, d: near(s, 4) };
      else if (course.kind[i] === 0) {
        // 切り立った山の斜面：道の端から10m先が道より高いほど返る
        const o = (s ? 1 : -1) * (r.hw + 10), up = course.terrainRaw(course.px[i] - dz / L * o, course.pz[i] + dx / L * o) - course.py[i];
        S[s] = { g: 0.1 * clamp01((up - 3) / 6), d: near(s, 6) };
      }
    }
  }
  const same = fx * dx + fz * dz >= 0; // データと逆向きに走っている時は左右が入れかわる
  E.L = S[same ? 0 : 1]; E.R = S[same ? 1 : 0];
  return E;
}

// 響きを作る部品。たたみ込み（重い）は使わず、遅れ4本を混ぜ合わせて回すだけの軽い作り
export class Echo {
  // slow = iPhone：フィルターの計算を減らす。響きが要らない所（ひらけた道）が続く間は、つなぎを外して計算も止める
  constructor(ctx, input, output, slow = null) {
    this.ctx = ctx; this.src = input; this.out = output; this.on = false; this.light = !!slow; this.quiet = 0; this.asleep = false;
    const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const lowpass = (f) => { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = -3.01; return slow ? slow(b) : b; }; // Q は山ができない値（回し続けても大きくならない）
    this.in = gain(1);
    const pan = this.pan = [-0.8, 0.8].map((p) => { const n = ctx.createStereoPanner(); n.pan.value = p; n.connect(output); return n; });
    this.hall = gain(0); this.in.connect(this.hall);
    const mix = gain(-0.5); // 4本の合計の半分を引いて戻す＝音の量を保ったまま混ざる
    this.lines = [0.0297, 0.0371, 0.0433, 0.0531].map((d, k) => {
      const dl = ctx.createDelay(0.1), lp = lowpass(3800), fb = gain(0); dl.delayTime.value = d;
      const sum = gain(1); this.hall.connect(sum); mix.connect(sum); fb.connect(sum); sum.connect(dl); dl.connect(lp).connect(fb); fb.connect(mix);
      lp.connect(pan[k % 2]);
      return { d, fb };
    });
    this.side = [0, 1].map((k) => {
      const dl = ctx.createDelay(0.25), lp = lowpass(3000), g = gain(0); dl.delayTime.value = 0.05;
      this.in.connect(dl).connect(lp).connect(g).connect(pan[k]);
      return { dl, g };
    });
  }
  sleep(z) { if (z === this.asleep) return; this.asleep = z; if (z) { this.src.disconnect(this.in); for (const p of this.pan) p.disconnect(this.out); } else { this.src.connect(this.in); for (const p of this.pan) p.connect(this.out); } }
  enable(on) { if (on === this.on) return; this.sleep(false); this.on = on; if (on) this.src.connect(this.in); else this.src.disconnect(this.in);
    if (this.light) for (const p of this.pan) if (on) p.connect(this.out); else p.disconnect(this.out); }
  set(E, k = 1) {
    if (!this.on) return;
    if (this.light) { if (E.hall > 1e-3 || E.L.g > 1e-3 || E.R.g > 1e-3) { this.quiet = 0; this.sleep(false); } else if (++this.quiet > 240) this.sleep(true); if (this.asleep) return; } // 約4秒つづけて響きが無ければ休む
    const t = this.ctx.currentTime;
    this.hall.gain.setTargetAtTime(E.hall * k, t, 0.12);
    for (const l of this.lines) l.fb.gain.setTargetAtTime(10 ** (-3 * l.d / E.T), t, 0.15);
    [E.L, E.R].forEach((w, i) => {
      this.side[i].g.gain.setTargetAtTime(w.g * k, t, 0.1);
      if (w.g > 0) this.side[i].dl.delayTime.setTargetAtTime(Math.min(0.24, 2 * w.d / 340), t, 0.3);
    });
  }
}
