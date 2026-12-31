import { saveBest } from './save.js';
import { addRank, clearRank } from './ranking.js';
// 走行の計測：スタート〜ゴールの計測、区間タイム、ベスト記録、ゴースト（自分のベスト走行）
export const LAPS = 3; // 周回コース（善光寺周回）の周回数（yas 2026-12-31。v0.164 までは2周、選択はなし）
export class TimeAttack {
  constructor(course, carId, laps = LAPS) {
    this.course = course; this.carId = carId;
    this.loop = !!course.loop;
    this.laps = this.loop ? laps : 1;
    // 周回コースは周回数ごとに記録を分ける
    // 逆走は「コースの id-rev」で分ける（data.flip のコースも、道のデータの向きで決める）
    this.key = `touge.best.${course.data.id || course.name}${course.reverse ? '-rev' : ''}.${carId}` + (this.loop ? `.${laps}laps` : '');
    this.sStart = course.runS(course.s[course.lineStart]);
    if (this.loop) {
      // 周回：1周ごとに区切り、決めた周回数でゴール
      this.lapLen = course.lapLen;
      this.sFinish = this.sStart + this.lapLen * this.laps;
      this.splitS = []; for (let k = 1; k < this.laps; k++) this.splitS.push(this.sStart + this.lapLen * k);
    } else {
      this.sFinish = course.runS(course.s[course.lineFinish]);
      const L = this.sFinish - this.sStart;
      this.splitS = course.data.splitIdx ? course.data.splitIdx.map((i) => course.runS(course.s[i])).sort((a, b) => a - b) : [0.25, 0.5, 0.75].map((f) => this.sStart + L * f); // 定常円は1周ごと
    }
    // 通る所の決まり（施設のコース）：順番に横切る線。通らずに 8m 先へ進んだら「通り間違い」
    this.gates = (course.data.gates || []).map(([i, ax, az, bx, bz]) => ({ s: course.runS(course.s[i]), ax, az, bx, bz })).sort((a, b) => a.s - b.s);
    this.best = JSON.parse(localStorage.getItem(this.key) || 'null'); // { time, splits, ghost: [..] }
    this.rival = null; // AI の記録（main.js が入れる）
    this.reset();
  }

  reset() {
    this.state = 'ready';
    this.time = 0;
    this.pen = 0; this.cones = 0; this.miss = 0; this.penLog = []; this.gi = 0; this.lastP = null; // 加算（秒）
    this.splits = [];
    this.lastS = null;
    this.wraps = 0; this.rawS = null;
    this.rec = [];
    this.recT = 0;
    this.message = 'スタートラインを越えると計測が始まります';
    this.messageT = 4;
    this.lastSplitDiff = null;
  }

  // 走行中に比べる相手：AI に挑戦している時は AI の記録、ふだんは自分のベスト
  get ref() { return this.rival || this.best; }
  get total() { return this.time + this.pen; }
  penalty(sec, text) { this.pen += sec; this.penLog.push(+this.time.toFixed(2), sec); this.say(`${text}  +${sec}秒`, 2.5); }
  // 今の種目のパイロンに当たった（1本 +5秒）
  addCone(n) { if (this.state === 'running') { this.cones += n; this.penalty(5 * n, 'パイロン接触'); } }
  checkGates(p, s) {
    const a = this.lastP;
    if (a) while (this.gi < this.gates.length) {
      const g = this.gates[this.gi]; if (s < g.s - 14) break;
      const side = (x0, z0, x1, z1, x, z) => (x1 - x0) * (z - z0) - (z1 - z0) * (x - x0);
      if (side(g.ax, g.az, g.bx, g.bz, a.x, a.z) * side(g.ax, g.az, g.bx, g.bz, p.x, p.z) <= 0 && side(a.x, a.z, p.x, p.z, g.ax, g.az) * side(a.x, a.z, p.x, p.z, g.bx, g.bz) <= 0 && (a.x !== p.x || a.z !== p.z)) { this.gi++; continue; }
      if (s <= g.s + 8) break;
      this.gi++; this.miss++; this.penalty(10, '通り間違い');
    }
    this.lastP = { x: p.x, z: p.z };
  }

  update(dt, car, roadInfo) {
    let s = roadInfo ? this.course.runS(roadInfo.s) : null;
    if (this.messageT > 0) this.messageT -= dt;
    if (s === null) return;
    if (this.loop) {
      // 周回：つなぎ目で s が 1周分とぶので、通った周の分を足して連続にする
      if (this.rawS !== null) {
        if (s - this.rawS < -this.lapLen / 2) this.wraps++;
        else if (s - this.rawS > this.lapLen / 2) this.wraps--;
      }
      this.rawS = s;
      s += this.wraps * this.lapLen;
      if (this.state === 'ready' && s > this.sStart + this.lapLen / 2) { this.wraps--; s -= this.lapLen; } // 計測前は1周目の手前として扱う
    }
    this.curS = s;
    const prev = this.lastS ?? s;
    this.lastS = s;
    // 道路から大きく外れている時は判定しない
    if (roadInfo.d > 30) return;
    if (this.state === 'ready') {
      if (prev < this.sStart && s >= this.sStart && Math.abs(s - prev) < 20) {
        this.state = 'running'; this.time = 0; this.rec = []; this.recT = 0; this.lastP = { x: car.pos.x, z: car.pos.z };
        this.say('スタート！', 1.5);
      }
      return;
    }
    if (this.state === 'running') {
      this.time += dt;
      // ゴースト用の記録（0.1秒ごと）
      this.recT -= dt;
      if (this.recT <= 0) {
        this.recT += 0.1;
        const p = car.pos, q = car.quat;
        this.rec.push(+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), +q.x.toFixed(4), +q.y.toFixed(4), +q.z.toFixed(4), +q.w.toFixed(4));
      }
      if (this.gates.length) this.checkGates(car.pos, s);
      const now = this.total, nm = this.course.data.splitNames, k = this.splits.length, lab = this.loop ? (k + 1) + '周目' : nm ? nm[k] : '区間' + (k + 1);
      if (k < this.splitS.length && prev < this.splitS[k] && s >= this.splitS[k] && Math.abs(s - prev) < 20) {
        this.splits.push(now);
        if (this.ref && this.ref.splits[k] !== undefined) {
          this.lastSplitDiff = now - this.ref.splits[k];
          this.say(`${lab}  ${fmt(now)}  (${sign(this.lastSplitDiff)})`, 3);
        } else this.say(`${lab}  ${fmt(now)}`, 3);
      }
      if (prev < this.sFinish && s >= this.sFinish && Math.abs(s - prev) < 20) {
        this.state = 'finished';
        for (; this.gi < this.gates.length; this.gi++) { this.miss++; this.penalty(10, '通り間違い'); }
        const T = this.total, isBest = !this.best || T < this.best.time;
        this.result = { time: T, splits: [...this.splits], prev: this.best, ai: this.rival || null, isBest, cones: this.cones, miss: this.miss, rank: addRank(this, this.carId, T) }; // 結果画面用（prev = 走る前のベスト）
        if (isBest) {
          this.best = { time: T, splits: this.splits, ghost: this.rec, h: car.spec.cgHeight, date: new Date().toISOString() };
          if (this.penLog.length) this.best.pens = this.penLog;
          this.say(`ゴール！ ${fmt(T)}  ベスト更新`, 8);
          saveBest(this.key, this.best).then((ok) => { if (!ok) this.say('記録を保存できませんでした。設定の「記録」でファイルに保存してください', 10); });
        } else this.say(`ゴール！ ${fmt(T)}  (ベスト ${fmt(this.best.time)}、${sign(T - this.best.time)})`, 8);
      }
    }
  }

  // 今の場所での、比べる相手（自分のベスト／AI）の走りとの差（秒、マイナス = 速い）。ゴーストの記録から求める
  liveDiff() {
    const ref = this.ref, g = ref && ref.ghost;
    if (this.state !== 'running' || !g || g.length < 70 || this.time < 1) return null;
    if (this.bestOf !== ref) {
      this.bestOf = ref; const S = this.bestS = [], hint = {}; let raw = null, wraps = 0, top = -1e9;
      for (let a = 0; a < g.length; a += 7) {
        const r = this.course.nearestRoad(g[a], g[a + 2], hint, g[a + 1]);
        if (r) { const s = this.course.runS(r.s); if (this.loop && raw !== null) { if (s - raw < -this.lapLen / 2) wraps++; else if (s - raw > this.lapLen / 2) wraps--; } raw = s; top = Math.max(top, s + (this.loop ? wraps * this.lapLen : 0)); }
        S.push(top);
      }
    }
    const S = this.bestS, s = this.curS; let a = 0, b = S.length - 1;
    if (s <= S[0] || s >= S[b]) return null;
    while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= s) a = m; else b = m; }
    const tb = (a + (s - S[a]) / Math.max(1e-6, S[b] - S[a])) * 0.1, L = ref.pens || [];
    let pb = 0; for (let k = 0; k < L.length; k += 2) if (L[k] <= tb) pb += L[k + 1]; // 相手の走りの、そこまでの加算
    return this.total - tb - pb;
  }

  say(m, t) { this.message = m; this.messageT = t; }

  // ゴーストの位置（time 秒時点）
  ghostAt(t, outPos, outQuat, ref = this.ref) {
    const g = ref && ref.ghost;
    if (!g || g.length < 14) return false;
    const n = g.length / 7;
    const f = t / 0.1;
    const i = Math.floor(f);
    if (i >= n - 1) return false;
    const u = f - i, a = i * 7, b = a + 7;
    outPos.set(g[a] + (g[b] - g[a]) * u, g[a + 1] + (g[b + 1] - g[a + 1]) * u, g[a + 2] + (g[b + 2] - g[a + 2]) * u);
    outQuat.set(g[a + 3], g[a + 4], g[a + 5], g[a + 6]);
    const q2 = outQuat.clone().set(g[b + 3], g[b + 4], g[b + 5], g[b + 6]);
    outQuat.slerp(q2, u);
    return true;
  }

  clearBest() { localStorage.removeItem(this.key); this.best = null; clearRank(this, this.carId); }
}

export function fmt(t) {
  if (t === null || t === undefined) return '--:--.--';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}
export function sign(d) { return (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(2); }
