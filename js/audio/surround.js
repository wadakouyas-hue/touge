// 音の反響：車のまわりの様子を調べて、響きの強さ・長さと、左右の壁からの返りを決める（v0.56、数値はすべて [推]）
//   hall = 響きの強さ、T = 響きが消えるまでの秒数、L / R = 左右の壁からの返り { g: 強さ, d: 壁までの m }
const clamp01 = (x) => Math.max(0, Math.min(1, x));

// r = course.nearestRoad の結果、fx, fz = 車の前の向き（地面の上）
// fine = 場所ごとに響きの質も変える（v0.170 試作、yas「反響を見直すのもあり」）。hz = 響きに残る高い音の上限、far = 谷の向こうの山からの、遅れたこだま
export function surround(course, r, x, z, fx, fz, fine = false) {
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
  if (fine) quality(E, course, i, S, dx, dz, shed);
  E.L = S[same ? 0 : 1]; E.R = S[same ? 1 : 0];
  return E;
}

// 場所ごとの響きの質。数値はすべて [推]
function quality(E, c, i, S, dx, dz, shed) {
  const L = Math.hypot(dx, dz) || 1, step = L || 2, roofAt = (j) => j >= 0 && j < c.n && (c.kind[j] === 2 || (c.shed && c.shed[j]));
  // 出入り口までの近さ：口の近くでは音が外へ逃げるので響きが弱く短い。奥へ入るほど深くなる。口の手前では、中の響きが少し漏れてくる
  let mouth = 99; const N = Math.ceil(60 / step), here = !!roofAt(i);
  for (let k = 1; k <= N; k++) if (!!roofAt(i + k) !== here || !!roofAt(i - k) !== here) { mouth = k * step; break; }
  E.far = { g: 0, d: 150 }; E.hz = 3200;
  if (c.kind[i] === 2) { const deep = clamp01(mouth / 55); E.hall = 0.3 + 0.32 * deep; E.T = 1.2 + 1.8 * deep; E.hz = 6500; for (const s of S) s.g = 0.34; } // コンクリートの管：明るく長い
  else if (shed) { const deep = clamp01(mouth / 40); E.hz = shed === 3 ? 2600 : 5200; E.T = (shed === 3 ? 0.5 : 0.9) + 0.4 * deep; E.hall *= 0.7 + 0.5 * deep; } // 板の屋根は鈍く短く、コンクリートの洞門は明るい
  else {
    const veg = c.kind[i] === 1 ? 0 : c.vegAt(c.px[i], c.pz[i]), town = clamp01((c.townAt(c.px[i], c.pz[i]) - 6) / 30);
    if (town > 0.15) { E.hz = 4200; E.T = 0.45 + 0.35 * town; E.hall = 0.13 * town; } // 建物の間：はっきり返る
    else if (veg === 1 || veg === 2) { E.hz = veg === 1 ? 1500 : 2000; E.T = 0.75; E.hall = 0.12; } // 森：葉が高い音を吸い、幹で散って柔らかく短い
    else { E.hall = 0.015; E.hz = 2500; E.T = 0.4; } // ひらけた所：ほとんど響かない
    for (const s of [0, 1]) if (S[s].g > 0.09) S[s].g = Math.min(0.42, S[s].g * 1.5); // 擁壁・塀の横を抜ける時の返りをはっきりさせる
    else if (c.rail && c.rail[s][i]) S[s] = { g: 0.07, d: Math.max(1.5, c.hw[i] + 0.6) }; // ガードレールの薄い返り
    if (mouth < 25) { E.hall = Math.max(E.hall, 0.22 * (1 - mouth / 25)); E.T = Math.max(E.T, 1.4); E.hz = 4500; }
    // 谷：道の横が落ち込み、その先でまた高くなる所では、向こうの山から遅れて返る
    if (town < 0.15) for (const sg of [-1, 1]) {
      const at = (m) => c.terrainRaw(c.px[i] - dz / L * m * sg, c.pz[i] + dx / L * m * sg) - c.py[i];
      if (at(40) < -8) for (const m of [120, 180]) { const up = at(m); if (up > 4) { const g = 0.1 * clamp01(up / 25) * (140 / m); if (g > E.far.g) E.far = { g, d: m }; break; } }
    }
  }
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
      return { d, fb, lp };
    });
    this.side = [0, 1].map((k) => {
      const dl = ctx.createDelay(0.25), lp = lowpass(3000), g = gain(0); dl.delayTime.value = 0.05;
      this.in.connect(dl).connect(lp).connect(g).connect(pan[k]);
      return { dl, g, lp };
    });
  }
  sleep(z) { if (z === this.asleep) return; this.asleep = z; if (z) { this.src.disconnect(this.in); for (const p of this.pan) p.disconnect(this.out); } else { this.src.connect(this.in); for (const p of this.pan) p.connect(this.out); } }
  enable(on) { if (on === this.on) return; this.sleep(false); this.on = on; if (on) this.src.connect(this.in); else this.src.disconnect(this.in);
    if (this.light) for (const p of this.pan) if (on) p.connect(this.out); else p.disconnect(this.out); }
  set(E, k = 1) {
    if (!this.on) return;
    if (this.light) { if (E.hall > 1e-3 || E.L.g > 1e-3 || E.R.g > 1e-3 || E.far?.g > 1e-3) { this.quiet = 0; this.sleep(false); } else if (++this.quiet > 240) this.sleep(true); if (this.asleep) return; } // 約4秒つづけて響きが無ければ休む
    const t = this.ctx.currentTime, hz = E.hz || 3800;
    if (hz !== this.hz) { this.hz = hz; for (const l of this.lines) l.lp.frequency.setTargetAtTime(hz, t, 0.15); for (const s of this.side) s.lp.frequency.setTargetAtTime(E.hz ? Math.min(6500, hz * 1.3) : 3000, t, 0.15); }
    if (E.far?.g > 0 && !this.far) { const c = this.ctx, d = c.createDelay(1.3), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = 1300; g.gain.value = 0; d.delayTime.value = 0.9; this.in.connect(d).connect(f).connect(g); for (const p of this.pan) g.connect(p); this.far = { d, g }; } // こだま。要る所へ来た時に初めて作る
    if (this.far) { const w = E.far?.g || 0; this.far.g.gain.setTargetAtTime(w * k, t, 0.5); if (w && !(this.farD > 0)) this.far.d.delayTime.setValueAtTime(2 * E.far.d / 340, t); this.farD = w; } // 遅れは、鳴り始める時だけ決める（途中で動かすと音の高さがゆれる）
    this.hall.gain.setTargetAtTime(E.hall * k, t, 0.12);
    for (const l of this.lines) l.fb.gain.setTargetAtTime(10 ** (-3 * l.d / E.T), t, 0.15);
    [E.L, E.R].forEach((w, i) => {
      this.side[i].g.gain.setTargetAtTime(w.g * k, t, 0.1);
      if (w.g > 0) this.side[i].dl.delayTime.setTargetAtTime(Math.min(0.24, 2 * w.d / 340), t, 0.3);
    });
  }
}
