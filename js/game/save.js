// セーブデータを守る仕組み（v0.63、yas 2026-12-24「セーブデータ消えないようにする仕組みが欲しい」）
//   1. 広い保存場所：localStorage は 5MB まで。ベストのゴースト（1本 最大約250KB）で一杯になると、新しい記録もチケットも保存できなくなる
//      → ゴーストだけ IndexedDB 'touge-save'/'ghosts' へ移す（前の版の分は起動時に移す。読み直して同じと確かめてから元を消す）
//   2. 端末の中の控え：設定・開放・記録を1日1つ、7日分残す（'snaps'）。localStorage だけが消えた時は、起動時に自動で戻す
//   3. ファイル：手で保存・読み込み。Mac の Chrome では、選んだフォルダーへゴールのたびに自動で保存
//   リプレイ（数MB×本数）は入れない。デベロッパーモードの印（touge.dev）も入れない
const DB = 'touge-save', APP = 'shinshu-drive-sim', DEV = 'touge.dev', KEEP = 7;
export const FILE = 'shinshu-drive-save.json';

function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { for (const s of ['ghosts', 'snaps', 'misc']) r.result.createObjectStore(s); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
  });
}
async function tx(store, mode, f) {
  const db = await open();
  try { return await new Promise((res, rej) => { const t = db.transaction(store, mode), q = f(t.objectStore(store)); t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => rej(t.error); }); } finally { db.close(); }
}
const get = (s, k) => tx(s, 'readonly', (o) => o.get(k)), put = (s, k, v) => tx(s, 'readwrite', (o) => o.put(v, k)), del = (s, k) => tx(s, 'readwrite', (o) => o.delete(k)), keys = (s) => tx(s, 'readonly', (o) => o.getAllKeys());
const hasDB = () => typeof indexedDB !== 'undefined';
const mine = () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter((k) => k.startsWith('touge.') && k !== DEV);
const parse = (t) => { try { return JSON.parse(t); } catch (e) { return null; } };
const collect = () => Object.fromEntries(mine().map((k) => [k, localStorage.getItem(k)]));

// ---- ゴースト（ベストの走りの記録）。ベストの日時が同じ物だけを組にする ----
export async function putGhost(key, date, ghost) { if (hasDB()) await put('ghosts', key, { date, ghost: Float32Array.from(ghost) }); }
export async function attachGhost(ta) {
  if (!hasDB() || !ta.best || ta.best.ghost) return;
  const g = await get('ghosts', ta.key).catch(() => null);
  if (g && ta.best && !ta.best.ghost && g.date === ta.best.date) ta.best.ghost = g.ghost;
}
// ベストを保存する。ゴーストを IndexedDB に入れられなかった時は、前と同じく localStorage に一緒に入れる
export async function saveBest(key, best) {
  const { ghost, ...rest } = best; let ok = true;
  try { localStorage.setItem(key, JSON.stringify(rest)); } catch (e) { ok = false; }
  try { if (!hasDB()) throw new Error('no db'); await putGhost(key, best.date, ghost); } catch (e) { try { if (parse(localStorage.getItem(key))?.date === best.date) localStorage.setItem(key, JSON.stringify(best)); } catch (e2) { console.warn(e2); } }
  return ok;
}
async function moveGhosts() {
  for (const k of mine()) {
    if (!k.startsWith('touge.best.')) continue;
    const b = parse(localStorage.getItem(k)); if (!b || !b.ghost || !b.ghost.length || !b.date) continue;
    await putGhost(k, b.date, b.ghost);
    const g = await get('ghosts', k); if (!g || g.date !== b.date || g.ghost.length !== b.ghost.length) continue;
    const { ghost, ...rest } = b; localStorage.setItem(k, JSON.stringify(rest));
  }
}

// ---- まとめと検査 ----
export function summary(ls) {
  const g = parse(ls['touge.garage']);
  return { km: (g?.m || 0) / 1000, cars: g?.cars?.length || 0, courses: g?.courses?.length || 0, bests: Object.keys(ls).filter((k) => k.startsWith('touge.best.')).length };
}
const okLs = (ls) => !!ls && typeof ls === 'object' && Object.entries(ls).every(([k, v]) => k.startsWith('touge.') && k !== DEV && typeof v === 'string' && !v.includes('<'))
  && parse(ls['touge.garage'])?.v === 1 && Object.entries(ls).every(([k, v]) => !/^touge\.(best|rank)\.|settings$/.test(k) || parse(v));

// ---- 端末の中の控え ----
const day = (d = new Date()) => new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export async function snapshot(name = day()) {
  const ls = collect(); if (!hasDB() || !okLs(ls)) return;
  await put('snaps', name, { at: new Date().toISOString(), ls });
  const all = (await keys('snaps')).filter((k) => /^\d/.test(k)).sort(); for (const k of all.slice(0, -KEEP)) await del('snaps', k);
}
export async function snapList() {
  if (!hasDB()) return []; const L = [];
  for (const k of await keys('snaps')) { const s = await get('snaps', k); if (s && okLs(s.ls)) L.push({ k, at: s.at, ls: s.ls, undo: k === 'undo' }); }
  return L.sort((a, b) => (a.at < b.at ? 1 : -1));
}

// 中身を入れ替える。途中で失敗したら元に戻す。戻した後は、呼んだ側がすぐ読み直すこと
function swap(ls) {
  const old = collect(), set = (o) => { for (const k of mine()) localStorage.removeItem(k); for (const [k, v] of Object.entries(o)) localStorage.setItem(k, v); };
  try { set(ls); } catch (e) { set(old); throw e; }
}
export async function restore(d) {
  if (!okLs(d.ls)) throw new Error('中身を読み取れません');
  await snapshot('undo').catch(() => {});
  for (const [k, g] of Object.entries(d.ghosts || {})) await put('ghosts', k, g);
  swap(d.ls);
}

// 起動時（設定を読む前に呼ぶ）。保存場所の具合が悪くても、4秒で先へ進む
export async function initSave() {
  if (!hasDB()) return null;
  let late = false; // 先へ進んだ後は、ゲームが使っている中身に触らない
  const work = async () => {
    let back = null;
    if (!localStorage.getItem('touge.garage')) { const s = (await snapList()).find((x) => !x.undo); if (s && !late) { swap(s.ls); back = s.at; } }
    if (late) return null; await moveGhosts(); await snapshot(); return back;
  };
  return Promise.race([work().catch((e) => { console.warn('控えを作れません', e); return null; }), new Promise((r) => setTimeout(() => { late = true; r(null); }, 4000))]);
}
// ブラウザに「勝手に消さない」よう頼む（Chrome・Safari は画面を出さずに自動で決める）
export async function keepSafe() { try { return (await navigator.storage.persisted()) || (await navigator.storage.persist()); } catch (e) { return false; } }

// ---- ファイル ----
const b64 = (f) => { const u = new Uint8Array(f.buffer, f.byteOffset, f.byteLength); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const unb64 = (t) => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Float32Array(u.buffer); };
export async function makeFile() {
  const ls = collect(), ghosts = {};
  if (hasDB()) for (const k of await keys('ghosts')) { const g = await get('ghosts', k), b = parse(ls[k] || 'null'); if (g && b && b.date === g.date) ghosts[k] = { date: g.date, data: b64(g.ghost) }; }
  return JSON.stringify({ app: APP, v: 1, at: new Date().toISOString(), ls, ghosts });
}
export function readFile(text) {
  const d = parse(text); if (!d || d.app !== APP || d.v !== 1 || !okLs(d.ls)) return null;
  try { return { at: d.at, ls: d.ls, ghosts: Object.fromEntries(Object.entries(d.ghosts || {}).filter(([k]) => k.startsWith('touge.best.')).map(([k, g]) => [k, { date: g.date, ghost: unb64(g.data) }])) }; } catch (e) { return null; }
}

// 選んだフォルダーへの自動保存（File System Access、Mac・Windows の Chrome だけ）
export const AutoFile = {
  ok: typeof window !== 'undefined' && !!window.showDirectoryPicker, dir: null, at: null, state: 'off', busy: null,
  async init() { if (!this.ok || !hasDB()) return; this.dir = await get('misc', 'dir').catch(() => null) || null; if (this.dir) { this.at = await get('misc', 'at').catch(() => null); await this.check(); } },
  async check() { this.state = await this.dir.queryPermission({ mode: 'readwrite' }) === 'granted' ? 'on' : 'ask'; },
  // 押した時（マウス・キーボード）だけ、Chrome の許可の画面を出せる
  async ask() { if (!this.dir || this.state === 'on') return; try { this.state = await this.dir.requestPermission({ mode: 'readwrite' }) === 'granted' ? 'on' : 'ask'; } catch (e) { /* ハンコンのボタンから始めた時は出せない */ } if (this.state === 'on') await this.write(); },
  async pick() {
    const dir = await window.showDirectoryPicker({ id: 'touge-save', mode: 'readwrite' });
    // 同じ名前のファイルに、今より長く走った記録があれば、上書きせずに別の名前で残す
    let kept = null; const f = await dir.getFileHandle(FILE).then((h) => h.getFile()).then((x) => x.text()).catch(() => null), d = f && readFile(f);
    if (f && (!d || summary(d.ls).km > summary(collect()).km + 0.5)) { kept = FILE.replace('.json', `_old_${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}.json`); await this.put(dir, kept, f); }
    this.dir = dir; this.state = 'on'; await put('misc', 'dir', dir); await this.write(); return kept;
  },
  async put(dir, name, text) { const w = await (await dir.getFileHandle(name, { create: true })).createWritable(); await w.write(text); await w.close(); },
  async write() {
    if (!this.dir || this.state !== 'on') return;
    if (this.busy) return this.busy;
    this.busy = (async () => { try { await this.put(this.dir, FILE, await makeFile()); this.at = new Date().toISOString(); await put('misc', 'at', this.at); } catch (e) { console.warn('自動保存できません', e); this.state = 'err'; } })();
    await this.busy; this.busy = null;
  },
  async stop() { this.dir = null; this.at = null; this.state = 'off'; await del('misc', 'dir'); },
};
