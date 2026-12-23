// 画面の試験用：全部の車とコースを開放済みにする（チケットの残りは tickets 枚）。page.goto の前に await openAll(page)
import { readFileSync } from 'node:fs';
import { CARS } from '../js/car/cars.js';
const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
export const COURSE_IDS = [...main.slice(main.indexOf('const COURSES'), main.indexOf('const curCourse')).matchAll(/\bid: '([\w-]+)'/g)].map((m) => m[1]);
export const openAll = (page, tickets = 3) => page.addInitScript((d) => { if (!localStorage['touge.garage']) localStorage['touge.garage'] = d; },
  JSON.stringify({ v: 1, m: 10000 * tickets, used: 0, cars: CARS.map((c) => c.id), courses: COURSE_IDS, parts: {}, fit: {} }));
