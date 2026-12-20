// G29 のフォースフィードバック（Chrome の WebHID でハンコンへ直接命令を送る）
// 命令の形は Logitech の旧来の FFB 方式（Linux の hid-lg4ff / new-lg4ff と同じ 7 バイト）。
//   一定の力: [0x11, 0x08, 力(0..255, 128 = 0), 0x80, 0, 0, 0]（スロット1）
//   止める:   [0x13, 0, 0, 0, 0, 0, 0]
//   自動センタリングを切る: [0xf5, 0, 0, 0, 0, 0, 0]
//   回転角 (G29/G27/DFGT): [0xf8, 0x81, 角度の下位, 角度の上位, 0, 0, 0]
// 力は毎フレーム、前回と違う時だけ送る（送り終わる前に次は送らない）。

const LOGI = 0x046d;
const LS_KEY = 'touge.ffb';

export class FFB {
  constructor() {
    this.dev = null;
    this.busy = false;
    this.last = -1;
    const saved = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
    this.strength = saved.strength ?? 0.7;   // 全体の強さ 0..1
    this.invert = saved.invert ?? false;     // 力の向きを逆にする
    this.enabled = saved.enabled ?? true;
    this.status = navigator.hid ? '未接続' : 'このブラウザは非対応（Chrome を使ってください）';
    this.prevAngle = 0;
  }
  save() { localStorage.setItem(LS_KEY, JSON.stringify({ strength: this.strength, invert: this.invert, enabled: this.enabled })); }
  get supported() { return !!navigator.hid; }

  // 以前に許可したハンコンがあれば自動でつなぐ（ボタン操作なしで呼べる）
  async autoConnect(range) {
    if (!navigator.hid) return false;
    try {
      const devs = await navigator.hid.getDevices();
      const d = devs.find((x) => x.vendorId === LOGI && this.hasOutput(x));
      if (d) return await this.open(d, range);
    } catch (e) { console.warn('FFB autoConnect', e); }
    return false;
  }
  // 「つなぐ」ボタンから（Chrome の選択画面が出る）
  async request(range) {
    if (!navigator.hid) return false;
    try {
      const devs = await navigator.hid.requestDevice({ filters: [{ vendorId: LOGI }] });
      const d = devs.find((x) => this.hasOutput(x)) || devs[0];
      if (!d) { this.status = 'ハンコンが選ばれませんでした'; return false; }
      return await this.open(d, range);
    } catch (e) { this.status = 'つなげませんでした: ' + e.message; return false; }
  }
  hasOutput(d) { return d.collections.some((c) => c.outputReports && c.outputReports.length); }

  async open(d, range) {
    try {
      if (!d.opened) await d.open();
      this.dev = d;
      this.reportId = d.collections.flatMap((c) => c.outputReports || [])[0]?.reportId ?? 0;
      await this.send([0xf5, 0, 0, 0, 0, 0, 0]);          // ハンコン内蔵の自動センタリングを切る（力はゲームから出す）
      await this.setRange(range);
      this.status = '接続中: ' + (d.productName || 'Logitech');
      this.last = -1;
      navigator.hid.addEventListener('disconnect', (e) => { if (e.device === this.dev) { this.dev = null; this.status = '切れました'; } });
      return true;
    } catch (e) { this.status = 'つなげませんでした: ' + e.message; this.dev = null; return false; }
  }

  async send(bytes) {
    if (!this.dev) return;
    await this.dev.sendReport(this.reportId, new Uint8Array(bytes));
  }
  async setRange(deg) {
    if (!this.dev || !deg) return;
    deg = Math.max(40, Math.min(900, Math.round(deg)));
    try { await this.send([0xf8, 0x81, deg & 0xff, deg >> 8, 0, 0, 0]); } catch (e) { console.warn('FFB range', e); }
  }

  // force: -1..1（右へ回す向きが正）
  setForce(force) {
    if (!this.dev || this.busy) return;
    let f = Math.max(-1, Math.min(1, (this.enabled ? force : 0) * (this.invert ? -1 : 1)));
    // G29: 0 = 片側いっぱい、255 = 反対側いっぱい。右へ回す力 = 値を小さく [推]（逆なら設定で反転）
    const v = Math.max(0, Math.min(255, Math.round(128 - f * 127)));
    if (v === this.last) return;
    this.last = v;
    this.busy = true;
    this.send([0x11, 0x08, v, 0x80, 0, 0, 0]).catch((e) => { this.status = '送信エラー: ' + e.message; }).finally(() => { this.busy = false; });
  }
  stop() {
    if (!this.dev) return;
    this.last = -1;
    this.send([0x13, 0, 0, 0, 0, 0, 0]).catch(() => {});
  }

  // 車の状態からハンドルの力を作る
  //   car.steerFeel: タイヤから戻ろうとする力（右へ回す向きが正、-1..1）
  //   angle: ハンコンの角度（-1..1 = 回転角の端から端）、dt: 秒
  compute(car, angle, dt, paused) {
    if (paused) return 0;
    const v = car.speed;
    const angVel = (angle - this.prevAngle) / Math.max(dt, 1e-3);
    this.prevAngle = angle;
    const onGround = car.wheels[0].contact || car.wheels[1].contact;
    // タイヤからの戻す力（走っている時の主な手ごたえ）
    let f = onGround ? car.steerFeel * 0.85 : 0;
    // 中央付近の芯（キャスター角による戻り。速いほどしっかり）。軽すぎてふわふわしないように
    f += -angle * (0.10 + Math.min(0.25, v * 0.012));
    // 止まっている・とても遅い時は据え切りの重さ（回す速さに逆らう）
    const low = Math.max(0, 1 - v / 4);
    f += -Math.sign(angVel) * Math.min(1, Math.abs(angVel) * 2) * 0.25 * low;
    // 粘り（揺れ止め）
    f += -angVel * 0.035;
    // 路面のざらつき・段差
    f += (Math.random() - 0.5) * car.surfaceRumble * Math.min(1, v / 8) * 0.25;
    // 前輪が浮くと軽くなる
    return Math.max(-1, Math.min(1, f * this.strength));
  }
}
