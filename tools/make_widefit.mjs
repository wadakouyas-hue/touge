// オーバーフェンダーの縁の位置 WIDE_LIP と、純正のフェンダーの面の位置・口の高さ FACE を全車の3Dモデルから測り、js/car/widefit.js に書く。車を足した時・形を直した時に走らせる（要 http.server 8123）
//   node tools/make_widefit.mjs        … 作る（最後に、作った表で確かめる）
//   node tools/make_widefit.mjs check  … 表とモデルが合っているか、タイヤの面が縁とそろっているかだけ確かめる
import { writeFileSync } from 'node:fs';
import pw from './browser.mjs';
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const run = async () => {
  const p = await b.newPage(); await p.route('**/kit.html', (r) => r.fulfill({ contentType: 'text/html', body: '<script type="importmap">{"imports":{"three":"./vendor/three.module.js"}}</script>' }));
  await p.goto('http://localhost:8123/kit.html');
  const R = await p.evaluate(async () => {
    const { buildCarModel } = await import('./js/car/model.js'), { CARS } = await import('./js/car/cars.js'), { Vehicle } = await import('./js/car/vehicle.js'), { widthFor } = await import('./js/car/tires.js'), { WIDE_LIP, FACE } = await import('./js/car/widefit.js'), o = [];
    for (const s of CARS) {
      const c = new Vehicle(s, { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf: { mu: 1, rough: 0, rolling: 0 }, bump: 0 }) }), m = buildCarModel(s); s.stockTireWidth = s.tireWidth; await m.glbReady;
      const t0 = [s.trackF, s.trackR], face0 = t0.map((t, i) => t / 2 + (s.stockTireWidth + (i ? s.tireStagger || 0 : 0)) / 2000);
      c.setParts({ wide: 'wide', spacer: 'flush' }); m.setKit({ wide: 'wide' });
      const raw = m.body.children.find((q) => q.userData.lipRaw).userData.lipRaw, face = m.body.children.find((q) => q.userData.face).userData.face, F = [0, 1].map((i) => Math.round(Math.max(face[i][0], 0) * 1000)).concat(face.map((v) => Math.round(v[1] * 1000))), gaps = [];
      for (const k of ['down', 'auto', 'up']) { c.setTire('sportRadial', widthFor(s, k)); gaps.push([0, 2].map((i) => (WIDE_LIP[s.id]?.[i / 2] ?? 0) - (Math.abs(c.wheels[i].hp.x) * 1000 + (s.tireWidth + (i ? s.tireStagger || 0 : 0)) / 2))); }
      c.setTire('sportRadial', widthFor(s, 'auto'));
      o.push({ id: s.id, lip: raw.map((v, i) => Math.round(Math.max(v, face0[i] + 0.038) * 1000)), now: WIDE_LIP[s.id], face: F, nowF: FACE?.[s.id], gaps, add: [s.trackF - t0[0], s.trackR - t0[1]].map((v) => Math.round(v * 1000)) });
    }
    return o;
  });
  await p.close(); return R;
};
if (process.argv[2] !== 'check') {
  const R = await run();
  writeFileSync(new URL('../js/car/widefit.js', import.meta.url), `// tools/make_widefit.mjs が作った表（手で直さない）。オーバーフェンダーの縁の位置：車の中心から mm、[前, 後]\nexport const WIDE_LIP = {\n${R.map((r) => `  ${r.id}: [${r.lip}],`).join('\n')}\n};\n// 純正のフェンダーの面：車輪の真上で、車の中心から mm [前, 後]、口の上のふちの高さ（地面から mm）[前, 後]\nexport const FACE = {\n${R.map((r) => `  ${r.id}: [${r.face}],`).join('\n')}\n};\n`);
}
let bad = 0;
for (const r of await run()) {
  const same = r.nowF && r.nowF.every((v, i) => Math.abs(v - r.face[i]) <= 5) && r.now && r.now.every((v, i) => Math.abs(v - r.lip[i]) <= 1), flush = r.gaps.every((g) => g.every((v) => Math.abs(v - 3) < 0.6)), out = r.gaps.flat().some((v) => v < 2.4);
  const known = r.id === 'canter_dump'; if (!same || out || (!flush && !known)) bad++;
  console.log(same && !out && flush ? 'OK' : known && same && !out ? '例外' : 'NG', r.id.padEnd(16), `縁までの引っ込み 前 ${r.gaps[1][0].toFixed(1)}mm 後 ${r.gaps[1][1].toFixed(1)}mm`, `左右の間隔 前 +${r.add[0]}mm 後 +${r.add[1]}mm`);
}
console.log(bad ? `NG ${bad} 台` : '全部OK'); await b.close(); process.exit(bad ? 1 : 0);
