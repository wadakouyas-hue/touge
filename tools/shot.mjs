import pw from '/opt/node-tools/node_modules/playwright/index.js'; const { chromium } = pw;
const out = process.argv[2] || '/tmp/shot';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const logs = [];
page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
// 車を選ぶ: CAR=er34 node tools/shot.mjs ...
if (process.env.CAR) await page.addInitScript((id) => { const s = JSON.parse(localStorage.getItem('touge.settings') || '{}'); s.car = id; s.v8 = true; localStorage.setItem('touge.settings', JSON.stringify(s)); }, process.env.CAR);
if (process.env.COURSE) await page.addInitScript((id) => { const s = JSON.parse(localStorage.getItem('touge.settings') || '{}'); s.course = id; localStorage.setItem('touge.settings', JSON.stringify(s)); }, process.env.COURSE);
await page.goto('http://localhost:8123/index.html');
await page.waitForTimeout(4000);
await page.screenshot({ path: out + '_title.png' });
await page.click('#startBtn');
await page.waitForTimeout(1500);
const scenarios = JSON.parse(process.argv[3] || '[]');
for (const sc of scenarios) {
  await page.evaluate((sc) => { const g = window.__game; if (sc.view) g.setView(sc.view); if (sc.at !== undefined) { const c = g.course; const i = Math.round(sc.at / 2); g.car.place(c.px[i], c.pz[i], c.yawAt(i)); } if (sc.cam) { g.freeCam = sc.cam; } if (sc.time !== undefined) g.sky.time = sc.time; if (sc.weather) { g.sky.weather = sc.weather; g.course.setWeather(sc.weather); } }, sc);
  if (sc.drive) { await page.keyboard.down('ArrowUp'); await page.waitForTimeout(sc.drive); await page.keyboard.up('ArrowUp'); }
  await page.waitForTimeout(sc.wait || 1500);
  await page.screenshot({ path: `${out}_${sc.name}.png` });
}
const info = await page.evaluate(() => { const g = window.__game; return { v: g.car.speed, rpm: g.car.rpm, gear: g.car.gearLabel, pos: g.car.pos.toArray().map(v=>+v.toFixed(1)), fps: document.getElementById('fps').textContent }; });
console.log(JSON.stringify(info));
console.log(logs.slice(0, 30).join('\n'));
await browser.close();
