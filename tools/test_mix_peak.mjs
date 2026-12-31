// 走行中の音全体の大きさと割れ（v0.162）。使い方: node tools/test_mix_peak.mjs <コースid> <車id> <測点m> [bonnet|chase] [NOAMB=1] [VOICE=new = 試作の音]
//   アクセル全開で走らせ、出口の手前（raw）と出口（out）で、いちばん大きい値と ±1 を越えた割合、環境音の大きさ（dB）を測る。森のざわめきはいちばん強い風に固定
import pw from './browser.mjs';
const [course = 'togakushi', car = 'ep3', m = '3000', view = 'chase'] = process.argv.slice(2);
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 480, height: 270 } }); let bad = 0; p.on('pageerror', (e) => { bad++; console.log('NG', e.message, (e.stack || '').split('\n')[1]); });
await p.addInitScript(([c, k, v, vo]) => { localStorage.setItem('touge.settings', JSON.stringify({ course: c, car: k, view: v, autoShift: true, voice: vo })); localStorage.setItem('touge.dev', '1'); }, [course, car, view, process.env.VOICE || 'old']);
await p.goto('http://localhost:8123/index.html'); await p.waitForFunction(() => window.__game?.course?.group && window.__game.sound?.ready, null, { timeout: 60000 }); await p.mouse.click(5, 200); await p.waitForTimeout(500);
await p.evaluate(() => document.getElementById('startBtn').click()); await p.waitForTimeout(800);
const r = await p.evaluate(async ([m, noamb]) => {
  const G = __game, S = G.sound, A = S.amb, car = G.car, mk = (n) => { const a = S.ctx.createAnalyser(); a.fftSize = 32768; n.connect(a); return a; }, P = { raw: mk(S.master), out: mk(S.limit || S.master), amb: mk(A.out) };
  if (noamb) S.setAmb(0); const up = A.update; A.update = function (dt, o) { this.gust = this.gustTo = 1; this.gustT = 9; up.call(this, dt, { ...o, roofed: false }); };
  const c = G.course, i = c.idxAtS(c.ptOf ? c.sOfPt(m) : m), pos = car.pos.clone(); const su = S.update; // 音だけ「速く走っている車」を聞かせる
  S.update = function (cr, ...a) { const keep = [cr.rpm, cr.input.throttle, cr.surfaceRumble]; const sp = cr.speed; cr.speed = 22; cr.rpm = cr.spec.redline * (0.6 + 0.35 * Math.abs(Math.sin(performance.now() / 1700))); cr.input.throttle = 1; su.call(this, cr, ...a); cr.speed = sp; [cr.rpm, cr.input.throttle, cr.surfaceRumble] = keep; };
  const E = A.scene({ x: c.px[i], y: c.py[i], z: c.pz[i] }, { season: 'summer', night: false, dusk: false, wet: false }); A.scene = () => E; const O = A.update; A.update = function (dt, o) { O.call(this, dt, { ...o, speed: 22 }); };
  await new Promise((r) => setTimeout(r, 4000)); const x = new Float32Array(32768), o = {}; for (const k in P) o[k] = { top: 0, over: 0, e: 0 }; const N = 12;
  for (let j = 0; j < N; j++) { await new Promise((r) => setTimeout(r, 690)); for (const k in P) { P[k].getFloatTimeDomainData(x); for (const v of x) { const a = Math.abs(v); if (a > o[k].top) o[k].top = a; if (a > 1) o[k].over++; o[k].e += v * v; } } }
  for (const k in o) o[k] = { 'いちばん大きい値': +o[k].top.toFixed(2), '越えた割合%': +(100 * o[k].over / 32768 / N).toFixed(3), dB: +(10 * Math.log10(o[k].e / 32768 / N + 1e-12)).toFixed(1) }; return { wood: +E.wood.toFixed(2), vol: S.volume, ...o };
}, [+m, !!process.env.NOAMB]);
console.log(course, car, view, process.env.NOAMB ? '環境音なし' : '', JSON.stringify(r)); if (r.out['越えた割合%'] > 0) { console.log('NG 割れる'); bad++; } console.log(bad ? 'NG' : 'OK'); await b.close();
