// タイムアタック：スタート〜ゴールの計測、区間タイム、ベスト記録、ゴースト（自分のベスト走行）
export class TimeAttack {
  constructor(course, carId) {
    this.course = course;
    this.key = `touge.best.${course.data.id || course.name}.${carId}`;
    this.sStart = course.s[course.startIdx];
    this.sFinish = course.s[course.finishIdx];
    const L = this.sFinish - this.sStart;
    this.splitS = [0.25, 0.5, 0.75].map((f) => this.sStart + L * f);
    this.best = JSON.parse(localStorage.getItem(this.key) || 'null'); // { time, splits, ghost: [..] }
    this.reset();
  }

  reset() {
    this.state = 'ready';
    this.time = 0;
    this.splits = [];
    this.lastS = null;
    this.rec = [];
    this.recT = 0;
    this.message = 'スタートラインを越えると計測が始まります';
    this.messageT = 4;
    this.lastSplitDiff = null;
  }

  update(dt, car, roadInfo) {
    const s = roadInfo ? roadInfo.s : null;
    if (this.messageT > 0) this.messageT -= dt;
    if (s === null) return;
    const prev = this.lastS ?? s;
    this.lastS = s;
    // 道路から大きく外れている時は判定しない
    if (roadInfo.d > 30) return;
    if (this.state === 'ready') {
      if (prev < this.sStart && s >= this.sStart && Math.abs(s - prev) < 20) {
        this.state = 'running'; this.time = 0; this.rec = []; this.recT = 0;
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
      const k = this.splits.length;
      if (k < this.splitS.length && prev < this.splitS[k] && s >= this.splitS[k] && Math.abs(s - prev) < 20) {
        this.splits.push(this.time);
        if (this.best && this.best.splits[k] !== undefined) {
          this.lastSplitDiff = this.time - this.best.splits[k];
          this.say(`区間${k + 1}  ${fmt(this.time)}  (${sign(this.lastSplitDiff)})`, 3);
        } else this.say(`区間${k + 1}  ${fmt(this.time)}`, 3);
      }
      if (prev < this.sFinish && s >= this.sFinish && Math.abs(s - prev) < 20) {
        this.state = 'finished';
        const isBest = !this.best || this.time < this.best.time;
        if (isBest) {
          this.best = { time: this.time, splits: this.splits, ghost: this.rec, date: new Date().toISOString() };
          try { localStorage.setItem(this.key, JSON.stringify(this.best)); } catch (e) { console.warn(e); }
          this.say(`ゴール！ ${fmt(this.time)}  ベスト更新`, 8);
        } else this.say(`ゴール！ ${fmt(this.time)}  (ベスト ${fmt(this.best.time)}、${sign(this.time - this.best.time)})`, 8);
      }
    }
  }

  say(m, t) { this.message = m; this.messageT = t; }

  // ゴーストの位置（time 秒時点）
  ghostAt(t, outPos, outQuat) {
    const g = this.best && this.best.ghost;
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

  clearBest() { localStorage.removeItem(this.key); this.best = null; }
}

export function fmt(t) {
  if (t === null || t === undefined) return '--:--.--';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}
function sign(d) { return (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(2); }
