// チケットと開放（yas 2026-12-23）：3km 走るごとにチケットが1枚（v0.191、yas 2027-01-02。前は5km）。めずらしい出会いでも、もらえる（zukan.js の BONUS）。車・コース・パーツは1つにつき1枚で開放する。チケットは全車種共通
//   パーツの開放と、いま付けているパーツは車ごと。保存は localStorage 'touge.garage'（ブラウザごと）
import { TUNE } from '../car/tuning.js';
import { stockTire, mudFits } from '../car/tires.js';
import { DRESS_KINDS } from '../car/dressparts.js';
import { HIDDEN } from '../car/info.js';
export const TICKET_M = 3000;
export const FREE = { car: 'ep3', course: 'asakawa' }; // 初めから使える車とコース [Claude が決めた]
// パーツの種類。free = 開放しなくても選べるもの（1つ目が純正）
export const PARTS = {
  tire: { free: ['sportRadial', 'comfort'] }, susp: { free: ['stock'] }, muffler: { free: ['stock'] }, ecu: { free: ['stock'] }, intake: { free: ['stock'] }, weight: { free: ['stock'] },
  boost: { free: ['stock'] }, lsd: { free: ['stock'] }, gear: { free: ['stock'] }, flywheel: { free: ['stock'] }, brake: { free: ['stock'] }, wide: { free: ['stock'] }, steer: { free: ['stock'] },
  charger: { free: ['stock'] }, disp: { free: ['stock'] }, rev: { free: ['stock'] }, body: { free: ['stock'] }, wheel: { free: ['stock'] }, shift: { free: ['stock'] }, // v0.110
  shape: { free: ['stock'] }, rim: { free: ['stock'] }, side: { free: ['stock'] }, // ホイールの形・色と、タイヤの横の飾り（car/paints.js、v0.185）。1つにつき1枚
  ...Object.fromEntries(DRESS_KINDS.map((k) => [k, { free: ['stock'] }])), // ドレスアップ（car/dressup.js、v0.186）
  width: { free: ['auto'] }, // タイヤの幅（car/tires.js の WIDTHS）。v0.191 から1つにつき1枚（yas。前は無料）
  paint: { free: ['stock'] }, // ボディカラー（car/paints.js、v0.143）。1色につき1枚
};
// 「外見」のタブにある物（ほかは「パーツ」）。カスタムのリセットで、分けて戻すために使う
export const LOOKS = ['paint', 'shape', 'rim', 'side', 'width', ...DRESS_KINDS];
export const SLOTS = 5; // カスタムの保存の数（車ごと）[Claude が決めた]
const KEY = 'touge.garage';
// デベロッパーモード（yas が試す用、2026-12-23）：入っている間は、りんごチケットなしで全部の車・コース・パーツを使える。
//   開放の記録とチケットの枚数は変えないので、終わると元の状態に戻る。ここにあるのはパスワードそのものではなくハッシュ（SHA-256）
const DEV_KEY = 'touge.dev', DEV_HASH = '85e63bcfdcfcf1a63ccef788e46665211b53eb6a1f1da18149ab69715516df06';
export async function checkDevPassword(t) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t.normalize('NFKC').trim())); // 全角の数字でもよい
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('') === DEV_HASH;
}

export class Garage {
  // cur = { car, course }：初めて作る時に使っていた車とコースは、そのまま使えるようにする
  constructor(cur, store = localStorage) {
    this.store = store; this.dev = store.getItem(DEV_KEY) === '1'; let d = null;
    try { d = JSON.parse(store.getItem(KEY) || 'null'); } catch (e) { /* 壊れていたら作り直す */ }
    this.d = d && d.v === 1 ? d : { v: 1, m: 0, used: 0, cars: [...new Set([FREE.car, cur.car])], courses: [...new Set([FREE.course, cur.course])], parts: {}, fit: {} };
    // v0.41 で無くした群サイAコース：開放していたらチケットを1枚返す
    const old = this.d.courses.indexOf('gunsai_a');
    if (old >= 0) { this.d.courses.splice(old, 1); if (this.d.used > 0) this.d.used--; }
    // v0.129 で公開版から外した車：車とパーツの開放に使ったチケットを返す（走りの記録と調整の値は残す）
    const gone = this.d.cars.filter((c) => HIDDEN.includes(c)).concat(HIDDEN.flatMap((c) => this.d.parts[c] || []));
    if (gone.length) { this.d.cars = this.d.cars.filter((c) => !HIDDEN.includes(c)); for (const c of HIDDEN) delete this.d.parts[c]; this.d.used = Math.max(0, this.d.used - gone.length); }
    // v0.188：後ろの窓の文字は「ステッカー」から「リアウインドウ」へ移した（開放も、付けていた物も引き継ぐ）
    for (const L of Object.values(this.d.parts || {})) { const k = L.indexOf('deco:glitter'); if (k >= 0) L[k] = 'rear:dcd'; } for (const f of Object.values(this.d.fit || {})) if (f.deco === 'glitter') { f.deco = 'stock'; f.rear = 'dcd'; }
    // v0.190：「エアロ」を4つに分けた。前の「スポーツ」「大型」は、同じ大きさのフロントとウイングに引き継ぐ（開放も、付けていた物も）
    const TO = { sport: 'small', gt: 'big' };
    for (const [c, L] of Object.entries(this.d.parts || {})) this.d.parts[c] = [...new Set(L.flatMap((q) => (q.startsWith('aero:') ? (TO[q.slice(5)] ? ['lip:' + TO[q.slice(5)], 'wing:' + TO[q.slice(5)]] : []) : [q])))];
    for (const f of Object.values(this.d.fit || {})) if (f.aero) { const v = TO[f.aero]; if (v) { f.lip ??= v; f.wing ??= v; } delete f.aero; }
    // v0.191：タイヤの幅もチケットが要るようになった。無料だった時に付けていた幅は、開放済みにする
    const fresh = !this.d.wt; if (fresh) { this.d.wt = 1; for (const [c, f] of Object.entries(this.d.fit || {})) this.keepWidth(c, f.width); }
    this.saved = this.d.m; if (fresh || !d || old >= 0 || gone.length) this.save();
  }
  keepWidth(car, w) { if (w && w !== 'auto' && !(this.d.parts[car] || []).includes('width:' + w)) (this.d.parts[car] ||= []).push('width:' + w); }
  save() { if (this.frozen) return; /* セーブデータを戻した直後（save.js）は、古い中身で上書きしない */ this.saved = this.d.m; try { this.store.setItem(KEY, JSON.stringify(this.d)); } catch (e) { console.warn(e); } }
  get tickets() { return Math.floor(this.d.m / TICKET_M) + (this.d.bonus || 0) - this.d.used; } // bonus = 図鑑の種類の数と、めずらしい出会いでもらった分
  give(n) { this.d.bonus = (this.d.bonus || 0) + n; this.save(); }
  get nextKm() { return (TICKET_M - this.d.m % TICKET_M) / 1000; } // 次のチケットまで
  // 走った距離を足す。戻り値 = 新しくもらったチケットの数
  drive(m) {
    const a = Math.floor(this.d.m / TICKET_M); this.d.m += m; const n = Math.floor(this.d.m / TICKET_M) - a;
    if (n || this.d.m - this.saved > 200) this.save();
    return n;
  }
  setDev(on) { this.dev = on; if (on) this.store.setItem(DEV_KEY, '1'); else this.store.removeItem(DEV_KEY); }
  has(kind, id) { return this.dev || this.d[kind].includes(id); } // kind = 'cars' | 'courses'
  hasPart(car, kind, id) { return this.dev || !!PARTS[kind]?.free.includes(id) || (this.d.parts[car] || []).includes(`${kind}:${id}`); }
  spend(add) { if (this.tickets < 1) return false; this.d.used++; add(); this.save(); return true; }
  open(kind, id) { return !this.has(kind, id) && this.spend(() => this.d[kind].push(id)); }
  openPart(car, kind, id) { return !this.hasPart(car, kind, id) && this.spend(() => (this.d.parts[car] ||= []).push(`${kind}:${id}`)); }
  // いま付けているパーツ。開放していない物は純正に戻す
  fit(car) {
    const f = this.d.fit[car] || {}, o = {};
    // 細かい調整（car/tuning.js、v0.109）：まとまりごとに開放（'tune:ride' など、v0.110、yas）。開放していない所の値は、消さずに効かせないだけ
    o.tune = Object.fromEntries(Object.entries(f.tune || {}).filter(([k]) => this.hasPart(car, 'tune', TUNE.find((q) => q.k === k)?.g)));
    for (const k of Object.keys(PARTS)) o[k] = f[k] && this.hasPart(car, k, f[k]) ? f[k] : k === 'tire' ? stockTire(car) : PARTS[k].free[0]; // タイヤだけは、はじめの物が車で違う（v0.184）
    if (o.tire === 'mud' && !mudFits(car)) o.tire = stockTire(car);
    if (o.susp === 'stock') o.tune = {}; // 調整は、サスペンションが純正以外の時だけ効く（yas 2026-12-29）。値は残す
    return o;
  }
  rawTune(car) { return this.d.fit[car]?.tune || {}; } // 開放していない所も含めた、保存してある値
  // カスタムの保存（v0.192、yas 2027-01-02）：d.kits[車] = 5つの置き場 { n: 名前, at: 日時, f: 付けている物 }。無料。開放とチケットには触らない
  //   **付けている物 d.fit の中身を引き継ぐ直しをする時は、d.kits と d.undo の f にも同じ事をする**
  whole(car) { return { ...this.fit(car), tune: { ...this.rawTune(car) } }; } // 今のカスタムの写し（効いていない調整の値も残す）
  kits(car) { return Array.from({ length: SLOTS }, (_, i) => this.d.kits?.[car]?.[i] || null); }
  setKit(car, i, o) { const L = this.kits(car); L[i] = o; (this.d.kits ||= {})[car] = L; this.save(); }
  keepKit(car, i, at = Date.now()) { this.setKit(car, i, { n: this.kits(car)[i]?.n || '', at, f: this.whole(car) }); }
  nameKit(car, i, n) { const q = this.kits(car)[i]; if (q) this.setKit(car, i, { ...q, n: n.replace(/[<>&]/g, '').trim().slice(0, 12) }); }
  // まるごと付け替える。直前の物は undo に1つだけ残り、もう一度呼ぶと行き来できる
  putFit(car, f) { const old = this.whole(car); this.d.fit[car] = structuredClone(f); (this.d.undo ||= {})[car] = old; this.save(); }
  clear(car, what) { const f = this.whole(car); for (const k of Object.keys(PARTS)) if (what === 'all' || LOOKS.includes(k) === (what === 'looks')) delete f[k]; if (what !== 'looks') f.tune = {}; this.putFit(car, f); } // what = all・looks・parts
  setFit(car, k, v) { (this.d.fit[car] ||= {})[k] = v; this.save(); }
}
