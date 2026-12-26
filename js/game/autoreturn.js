// コースから大きく外れた時に、道へ自動で戻す判定。戻す時は「最後に道にいた所」の番号を返す（戻さない時は null）
const EDGE = 10;   // 道の端からこれ以上（m）離れたら「外れた」
const FAR = 25;    // これ以上離れたら待たずに戻す
const WAIT = 1.0;  // 外れてから戻すまで（秒）
const ROLL = 2.0;  // 横倒し・裏返しで止まってから戻すまで（秒）
const SKIP = 60;   // 道の番号（2m ごと）がこれ以上とんだら、別の区間へ近道した・落ちたとみなす
export class AutoReturn {
  constructor(course) { this.c = course; this.skip = course.data.skip || (course.data.rings ? 20 : SKIP); // 折り返しの近い地蔵峠は data.skip = 24。 // 七曲りは折り返しの間が短いので、となりの段へ落ちたのも見分ける
     this.reset(null); }
  reset(idx) { this.last = idx; this.off = 0; this.roll = 0; this.pos = null; }
  gap(a, b) { const d = Math.abs(a - b); return this.c.loop ? Math.min(d % this.c.lapN, this.c.lapN - (d % this.c.lapN)) : d; }
  update(dt, car, road) {
    const p = car.pos;
    if (this.pos && Math.hypot(p.x - this.pos.x, p.z - this.pos.z) > 50) this.reset(null); // ほかの場所へ置き直された時
    this.pos = { x: p.x, z: p.z };
    const over = this.c.pads ? this.c.padOut(p.x, p.z) : road ? road.d - road.hw - (this.c.apronAt ? this.c.apronAt(road.i, road.t, road.lat) : 0) : Infinity; // 施設では、舗装面からどれだけ出たか
    const same = !!road && (this.c.pads || this.last === null || this.gap(road.i, this.last) < this.skip);
    if (same && over < EDGE) { this.last = road.i; this.off = 0; } else if (this.last !== null) this.off += dt;
    // 車の上の向き（1 = まっすぐ、0 = 横倒し、-1 = 裏返し）
    const q = car.quat, up = 1 - 2 * (q.x * q.x + q.z * q.z);
    if (up < 0.35 && car.speed < 3) this.roll += dt; else this.roll = 0;
    if (this.last === null) return null;
    if (this.off > WAIT || (this.off > 0 && over > FAR && road) || this.roll > ROLL) { const i = this.last; this.reset(i); return i; }
    return null;
  }
}
