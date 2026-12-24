// ランキングの確認：node tools/test_ranking_ui.mjs [phone]（要 http.server 8123）。前のベスト記録も混ざるか、順位、周回数ごと、消した時、群サイAの後始末
import pw from '/opt/node-tools/node_modules/playwright/index.js';
import { openAll } from './garage_open.mjs';
const phone=process.argv[2]==='phone',o='/tmp/rk'+(phone?'p':'');let bad=0;const ok=(c,t)=>{if(!c)bad++;console.log(c?'OK ':'NG ',t)};
const b=await pw.chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage(phone?{...pw.devices['iPhone 13 landscape'],defaultBrowserType:undefined}:{viewport:{width:1280,height:720}});p.on('pageerror',e=>{bad++;console.log('ERR',e.message)});p.on('dialog',d=>d.accept());
await openAll(p);await p.addInitScript(()=>{if(localStorage.x)return;localStorage.x=1;const B=(t)=>JSON.stringify({time:t,splits:[],ghost:[],date:'2026-12-22T03:00:00Z'});
 localStorage['touge.settings']=JSON.stringify({course:'gunsai_a',car:'ep3',view:'chase',touchVer:2});const g=JSON.parse(localStorage['touge.garage']);g.courses.push('gunsai_a');g.used=1;localStorage['touge.garage']=JSON.stringify(g);
 localStorage['touge.best.gunsai_b-rev.ep3']=B(100);localStorage['touge.best.gunsai_b-rev.nsx_na1']=B(92.5);localStorage['touge.best.gunsai_b-rev.supra_db02.sec500-1000']=B(20);localStorage['touge.best.zenkoji.ep3.3laps']=B(300);localStorage['touge.best.zenkoji.er34.2laps']=B(200);localStorage['touge.best.zenkoji.zn8.1laps']=B(99)});
const rdy=()=>p.waitForFunction('window.__game',null,{timeout:60000});await p.goto('http://localhost:8123/index.html');await rdy();await p.waitForTimeout(500);await p.screenshot({path:o+'_title.png'});
ok((await p.evaluate(()=>[__game.course.data.id,__game.garage.d.used,__game.garage.has('courses','gunsai_a')])).join()==='asakawa-loop,0,false','群サイA を選んでいても浅川で開く・チケットが戻る');
await p.click('#tRank');ok(await p.locator('.pkCard').count()===13,'コース13個');await p.click('.pkCard:has-text("群サイ")');const T=()=>p.$$eval('.pkRank tr',r=>r.map(e=>[...e.children].map(c=>c.textContent).join(' ')));console.log(await T());ok((await T()).length===2&&(await T())[0].includes('NSX'),'全車種を速い順');await p.screenshot({path:o+'_list.png'});
ok(!(await T()).some(t=>t.includes('スープラ')),'v0.47 までの区間の記録は出ない');await p.click('.pkCard:has-text("善光寺周回")');{const t=await p.innerText('[data-part=rec]');ok(t.includes('2周')&&(await T()).length===1&&!/[135]周|10周/.test(t),'善光寺は2周の記録だけ '+t.replace(/\s+/g,' '))}
await p.click('.pkCard:has-text("群サイ")');await Promise.all([p.waitForNavigation(),p.click('.pkOk')]);await rdy();
const fin=async(t)=>{await p.evaluate((t)=>{const T=__game.ta,C=T.course;T.reset();T.state='running';T.time=t;T.lastS=T.sFinish-1;const real=C.runS;C.runS=()=>T.sFinish+1;T.update(0,__game.car,{s:0,d:0});C.runS=real;__game.showResult()},t)};
await p.click('#startBtn');await fin(95);ok((await p.innerText('#rsDiff')).includes('2位（3件中'),'結果に順位 '+(await p.innerText('#rsDiff')).replace(/\n/g,' / '));await p.waitForTimeout(400);await p.screenshot({path:o+'_result.png'});await fin(110);ok((await p.innerText('#rsDiff')).includes('4位（4件中'),'遅い走りも残る');
const n=await p.evaluate(()=>{for(let i=0;i<60;i++){} __game.ta.clearBest();return Object.keys(localStorage).filter(k=>k.startsWith('touge.rank'))});ok(n.length===0,'今の車の記録だけ消える '+n);
console.log(bad?'NG あり':'全部 OK');await b.close();
