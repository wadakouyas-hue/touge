// 描く量を測る：コース上の5か所で面の数と描く回数を出す。node tools/draw_load.mjs <port> <コースid> <名前> [1=iPhone 0=PC]、絵は /tmp/c_名前_コース_n.jpg
import pw from '/opt/node-tools/node_modules/playwright/index.js'; const { chromium, devices } = pw;
const [,, port, cid, tag, touch='1'] = process.argv;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const ctx = await b.newContext(touch==='1'?{ ...devices['iPhone 13 landscape'] }:{viewport:{width:1280,height:720}}); const p = await ctx.newPage();
p.on('pageerror', e=>console.log('ERR',e.message));
await p.addInitScript((c)=>{localStorage.setItem('touge.settings',JSON.stringify({course:c,touchVer:2,touchSteer:'swipe'})); let n=0; const raf=window.requestAnimationFrame.bind(window); window.requestAnimationFrame=(f)=>{ if(window.__stop) {window.__f=f; return 0;} return raf(f);} },cid);
await p.goto(`http://localhost:${port}/index.html${touch==='1'?'?touch=1':''}`); await p.waitForFunction(()=>window.__game&&window.__game.course&&window.__game.course.group,null,{timeout:90000}); await p.waitForTimeout(1500);
const r = await p.evaluate(async(shot)=>{ const g=window.__game,R=g.renderer,c=g.course; window.__stop=true; await new Promise(r=>setTimeout(r,500));
 const L=c.lapN||c.n,o=[],imgs=[]; R.shadowMap.autoUpdate=true; R.info.autoReset=false;
 for(let k=1;k<=5;k++){const i=Math.floor(L*k/6),j=Math.min(c.n-1,i+8);const cam=g.camera;cam.clearViewOffset&&cam.clearViewOffset();cam.position.set(c.px[i],c.py[i]+1.6,c.pz[i]);cam.up.set(0,1,0);cam.fov=60;cam.updateProjectionMatrix();cam.lookAt(c.px[j],c.py[j]+1.4,c.pz[j]);
  const f=cam.position.clone();g.sky.update(0,f,c);c.updateDetail&&c.updateDetail(cam.position,g.sky.fog.far);R.info.reset();R.render(g.scene,cam);o.push([R.info.render.triangles,R.info.render.calls]);if(k===2||k===4)imgs.push(R.domElement.toDataURL('image/jpeg',.9));}
 return {o,imgs,trees:c.treeCount};});
const fs=await import('fs'); r.imgs.forEach((d,i)=>fs.writeFileSync(`/tmp/c_${tag}_${cid}_${i}.jpg`,Buffer.from(d.split(',')[1],'base64')));
const m=(k)=>Math.round(r.o.reduce((a,x)=>a+x[k],0)/r.o.length);
console.log(tag,cid,'木',r.trees,'面 平均',m(0),'最大',Math.max(...r.o.map(x=>x[0])),'描く回数 平均',m(1),'最大',Math.max(...r.o.map(x=>x[1]))); await b.close();
