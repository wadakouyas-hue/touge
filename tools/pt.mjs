// 測点（Pt.）から場所を調べる。yas が「群サイB の Pt.850 の左に看板」のように伝えてきた時に使う
//   node tools/pt.mjs gunsai_b 850 [左右の距離m（順走で進む向きの右が＋）]     番号が無ければ 100m ごとの表（CSV）
import fs from 'fs';
import { Course } from '../js/world/course.js';
const [id, pt, off] = process.argv.slice(2);
const m = [...fs.readFileSync('js/main.js', 'utf8').matchAll(/\{ id: '(\w+)', file: '([^']+)'.*/g)].find((x) => x[1] === id);
if (!m) { console.log('コースの id: asakawa togakushi kinasa nanamagari sanada venus usui azusa shibu norikura zenkoji gunsai_b'); process.exit(1); }
const d = JSON.parse(fs.readFileSync(m[2])); d.terrain.h = Float32Array.from(d.terrain.h);
const c = new Course(d); c.setStations(m[0].includes('flip: true'));
const o = d.origin || {}, KIND = ['道', '橋', 'トンネル'], f = c.ptFlip ? -1 : 1;
function info(p, lat = 0) {
  const s = c.sOfPt(p), i = Math.max(1, Math.min(c.n - 2, c.idxAtS(s))), t = (s - c.s[i]) / Math.max(1e-6, c.s[i + 1] - c.s[i]);
  const dx = (c.px[i + 1] - c.px[i]), dz = (c.pz[i + 1] - c.pz[i]), L = Math.hypot(dx, dz), x = c.px[i] + dx * t + f * (-dz / L) * lat, z = c.pz[i] + dz * t + f * (dx / L) * lat;
  const L0 = f > 0 ? 0 : 1, k = c.curv[i] * f, side = (a) => (c.rail[a][i] ? 'ガードレール' : c.wallH[a][i] > 0 ? '擁壁' : c.fence && c.fence[a][i] ? '金網' : 'なし');
  const lat0 = o.lat, lon = o.lon + x / (111320 * Math.cos(lat0 * Math.PI / 180)), la = lat0 - z / 110950;
  return { pt: Math.round(p), i, s: +s.toFixed(1), x: +x.toFixed(1), z: +z.toFixed(1), 標高: +c.py[i].toFixed(1), 道幅: +(c.hw[i] * 2).toFixed(1), 曲がり: Math.abs(k) < 1 / 300 ? '直線' : (k > 0 ? '右' : '左') + ' R' + Math.round(1 / Math.abs(k)), 種類: KIND[c.kind[i]], 左: side(L0), 右: side(1 - L0), 緯度: +la.toFixed(6), 経度: +lon.toFixed(6) };
}
if (pt !== undefined) console.log(info(+pt, +(off || 0)));
else { console.log(Object.keys(info(0)).join(',')); for (let p = 0; p <= c.ptMax; p += 100) console.log(Object.values(info(p)).join(',')); }
