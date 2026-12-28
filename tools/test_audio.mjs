globalThis.sampleRate = 48000;
let Proc;
globalThis.AudioWorkletProcessor = class { constructor(){ this.port = {}; } };
globalThis.registerProcessor = (n, c) => { Proc = c; };
await import('../js/audio/engine-worklet.js');
for (const lay of ['i3','i4','i5','i6','v6','b4','b6','v8','v12','r2','r3']) {
  for (const [rpm, load] of [[900,0],[3000,1],[7500,1],[5000,-0.5]]) {
    const p = new Proc(); p.setLayout(lay);
    const N = 48000; const buf = new Float32Array(N); let pk=0, ss=0, nan=false;
    for (let off=0; off<N; off+=128) {
      const o=[new Float32Array(128)];
      p.process([], [o], { rpm:[rpm], load:[load], vtec:[rpm>5800?1:0], cut:[0] });
      buf.set(o[0], off);
    }
    for (let i=12000;i<N;i++){ const v=buf[i]; if(!Number.isFinite(v)) nan=true; ss+=v*v; pk=Math.max(pk,Math.abs(v)); }
    // 低い周波数の成分（DFT at firing freq/2 and firing freq）
    const ff = rpm/60/2*({i3:3,i4:4,i5:5,i6:6,v6:6,b4:4,b6:6,v8:8,v12:12,r2:4,r3:6})[lay];
    const mag = (f) => { let re=0, im=0; for (let i=12000;i<N;i++){ re+=buf[i]*Math.cos(2*Math.PI*f*i/48000); im+=buf[i]*Math.sin(2*Math.PI*f*i/48000);} return Math.hypot(re,im)/(N-12000); };
    console.log(lay, rpm, load, 'rms', Math.sqrt(ss/(N-12000)).toFixed(3), 'peak', pk.toFixed(2), 'nan', nan, 'half-order', mag(rpm/60/2).toFixed(4), 'firing', mag(ff).toFixed(4));
  }
}
