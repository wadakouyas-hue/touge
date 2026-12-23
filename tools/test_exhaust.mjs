// 排気系の設定ごとに、音の大きさ・明るさ（高い音の多さ）・パラパラの回数・左右の差を比べる
globalThis.sampleRate = 48000;
let Proc;
globalThis.AudioWorkletProcessor = class { constructor(){ this.port = {}; } };
globalThis.registerProcessor = (n, c) => { Proc = c; };
await import('../js/audio/engine-worklet.js');
const run = (lay, ex, tune, rpm, load) => {
  const p = new Proc(); p.setLayout(lay); p.ex = ex; if (tune) p.tune = tune;
  const N = 48000; const L = new Float32Array(N), R = new Float32Array(N);
  for (let off = 0; off < N; off += 128) { const o = [new Float32Array(128), new Float32Array(128)]; p.process([], [o], { rpm:[rpm], load:[load], vtec:[0], cut:[0] }); L.set(o[0], off); R.set(o[1], off); }
  let ss=0, dd=0, lr=0, nan=false, pk=0;
  for (let i=12000;i<N;i++){ const v=(L[i]+R[i])/2; if(!Number.isFinite(v)) nan=true; pk=Math.max(pk,Math.abs(L[i]),Math.abs(R[i])); ss+=v*v; const d=v-(L[i-1]+R[i-1])/2; dd+=d*d; lr+=(L[i]-R[i])**2; }
  return { rms: Math.sqrt(ss/(N-12000)).toFixed(3), bright: Math.sqrt(dd/ss).toFixed(3), lr: Math.sqrt(lr/ss).toFixed(3), peak: pk.toFixed(2), nan };
};
const ep3 = { spread: 0.4, merge: '4-2-1', pipeLen: 1.85, pipeDia: 55, center: 0.6, rear: 'chamber', tips: 1, side: 'center' };
const cases = [
  ['i4 初期値', 'i4', null],
  ['EP3 純正', 'i4', ep3],
  ['EP3 リア ストレート', 'i4', { ...ep3, rear: 'straight' }],
  ['EP3 タイコ無し', 'i4', { ...ep3, rear: 'none', center: 0 }],
  ['EP3 4-1', 'i4', { ...ep3, merge: '4-1' }],
  ['EP3 管 長い2.6m', 'i4', { ...ep3, pipeLen: 2.6 }],
  ['v8 dual', 'v8', null],
  ['v8 1本に合流', 'v8', { merge: '4-2-1' }],
];
for (const [name, lay, ex] of cases) for (const [rpm, load] of [[3000,1],[7000,1],[5000,-0.5]]) console.log(name.padEnd(16), rpm, load, JSON.stringify(run(lay, ex, null, rpm, load)));
console.log('つまみ タイコ+1', JSON.stringify(run('i4', ep3, { muffle: 1, pitch: 1 }, 7000, 1)), 'タイコ-1', JSON.stringify(run('i4', ep3, { muffle: -1, pitch: 1 }, 7000, 1)), '高さ1.3', JSON.stringify(run('i4', ep3, { muffle: 0, pitch: 1.3 }, 7000, 1)));
// マフラーの種類（純正・スポーツ・直管）：大きさ・明るさが順に上がるか、音が割れないか（最大値）
const { CARS } = await import('../js/car/cars.js');
for (const c of CARS) console.log(c.id.padEnd(15), ['stock', 'sport', 'straight'].map((m) => { const a = run(c.engineType || c.engineLayout || 'i4', c.exhaust, { muffle: 0, pitch: 1, muffler: m }, c.limiter * 0.8, 1), b = run(c.engineType || c.engineLayout || 'i4', c.exhaust, { muffle: 0, pitch: 1, muffler: m }, 2500, 0.3); return `${m} 大きさ${a.rms}/${b.rms} 明るさ${a.bright}/${b.bright} 最大${a.peak}${a.nan ? ' NaN' : ''}`; }).join(' | '));
