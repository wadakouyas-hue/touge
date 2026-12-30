// 黒いCR-Y に挑戦（v0.161、yas 2026-12-31）。開始画面のボタンから小さな画面を開き、オン・オフと速さの3段階を選ぶ。コースは開始画面で選んでいる物のまま。先にゴールするとトロフィーの印が残る
//   設定は settings.cry = { on, lv }（main.js の cryOn・rv）。オンの間はゴーストの代わりに CR-Y が走る
import { aiFile, AIS } from './rival.js';
const KEY = 'touge.cry';
// k = CR-Y の記録の時間を何倍にのばすか（yas 2026-12-31: ゆったり 25%・軽やか 15%）。1 = 記録のまま
export const LEVELS = [{ name: 'ゆったり', k: 1.25 }, { name: '軽やか', k: 1.15 }, { name: '本来の走り', k: 1 }];

// 記録の時間を k 倍にのばす（0.1秒ごとに並べ直す）。走る線は同じで、速さだけが 1/k になる
export function pace(rec, k) {
  if (!rec || k === 1) return rec;
  const g = rec.ghost, n = g.length / 7, m = Math.floor((n - 1) * k) + 1, out = new Array(m * 7);
  for (let j = 0; j < m; j++) {
    const f = Math.min(n - 1, j / k), i = Math.min(n - 2, Math.floor(f)), u = f - i, a = i * 7, b = a + 7;
    let dot = 0; for (let c = 3; c < 7; c++) dot += g[a + c] * g[b + c];
    const s = dot < 0 ? -1 : 1; let L = 0;
    for (let c = 0; c < 7; c++) { const v = g[a + c] + (g[b + c] * (c > 2 ? s : 1) - g[a + c]) * u; out[j * 7 + c] = v; if (c > 2) L += v * v; }
    L = Math.sqrt(L) || 1; for (let c = 3; c < 7; c++) out[j * 7 + c] /= L;
  }
  return { ...rec, time: rec.time * k, splits: rec.splits.map((v) => v * k), ghost: out };
}

// トロフィー：{ コースのデータ名-向き: いちばん速い段階 0〜2 }。前に取った物より下の段階では変わらない
export class Trophies {
  constructor(store = localStorage) { this.store = store; try { this.d = JSON.parse(store.getItem(KEY) || '{}') || {}; } catch { this.d = {}; } }
  get(k) { return this.d[k] ?? -1; }
  win(k, lv) { if (lv <= this.get(k)) return false; this.d[k] = lv; this.store.setItem(KEY, JSON.stringify(this.d)); return true; }
}
// コース m の向き rev の、記録の名前（data/ai_crx/index.json と同じ）
export const runKey = (m, rev) => aiFile(m.revFile && rev ? m.revFile : m.file, m.revFile ? false : !!rev !== !!m.flip);
export const allKeys = (courses) => courses.flatMap((m) => (m.one ? [runKey(m, false)] : [runKey(m, false), runKey(m, true)]));
const cup = '<path d="M7.500 4h9v5.500a4.500 4.500 0 0 1-9 0zM7.500 5.500H4.500c0 3 1 4.500 3.200 4.800M16.500 5.500h3c0 3-1 4.500-3.200 4.800M12 14v3.500M8.500 20h7M9.800 17.500h4.400V20"/>';
export const cupSvg = (lv) => `<svg class="cup c${lv}" viewBox="0 0 24 24" aria-hidden="true">${cup}</svg>`;
export const CAR_IMG = `img/cars/${AIS.crx.car}_ai.png`;
