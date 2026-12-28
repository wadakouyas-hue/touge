// 図鑑の絵を並べて1枚にする：node tools/shot_zukan_sheet.mjs <保存先.jpg> <id,id,…|r5|kind:形の名前,…|scene>（要 http.server 8123）
import pw from './browser.mjs';
const [, , out, what = 'r5'] = process.argv, b = await pw.chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 900 } });
p.on('pageerror', (e) => console.log('ERR', e.message)); await p.goto('http://localhost:8123/manifest.json');
await p.setContent('<base href="http://localhost:8123/"><script type="importmap">{"imports":{"three":"http://localhost:8123/vendor/three.module.js"}}</script><body style="margin:0;font:12px sans-serif"></body>');
await p.evaluate(async (what) => {
  const { ALL } = await import('http://localhost:8123/js/game/zukan.js'), { paint } = await import('http://localhost:8123/js/ui/zukan.js'), { KIND } = await import('http://localhost:8123/js/world/critters.js');
  const L = what.startsWith('kind:') ? what.slice(5).split(',').map((k) => ({ name: k, k: KIND[k], v: 0 })) : what === 'r5' ? ALL.filter((s) => s.r === 5) : what === 'scene' ? ALL.filter((s) => s.scene) : what.split(',').map((id) => ALL.find((s) => s.id === id));
  for (const s of L) { const d = document.createElement('div'), c = document.createElement('canvas'); d.style.cssText = 'display:inline-block;width:204px;margin:2px'; c.width = 408; c.height = 250; c.style.cssText = 'width:204px;height:125px;display:block'; d.append(c, s.name); document.body.append(d); try { paint(c, s, true); } catch (e) { d.append(' ' + e.message); } }
}, what);
await p.screenshot({ path: out, type: 'jpeg', fullPage: true }); await b.close();
