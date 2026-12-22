// タイムアタック：スタート〜ゴールの計測、区間タイム、ベスト記録、ゴースト（自分のベスト走行）
export class TimeAttack {
  constructor(course, carId, laps = 3) {
    this.course = course;
    this.loop = !!course.loop && !course.section; // 区間アタックは周回コースでも1本の道として測る
    this.laps = this.loop ? laps : 1;
    // 周回コースは周回数ごとに記録を分ける
    // 逆走は「コースの id-rev」で分ける（data.flip のコースも、道のデータの向きで決める）
    this.key = `touge.best.${course.data.id || course.name}${course.reverse ? '-rev' : ''}.${carId}` + (this.loop ? `.${laps}laps` : '') + (course.section ? `.sec${course.section.join('-')}` : '');
    this.sStart = course.runS(course.s[course.lineStart]);
    if (this.loop) {
      // 周回：1周ごとに区切り、決めた周回数でゴール
      this.lapLen = course.lapLen;
      this.sFinish = this.sStart + this.lapLen * this.laps;
      this.splitS = []; for (let k = 1; k < this.laps; k++) this.splitS.push(this.sStart + this.lapLen * k);
    } else {
      this.sFinish = course.runS(course.s[course.lineFinish]);
      const L = this.sFinish - this.sStart;
      this.splitS = [0.25, 0.5, 0.75].map((f) => this.sStart + L * f);
    }
    this.best = JSON.parse(localStorage.getItem(this.key) || 'null'); // { time, splits, ghost: [..] }
    this.reset();
  }

  reset() {
    this.state = 'ready';
    this.time = 0;
    this.splits = [];
    this.lastS = null;
    this.wraps = 0; this.rawS = null;
    this.rec = [];
    this.recT = 0;
    this.message = 'スタートラインを越えると計測が始まります';
    this.messageT = 4;
    this.lastSplitDiff = null;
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
          this.say(`${this.loop ? (k + 1) + '周目' : '区間' + (k + 1)}  ${fmt(this.time)}  (${sign(this.lastSplitDiff)})`, 3);
        } else this.say(`${this.loop ? (k + 1) + '周目' : '区間' + (k + 1)}  ${fmt(this.time)}`, 3);
      }
      if (prev < this.sFinish && s >= this.sFinish && Math.abs(s - prev) < 20) {
        this.state = 'finished';
        const isBest = !this.best || this.time < this.best.time;
        this.result = { time: this.time, splits: [...this.splits], prev: this.best, isBest }; // 結果画面用（prev = 走る前のベスト）
        if (isBest) {
          this.best = { time: this.time, splits: this.splits, ghost: this.rec, h: car.spec.cgHeight, date: new Date().toISOString() };
          try { localStorage.setItem(this.key, JSON.stringify(this.best)); } catch (e) { console.warn(e); }
          this.say(`ゴール！ ${fmt(this.time)}  ベスト更新`, 8);
        } else this.say(`ゴール！ ${fmt(this.time)}  (ベスト ${fmt(this.best.time)}、${sign(this.time - this.best.time)})`, 8);
      }
    }
  }

  // 今の場所での、ベストの走りとの差（秒、マイナス = 速い）。ゴーストの記録から求める
  liveDiff() {
    const g = this.best && this.best.ghost;
    if (this.state !== 'running' || !g || g.length < 70 || this.time < 1) return null;
    if (this.bestOf !== this.best) {
      this.bestOf = this.best; const S = this.bestS = [], hint = {}; let raw = null, wraps = 0, top = -1e9;
      for (let a = 0; a < g.length; a += 7) {
        const r = this.course.nearestRoad(g[a], g[a + 2], hint, g[a + 1]);
        if (r) { const s = this.course.runS(r.s); if (this.loop && raw !== null) { if (s - raw < -this.lapLen / 2) wraps++; else if (s - raw > this.lapLen / 2) wraps--; } raw = s; top = Math.max(top, s + (this.loop ? wraps * this.lapLen : 0)); }
        S.push(top);
      }
    }
    const S = this.bestS, s = this.curS; let a = 0, b = S.length - 1;
    if (s <= S[0] || s >= S[b]) return null;
    while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= s) a = m; else b = m; }
    return this.time - (a + (s - S[a]) / Math.max(1e-6, S[b] - S[a])) * 0.1;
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
export function sign(d) { return (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(2); }
