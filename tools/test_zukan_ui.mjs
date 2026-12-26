// 動物図鑑の画面の確認：開く・選ぶ・閉じる、10種類目でチケット、2回目は数えるだけ。使い方: node tools/test_zukan_ui.mjs <画像の保存先> [phone]
import pw from './browser.mjs';
const ph=process.argv[3]==='phone',b=await pw.chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage(ph?{viewport:{width:844,height:390},hasTouch:true,isMobile:true}:{viewport:{width:1280,height:720}});p.on('pageerror',e=>console.log('ERR',e.message));
await p.addInitScript(()=>{if(localStorage.getItem('touge.zukan'))return;const s={};for(const k of ['sparrow','crow','kite','cat0','fox','tanuki','serow','monkey','dragonfly'])s[k]=[3,'2026-12-26T05:00:00Z','戸隠（バードライン）'];localStorage.setItem('touge.zukan',JSON.stringify({v:1,seen:s,gave:0}))});
await p.goto('http://localhost:8123/index.html'+(ph?'?touch=1':''));await p.waitForFunction(()=>window.__game?.course?.group,null,{timeout:40000});await p.waitForTimeout(800);
const o=process.argv[2]+'_'+(ph?'p':'d');await p.screenshot({path:o+'0.png'});
await p.click('#tZukan');await p.waitForTimeout(400);await p.screenshot({path:o+'1.png'});await p.locator('.pkCard').nth(30).click();await p.waitForTimeout(200);await p.screenshot({path:o+'2.png'});
await p.click('.pkOk');console.log('閉じた',!(await p.evaluate(()=>document.getElementById('picker').classList.contains('open'))));
await p.click('#startBtn');const r=await p.evaluate(()=>{const g=__game,t=()=>JSON.parse(localStorage.getItem('touge.garage')).bonus||0,a=t();g.wild.onMeet('bear');const b1=t();g.wild.onMeet('bear');return [a,b1,t(),JSON.parse(localStorage.getItem('touge.zukan')).seen.bear[0]]});console.log(JSON.stringify(r)==='[0,1,1,2]'?'全部OK':'NG',r);await p.waitForTimeout(700);await p.screenshot({path:o+'3.png'});await b.close();
