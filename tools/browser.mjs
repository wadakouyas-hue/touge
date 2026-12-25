// 画面の確認に使う Chrome の入口。クラウド（Linux）と Mac で、Playwright と Chrome の場所が違うのをここだけで吸収する
//   Mac の準備: npm install（playwright-core が入る）。Chrome は /Applications の物を使う（別の場所なら環境変数 CHROME に書く）
import { existsSync } from 'node:fs';
const cloud = '/opt/node-tools/node_modules/playwright/index.js', m = await import(existsSync(cloud) ? cloud : 'playwright-core'), pw = m.default ?? m;
const chrome = [process.env.CHROME, '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && existsSync(p));
if (!chrome) throw new Error('Google Chrome が見つからない。環境変数 CHROME に場所を書く');
export default { devices: pw.devices, chromium: { launch: (o = {}) => pw.chromium.launch({ ...o, executablePath: chrome }) } };
