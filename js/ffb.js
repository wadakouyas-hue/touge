// G29 のフォースフィードバック（Chrome の WebHID でハンコンへ直接命令を送る）
// 命令の形は Logitech の旧来の FFB 方式（Linux の hid-lg4ff / new-lg4ff と同じ 7 バイト）。
//   一定の力: [0x11, 0x08, 力(0..255, 128 = 0), 0x80, 0, 0, 0]（スロット1）
//   止める:   [0x13, 0, 0, 0, 0, 0, 0]
//   自動センタリングを切る: [0xf5, 0, 0, 0, 0, 0, 0]
//   回転角 (G29/G27/DFGT): [0xf8, 0x81, 角度の下位, 角度の上位, 0, 0, 0]
// 力は毎フレーム、前回と違う時だけ送る（送り終わる前に次は送らない）。

const LOGI = 0x046d;
const LS_KEY = 'touge.ffb';
// ハンコンは Chrome からは同じ名前の「窓口」が2つ以上に見える。
//   力の窓口: 番号なし（0）の出力。ジョイスティックの本体
//   設定用の窓口（HID++）: 番号 0x10・0x11・0x12 の出力。ここへ力を送っても、送信は成功するのに何も起きない（v0.54.1 までの誤り）
const HIDPP = [0x10, 0x11, 0x12];
const outIds = (d) => d.collections.flatMap((c) => (c.outputReports || []).map((r) => r.reportId));
const isStick = (d) => d.collections.some((c) => c.usagePage === 1 && (c.usage === 4 || c.usage === 5));
export function pickForce(devs) {
  const score = (d) => (d.vendorId !== LOGI ? 0 : outIds(d).some((i) => !HIDPP.includes(i)) ? (isStick(d) ? 3 : 2) : isStick(d) ? 1 : 0);
  return devs.filter(score).sort((a, b) => score(b) - score(a))[0];
}

export class FFB {
  constructor() {
    this.dev = null;
    this.busy = false;
    this.last = -1;
    const saved = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
    this.strength = saved.strength ?? 0.7;   // 全体の強さ 0..1
    this.road = saved.road ?? 0.4;           // 路面の振動（沈下・段差の突き上げ）の強さ 0..1。1 = v0.54.2 まで（yas「もう少し抑えたい」）
    this.slip = saved.slip ?? 0.6;           // 滑りの知らせ（ブレーキの限界・ABS・横滑り・路面の模様）の強さ 0..1
    this.invert = saved.invert ?? false;     // 力の向きを逆にする
    this.enabled = saved.enabled ?? true;
    this.status = navigator.hid ? '未接続' : 'このブラウザは非対応（Chrome を使ってください）';
    this.prevAngle = 0;
    this.tried = false; this.nextTry = 0; this.streak = 0; // つなぎ直しの管理
    navigator.hid?.addEventListener('connect', () => { this.nextTry = 0; });
    navigator.hid?.addEventListener('disconnect', (e) => { if (e.device === this.dev) { this.dev = null; this.status = '切れました'; this.nextTry = 0; } });
  }
  // 毎コマ呼ぶ：つながっていなければ、許可済みのハンコンを 2.5 秒ごとに探してつなぐ（抜き差し・スリープ・送信の失敗の後も戻る）
  keep(now, range) {
    if (this.dev || this.opening || !navigator.hid || now < this.nextTry) return;
    this.nextTry = now + 2500; this.autoConnect(range).finally(() => { this.tried = true; });
  }
  // 許可が無くて自動ではつなげない（Chrome の決まりで、マウスかキーボードで押してもらう必要がある）
  get needsAsk() { return !!navigator.hid && this.enabled && !this.dev && !this.opening && this.tried; }
  save() { localStorage.setItem(LS_KEY, JSON.stringify({ strength: this.strength, road: this.road, slip: this.slip, invert: this.invert, enabled: this.enabled })); }
  get supported() { return !!navigator.hid; }

  // 以前に許可したハンコンがあれば自動でつなぐ（ボタン操作なしで呼べる）
  async autoConnect(range) {
    if (!navigator.hid) return false;
    try {
      const devs = await navigator.hid.getDevices();
      const d = pickForce(devs); this.seen = devs;
      if (d) return await this.open(d, range);
    } catch (e) { console.warn('FFB autoConnect', e); }
    return false;
  }
  // 「つなぐ」ボタンから（Chrome の選択画面が出る）
  async request(range) {
    if (!navigator.hid) return false;
    try {
      const devs = await navigator.hid.requestDevice({ filters: [{ vendorId: LOGI }] });
      if (!devs.length) { this.status = 'ハンコンが選ばれませんでした'; return false; }
      // 選んだ物に力の窓口が無ければ、許可済みの中からも探す
      const all = [...devs, ...(await navigator.hid.getDevices())]; this.seen = [...new Set(all)];
      const d = pickForce(all);
      if (!d) { this.status = '力を送る窓口が見つかりません。「ハンコンにつなぐ」をもう一度押し、同じ名前が2つあれば別の方を選んでください'; return false; }
      return await this.open(d, range);
    } catch (e) { this.status = 'つなげませんでした: ' + e.message; return false; }
  }

  async open(d, range) {
    if (this.opening) return this.opening;
    this.opening = this.open1(d, range); try { return await this.opening; } finally { this.opening = null; }
  }
  async open1(d, range) {
    try {
      if (!d.opened) await d.open();
      this.dev = d;
      this.reportId = outIds(d).find((i) => !HIDPP.includes(i)) ?? 0;
      await this.send([0xf5, 0, 0, 0, 0, 0, 0]);          // ハンコン内蔵の自動センタリングを切る（力はゲームから出す）
      await this.setRange(range);
      this.status = '接続中: ' + (d.productName || 'Logitech');
      this.last = -1; this.streak = 0; this.busy = false;
      return true;
    } catch (e) { this.status = 'つなげませんでした: ' + e.message; this.dev = null; return false; }
  }

  async send(bytes) {
    if (!this.dev) return;
    // 送り終わらないまま止まることがあるので、0.5秒で打ち切る
    const p = this.dev.sendReport(this.reportId, new Uint8Array(bytes));
    let to; const timeout = new Promise((_, rej) => { to = setTimeout(() => rej(new Error('応答なし')), 500); });
    try { await Promise.race([p, timeout]); this.sent = (this.sent || 0) + 1; this.streak = 0; }
    catch (e) { this.errors = (this.errors || 0) + 1; this.lastError = e.message; this.streak++; throw e; }
    finally { clearTimeout(to); }
  }
  // 原因を調べるための情報（報告の番号と長さ）
  describe() {
    const io = (d) => d.collections.flatMap((c) => (c.outputReports || []).map((r) => `出力#${r.reportId}:${(r.items || []).reduce((a, it) => a + (it.reportSize || 0) * (it.reportCount || 0), 0) / 8}B`)).join(' ') || '出力なし';
    const seen = (this.seen || []).map((d) => (d === this.dev ? '●' : '') + io(d)).join(' ／ ');
    if (!this.dev) return this.status + (seen ? `｜見えている窓口 ${seen}` : '');
    return `${this.status}｜窓口 ${seen || io(this.dev)}｜送信 ${this.sent || 0} 回・失敗 ${this.errors || 0} 回${this.lastError ? '（' + this.lastError + '）' : ''}｜最後の値 ${this.last}${this.enabled ? '' : '｜手ごたえは「なし」'}${this.strength < 0.05 ? '｜強さが 0' : ''}${this.dev.productId === 0xc260 ? '｜ハンコンが PS4 モード。手ごたえが出ない時は、うしろのスイッチを PS3 側へ' : ''}`;
  }
  // テスト：ハンドルを左→右→ばね（ハンコン内蔵）→止める。どの段で動いたかで原因が分かる
  async test(log) {
    if (!this.dev) { log('ハンコンにつながっていません'); return; }
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    this.testing = true;
    const step = async (name, bytes, ms) => {
      try { await this.send(bytes); log(name + '：送りました'); } catch (e) { log(name + '：失敗 ' + e.message); }
      await wait(ms);
    };
    await step('① 左へ引っぱる', [0x11, 0x08, 0x30, 0x80, 0, 0, 0], 1200);
    await step('② 右へ引っぱる', [0x11, 0x08, 0xd0, 0x80, 0, 0, 0], 1200);
    await step('③ 力を止める', [0x13, 0, 0, 0, 0, 0, 0], 300);
    await step('④ 内蔵のばね（中央へ戻る）', [0xfe, 0x0d, 0x0b, 0x0b, 0xc0, 0, 0], 50);
    await step('④ ばねを入れる', [0x14, 0, 0, 0, 0, 0, 0], 2500);
    await step('⑤ ばねを切る', [0xf5, 0, 0, 0, 0, 0, 0], 100);
    this.testing = false; this.last = -1;
    log('テスト終わり。①②④でハンドルが実際に動けば正常です（「送りました」だけでは動いたとは限りません）。\n' + this.describe());
  }
  async setRange(deg) {
    if (!this.dev || !deg) return;
    deg = Math.max(40, Math.min(900, Math.round(deg)));
    try { await this.send([0xf8, 0x81, deg & 0xff, deg >> 8, 0, 0, 0]); } catch (e) { console.warn('FFB range', e); }
  }

  // force: -1..1（右へ回す向きが正）
  setForce(force) {
    if (!this.dev || this.busy || this.testing) return;
    let f = Math.max(-1, Math.min(1, (this.enabled ? force : 0) * (this.invert ? -1 : 1)));
    // G29: 0 = 片側いっぱい、255 = 反対側いっぱい。右へ回す力 = 値を小さく [推]（逆なら設定で反転）
    const v = Math.max(0, Math.min(255, Math.round(128 - f * 127)));
    if (v === this.last) return;
    this.last = v;
    this.busy = true;
    this.send([0x11, 0x08, v, 0x80, 0, 0, 0]).catch((e) => {
      this.last = -1; // 届かなかった値は送り直す
      if (this.streak < 4) return;
      const d = this.dev; this.dev = null; this.status = '送信エラー（つなぎ直しています）: ' + e.message; this.nextTry = 0; d?.close?.().catch(() => {});
    }).finally(() => { this.busy = false; });
  }
  stop() {
    if (!this.dev) return;
    this.last = -1;
    this.send([0x13, 0, 0, 0, 0, 0, 0]).catch(() => {});
  }

  // 滑りと路面の知らせ：細かい振動で伝える（v0.57、数値は [推]）。1秒60回しか送れないので、振動は 20回/秒 くらいまで
  //   ブレーキの限界が近い → 細かい震えがだんだん強く／ABS → 1秒13回のはっきりした脈／前輪が横へ逃げる → 弱い震え／石敷き・コンクリート → 目地の細かい振動
  slipBuzz(car, dt) {
    const E = car.feel; if (!E || !this.slip) return 0;
    const w = this.phase ||= [0, 0, 0], osc = (k, hz) => { w[k] = (w[k] + hz * dt) % 1; return Math.sin(6.283185 * w[k]); };
    const p = osc(0, 13), b = osc(1, 19), h = osc(2, Math.max(7, Math.min(20, E.humHz)));
    return this.slip * (0.26 * E.abs * p + (0.09 * E.warn * (1 - E.abs) + 0.05 * E.under + 0.04 * E.spin) * b + 0.045 * E.hum * h);
  }
  // 車の状態からハンドルの力を作る
  //   car.steerFeel: タイヤから戻ろうとする力（右へ回す向きが正、-1..1）
  //   angle: ハンコンの角度（-1..1 = 回転角の端から端）、dt: 秒
  // lockAngle = 前輪をいっぱいに切った時の angle（ハンコンの角度 ÷ 可動範囲の半分）
  compute(car, angle, dt, paused, lockAngle = 1) {
    if (paused) { this.fOut = 0; return 0; }
    const v = car.speed;
    // ハンドルの回す速さ（毎フレームの差は細かく揺れるので、なめらかにしてから使う）
    const rawVel = (angle - this.prevAngle) / Math.max(dt, 1e-3);
    this.prevAngle = angle;
    this.angVel = (this.angVel || 0) + (rawVel - (this.angVel || 0)) * Math.min(1, dt / 0.04);
    const angVel = this.angVel;
    const onGround = car.wheels[0].contact || car.wheels[1].contact;
    // タイヤからの戻す力（走っている時の主な手ごたえ）。極低速ではタイヤの計算が細かく揺れるので弱める
    let f = onGround ? car.steerFeel * 0.85 * Math.min(1, v / 4) : 0;
    // 中央付近の芯（キャスター角による戻り）。止まっていても少し、速いほどしっかり
    // 後輪が流れている時は、中央ではなく「前輪が進んでいる向き」へ戻る（実車のセルフステア）。中央へ戻すとカウンターの邪魔になる。
    // 全部向けると反対へ振り返しやすいので半分にし、車の回る速さで早めに戻す（6通りの運転で試して決めた [推]）
    const sl = car.slideInfo ? car.slideInfo() : { k: 0, dir: 0 };
    const home = sl.k ? sl.k * Math.max(-1, Math.min(1, (sl.dir * 0.5 + sl.yaw * 0.15) / car.spec.maxSteer)) * lockAngle : 0;
    f += (home - angle) * (0.35 + Math.min(0.25, v * 0.012) + 0.5 * sl.k);
    // 止まっている・遅い時の据え切りの重さ（タイヤが路面でねじれる抵抗）。回す向きに逆らう
    //   v=0 で最大、約 36km/h（10m/s）で消える
    const low = Math.max(0, 1 - v / 10) ** 1.2;
    //   ごく小さな動き（手の震え・計算の揺れ）には反応しない。反応するとモーターと押し合ってガクガクする
    const mv = Math.sign(angVel) * Math.max(0, Math.abs(angVel) - 0.04);
    f += -Math.tanh(mv * 5) * 0.42 * low;
    // 粘り（揺れ止め）。遅いほど強め
    f += -mv * (0.05 + 0.06 * low + 0.1 * sl.k);
    // 路面からの突き上げ：左右の前輪の荷重の差が急に変わった分（段差・マンホール・うねり）
    const dl = onGround ? (car.wheels[0].load - car.wheels[1].load) : 0;
    const kick = dl - (this.dlSlow ?? dl);
    this.dlSlow = (this.dlSlow ?? dl) + (dl - (this.dlSlow ?? dl)) * Math.min(1, dt / 0.08);
    f += Math.max(-0.35, Math.min(0.35, kick / 2500)) * Math.min(1, v / 5) * this.road;
    // 路面のざらつき（砂利・草）
    f += (Math.random() - 0.5) * car.surfaceRumble * Math.min(1, Math.max(0, v - 1) / 8) * 0.25;
    f *= this.strength;
    // G29 は弱い力（約5%以下）をほとんど感じないので、その分を足す [推]。0 の前後で急に向きが変わらないよう、なめらかに足す
    f += 0.05 * Math.tanh(f / 0.04);
    // 最後に少しなめらかにする（ガクガクした揺れを防ぐ）
    this.fOut = (this.fOut || 0) + (f - (this.fOut || 0)) * Math.min(1, dt / 0.025);
    return Math.max(-1, Math.min(1, this.fOut + this.slipBuzz(car, dt) * this.strength));
  }

}
