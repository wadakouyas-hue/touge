// 環境音の確認（v0.157）。使い方: node tools/test_ambience.mjs <コースid> '[{"m":100,"season":"summer","time":12}]' [phone]
//   場所と季節・時刻ごとに、環境音・アイドリングの大きさ（dB）、鳴っている続く音、出やすい鳴き声を出す
import pw from './browser.mjs';
const [course = 'norikura', list = '[{"m":100}]', phone] = process.argv.slice(2);
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: phone ? { width: 844, height: 390 } : { width: 640, height: 360 }, hasTouch: !!phone, isMobile: !!phone }); let bad = 0; const ng = (t) => { bad++; console.log('NG', t); };
p.on('pageerror', (e) => ng(e.message));
await p.addInitScript((c) => { localStorage.setItem('touge.settings', JSON.stringify({ course: c })); localStorage.setItem('touge.dev', '1'); }, course);
// 試験の Chrome は触れなくても鳴らせてしまうので、本物と同じ「触れるまで止まったまま」をまねる
await p.addInitScript(() => { const C = window.AudioContext, go = C.prototype.resume; let ok = false; for (const k of ['pointerdown', 'keydown', 'touchend']) addEventListener(k, () => { ok = true; }, true); window.AudioContext = class extends C { constructor(o) { super(o); if (!ok) this.suspend(); } resume() { return ok ? go.call(this) : new Promise(() => {}); } }; });
await p.goto('http://localhost:8123/index.html' + (phone ? '?touch=1' : '')); await p.waitForFunction(() => window.__game?.course?.group && window.__game.sound?.ready, null, { timeout: 40000 });
await p.evaluate(() => { const S = __game.sound, mk = (n) => { const a = S.ctx.createAnalyser(); a.fftSize = 32768; n.connect(a); return a; }; window.A = { amb: mk(S.amb.out), car: mk(S.airF), all: mk(S.master) };
  window.dB = async (sec) => { const o = {}, x = new Float32Array(32768); for (const k in A) o[k] = 0; const n = Math.round(sec / 0.7); let top = 0; for (let j = 0; j < n; j++) { await new Promise((r) => setTimeout(r, 690)); for (const k in A) { A[k].getFloatTimeDomainData(x); let e = 0; for (const v of x) { e += v * v; if (k === 'all') top = Math.max(top, Math.abs(v)); } o[k] += e / x.length / n; } } for (const k in o) o[k] = +(10 * Math.log10(o[k] + 1e-12)).toFixed(1); o.top = +top.toFixed(3); return o; }; });
const state0 = await p.evaluate(() => __game.sound.ctx.state); await p.keyboard.press('Shift'); await p.mouse.click(5, 200); await p.waitForTimeout(400);
const s1 = await p.evaluate(() => __game.sound.ctx.state); console.log(`開始画面: 触れる前 ${state0} → 触れた後 ${s1}`); if (s1 !== 'running') ng('触れても音が始まらない');
if (process.env.MENU) {
  const see = async (n, f) => { const r = await p.evaluate(async () => { const d = await dB(2.8); return { ...d, d: +__game.camera.position.distanceTo(__game.car.pos).toFixed(1), beds: Object.keys(__game.sound.amb.beds).join(' ') }; }); console.log(n, JSON.stringify(r)); if (r.amb < -70) ng(n + ': 環境音が無い'); if (f && !f(r)) ng(n + ': アイドリングの大きさ'); };
  await p.waitForTimeout(1500); await see('開始画面', (r) => r.car > -50);
  for (const id of ['tCar', 'tCourse', 'tZukan']) { await p.evaluate((i) => document.getElementById(i).click(), id); await p.waitForTimeout(2500); await see(id, (r) => r.car < -60); await p.keyboard.press('Escape'); await p.waitForTimeout(600); }
  await p.evaluate(() => document.getElementById('tSet').click()); await p.waitForTimeout(1200); await see('設定', (r) => r.car > -50);
}
for (const q of JSON.parse(list)) {
  const r = await p.evaluate(async (q) => { const G = __game, c = G.course, i = c.idxAtS(c.ptOf ? c.sOfPt(q.m) : q.m), A = G.sound.amb, sky = { season: q.season || 'summer', night: !!q.night, dusk: !!q.dusk, wet: !!q.wet, wind: q.wind }, pos = { x: c.px[i], y: c.py[i] + 1, z: c.pz[i] };
    const E = A.scene(pos, sky), up = A.update; A.update = function (dt, o) { up.call(this, dt, { ...o, pos, sky, roofed: false, speed: q.kmh ? q.kmh / 3.6 : 0 }); }; A.look = 9; A.log.length = 0; A.wait = 0.5; await new Promise((r) => setTimeout(r, 2500)); const d = await dB(q.sec || 7); A.update = up;
    const { CALLS } = await import('./js/audio/ambience.js'), L = Object.entries(CALLS).map(([k, f]) => [k, Math.max(0, f[1](E))]), s = L.reduce((a, x) => a + x[1], 0);
    return { E: Object.fromEntries(Object.entries(E).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, +v.toFixed(2)])), d, beds: Object.keys(A.beds).join(' '), calls: L.filter((x) => x[1] > 0.02 * s).sort((a, b) => b[1] - a[1]).map((x) => `${x[0]} ${Math.round(100 * x[1] / s)}%`).join(' '), log: A.log.join(' ') }; }, q);
  console.log(`${q.m}m ${q.season || 'summer'}${q.night ? ' 夜' : ''}${q.wet ? ' 雨' : ''}`, JSON.stringify(r.E), '大きさ', JSON.stringify(r.d), '／', r.beds, '／', r.calls, '／ 鳴いた:', r.log); if (r.d.amb < -65) ng('小さすぎる'); if (r.d.top > 0.9) ng('大きすぎる');
}
console.log(bad ? `NG ${bad}件` : 'OK'); await b.close();
