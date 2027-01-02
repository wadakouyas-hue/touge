// 信州図鑑の記録（v0.119 までの名前は生きもの図鑑。動物・虫・植物・景色〔v0.120〕。v0.102、植物は v0.106、yas 2026-12-26）。localStorage 'touge.zukan'（控えとファイル保存にも入る）。{ v, seen: { id: [回数, 初めて見た日, コース名] }, gave: 渡したチケットの数 }
//   新しい種類が STEP 種類ふえるごとにりんごチケット1枚、全部そろうと FULL 枚 [Claude が決めた値]
import { ZOO, byId as animal } from '../world/zoo.js';
import { PLANTS } from '../world/flora.js';
import { SIGHTS, sightById } from '../world/sights.js';
export const ALL = [...ZOO, ...PLANTS, ...SIGHTS];
export const byId = { ...animal, ...Object.fromEntries(PLANTS.map((p) => [p.id, p])), ...sightById };
const KEY = 'touge.zukan';
// v0.181 までに記録されたコース名を、今の名前で見せる（前の名前そのものは書かず、計算した番号で引く）
const RENAMED = { 1224074481: '朝川ループライン', 1465012659: '十隠 ことりライン', 4093575845: '十隠 ことりライン', 1121731926: '鬼なし街道', 70942114: '鬼なし街道', 3968194977: '八曲り坂', 2733139213: '六文峠', 2615957650: '美茄子ライン', 3454681558: '薄日峠（旧道）', 2645670617: '三つダム街道', 3541584992: '渋柿峠', 2080510563: '馬岳こだまライン', 79057985: '信州スカイウェイ（月見SA〜あんずIC）', 3681459974: '門前町', 236023150: '山菜モーターパーク' };
const sum = (t) => { let v = 2166136261; for (let i = 0; i < t.length; i++) v = Math.imul(v ^ t.charCodeAt(i), 16777619) >>> 0; return v; };
export const STEP = 10, FULL = 3;
// めずらしい出会いのボーナス（v0.191、yas 2027-01-02。枚数は Claude が決めた）：星3・極まれ・超激レアは出会うたび、星2は初めての時だけ1枚。
//   同じ種類でもらえるのは1日1回（空模様を選び直して、同じ景色を何度も見る稼ぎ方を防ぐ）。seen[id][3] = 最後にもらった日
export const BONUS = { 3: 1, 4: 2, 5: 5 }, BONUS2 = 1;
const today = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export class Zukan {
  constructor(store = localStorage) { this.store = store; let d = null; try { d = JSON.parse(store.getItem(KEY) || 'null'); } catch (e) { /* 壊れていたら作り直す */ } this.d = d && d.v === 1 ? d : { v: 1, seen: {}, gave: 0 }; for (const o of Object.values(this.d.seen)) o[2] = RENAMED[sum(String(o[2] ?? ''))] || o[2]; }
  get count() { return ALL.reduce((n, s) => n + (this.d.seen[s.id] ? 1 : 0), 0); }
  // めずらしい出会いでもらえる枚数（meet の前に呼ぶ）
  bonus(id) { const r = byId[id]?.r, o = this.d.seen[id]; if (!r) return 0; if (r === 2) return o ? 0 : BONUS2; return o?.[3] === today() ? 0 : BONUS[r] || 0; }
  // 出会った。戻り値 = 初めてなら { name, r, tickets }、2回目からは null
  meet(id, course) {
    if (!byId[id]) return null; const o = this.d.seen[id], won = this.bonus(id); let out = null;
    if (o) o[0]++;
    else { this.d.seen[id] = [1, new Date().toISOString(), course]; const n = this.count, due = Math.floor(n / STEP) + (n >= ALL.length ? FULL : 0), t = Math.max(0, due - this.d.gave); this.d.gave = Math.max(due, this.d.gave); out = { name: byId[id].name, r: byId[id].r, tickets: t }; }
    if (won && byId[id].r > 2) this.d.seen[id][3] = today();
    if (!this.frozen) try { this.store.setItem(KEY, JSON.stringify(this.d)); } catch (e) { console.warn(e); }
    return out;
  }
}
